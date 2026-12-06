import React, { useMemo, useState } from 'react';
import { CURRENCY_MAP, convertAmount, formatMoney } from '../data/currencies';
import { resolveCategoryMeta } from '../data/categories';
import { formatShortMonthDay } from '../data/dates';
import { CategoryIcon, IncomeIcon } from '../components/Icons';
import './IncomeScreen.css';

const SCHEDULE_OPTIONS = [
  { id: 'hourly', label: 'Hourly', payLabel: 'Hourly rate' },
  { id: 'weekly', label: 'Weekly', payLabel: 'Weekly pay', multiplier: 52, hint: '× 52 weeks' },
  { id: 'biweekly', label: 'Every 2 weeks', payLabel: 'Pay per period', multiplier: 26, hint: '× 26 pay periods' },
  { id: 'semimonthly', label: 'Twice a month', payLabel: 'Pay per period', multiplier: 24, hint: '× 24 pay periods' },
  { id: 'monthly', label: 'Monthly', payLabel: 'Monthly pay', multiplier: 12, hint: '× 12 months' },
];

export default function IncomeScreen({
  transactions,
  customCategories,
  homeCurrency,
  displayCurrency,
  eurRates,
}) {
  const [schedule, setSchedule] = useState('monthly');
  const [payAmount, setPayAmount] = useState('');
  const [hoursPerWeek, setHoursPerWeek] = useState('40');
  const [weeksPerYear, setWeeksPerYear] = useState('52');
  const [extraPay, setExtraPay] = useState('');

  const homeCurrencyMeta = CURRENCY_MAP[homeCurrency] ?? CURRENCY_MAP.PHP;
  const activeSchedule =
    SCHEDULE_OPTIONS.find((s) => s.id === schedule) ?? SCHEDULE_OPTIONS[4];

  const estimatedYearlyGross = useMemo(() => {
    const pay = parseFloat(payAmount);
    const extra = parseFloat(extraPay);
    const validExtra = !Number.isNaN(extra) && extra > 0 ? extra : 0;

    if (Number.isNaN(pay) || pay <= 0) {
      return validExtra;
    }

    if (schedule === 'hourly') {
      const hours = parseFloat(hoursPerWeek);
      const weeks = parseFloat(weeksPerYear);
      const validHours = !Number.isNaN(hours) && hours > 0 ? hours : 0;
      const validWeeks = !Number.isNaN(weeks) && weeks > 0 ? weeks : 0;
      return pay * validHours * validWeeks + validExtra;
    }

    return pay * (activeSchedule.multiplier ?? 12) + validExtra;
  }, [schedule, payAmount, hoursPerWeek, weeksPerYear, extraPay, activeSchedule]);

  // This month's income entries and total
  const today = new Date();
  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth();

  const { monthlyIncomeTotal, recentIncome } = useMemo(() => {
    const monthIncomes = transactions
      .filter((tx) => {
        if (tx.type !== 'income') return false;
        const [y, m] = tx.date.split('-').map(Number);
        return y === currentYear && m - 1 === currentMonth;
      })
      .slice()
      .sort((a, b) => {
        if (b.date !== a.date) return b.date.localeCompare(a.date);
        return (b.createdAt ?? 0) - (a.createdAt ?? 0);
      });

    const total = monthIncomes.reduce(
      (sum, tx) => sum + convertAmount(tx.amount, tx.currency, displayCurrency, eurRates),
      0
    );

    return {
      monthlyIncomeTotal: total,
      recentIncome: monthIncomes.slice(0, 5),
    };
  }, [transactions, currentYear, currentMonth, displayCurrency, eurRates]);

  return (
    <div className="screen-container">
      <h1 className="screen-title">Income</h1>

      {/* Yearly Income Estimator Card */}
      <section className="card income-card" aria-label="Yearly income estimator">
        <h2 className="section-heading">Yearly income estimator</h2>

        <div className="income-form-grid">
          <div className="field-group">
            <label htmlFor="income-schedule" className="field-label">
              Pay schedule
            </label>
            <select
              id="income-schedule"
              className="select-control"
              value={schedule}
              onChange={(e) => setSchedule(e.target.value)}
            >
              {SCHEDULE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="field-group">
            <label htmlFor="income-pay" className="field-label">
              {activeSchedule.payLabel} ({homeCurrencyMeta.symbol})
              {activeSchedule.hint && (
                <span className="income-field-hint"> {activeSchedule.hint}</span>
              )}
            </label>
            <input
              id="income-pay"
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              className="input-control"
              placeholder="0"
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
            />
          </div>
        </div>

        {/* Hourly-specific fields */}
        {schedule === 'hourly' && (
          <div className="income-form-grid">
            <div className="field-group">
              <label htmlFor="income-hours" className="field-label">
                Hours per week
              </label>
              <input
                id="income-hours"
                type="number"
                inputMode="decimal"
                min="0"
                step="1"
                className="input-control"
                value={hoursPerWeek}
                onChange={(e) => setHoursPerWeek(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label htmlFor="income-weeks" className="field-label">
                Weeks per year
              </label>
              <input
                id="income-weeks"
                type="number"
                inputMode="numeric"
                min="1"
                step="1"
                className="input-control"
                value={weeksPerYear}
                onChange={(e) => setWeeksPerYear(e.target.value)}
              />
            </div>
          </div>
        )}

        {/* Optional Extra Pay Per Year */}
        <div className="field-group">
          <label htmlFor="income-extra" className="field-label">
            Extra pay per year <span className="optional-tag">(like a 13th month or bonus)</span>
          </label>
          <input
            id="income-extra"
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            className="input-control"
            placeholder={`Optional (${homeCurrencyMeta.symbol}0)`}
            value={extraPay}
            onChange={(e) => setExtraPay(e.target.value)}
          />
        </div>

        {/* Result Box */}
        <div className="income-result-box">
          <div className="income-result-row">
            <span className="income-result-label">Estimated yearly (gross) income</span>
            <span className="income-result-value">
              {formatMoney(estimatedYearlyGross, homeCurrency)}
            </span>
          </div>
          <p className="income-result-note">
            Estimate only. It doesn&apos;t include tax or deductions.
          </p>
        </div>
      </section>

      {/* This Month's Income Card */}
      <section className="card income-card" aria-label="Income this month">
        <div className="income-month-header">
          <div>
            <h2 className="section-heading">This month</h2>
            {recentIncome.length > 0 && (
              <span className="income-month-sub">
                Last {recentIncome.length}{' '}
                {recentIncome.length === 1 ? 'entry' : 'entries'}
              </span>
            )}
          </div>
          <span className="income-month-total">
            {formatMoney(monthlyIncomeTotal, displayCurrency)}
          </span>
        </div>

        {recentIncome.length === 0 ? (
          <div className="empty-state">
            <span className="empty-state-icon">
              <IncomeIcon width={22} height={22} />
            </span>
            <p>No income recorded yet. Add one from the Add screen.</p>
          </div>
        ) : (
          <ul className="income-list">
            {recentIncome.map((entry) => {
              const converted = convertAmount(
                entry.amount,
                entry.currency,
                displayCurrency,
                eurRates
              );
              const meta = resolveCategoryMeta(
                entry.category,
                'income',
                customCategories
              );
              const showOriginal = entry.currency !== displayCurrency;

              return (
                <li key={entry.id} className="income-row">
                  <span
                    className="income-row-icon"
                    style={{ color: meta.colorHex || 'var(--color-primary)' }}
                  >
                    <CategoryIcon icon={meta.icon} size={20} />
                  </span>

                  <div className="income-row-info">
                    <span className="income-row-name">
                      {entry.note?.trim() ? entry.note : entry.category}
                    </span>
                    <span className="income-row-sub">
                      {entry.category} · {formatShortMonthDay(entry.date)}
                    </span>
                  </div>

                  <div className="income-row-amount-col">
                    <span className="income-row-amount">
                      {formatMoney(converted, displayCurrency, { signed: true })}
                    </span>
                    {showOriginal && (
                      <span className="income-row-orig">
                        {formatMoney(entry.amount, entry.currency)}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
