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
  convertUsingEurRates,
  escapeHtml,
  extractEurRates,
  formatEmailMoney,
  getIsoWeekBoundsUtc,
  getIsoWeekKey,
  getMonthBoundsUtc,
  getTomorrowBoundsUtc,
  getZonedDateParts,
} from '../utils/emailHelpers.js';

const router = express.Router();

/**
 * GET /internal/daily-emails
 * Protected by header x-api-key === INTERNAL_API_KEY.
 * Query params:
 *   - dryRun=true: do not write to EmailLog
 *   - force=weekly: include weekly summary regardless of day (ONLY works with dryRun=true)
 */
router.get('/daily-emails', requireInternalApiKey, async (req, res) => {
  try {
    const dryRun = req.query.dryRun === 'true';
    const forceWeekly = dryRun && req.query.force === 'weekly';
    const timeZone = process.env.DEFAULT_TIMEZONE || 'Asia/Manila';

    const now = new Date();
    const todayParts = getZonedDateParts(now, timeZone);
    const isSunday = todayParts.weekday === 0;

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
    const users = await User.find({})
      .select('_id email name preferredCurrency notifications')
      .lean();

    const emails = [];
    const logsToInsert = [];

    for (const user of users) {
      const userId = user._id;
      const notif = {
        weeklyDigest: user.notifications?.weeklyDigest ?? true,
        billReminders: user.notifications?.billReminders ?? true,
        budgetAlerts: user.notifications?.budgetAlerts ?? true,
      };

      if (!notif.weeklyDigest && !notif.billReminders && !notif.budgetAlerts) {
        continue;
      }

      const [existingLogs, userBudgets, userTransactions, dueTomorrowReminders] =
        await Promise.all([
          EmailLog.find({ userId }).select('type key').lean(),
          Budget.find({
            userId,
            month: { $in: [null, monthBounds.monthKey] },
          }).lean(),
          Transaction.find({
            userId,
            date: { $gte: txRangeStart, $lte: txRangeEnd },
          })
            .populate('categoryId', 'name')
            .lean(),
          notif.billReminders
            ? Reminder.find({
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

      // Effective monthly budget (override for YYYY-MM takes precedence over default month: null)
      const overrideBudget = userBudgets.find(
        (b) => b.month === monthBounds.monthKey && b.amount > 0
      );
      const regularBudget = userBudgets.find((b) => b.month === null);
      const activeBudgetDoc = overrideBudget || regularBudget;

      // Amounts are in the user's budget currency
      const budgetCurrency =
        activeBudgetDoc?.currency || user.preferredCurrency || 'PHP';

      const monthlyBudgetAmount = activeBudgetDoc
        ? convertUsingEurRates(
            activeBudgetDoc.amount,
            activeBudgetDoc.currency,
            budgetCurrency,
            eurRates
          )
        : 0;

      // Compute week and month totals strictly for this user
      let monthSpent = 0;
      let weekSpent = 0;
      let weekIncome = 0;
      const weekCategoryTotals = {};

      for (const tx of userTransactions) {
        const txTime = new Date(tx.date).getTime();
        const converted = convertUsingEurRates(
          tx.amount,
          tx.currency,
          budgetCurrency,
          eurRates
        );

        if (
          tx.type === 'expense' &&
          txTime >= monthBounds.start.getTime() &&
          txTime <= monthBounds.end.getTime()
        ) {
          monthSpent += converted;
        }

        if (
          txTime >= weekBounds.start.getTime() &&
          txTime <= weekBounds.end.getTime()
        ) {
          if (tx.type === 'expense') {
            weekSpent += converted;
            const catName = tx.categoryId?.name || 'Other';
            weekCategoryTotals[catName] =
              (weekCategoryTotals[catName] || 0) + converted;
          } else if (tx.type === 'income') {
            weekIncome += converted;
          }
        }
      }

      let topCategory = null;
      let topCategoryAmount = 0;
      for (const [catName, catAmount] of Object.entries(weekCategoryTotals)) {
        if (catAmount > topCategoryAmount) {
          topCategory = catName;
          topCategoryAmount = catAmount;
        }
      }

      const sections = [];
      const userLogs = [];
      const triggered = {
        budget100: false,
        bill: false,
        budget80: false,
        weekly: false,
        billCount: 0,
        firstBillName: '',
      };

      // (c) Budget section
      if (notif.budgetAlerts && monthlyBudgetAmount > 0) {
        const pctUsed = (monthSpent / monthlyBudgetAmount) * 100;
        const pctRounded = Math.round(pctUsed);
        const budgetKey = monthBounds.monthKey;

        if (pctUsed >= 100) {
          if (!sentSet.has(`budget100:${budgetKey}`)) {
            const overBy = monthSpent - monthlyBudgetAmount;
            sections.push(
              `<p><strong>Over budget this month</strong><br>` +
                `You have spent <strong>${escapeHtml(
                  formatEmailMoney(monthSpent, budgetCurrency)
                )}</strong> out of your ${escapeHtml(
                  formatEmailMoney(monthlyBudgetAmount, budgetCurrency)
                )} budget (${pctRounded}% used` +
                (overBy > 0
                  ? `, over by ${escapeHtml(
                      formatEmailMoney(overBy, budgetCurrency)
                    )}`
                  : '') +
                `).</p>`
            );
            userLogs.push({
              userId,
              type: 'budget100',
              key: budgetKey,
              sentAt: now,
            });
            triggered.budget100 = true;
          }
        } else if (pctUsed >= 80) {
          if (!sentSet.has(`budget80:${budgetKey}`)) {
            const left = Math.max(0, monthlyBudgetAmount - monthSpent);
            sections.push(
              `<p><strong>${pctRounded}% of your budget used</strong><br>` +
                `You have spent <strong>${escapeHtml(
                  formatEmailMoney(monthSpent, budgetCurrency)
                )}</strong> of your ${escapeHtml(
                  formatEmailMoney(monthlyBudgetAmount, budgetCurrency)
                )} budget, with ${escapeHtml(
                  formatEmailMoney(left, budgetCurrency)
                )} left to spend this month.</p>`
            );
            userLogs.push({
              userId,
              type: 'budget80',
              key: budgetKey,
              sentAt: now,
            });
            triggered.budget80 = true;
          }
        }
      }

      // (b) Bills due tomorrow
      if (notif.billReminders && dueTomorrowReminders.length > 0) {
        const unsentBills = dueTomorrowReminders.filter((rem) => {
          const billKey = `${rem._id}:${tomorrowBounds.dateKey}`;
          return !sentSet.has(`bill:${billKey}`);
        });

        if (unsentBills.length > 0) {
          const billLines = unsentBills.map((rem) => {
            const converted = convertUsingEurRates(
              rem.amount,
              rem.currency,
              budgetCurrency,
              eurRates
            );
            return `${escapeHtml(rem.name)} — <strong>${escapeHtml(
              formatEmailMoney(converted, budgetCurrency)
            )}</strong>`;
          });

          sections.push(
            `<p><strong>${
              unsentBills.length === 1
                ? 'Bill due tomorrow'
                : 'Bills due tomorrow'
            }</strong><br>${billLines.join('<br>')}</p>`
          );

          for (const rem of unsentBills) {
            userLogs.push({
              userId,
              type: 'bill',
              key: `${rem._id}:${tomorrowBounds.dateKey}`,
              sentAt: now,
            });
          }

          triggered.bill = true;
          triggered.billCount = unsentBills.length;
          triggered.firstBillName = unsentBills[0].name;
        }
      }

      // (a) Weekly summary
      if (
        notif.weeklyDigest &&
        (isSunday || forceWeekly) &&
        !sentSet.has(`weekly:${isoWeekKey}`)
      ) {
        const budgetLeftLine =
          monthlyBudgetAmount <= 0
            ? 'No monthly budget set yet'
            : monthSpent > monthlyBudgetAmount
            ? `Over budget by ${escapeHtml(
                formatEmailMoney(
                  monthSpent - monthlyBudgetAmount,
                  budgetCurrency
                )
              )}`
            : `${escapeHtml(
                formatEmailMoney(
                  monthlyBudgetAmount - monthSpent,
                  budgetCurrency
                )
              )} left`;

        const topCategoryLine = topCategory
          ? `${escapeHtml(topCategory)} (${escapeHtml(
              formatEmailMoney(topCategoryAmount, budgetCurrency)
            )})`
          : 'No expenses recorded this week';

        sections.push(
          `<p><strong>Your weekly summary</strong><br>` +
            `Spent this week: <strong>${escapeHtml(
              formatEmailMoney(weekSpent, budgetCurrency)
            )}</strong><br>` +
            `Income this week: <strong>${escapeHtml(
              formatEmailMoney(weekIncome, budgetCurrency)
            )}</strong><br>` +
            `Budget left this month: <strong>${budgetLeftLine}</strong><br>` +
            `Top spending category: <strong>${topCategoryLine}</strong></p>`
        );

        userLogs.push({
          userId,
          type: 'weekly',
          key: isoWeekKey,
          sentAt: now,
        });
        triggered.weekly = true;
      }

      if (sections.length === 0) {
        continue;
      }

      // Subject picks the most urgent item:
      // over budget > bill due > 80% used > weekly summary
      let subject = 'Budgetly: Your weekly summary';
      if (triggered.budget100) {
        subject = "Budgetly: You're over budget this month";
      } else if (triggered.bill) {
        subject =
          triggered.billCount === 1
            ? `Budgetly: ${triggered.firstBillName} is due tomorrow`
            : `Budgetly: ${triggered.billCount} bills due tomorrow`;
      } else if (triggered.budget80) {
        subject = "Budgetly: You've used 80% of your budget";
      }

      const displayName = user.name?.trim() || 'there';
      const body =
        `<p>Hi ${escapeHtml(displayName)},</p>` +
        sections.join('') +
        `<p>Automatic message from Budgetly.</p>`;

      emails.push({
        to: user.email,
        name: user.name || '',
        subject,
        body,
      });

      logsToInsert.push(...userLogs);
    }

    if (!dryRun && logsToInsert.length > 0) {
      try {
        await EmailLog.insertMany(logsToInsert, { ordered: false });
      } catch (err) {
        if (err.code !== 11000) {
          throw err;
        }
      }
    }

    return res.json({
      count: emails.length,
      emails,
    });
  } catch (err) {
    console.error('GET /internal/daily-emails error:', err.message);
    return res.status(500).json({ error: 'Failed to build daily emails.' });
  }
});

export default router;
