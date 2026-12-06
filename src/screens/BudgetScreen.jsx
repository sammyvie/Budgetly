import React, { useEffect, useMemo, useState } from 'react';
import { CURRENCIES, CURRENCY_MAP, convertAmount, formatMoney } from '../data/currencies';
import { ChevronRightIcon, WarningIcon } from '../components/Icons';
import './BudgetScreen.css';

/**
 * Formats a numeric string with thousands separators (e.g. "20000" -> "20,000")
 * while preserving an optional decimal point while typing.
 */
function formatWithCommas(raw) {
  if (raw === '' || raw === null || raw === undefined) return '';
  const cleaned = String(raw).replace(/[^0-9.]/g, '');
  if (!cleaned) return '';

  const parts = cleaned.split('.');
  const intPart = parts[0].replace(/^0+(?=\d)/, '');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

  if (parts.length > 1) {
    return `${formattedInt || '0'}.${parts[1].slice(0, 2)}`;
  }
  return formattedInt;
}

function parseFormattedNumber(str) {
  if (!str) return 0;
  const num = parseFloat(String(str).replace(/,/g, ''));
  return Number.isNaN(num) || num < 0 ? 0 : num;
}

function formatCrossRate(value, currencyCode) {
  const symbol = CURRENCY_MAP[currencyCode]?.symbol ?? '₱';
  const isWhole = Math.abs(value - Math.round(value)) < 0.0001;
  let decimals = 2;
  if (isWhole) decimals = 0;
  else if (value > 0 && value < 0.1) decimals = 3;

  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(isWhole ? Math.round(value) : value);

  return `${symbol}${formatted}`;
}

function getRatesStatusInfo(ratesUpdatedAt, ratesStale = false) {
  if (!ratesUpdatedAt) {
    return { isStale: Boolean(ratesStale), text: 'Updating...' };
  }

  const now = new Date();
  const updated = new Date(ratesUpdatedAt);
  if (Number.isNaN(updated.getTime())) {
    return { isStale: Boolean(ratesStale), text: 'Updated today' };
  }

  const diffDays = (now.getTime() - updated.getTime()) / (1000 * 60 * 60 * 24);
  const isStale = Boolean(ratesStale) || diffDays > 2;

  const isSameDay =
    now.getFullYear() === updated.getFullYear() &&
    now.getMonth() === updated.getMonth() &&
    now.getDate() === updated.getDate();

  const timeText = updated.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
  const dateText = updated.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });

  if (isSameDay) {
    return { isStale, text: `Updated today, ${timeText}` };
  }

  if (diffDays > 2) {
    return { isStale: true, text: `Updated ${dateText}` };
  }

  return { isStale, text: `Updated ${dateText}, ${timeText}` };
}

export default function BudgetScreen({
  monthlyBudget,
  thisMonthBudget,
  transactions,
  eurRates,
  ratesUpdatedAt,
  ratesStale,
  onSaveBudget,
  onOpenHome,
}) {
  // Draft state for Monthly Budget card (commits on Save)
  const [amountInput, setAmountInput] = useState(() =>
    monthlyBudget.amount > 0 ? formatWithCommas(monthlyBudget.amount) : ''
  );
  const [draftCurrency, setDraftCurrency] = useState(monthlyBudget.currency);

  // Pending currency-change confirmation
  const [pendingCurrency, setPendingCurrency] = useState(null);

  // "Change for this month only" disclosure & draft field
  const [showThisMonthField, setShowThisMonthField] = useState(
    () => Boolean(thisMonthBudget && thisMonthBudget.amount > 0)
  );
  const [thisMonthInput, setThisMonthInput] = useState(() =>
    thisMonthBudget && thisMonthBudget.amount > 0
      ? formatWithCommas(thisMonthBudget.amount)
      : ''
  );

  // Quick convert card state
  const [convertInput, setConvertInput] = useState('');
  const [convertFromCurrency, setConvertFromCurrency] = useState(monthlyBudget.currency);

  // Sync if saved props change externally
  useEffect(() => {
    setAmountInput(monthlyBudget.amount > 0 ? formatWithCommas(monthlyBudget.amount) : '');
    setDraftCurrency(monthlyBudget.currency);
    setPendingCurrency(null);
  }, [monthlyBudget.amount, monthlyBudget.currency]);

  useEffect(() => {
    const hasOverride = Boolean(thisMonthBudget && thisMonthBudget.amount > 0);
    setThisMonthInput(hasOverride ? formatWithCommas(thisMonthBudget.amount) : '');
    if (hasOverride) setShowThisMonthField(true);
  }, [thisMonthBudget]);

  const parsedDraftAmount = parseFormattedNumber(amountInput);
  const parsedThisMonthAmount = showThisMonthField
    ? parseFormattedNumber(thisMonthInput)
    : 0;
  const savedThisMonthAmount =
    thisMonthBudget && thisMonthBudget.amount > 0 ? thisMonthBudget.amount : 0;

  const hasChanges =
    parsedDraftAmount !== monthlyBudget.amount ||
    draftCurrency !== monthlyBudget.currency ||
    parsedThisMonthAmount !== savedThisMonthAmount;

  const draftCurrencyMeta = CURRENCY_MAP[draftCurrency] ?? CURRENCY_MAP.PHP;
  const otherCurrenciesForRates = CURRENCIES.filter((c) => c.code !== draftCurrency);

  // Pending currency conversion preview
  const pendingPreviewAmount = useMemo(() => {
    if (!pendingCurrency) return 0;
    return Math.round(
      convertAmount(parsedDraftAmount, draftCurrency, pendingCurrency, eurRates)
    );
  }, [pendingCurrency, parsedDraftAmount, draftCurrency, eurRates]);

  const handleCurrencySelectChange = (nextCode) => {
    if (nextCode === draftCurrency) {
      setPendingCurrency(null);
      return;
    }
    if (parsedDraftAmount > 0) {
      setPendingCurrency(nextCode);
    } else {
      setDraftCurrency(nextCode);
      setPendingCurrency(null);
    }
  };

  const handleKeepNumber = () => {
    if (!pendingCurrency) return;
    setDraftCurrency(pendingCurrency);
    setPendingCurrency(null);
  };

  const handleConvertNumber = () => {
    if (!pendingCurrency) return;
    const convertedMain = Math.round(
      convertAmount(parsedDraftAmount, draftCurrency, pendingCurrency, eurRates)
    );
    setAmountInput(convertedMain > 0 ? formatWithCommas(convertedMain) : '');

    if (showThisMonthField && parsedThisMonthAmount > 0) {
      const convertedOverride = Math.round(
        convertAmount(parsedThisMonthAmount, draftCurrency, pendingCurrency, eurRates)
      );
      setThisMonthInput(
        convertedOverride > 0 ? formatWithCommas(convertedOverride) : ''
      );
    }

    setDraftCurrency(pendingCurrency);
    setPendingCurrency(null);
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!hasChanges || pendingCurrency) return;

    onSaveBudget({
      amount: parsedDraftAmount,
      currency: draftCurrency,
      thisMonthOverrideAmount:
        showThisMonthField && parsedThisMonthAmount > 0 ? parsedThisMonthAmount : null,
    });
  };

  // This month's live spending progress (in saved budget currency)
  const monthProgress = useMemo(() => {
    const today = new Date();
    const yNow = today.getFullYear();
    const mNow = today.getMonth();
    const activeBudgetAmount =
      thisMonthBudget && thisMonthBudget.amount > 0
        ? thisMonthBudget.amount
        : monthlyBudget.amount;
    const activeBudgetCurrency = monthlyBudget.currency;

    const spent = transactions.reduce((sum, tx) => {
      if (tx.type !== 'expense') return sum;
      const [y, m] = tx.date.split('-').map(Number);
      if (y === yNow && m - 1 === mNow) {
        return sum + convertAmount(tx.amount, tx.currency, activeBudgetCurrency, eurRates);
      }
      return sum;
    }, 0);

    const remaining = activeBudgetAmount - spent;
    const overAmount = Math.max(0, spent - activeBudgetAmount);
    const rawPct = activeBudgetAmount > 0 ? (spent / activeBudgetAmount) * 100 : 0;

    let status = 'ok';
    if (rawPct >= 100) {
      status = 'over';
    } else if (rawPct >= 80) {
      status = 'warn';
    }

    let pct = Math.round(rawPct);
    if (status === 'warn' && pct >= 100) pct = 99;
    if (status === 'over' && pct < 100) pct = 100;

    return {
      activeBudgetAmount,
      activeBudgetCurrency,
      remaining,
      overAmount,
      rawPct,
      pct,
      status,
    };
  }, [transactions, monthlyBudget, thisMonthBudget, eurRates]);

  // Exchange rates timestamp (turns yellow when older than 2 days OR stale === true)
  const ratesStatus = getRatesStatusInfo(ratesUpdatedAt, ratesStale);

  // Quick convert values
  const quickConvertNumeric = parseFormattedNumber(convertInput);
  const quickConvertTargets = CURRENCIES.filter((c) => c.code !== convertFromCurrency);

  return (
    <div className="screen-container">
      <h1 className="screen-title">Budget</h1>

      {/* 1. Monthly Budget Card */}
      <section className="card budget-page-card" aria-label="Monthly budget">
        <h2 className="section-heading">Monthly budget</h2>

        <form className="budget-form" onSubmit={handleSave}>
          <div className="budget-fields-grid">
            <div className="field-group">
              <label htmlFor="budget-amount-input" className="field-label">
                Amount ({draftCurrencyMeta.symbol})
              </label>
              <input
                id="budget-amount-input"
                type="text"
                inputMode="decimal"
                className="input-control"
                value={amountInput}
                placeholder="20,000"
                onChange={(e) => setAmountInput(formatWithCommas(e.target.value))}
              />
            </div>

            <div className="field-group">
              <label htmlFor="budget-currency-select" className="field-label">
                Budget currency
              </label>
              <select
                id="budget-currency-select"
                className="select-control"
                value={pendingCurrency ?? draftCurrency}
                onChange={(e) => handleCurrencySelectChange(e.target.value)}
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label} — {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Inline Currency Change Confirmation */}
          {pendingCurrency && (
            <div className="currency-confirm-box" role="region" aria-label="Currency change confirmation">
              <p className="currency-confirm-text">
                Keep <strong>{formatWithCommas(parsedDraftAmount)}</strong> as{' '}
                <strong>
                  {CURRENCY_MAP[pendingCurrency]?.symbol}
                  {formatWithCommas(parsedDraftAmount)}
                </strong>
                , or convert to about{' '}
                <strong>
                  {formatMoney(pendingPreviewAmount, pendingCurrency, { wholeNumber: true })}
                </strong>
                ?
              </p>
              <div className="currency-confirm-actions">
                <button
                  type="button"
                  className="btn-secondary confirm-choice-btn"
                  onClick={handleKeepNumber}
                >
                  Keep the number
                </button>
                <button
                  type="button"
                  className="btn-primary confirm-choice-btn"
                  onClick={handleConvertNumber}
                >
                  Convert
                </button>
              </div>
            </div>
          )}

          <p className="budget-helper-line">
            The currency you set your budget in. You can still view everything in another
            currency on Home.
          </p>

          {/* This Month's Progress Line (links back to Home, uses same 3 budget states) */}
          {monthProgress.activeBudgetAmount > 0 && (
            <button
              type="button"
              className={`month-progress-link is-${monthProgress.status}`}
              onClick={onOpenHome}
            >
              <div className="month-progress-top">
                <span className="month-progress-text">
                  {monthProgress.status !== 'ok' && (
                    <WarningIcon
                      width={16}
                      height={16}
                      className={`month-progress-icon is-${monthProgress.status}`}
                    />
                  )}
                  <span>
                    This month: <strong>{monthProgress.pct}% used</strong>,{' '}
                    {monthProgress.status === 'over' ? (
                      <>
                        <strong>
                          {formatMoney(
                            monthProgress.overAmount,
                            monthProgress.activeBudgetCurrency,
                            { wholeNumber: true }
                          )}
                        </strong>{' '}
                        over budget
                      </>
                    ) : (
                      <>
                        <strong>
                          {formatMoney(
                            Math.max(0, monthProgress.remaining),
                            monthProgress.activeBudgetCurrency,
                            { wholeNumber: true }
                          )}
                        </strong>{' '}
                        left
                      </>
                    )}
                  </span>
                </span>
                <ChevronRightIcon width={16} height={16} />
              </div>

              <div
                className="month-progress-track"
                role="progressbar"
                aria-valuenow={monthProgress.pct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="This month budget progress"
              >
                <div
                  className={`month-progress-fill status-bg-${monthProgress.status}`}
                  style={{ width: `${Math.min(100, Math.max(0, monthProgress.rawPct))}%` }}
                />
              </div>
            </button>
          )}

          {/* Hidden-by-default "Change for this month only" */}
          <div className="this-month-override-block">
            {!showThisMonthField ? (
              <button
                type="button"
                className="override-toggle-link"
                onClick={() => setShowThisMonthField(true)}
              >
                Change for this month only
              </button>
            ) : (
              <div className="override-panel">
                <div className="override-panel-top">
                  <label htmlFor="this-month-budget-input" className="field-label">
                    This month&apos;s budget ({draftCurrencyMeta.symbol})
                  </label>
                  <button
                    type="button"
                    className="override-clear-link"
                    onClick={() => {
                      setThisMonthInput('');
                      setShowThisMonthField(false);
                    }}
                  >
                    Use regular budget
                  </button>
                </div>
                <input
                  id="this-month-budget-input"
                  type="text"
                  inputMode="decimal"
                  className="input-control"
                  value={thisMonthInput}
                  placeholder={amountInput || '20,000'}
                  onChange={(e) => setThisMonthInput(formatWithCommas(e.target.value))}
                />
                <p className="override-note">
                  Other months stay at {amountInput || '0'}.
                </p>
              </div>
            )}
          </div>

          <div className="budget-save-row">
            <button
              type="submit"
              className="btn-primary budget-save-btn"
              disabled={!hasChanges || Boolean(pendingCurrency)}
            >
              Save
            </button>
          </div>
        </form>
      </section>

      {/* 2. Exchange Rates Card */}
      <section className="card budget-page-card" aria-label="Exchange rates">
        <div className="rates-header">
          <h2 className="section-heading">Exchange rates</h2>
          <span className={`rates-updated ${ratesStatus.isStale ? 'is-stale' : ''}`}>
            {ratesStatus.text}
          </span>
        </div>

        {!eurRates ? (
          <p className="budget-helper-line">
            {ratesStale
              ? 'Exchange rates are temporarily unavailable.'
              : 'Loading exchange rates...'}
          </p>
        ) : (
          <ul className="rates-list">
            {otherCurrenciesForRates.map((other) => {
              const converted = convertAmount(1, other.code, draftCurrency, eurRates);
              return (
                <li key={other.code} className="rate-row">
                  <div className="rate-currency-info">
                    <span className="rate-code">{other.code}</span>
                    <span className="rate-name">{other.name}</span>
                  </div>
                  <span className="rate-value">
                    1 {other.code} = {formatCrossRate(converted, draftCurrency)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* 3. Quick Convert Card */}
      <section className="card budget-page-card" aria-label="Quick convert">
        <h2 className="section-heading">Quick convert</h2>

        <div className="quick-convert-inputs">
          <div className="field-group">
            <label htmlFor="quick-convert-amount" className="field-label">
              Amount
            </label>
            <input
              id="quick-convert-amount"
              type="text"
              inputMode="decimal"
              className="input-control"
              placeholder="1,000"
              value={convertInput}
              onChange={(e) => setConvertInput(formatWithCommas(e.target.value))}
            />
          </div>

          <div className="field-group">
            <label htmlFor="quick-convert-currency" className="field-label">
              Currency
            </label>
            <select
              id="quick-convert-currency"
              className="select-control"
              value={convertFromCurrency}
              onChange={(e) => setConvertFromCurrency(e.target.value)}
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <ul className="quick-convert-results">
          {quickConvertTargets.map((target) => {
            const converted = eurRates
              ? convertAmount(
                  quickConvertNumeric,
                  convertFromCurrency,
                  target.code,
                  eurRates
                )
              : null;
            return (
              <li key={target.code} className="quick-convert-row">
                <span className="quick-convert-label">
                  {target.code} · {target.name}
                </span>
                <span className="quick-convert-value">
                  {converted === null
                    ? '—'
                    : formatMoney(converted, target.code, {
                        showDecimals: converted > 0 && target.code !== 'PHP',
                      })}
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
