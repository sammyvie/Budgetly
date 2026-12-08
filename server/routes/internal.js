import express from 'express';
import {
  Budget,
  EmailLog,
  ExchangeRate,
  Reminder,
  Transaction,
  User,
} from '../models/index.js';
import { requireInternalApiKey } from '../middleware/auth.js';
import {
  buildBudgetlyEmailHtml,
  convertUsingEurRates,
  extractEurRates,
  formatEmailMoney,
  formatReadableDate,
  getDateKeyInZone,
  getIsoWeekBoundsUtc,
  getIsoWeekKey,
  getMonthBoundsUtc,
  getTomorrowBoundsUtc,
  getZonedDateParts,
  zonedLocalToUtc,
} from '../utils/emailHelpers.js';

const router = express.Router();

const VALID_FORCE_TYPES = new Set(['weekly', 'bill', 'budget']);

/**
 * GET /internal/daily-emails
 * Protected by header x-api-key === INTERNAL_API_KEY.
 *
 * Returns:
 *   {
 *     "emails": [
 *       { "type": "weekly" | "bill" | "budget", "to": "...", "subject": "...", "html": "..." }
 *     ]
 *   }
 *
 * Query params:
 *   - dryRun=true: preview what would be sent without writing to EmailLog
 *   - force=weekly|bill|budget: build that email right now, ignoring Sunday / due-date / duplicate rules
 *   - email=someone@email.com: limit to a single user (typically used with force)
 */
router.get('/daily-emails', requireInternalApiKey, async (req, res) => {
  try {
    const dryRun = String(req.query.dryRun || '').toLowerCase() === 'true';
    const rawForce = req.query.force ? String(req.query.force).trim().toLowerCase() : '';
    const rawEmail = req.query.email ? String(req.query.email).trim().toLowerCase() : '';

    if (rawForce && !VALID_FORCE_TYPES.has(rawForce)) {
      return res.status(400).json({
        error: 'Invalid force parameter. Use weekly, bill, or budget.',
      });
    }

    const forceType = rawForce || null;
    const isForced = Boolean(forceType);
    const timeZone =
      process.env.TIMEZONE || process.env.DEFAULT_TIMEZONE || 'Asia/Manila';

    const now = new Date();
    const todayParts = getZonedDateParts(now, timeZone);
    const isSunday = todayParts.weekday === 0;
    const todayStartUtc = zonedLocalToUtc(
      todayParts.year,
      todayParts.month,
      todayParts.day,
      0,
      0,
      0,
      0,
      timeZone
    );

    const isoWeekKey = getIsoWeekKey(
      todayParts.year,
      todayParts.month,
      todayParts.day
    );
    const weekBounds = getIsoWeekBoundsUtc(
      todayParts.year,
      todayParts.month,
      todayParts.day,
      timeZone
    );
    const monthBounds = getMonthBoundsUtc(
      todayParts.year,
      todayParts.month,
      timeZone
    );
    const tomorrowBounds = getTomorrowBoundsUtc(
      todayParts.year,
      todayParts.month,
      todayParts.day,
      timeZone
    );

    const txRangeStart = new Date(
      Math.min(weekBounds.start.getTime(), monthBounds.start.getTime())
    );
    const txRangeEnd = new Date(
      Math.max(weekBounds.end.getTime(), monthBounds.end.getTime())
    );

    // Load newest exchange rates (against EUR)
    const latestRatesDoc = await ExchangeRate.findOne()
      .sort({ fetchedAt: -1 })
      .lean();
    const eurRates = extractEurRates(latestRatesDoc);

    // Select only safe user fields (never passwordHash or tokens)
    const userQuery = rawEmail ? { email: rawEmail } : {};
    const users = await User.find(userQuery)
      .select('_id email name preferredCurrency notifications')
      .lean();

    const emails = [];
    const logsToInsert = [];

    for (const user of users) {
      const recipientEmail = typeof user.email === 'string' ? user.email.trim() : '';
      if (!recipientEmail || !recipientEmail.includes('@')) {
        continue;
      }

      const userId = user._id;
      const displayName = user.name?.trim() || 'there';
      const greeting = `Hi ${displayName},`;

      const notif = {
        weeklyDigest: user.notifications?.weeklyDigest ?? true,
        billReminders: user.notifications?.billReminders ?? true,
        budgetAlerts: user.notifications?.budgetAlerts ?? true,
      };

      const shouldCheckWeekly =
        (!isForced || forceType === 'weekly') &&
        notif.weeklyDigest &&
        (isSunday || forceType === 'weekly');

      const shouldCheckBills =
        (!isForced || forceType === 'bill') && notif.billReminders;

      const shouldCheckBudget =
        (!isForced || forceType === 'budget') && notif.budgetAlerts;

      if (!shouldCheckWeekly && !shouldCheckBills && !shouldCheckBudget) {
        continue;
      }

      const needsFinancialData = shouldCheckWeekly || shouldCheckBudget;

      const [existingLogs, userBudgets, userTransactions, matchingReminders] =
        await Promise.all([
          isForced
            ? Promise.resolve([])
            : EmailLog.find({ userId }).select('type key').lean(),
          needsFinancialData
            ? Budget.find({
                userId,
                month: { $in: [null, monthBounds.monthKey] },
              }).lean()
            : Promise.resolve([]),
          needsFinancialData
            ? Transaction.find({
                userId,
                date: { $gte: txRangeStart, $lte: txRangeEnd },
              })
                .populate('categoryId', 'name')
                .lean()
            : Promise.resolve([]),
          shouldCheckBills
            ? forceType === 'bill'
              ? Reminder.find({ userId }).sort({ dueDate: 1 }).lean()
              : Reminder.find({
                  userId,
                  paid: false,
                  dueDate: {
                    $gte: tomorrowBounds.start,
                    $lte: tomorrowBounds.end,
                  },
                })
                  .sort({ dueDate: 1 })
                  .lean()
            : Promise.resolve([]),
        ]);

      const sentSet = new Set(
        existingLogs.map((log) => `${log.type}:${log.key}`)
      );

      // Effective monthly budget (YYYY-MM override takes precedence over default month: null)
      const overrideBudget = userBudgets.find(
        (b) => b.month === monthBounds.monthKey && b.amount > 0
      );
      const regularBudget = userBudgets.find((b) => b.month === null);
      const activeBudgetDoc = overrideBudget || regularBudget;

      // Format amounts in each user's chosen currency
      const userCurrency =
        user.preferredCurrency || activeBudgetDoc?.currency || 'PHP';

      // Evaluate budget percentage in the budget's own currency (matches HomeScreen.jsx)
      const budgetCurrency = activeBudgetDoc?.currency || userCurrency;
      const monthlyBudgetInBudgetCurrency = Number(activeBudgetDoc?.amount) || 0;
      const monthlyBudgetInUserCurrency = activeBudgetDoc
        ? convertUsingEurRates(
            monthlyBudgetInBudgetCurrency,
            budgetCurrency,
            userCurrency,
            eurRates
          )
        : 0;

      let monthSpentInBudgetCurrency = 0;
      let monthSpentInUserCurrency = 0;
      let weekSpent = 0;
      let weekIncome = 0;
      const weekCategoryTotals = {};

      for (const tx of userTransactions) {
        const txTime = new Date(tx.date).getTime();
        const amountInUserCurrency = convertUsingEurRates(
          tx.amount,
          tx.currency,
          userCurrency,
          eurRates
        );

        if (
          tx.type === 'expense' &&
          txTime >= monthBounds.start.getTime() &&
          txTime <= monthBounds.end.getTime()
        ) {
          monthSpentInUserCurrency += amountInUserCurrency;
          monthSpentInBudgetCurrency += convertUsingEurRates(
            tx.amount,
            tx.currency,
            budgetCurrency,
            eurRates
          );
        }

        if (
          txTime >= weekBounds.start.getTime() &&
          txTime <= weekBounds.end.getTime()
        ) {
          if (tx.type === 'expense') {
            weekSpent += amountInUserCurrency;
            const catName = tx.categoryId?.name || 'Other';
            weekCategoryTotals[catName] =
              (weekCategoryTotals[catName] || 0) + amountInUserCurrency;
          } else if (tx.type === 'income') {
            weekIncome += amountInUserCurrency;
          }
        }
      }

      // 1) WEEKLY SUMMARY (Sundays only, or forced)
      if (
        shouldCheckWeekly &&
        (forceType === 'weekly' || !sentSet.has(`weekly:${isoWeekKey}`))
      ) {
        const topCategories = Object.entries(weekCategoryTotals)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([catName, catAmount], index) => ({
            label: `${index + 1}. ${catName}`,
            value: formatEmailMoney(catAmount, userCurrency),
          }));

        let budgetRemainingText = 'No monthly budget set';
        if (monthlyBudgetInUserCurrency > 0) {
          if (monthSpentInUserCurrency > monthlyBudgetInUserCurrency) {
            const overBy = monthSpentInUserCurrency - monthlyBudgetInUserCurrency;
            budgetRemainingText = `Over by ${formatEmailMoney(overBy, userCurrency)}`;
          } else {
            const remaining = monthlyBudgetInUserCurrency - monthSpentInUserCurrency;
            budgetRemainingText = formatEmailMoney(remaining, userCurrency);
          }
        }

        const html = buildBudgetlyEmailHtml({
          heading: 'Your weekly summary',
          greeting,
          intro: 'Here is a quick look at your spending and budget for this week.',
          rows: [
            {
              label: 'Spent this week',
              value: formatEmailMoney(weekSpent, userCurrency),
              highlight: true,
            },
            {
              label: 'Income this week',
              value: formatEmailMoney(weekIncome, userCurrency),
            },
            {
              label: 'Budget remaining',
              value: budgetRemainingText,
            },
          ],
          listTitle: 'Top spending categories',
          listItems: topCategories,
          emptyListText: 'No expenses recorded this week.',
        });

        emails.push({
          type: 'weekly',
          to: recipientEmail,
          subject: 'Budgetly: Your weekly summary',
          html,
        });

        if (!isForced) {
          logsToInsert.push({
            userId,
            type: 'weekly',
            key: isoWeekKey,
            sentAt: now,
          });
        }
      }

      // 2) BILL REMINDERS (due tomorrow, one email per bill; or next bill when forced)
      if (shouldCheckBills && matchingReminders.length > 0) {
        let billsToSend = [];

        if (forceType === 'bill') {
          const unpaidDueTomorrow = matchingReminders.filter(
            (rem) =>
              !rem.paid &&
              getDateKeyInZone(rem.dueDate, timeZone) === tomorrowBounds.dateKey
          );
          if (unpaidDueTomorrow.length > 0) {
            billsToSend = unpaidDueTomorrow;
          } else {
            const unpaid = matchingReminders.filter((rem) => !rem.paid);
            const upcomingUnpaid = unpaid.find(
              (rem) => new Date(rem.dueDate).getTime() >= todayStartUtc.getTime()
            );
            const chosen =
              upcomingUnpaid ||
              unpaid[0] ||
              matchingReminders[matchingReminders.length - 1];
            if (chosen) {
              billsToSend = [chosen];
            }
          }
        } else {
          billsToSend = matchingReminders.filter((rem) => {
            const dueKey = getDateKeyInZone(rem.dueDate, timeZone);
            return !sentSet.has(`bill:${rem._id}:${dueKey}`);
          });
        }

        for (const rem of billsToSend) {
          const dueKey = getDateKeyInZone(rem.dueDate, timeZone);
          const dueDateLabel = formatReadableDate(rem.dueDate, timeZone);
          const billAmount = convertUsingEurRates(
            rem.amount,
            rem.currency,
            userCurrency,
            eurRates
          );
          const isDueTomorrow = dueKey === tomorrowBounds.dateKey;

          const subject = isDueTomorrow
            ? `Budgetly: ${rem.name} is due tomorrow`
            : `Budgetly: Bill reminder — ${rem.name}`;

          const intro = isDueTomorrow
            ? 'Just a quick heads-up that this bill is due tomorrow.'
            : `Here is a reminder for your bill scheduled for ${dueDateLabel}.`;

          const html = buildBudgetlyEmailHtml({
            heading: 'Bill reminder',
            greeting,
            intro,
            rows: [
              { label: 'Bill', value: rem.name },
              {
                label: 'Amount',
                value: formatEmailMoney(billAmount, userCurrency),
                highlight: true,
              },
              { label: 'Due date', value: dueDateLabel },
            ],
          });

          emails.push({
            type: 'bill',
            to: recipientEmail,
            subject,
            html,
          });

          if (!isForced) {
            logsToInsert.push({
              userId,
              type: 'bill',
              key: `${rem._id}:${dueKey}`,
              sentAt: now,
            });
          }
        }
      }

      // 3) BUDGET ALERTS (at 80% and again when over budget, once each per month)
      if (shouldCheckBudget) {
        const hasBudget = monthlyBudgetInBudgetCurrency > 0;
        const pctUsed = hasBudget
          ? (monthSpentInBudgetCurrency / monthlyBudgetInBudgetCurrency) * 100
          : 0;
        const pctRounded = Math.round(pctUsed);
        const budgetKey = monthBounds.monthKey;

        const remainingAmount = Math.max(
          0,
          monthlyBudgetInUserCurrency - monthSpentInUserCurrency
        );
        const overAmount = Math.max(
          0,
          monthSpentInUserCurrency - monthlyBudgetInUserCurrency
        );

        let logType = null;
        let subject = '';
        let intro = '';

        if (hasBudget && pctUsed >= 100) {
          if (forceType === 'budget' || !sentSet.has(`budget100:${budgetKey}`)) {
            logType = 'budget100';
            subject =
              overAmount > 0
                ? 'Budgetly: You have gone over your monthly budget'
                : 'Budgetly: You have reached your monthly budget';
            intro =
              overAmount > 0
                ? `You have spent ${pctRounded}% of your monthly budget, which is ${formatEmailMoney(overAmount, userCurrency)} over your limit.`
                : 'You have reached 100% of your monthly budget for this month.';
          }
        } else if (hasBudget && pctUsed >= 80) {
          if (
            forceType === 'budget' ||
            (!sentSet.has(`budget80:${budgetKey}`) &&
              !sentSet.has(`budget100:${budgetKey}`))
          ) {
            logType = 'budget80';
            subject = `Budgetly: You have used ${pctRounded}% of your monthly budget`;
            intro = `You have passed 80% of your monthly budget (${pctRounded}% used). Here is where things stand.`;
          }
        } else if (forceType === 'budget') {
          subject = hasBudget
            ? `Budgetly: Monthly budget update (${pctRounded}% used)`
            : 'Budgetly: Monthly budget update';
          intro = hasBudget
            ? `Here is a calm check-in on your monthly budget (${pctRounded}% used so far).`
            : 'Here is a calm check-in on your spending this month. You have not set a monthly budget yet.';
        }

        if (subject) {
          const remainingDisplay = !hasBudget
            ? '—'
            : overAmount > 0
            ? `${formatEmailMoney(0, userCurrency)} (over by ${formatEmailMoney(overAmount, userCurrency)})`
            : formatEmailMoney(remainingAmount, userCurrency);

          const html = buildBudgetlyEmailHtml({
            heading: 'Monthly budget update',
            greeting,
            intro,
            rows: [
              {
                label: 'Spent',
                value: formatEmailMoney(monthSpentInUserCurrency, userCurrency),
                highlight: true,
              },
              {
                label: 'Budget',
                value: hasBudget
                  ? formatEmailMoney(monthlyBudgetInUserCurrency, userCurrency)
                  : 'Not set',
              },
              {
                label: 'Remaining',
                value: remainingDisplay,
              },
            ],
          });

          emails.push({
            type: 'budget',
            to: recipientEmail,
            subject,
            html,
          });

          if (!isForced && logType) {
            logsToInsert.push({
              userId,
              type: logType,
              key: budgetKey,
              sentAt: now,
            });
          }
        }
      }
    }

    if (!dryRun && !isForced && logsToInsert.length > 0) {
      try {
        await EmailLog.insertMany(logsToInsert, { ordered: false });
      } catch (err) {
        if (err.code !== 11000) {
          throw err;
        }
      }
    }

    return res.json({ emails });
  } catch (err) {
    console.error('GET /internal/daily-emails error:', err.message);
    return res.status(500).json({ error: 'Failed to build daily emails.' });
  }
});

export default router;
