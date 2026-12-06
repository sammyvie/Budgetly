import React, { useMemo, useState } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { CURRENCIES, convertAmount, formatMoney } from '../data/currencies';
import { resolveCategoryMeta } from '../data/categories';
import { formatShortMonthDay } from '../data/dates';
import {
  computeMonthlyCategoryTotals,
  groupTopCategories,
  getReminderDueInfo,
} from '../data/helpers';
import {
  AppIcon,
  BellIcon,
  CategoryIcon,
  ChevronRightIcon,
  EditIcon,
  PlusIcon,
  ReportsIcon,
  WarningIcon,
} from '../components/Icons';
import AddReminderModal from '../components/AddReminderModal';
import EditReminderModal from '../components/EditReminderModal';
import EditTransactionModal from '../components/EditTransactionModal';
import './HomeScreen.css';

export default function HomeScreen({
  transactions,
  customCategories,
  monthlyBudget,
  displayCurrency,
  eurRates,
  reminders,
  pinnedGoal,
  onChangeDisplayCurrency,
  onAddExpense,
  onUpdateTransaction,
  onDeleteTransaction,
  onMarkReminderPaid,
  onAddReminder,
  onUpdateReminder,
  onDeleteReminder,
  onOpenReminders,
  onOpenGoals,
  onOpenBudget,
  onOpenTransactions,
}) {
  const [isReminderModalOpen, setIsReminderModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);
  const [editingReminder, setEditingReminder] = useState(null);

  const today = new Date();
  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth();
  const monthLabel = today.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  // 1. Budget Summary Math
  // Thresholds are always evaluated in the active monthly budget's own currency
  // so 80% / 100% match the backend daily-emails calculation exactly.
  const {
    budgetInDisplay,
    spentInDisplay,
    remaining,
    overAmount,
    percentUsed,
    displayPercent,
    status,
    daysRemaining,
    perDay,
  } = useMemo(() => {
    const budgetCurrency = monthlyBudget.currency || 'PHP';
    const budgetInBudgetCurrency = Number(monthlyBudget.amount) || 0;

    const spentInBudgetCurrency = transactions.reduce((total, tx) => {
      if (tx.type !== 'expense') return total;
      const [y, m] = tx.date.split('-').map(Number);
      if (y === currentYear && m - 1 === currentMonth) {
        return total + convertAmount(tx.amount, tx.currency, budgetCurrency, eurRates);
      }
      return total;
    }, 0);

    const budgetConverted = convertAmount(
      budgetInBudgetCurrency,
      budgetCurrency,
      displayCurrency,
      eurRates
    );
    const spentConverted = convertAmount(
      spentInBudgetCurrency,
      budgetCurrency,
      displayCurrency,
      eurRates
    );

    const rem = budgetConverted - spentConverted;
    const over = Math.max(0, spentConverted - budgetConverted);
    const pct =
      budgetInBudgetCurrency > 0
        ? (spentInBudgetCurrency / budgetInBudgetCurrency) * 100
        : 0;

    let budgetStatus = 'ok';
    if (pct >= 100) {
      budgetStatus = 'over';
    } else if (pct >= 80) {
      budgetStatus = 'warn';
    }

    let roundedPct = Math.round(pct);
    if (budgetStatus === 'warn' && roundedPct >= 100) {
      roundedPct = 99;
    } else if (budgetStatus === 'over' && roundedPct < 100) {
      roundedPct = 100;
    }

    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    const remainingDays = Math.max(1, daysInMonth - today.getDate() + 1);
    const dailyAllowance = rem > 0 ? rem / remainingDays : 0;

    return {
      budgetInDisplay: budgetConverted,
      spentInDisplay: spentConverted,
      remaining: rem,
      overAmount: over,
      percentUsed: pct,
      displayPercent: roundedPct,
      status: budgetStatus,
      daysRemaining: remainingDays,
      perDay: dailyAllowance,
    };
  }, [transactions, monthlyBudget, displayCurrency, eurRates, currentYear, currentMonth]);

  // 2. "Where it went" Donut & Top 5 + Other Legend
  const { whereItWentSlices, whereItWentLegend, whereItWentTotal } = useMemo(() => {
    const { list, total } = computeMonthlyCategoryTotals(
      transactions,
      currentYear,
      currentMonth,
      displayCurrency,
      customCategories,
      eurRates
    );
    const grouped = groupTopCategories(list, 5);
    return {
      whereItWentSlices: grouped,
      whereItWentLegend: grouped,
      whereItWentTotal: total,
    };
  }, [transactions, currentYear, currentMonth, displayCurrency, customCategories, eurRates]);

  // 3. "Coming up" Next 3 Upcoming Reminders
  const upcomingReminders = useMemo(() => {
    return reminders
      .filter((r) => !r.paid)
      .slice()
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, 3);
  }, [reminders]);

  // 4. Recent 5 Entries
  const recentEntries = useMemo(() => {
    return transactions
      .filter((tx) => {
        const [y, m] = tx.date.split('-').map(Number);
        return y === currentYear && m - 1 === currentMonth;
      })
      .slice()
      .sort((a, b) => {
        if (b.date !== a.date) return b.date.localeCompare(a.date);
        return (b.createdAt ?? 0) - (a.createdAt ?? 0);
      })
      .slice(0, 5);
  }, [transactions, currentYear, currentMonth]);

  // 5. Pinned Goal Progress
  const pinnedGoalPercent = pinnedGoal
    ? Math.min(
        100,
        Math.round(
          ((Number(pinnedGoal.currentAmount) || 0) /
            Math.max(1, Number(pinnedGoal.targetAmount) || 1)) *
            100
        )
      )
    : 0;

  const progressWidth = Math.min(100, Math.max(0, percentUsed));

  return (
    <div className="screen-container is-wide">
      {/* Top Bar: Month Name + Small Currency Dropdown */}
      <header className="home-header">
        <h1 className="screen-title">{monthLabel}</h1>

        <label className="currency-picker" aria-label="Display currency">
          <span className="sr-only">Currency</span>
          <select
            className="currency-select"
            value={displayCurrency}
            onChange={(e) => onChangeDisplayCurrency(e.target.value)}
          >
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} ({c.symbol})
              </option>
            ))}
          </select>
        </label>
      </header>

      {/* Responsive Two-Column Desktop / Ordered Stack Mobile Grid */}
      <div className="home-layout">
        {/* LEFT COLUMN ON DESKTOP: Left to spend, Add expense, Slim Main goal, Recent */}
        <div className="home-col-left">
          {/* 1. Left to spend Card */}
          <section
            className="card budget-card home-order-budget"
            aria-label="Monthly budget summary"
          >
            {budgetInDisplay <= 0 ? (
              <div className="budget-empty-prompt">
                <p className="budget-empty-title">
                  Set your monthly budget to get started
                </p>
                <p className="budget-empty-sub">
                  Spent so far this month:{' '}
                  <strong>{formatMoney(spentInDisplay, displayCurrency)}</strong>
                </p>
                <button
                  type="button"
                  className="btn-primary budget-empty-cta"
                  onClick={onOpenBudget}
                >
                  Set monthly budget
                </button>
              </div>
            ) : (
              <>
                {status === 'warn' && (
                  <div className="budget-banner status-warn budget-banner-warn" role="status">
                    <span className="budget-banner-icon is-warn" aria-hidden="true">
                      <WarningIcon width={18} height={18} />
                    </span>
                    <span>
                      You&apos;ve used {displayPercent}% of your budget this month.
                    </span>
                  </div>
                )}
                {status === 'over' && (
                  <div className="budget-banner status-over budget-banner-over" role="alert">
                    <span className="budget-banner-icon is-over" aria-hidden="true">
                      <WarningIcon width={20} height={20} />
                    </span>
                    <span>You&apos;re over budget this month.</span>
                  </div>
                )}

                <div className="budget-card-top">
                  <span className="budget-label">
                    {status === 'over' ? 'Over budget' : 'Left to spend'}
                  </span>
                  <span className={`status-pill status-${status}`}>
                    {status !== 'ok' && (
                      <WarningIcon
                        width={13}
                        height={13}
                        className={`status-pill-icon is-${status}`}
                      />
                    )}
                    <span>{displayPercent}% used</span>
                  </span>
                </div>

                {/* Big Left to spend / Over budget figure (never negative) */}
                <div
                  className={`budget-hero-amount status-text-${status} ${
                    status === 'over' ? 'is-over' : ''
                  }`}
                >
                  {status === 'over'
                    ? `${formatMoney(overAmount, displayCurrency, { wholeNumber: true })} over budget`
                    : formatMoney(Math.max(0, remaining), displayCurrency, { wholeNumber: true })}
                </div>

                <div className="progress-row">
                  <div
                    className="progress-track"
                    role="progressbar"
                    aria-valuenow={displayPercent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="Budget spent progress"
                  >
                    <div
                      className={`progress-fill status-bg-${status}`}
                      style={{ width: `${progressWidth}%` }}
                    />
                  </div>
                  {status === 'over' && (
                    <span className="progress-over-icon" aria-label="Over budget">
                      <WarningIcon width={18} height={18} />
                    </span>
                  )}
                </div>

                <div className="budget-meta-row">
                  <div className="budget-meta-item">
                    <span className="budget-meta-label">Spent</span>
                    <span className="budget-meta-value">
                      {formatMoney(spentInDisplay, displayCurrency)}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="budget-meta-link"
                    onClick={onOpenBudget}
                    aria-label="Edit monthly budget"
                  >
                    <span className="budget-meta-label">Budget</span>
                    <span className="budget-meta-link-value">
                      {formatMoney(budgetInDisplay, displayCurrency)}
                      <ChevronRightIcon width={16} height={16} />
                    </span>
                  </button>
                </div>

                <p className="daily-line">
                  {status === 'over' ? (
                    <>
                      You&apos;re{' '}
                      <strong>{formatMoney(overAmount, displayCurrency)}</strong> over your
                      budget.
                    </>
                  ) : (
                    <>
                      About <strong>{formatMoney(perDay, displayCurrency)}</strong> per day for the
                      rest of the month ({daysRemaining} {daysRemaining === 1 ? 'day' : 'days'} left).
                    </>
                  )}
                </p>
              </>
            )}
          </section>

          {/* 2. Big "+ Add expense" Button */}
          <button
            type="button"
            className="home-add-btn home-order-add"
            onClick={onAddExpense}
          >
            <PlusIcon width={20} height={20} />
            <span>Add expense</span>
          </button>

          {/* 3. Slim "Main goal" Card */}
          {pinnedGoal && (
            <button
              type="button"
              className="card main-goal-card home-order-goal"
              onClick={onOpenGoals}
              aria-label={`Main goal: ${pinnedGoal.name}, ${pinnedGoalPercent}% complete`}
            >
              <div className="main-goal-top">
                <span className="main-goal-title-wrap">
                  <span className="main-goal-icon">
                    <AppIcon name={pinnedGoal.icon || 'savings'} size={17} />
                  </span>
                  <span className="main-goal-name">{pinnedGoal.name}</span>
                </span>
                <span className="main-goal-right">
                  <span className="main-goal-pct">{pinnedGoalPercent}%</span>
                  <ChevronRightIcon width={17} height={17} />
                </span>
              </div>
              <div className="main-goal-track">
                <div
                  className="main-goal-fill"
                  style={{ width: `${pinnedGoalPercent}%` }}
                />
              </div>
            </button>
          )}

          {/* 4. Recent List (clickable rows with pencil icon -> edit/delete modal) */}
          <section
            className="card recent-card home-order-recent"
            aria-label="Recent entries"
          >
            <div className="card-header-row">
              <h2 className="section-heading">Recent</h2>
              <button
                type="button"
                className="inline-link-btn"
                onClick={onOpenTransactions}
              >
                See all
              </button>
            </div>

            {recentEntries.length === 0 ? (
              <div className="empty-state">
                <span className="empty-state-icon">
                  <PlusIcon width={22} height={22} />
                </span>
                <p>No expenses yet. Tap + to add your first one.</p>
              </div>
            ) : (
              <ul className="recent-list">
                {recentEntries.map((entry) => {
                  const converted = convertAmount(
                    entry.amount,
                    entry.currency,
                    displayCurrency,
                    eurRates
                  );
                  const isIncome = entry.type === 'income';
                  const categoryMeta = resolveCategoryMeta(
                    entry.category,
                    entry.type,
                    customCategories
                  );
                  const showOriginal = entry.currency !== displayCurrency;

                  return (
                    <li key={entry.id} className="recent-item">
                      <button
                        type="button"
                        className="recent-row-btn"
                        onClick={() => setEditingEntry(entry)}
                        aria-label={`Edit ${entry.note?.trim() || entry.category}`}
                      >
                        <span
                          className="recent-icon"
                          style={{
                            color: isIncome
                              ? 'var(--color-positive)'
                              : categoryMeta.colorHex,
                          }}
                        >
                          <CategoryIcon icon={categoryMeta.icon} size={20} />
                        </span>

                        <div className="recent-info">
                          <span className="recent-name">
                            {entry.note?.trim() ? entry.note : entry.category}
                          </span>
                          <span className="recent-sub">
                            {entry.category} · {formatShortMonthDay(entry.date)}
                          </span>
                        </div>

                        <div className="recent-amount-col">
                          <span className={`recent-amount ${isIncome ? 'is-income' : ''}`}>
                            {isIncome
                              ? formatMoney(converted, displayCurrency, { signed: true })
                              : formatMoney(converted, displayCurrency)}
                          </span>
                          {showOriginal && (
                            <span className="recent-orig-currency">
                              {formatMoney(entry.amount, entry.currency)}
                            </span>
                          )}
                        </div>

                        <span className="recent-edit-icon" aria-hidden="true">
                          <EditIcon width={15} height={15} />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        {/* RIGHT COLUMN ON DESKTOP: ONLY "Where it went" and "Coming up" */}
        <div className="home-col-right">
          {/* 5. "Where it went" Donut Card */}
          <section
            className="card where-card home-order-where"
            aria-label="Where it went"
          >
            <div className="card-header-row">
              <h2 className="section-heading">Where it went</h2>
              <span className="card-caption">This month</span>
            </div>

            {whereItWentSlices.length === 0 ? (
              <div className="empty-state">
                <span className="empty-state-icon">
                  <ReportsIcon width={20} height={20} />
                </span>
                <p>No spending yet this month.</p>
              </div>
            ) : (
              <>
                <div className="home-donut-wrap">
                  <ResponsiveContainer width="100%" height={156}>
                    <PieChart>
                      <Pie
                        data={whereItWentSlices}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={47}
                        outerRadius={70}
                        paddingAngle={2}
                        stroke="var(--color-surface)"
                        strokeWidth={2}
                        isAnimationActive={false}
                      >
                        {whereItWentSlices.map((entry) => (
                          <Cell key={entry.id} fill={entry.colorHex} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(val) => formatMoney(val, displayCurrency)}
                        contentStyle={{
                          backgroundColor: 'var(--color-surface)',
                          border: '1px solid var(--color-border)',
                          borderRadius: '12px',
                          boxShadow: 'var(--shadow-md)',
                          fontSize: '0.85rem',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>

                  <div className="home-donut-center" aria-hidden="true">
                    <span className="home-donut-label">Spent</span>
                    <span className="home-donut-total">
                      {formatMoney(whereItWentTotal, displayCurrency)}
                    </span>
                  </div>
                </div>

                <ul className="where-legend">
                  {whereItWentLegend.map((item) => {
                    const pct =
                      whereItWentTotal > 0
                        ? Math.round((item.value / whereItWentTotal) * 100)
                        : 0;
                    return (
                      <li key={item.id} className="where-legend-row">
                        <span className="where-legend-left">
                          <span
                            className="where-legend-dot"
                            style={{ backgroundColor: item.colorHex }}
                          />
                          <span className="where-legend-name">{item.name}</span>
                        </span>
                        <span className="where-legend-right">
                          <span className="where-legend-amount">
                            {formatMoney(item.value, displayCurrency)}
                          </span>
                          <span className="where-legend-pct">{pct}%</span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </section>

          {/* 6. "Coming up" Reminders Card */}
          <section
            className="card coming-up-card home-order-coming"
            aria-label="Coming up"
          >
            <div className="card-header-row">
              <h2 className="section-heading">Coming up</h2>
              <button
                type="button"
                className="inline-link-btn"
                onClick={onOpenReminders}
              >
                See all
              </button>
            </div>

            {upcomingReminders.length === 0 ? (
              <div className="empty-state coming-empty">
                <span className="empty-state-icon">
                  <BellIcon width={20} height={20} />
                </span>
                <p>No upcoming bills. Add one so you never miss a payment.</p>
              </div>
            ) : (
              <ul className="reminder-list">
                {upcomingReminders.map((rem) => {
                  const dueInfo = getReminderDueInfo(rem.dueDate);
                  const converted = convertAmount(
                    rem.amount,
                    rem.currency,
                    displayCurrency,
                    eurRates
                  );

                  return (
                    <li key={rem.id} className="reminder-row">
                      <span className={`reminder-icon due-${dueInfo.status}`}>
                        <AppIcon name={rem.icon || 'bills'} size={18} />
                      </span>

                      <div className="reminder-info">
                        <div className="reminder-top-line">
                          <span className="reminder-name">{rem.name}</span>
                          <span className="reminder-amount">
                            {formatMoney(converted, displayCurrency)}
                          </span>
                        </div>

                        <div className="reminder-bottom-line">
                          <span className={`reminder-due due-text-${dueInfo.status}`}>
                            {dueInfo.label}
                          </span>
                          <div className="reminder-row-actions">
                            <button
                              type="button"
                              className="mark-paid-btn"
                              onClick={() => onMarkReminderPaid(rem.id)}
                            >
                              Mark as paid
                            </button>
                            <button
                              type="button"
                              className="reminder-edit-btn"
                              onClick={() => setEditingReminder(rem)}
                              aria-label={`Edit ${rem.name}`}
                            >
                              <EditIcon width={15} height={15} />
                            </button>
                          </div>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            <button
              type="button"
              className="add-reminder-link"
              onClick={() => setIsReminderModalOpen(true)}
            >
              <PlusIcon width={16} height={16} />
              <span>Add reminder</span>
            </button>
          </section>
        </div>
      </div>

      <AddReminderModal
        isOpen={isReminderModalOpen}
        onClose={() => setIsReminderModalOpen(false)}
        defaultCurrency={displayCurrency}
        onSave={onAddReminder}
      />

      <EditTransactionModal
        entry={editingEntry}
        customCategories={customCategories}
        onClose={() => setEditingEntry(null)}
        onSave={onUpdateTransaction}
        onDelete={onDeleteTransaction}
      />

      <EditReminderModal
        reminder={editingReminder}
        onClose={() => setEditingReminder(null)}
        onSave={onUpdateReminder}
        onDelete={onDeleteReminder}
      />
    </div>
  );
}
