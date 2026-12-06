import { convertAmount } from './currencies';
import { CHART_PALETTE, resolveCategoryMeta } from './categories';
import { formatDateISO, formatShortMonthDay } from './dates';

/**
 * Computes spending per category for a given year/month, including custom categories.
 */
export function computeMonthlyCategoryTotals(
  transactions,
  year,
  monthIndex,
  displayCurrency,
  customCategories,
  eurRates
) {
  const sums = {};
  for (const tx of transactions) {
    if (tx.type !== 'expense') continue;
    const [y, m] = tx.date.split('-').map(Number);
    if (y !== year || m - 1 !== monthIndex) continue;
    const converted = convertAmount(
      tx.amount,
      tx.currency,
      displayCurrency,
      eurRates
    );
    sums[tx.category] = (sums[tx.category] ?? 0) + converted;
  }

  const list = Object.entries(sums)
    .filter(([, value]) => value > 0)
    .sort(([, a], [, b]) => b - a)
    .map(([categoryId, value], idx) => {
      const meta = resolveCategoryMeta(categoryId, 'expense', customCategories);
      return {
        id: categoryId,
        name: meta.label,
        icon: meta.icon,
        colorHex: CHART_PALETTE[idx % CHART_PALETTE.length] || meta.colorHex,
        value,
      };
    });

  const total = list.reduce((sum, item) => sum + item.value, 0);
  return { list, total };
}

/**
 * Groups categories into the top N named categories + "Other" for calm legends.
 */
export function groupTopCategories(list, topCount = 5) {
  const named = list.filter((item) => item.id !== 'Other');
  const existingOther = list.find((item) => item.id === 'Other');

  if (named.length <= topCount) {
    return existingOther ? [...named, existingOther] : named;
  }

  const topItems = named.slice(0, topCount);
  const rest = named.slice(topCount);

  const otherValue =
    rest.reduce((sum, item) => sum + item.value, 0) + (existingOther?.value ?? 0);

  if (otherValue <= 0) return topItems;

  return [
    ...topItems,
    {
      id: 'Other',
      name: 'Other',
      icon: 'other',
      colorHex: '#8c8580',
      value: otherValue,
    },
  ];
}

export function groupTopFourCategories(list) {
  return groupTopCategories(list, 4);
}

/**
 * Computes reminder due status and plain-English label:
 *   - overdue (< 0 days): status = 'over'
 *   - due within 3 days (0..3 days): status = 'warn'
 *   - otherwise: status = 'normal'
 */
export function getReminderDueInfo(dueDateISO) {
  const today = new Date();
  const todayMid = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const [y, m, d] = dueDateISO.split('-').map(Number);
  const dueMid = new Date(y, m - 1, d);

  const diffDays = Math.round((dueMid - todayMid) / (1000 * 60 * 60 * 24));
  const shortDate = formatShortMonthDay(dueDateISO);

  if (diffDays < 0) {
    const overdueDays = Math.abs(diffDays);
    return {
      diffDays,
      status: 'over',
      label: `Overdue · ${shortDate} (${overdueDays} ${overdueDays === 1 ? 'day' : 'days'} ago)`,
    };
  }
  if (diffDays === 0) {
    return {
      diffDays,
      status: 'warn',
      label: `Due ${shortDate} (today)`,
    };
  }
  if (diffDays === 1) {
    return {
      diffDays,
      status: 'warn',
      label: `Due ${shortDate} (tomorrow)`,
    };
  }
  if (diffDays <= 3) {
    return {
      diffDays,
      status: 'warn',
      label: `Due ${shortDate} (in ${diffDays} days)`,
    };
  }
  return {
    diffDays,
    status: 'normal',
    label: `Due ${shortDate} (in ${diffDays} days)`,
  };
}

/**
 * Calculates the next due date for repeating reminders.
 */
export function getNextReminderDueDate(dueDateISO, repeat) {
  const [y, m, d] = dueDateISO.split('-').map(Number);
  if (repeat === 'monthly') {
    const nextMonthDate = new Date(y, m, 1); // m is already next month (0-indexed)
    const daysInNext = new Date(
      nextMonthDate.getFullYear(),
      nextMonthDate.getMonth() + 1,
      0
    ).getDate();
    return formatDateISO(
      nextMonthDate.getFullYear(),
      nextMonthDate.getMonth(),
      Math.min(d, daysInNext)
    );
  }
  if (repeat === 'weekly') {
    const nextWeek = new Date(y, m - 1, d + 7);
    return formatDateISO(
      nextWeek.getFullYear(),
      nextWeek.getMonth(),
      nextWeek.getDate()
    );
  }
  return null;
}

/**
 * Estimates a goal's finish date from remaining balance and monthly contribution.
 * For pay-off goals with an optional interest rate, calculates amortized months
 * and marks the result as approximate.
 */
export function estimateGoalFinish(goal) {
  const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
  if (remaining <= 0) {
    return { text: 'Goal reached!', isDone: true };
  }

  const monthly = Number(goal.monthlyAmount) || 0;
  if (monthly <= 0) {
    return { text: 'Set a monthly amount to see an estimated finish date.', isDone: false };
  }

  const rateNum = parseFloat(goal.interestRate);
  const termNum = parseFloat(goal.loanTermYears);
  const hasLoanDetails =
    goal.type === 'payoff' &&
    ((!Number.isNaN(rateNum) && rateNum > 0) || (!Number.isNaN(termNum) && termNum > 0));

  let monthsNeeded = Math.ceil(remaining / monthly);

  if (goal.type === 'payoff' && !Number.isNaN(rateNum) && rateNum > 0) {
    const monthlyRate = rateNum / 100 / 12;
    if (monthly <= remaining * monthlyRate) {
      return {
        text: 'Monthly payment is below monthly interest (approximate).',
        isDone: false,
      };
    }
    const n =
      -Math.log(1 - (remaining * monthlyRate) / monthly) / Math.log(1 + monthlyRate);
    monthsNeeded = Math.ceil(n);
  }

  const safeMonths = Math.min(monthsNeeded, 600); // cap at 50 years
  const today = new Date();
  const finishDate = new Date(today.getFullYear(), today.getMonth() + safeMonths, 1);
  const finishLabel = finishDate.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  return {
    text: hasLoanDetails
      ? `At this pace, done by ${finishLabel} (approximate)`
      : `At this pace, done by ${finishLabel}`,
    isDone: false,
  };
}
