import React, { useMemo, useState } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { convertAmount, formatMoney } from '../data/currencies';
import {
  computeMonthlyCategoryTotals,
  groupTopFourCategories,
} from '../data/helpers';
import {
  CategoryIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ReportsIcon,
  WarningIcon,
} from '../components/Icons';
import './ReportsScreen.css';

export default function ReportsScreen({
  transactions,
  customCategories,
  monthlyBudget,
  thisMonthBudget,
  displayCurrency,
  eurRates,
  onOpenTransactions,
}) {
  const today = new Date();
  const currentMonthKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(
    2,
    '0'
  )}`;
  const [selectedDate, setSelectedDate] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), 1)
  );

  const selectedYear = selectedDate.getFullYear();
  const selectedMonth = selectedDate.getMonth();
  const selectedMonthKey = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}`;
  const monthLabel = selectedDate.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const handlePrevMonth = () => {
    setSelectedDate((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setSelectedDate((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1));
  };

  const { categoryTotals, legendItems, grandTotal } = useMemo(() => {
    const { list, total } = computeMonthlyCategoryTotals(
      transactions,
      selectedYear,
      selectedMonth,
      displayCurrency,
      customCategories,
      eurRates
    );
    return {
      categoryTotals: list,
      legendItems: groupTopFourCategories(list),
      grandTotal: total,
    };
  }, [transactions, selectedYear, selectedMonth, displayCurrency, customCategories, eurRates]);

  // Budget status for the viewed month (uses per-month override for current month if set)
  const budgetStatus = useMemo(() => {
    const activeBudget =
      selectedMonthKey === currentMonthKey &&
      thisMonthBudget &&
      thisMonthBudget.amount > 0
        ? thisMonthBudget
        : monthlyBudget;

    if (!activeBudget || !activeBudget.amount || activeBudget.amount <= 0) {
      return null;
    }

    const budgetCurrency = activeBudget.currency || 'PHP';
    const spentInBudgetCurrency = transactions.reduce((sum, tx) => {
      if (tx.type !== 'expense') return sum;
      const [y, m] = tx.date.split('-').map(Number);
      if (y === selectedYear && m - 1 === selectedMonth) {
        return sum + convertAmount(tx.amount, tx.currency, budgetCurrency, eurRates);
      }
      return sum;
    }, 0);

    const rawPct = (spentInBudgetCurrency / activeBudget.amount) * 100;
    let status = 'ok';
    if (rawPct >= 100) status = 'over';
    else if (rawPct >= 80) status = 'warn';

    let displayPct = Math.round(rawPct);
    if (status === 'warn' && displayPct >= 100) displayPct = 99;
    if (status === 'over' && displayPct < 100) displayPct = 100;

    const budgetInDisplay = convertAmount(
      activeBudget.amount,
      budgetCurrency,
      displayCurrency,
      eurRates
    );
    const spentInDisplay = convertAmount(
      spentInBudgetCurrency,
      budgetCurrency,
      displayCurrency,
      eurRates
    );
    const remaining = Math.max(0, budgetInDisplay - spentInDisplay);
    const overAmount = Math.max(0, spentInDisplay - budgetInDisplay);

    return {
      status,
      rawPct,
      displayPct,
      budgetInDisplay,
      spentInDisplay,
      remaining,
      overAmount,
    };
  }, [
    selectedMonthKey,
    currentMonthKey,
    thisMonthBudget,
    monthlyBudget,
    transactions,
    selectedYear,
    selectedMonth,
    displayCurrency,
    eurRates,
  ]);

  return (
    <div className="screen-container">
      {/* Month Selector */}
      <header className="reports-header">
        <h1 className="screen-title">Reports</h1>

        <div className="month-switcher" aria-label="Choose month">
          <button
            type="button"
            className="month-arrow-btn"
            onClick={handlePrevMonth}
            aria-label="Previous month"
          >
            <ChevronLeftIcon width={20} height={20} />
          </button>
          <span className="month-switcher-label">{monthLabel}</span>
          <button
            type="button"
            className="month-arrow-btn"
            onClick={handleNextMonth}
            aria-label="Next month"
          >
            <ChevronRightIcon width={20} height={20} />
          </button>
        </div>
      </header>

      {/* Compact Budget Status Summary (same 3 states as Home & Budget) */}
      {budgetStatus && (
        <section
          className={`card reports-budget-card is-${budgetStatus.status}`}
          aria-label="Monthly budget status"
        >
          <div className="reports-budget-top">
            <span className="reports-budget-title">
              {budgetStatus.status !== 'ok' && (
                <WarningIcon
                  width={17}
                  height={17}
                  className={`reports-budget-icon is-${budgetStatus.status}`}
                />
              )}
              <span>
                {budgetStatus.status === 'over'
                  ? `You're ${formatMoney(budgetStatus.overAmount, displayCurrency)} over your budget.`
                  : budgetStatus.status === 'warn'
                  ? `You've used ${budgetStatus.displayPct}% of your budget.`
                  : `${formatMoney(budgetStatus.remaining, displayCurrency, { wholeNumber: true })} left of your ${formatMoney(budgetStatus.budgetInDisplay, displayCurrency, { wholeNumber: true })} budget`}
              </span>
            </span>

            <span className={`status-pill status-${budgetStatus.status}`}>
              {budgetStatus.status !== 'ok' && (
                <WarningIcon
                  width={13}
                  height={13}
                  className={`status-pill-icon is-${budgetStatus.status}`}
                />
              )}
              <span>{budgetStatus.displayPct}% used</span>
            </span>
          </div>

          <div className="reports-budget-bar-row">
            <div
              className="reports-budget-track"
              role="progressbar"
              aria-valuenow={budgetStatus.displayPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Monthly budget progress"
            >
              <div
                className={`reports-budget-fill status-bg-${budgetStatus.status}`}
                style={{ width: `${Math.min(100, Math.max(0, budgetStatus.rawPct))}%` }}
              />
            </div>
            {budgetStatus.status === 'over' && (
              <span className="progress-over-icon" aria-label="Over budget">
                <WarningIcon width={16} height={16} />
              </span>
            )}
          </div>
        </section>
      )}

      {categoryTotals.length === 0 ? (
        <section className="card">
          <div className="empty-state">
            <span className="empty-state-icon">
              <ReportsIcon width={22} height={22} />
            </span>
            <p>No expenses recorded for {monthLabel}. Tap + to add one.</p>
          </div>
        </section>
      ) : (
        <>
          {/* Donut Chart + Simple Legend (top 4 + Other) */}
          <section className="card reports-chart-card" aria-label="Spending by category">
            <div className="donut-wrapper">
              <ResponsiveContainer width="100%" height={240}>
                <PieChart>
                  <Pie
                    data={categoryTotals}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={68}
                    outerRadius={102}
                    paddingAngle={2}
                    stroke="var(--color-surface)"
                    strokeWidth={2}
                    isAnimationActive={false}
                  >
                    {categoryTotals.map((entry) => (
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
                      fontSize: '0.875rem',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>

              <div className="donut-center" aria-hidden="true">
                <span className="donut-center-label">Total spent</span>
                <span className="donut-center-value">
                  {formatMoney(grandTotal, displayCurrency)}
                </span>
              </div>
            </div>

            <ul className="chart-legend" aria-label="Chart legend">
              {legendItems.map((item) => (
                <li key={item.id} className="legend-item">
                  <span
                    className="legend-dot"
                    style={{ backgroundColor: item.colorHex }}
                  />
                  <span className="legend-name">{item.name}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Simple List of Totals per Category (includes custom categories) */}
          <section className="card category-totals-card" aria-label="Category totals">
            <ul className="category-totals-list">
              {categoryTotals.map((item) => {
                const share =
                  grandTotal > 0 ? Math.round((item.value / grandTotal) * 100) : 0;
                return (
                  <li key={item.id} className="category-total-row">
                    <span
                      className="category-total-icon"
                      style={{ color: item.colorHex }}
                    >
                      <CategoryIcon icon={item.icon} size={20} />
                    </span>

                    <div className="category-total-info">
                      <span className="category-total-name">{item.name}</span>
                      <span className="category-total-share">{share}% of spending</span>
                    </div>

                    <span className="category-total-amount">
                      {formatMoney(item.value, displayCurrency)}
                    </span>
                  </li>
                );
              })}
            </ul>

            <div className="reports-view-all-row">
              <button
                type="button"
                className="btn-text-link"
                onClick={onOpenTransactions}
              >
                <span>View all entries</span>
                <ChevronRightIcon width={16} height={16} />
              </button>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
