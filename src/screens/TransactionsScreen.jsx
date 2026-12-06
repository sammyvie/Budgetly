import React, { useMemo, useState } from 'react';
import { convertAmount, formatMoney } from '../data/currencies';
import { getCategoriesForType, resolveCategoryMeta } from '../data/categories';
import { formatDisplayDate } from '../data/dates';
import {
  CategoryIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  EditIcon,
  ReportsIcon,
} from '../components/Icons';
import EditTransactionModal from '../components/EditTransactionModal';
import './TransactionsScreen.css';

export default function TransactionsScreen({
  transactions,
  customCategories,
  displayCurrency,
  eurRates,
  onUpdateTransaction,
  onDeleteTransaction,
  onBack,
}) {
  const today = new Date();
  const [selectedDate, setSelectedDate] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), 1)
  );
  const [typeFilter, setTypeFilter] = useState('all'); // 'all' | 'expense' | 'income'
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [editingEntry, setEditingEntry] = useState(null);

  const selectedYear = selectedDate.getFullYear();
  const selectedMonth = selectedDate.getMonth();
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

  const categoryOptions = useMemo(() => {
    if (typeFilter === 'expense') {
      return getCategoriesForType('expense', customCategories).map((c) => c.id);
    }
    if (typeFilter === 'income') {
      return getCategoriesForType('income', customCategories).map((c) => c.id);
    }
    const combined = [
      ...getCategoriesForType('expense', customCategories).map((c) => c.id),
      ...getCategoriesForType('income', customCategories).map((c) => c.id),
    ];
    return Array.from(new Set(combined));
  }, [typeFilter, customCategories]);

  const handleTypeFilterChange = (nextType) => {
    setTypeFilter(nextType);
    setCategoryFilter('all');
  };

  const groupedByDate = useMemo(() => {
    const filtered = transactions
      .filter((tx) => {
        const [y, m] = tx.date.split('-').map(Number);
        if (y !== selectedYear || m - 1 !== selectedMonth) return false;
        if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
        if (categoryFilter !== 'all' && tx.category !== categoryFilter) return false;
        return true;
      })
      .slice()
      .sort((a, b) => {
        if (b.date !== a.date) return b.date.localeCompare(a.date);
        return (b.createdAt ?? 0) - (a.createdAt ?? 0);
      });

    const groups = [];
    const map = new Map();
    for (const tx of filtered) {
      if (!map.has(tx.date)) {
        const group = { date: tx.date, items: [] };
        map.set(tx.date, group);
        groups.push(group);
      }
      map.get(tx.date).items.push(tx);
    }
    return groups;
  }, [transactions, selectedYear, selectedMonth, typeFilter, categoryFilter]);

  return (
    <div className="screen-container">
      {/* Header: Back + Title + Month Selector */}
      <header className="tx-header">
        <div className="tx-title-group">
          <button
            type="button"
            className="back-circle-btn"
            onClick={onBack}
            aria-label="Go back"
          >
            <ChevronLeftIcon width={20} height={20} />
          </button>
          <h1 className="screen-title">Transactions</h1>
        </div>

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

      {/* Filters Card: All/Expenses/Income + Category Dropdown */}
      <section className="card tx-filters-card" aria-label="Filter entries">
        <div className="tx-type-filter" role="tablist" aria-label="Entry type filter">
          {[
            { id: 'all', label: 'All' },
            { id: 'expense', label: 'Expenses' },
            { id: 'income', label: 'Income' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={typeFilter === tab.id}
              className={`tx-filter-tab ${typeFilter === tab.id ? 'is-active' : ''}`}
              onClick={() => handleTypeFilterChange(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <label className="tx-category-filter" aria-label="Filter by category">
          <span className="sr-only">Category</span>
          <select
            className="select-control tx-category-select"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="all">All categories</option>
            {categoryOptions.map((catName) => (
              <option key={catName} value={catName}>
                {catName}
              </option>
            ))}
          </select>
        </label>
      </section>

      {/* Grouped Entries List or Empty State */}
      {groupedByDate.length === 0 ? (
        <section className="card">
          <div className="empty-state">
            <span className="empty-state-icon">
              <ReportsIcon width={22} height={22} />
            </span>
            <p>No entries for this month.</p>
          </div>
        </section>
      ) : (
        <div className="tx-groups">
          {groupedByDate.map((group) => (
            <section
              key={group.date}
              className="card tx-group-card"
              aria-label={formatDisplayDate(group.date)}
            >
              <h2 className="tx-date-heading">{formatDisplayDate(group.date)}</h2>

              <ul className="tx-list">
                {group.items.map((entry) => {
                  const converted = convertAmount(
                    entry.amount,
                    entry.currency,
                    displayCurrency,
                    eurRates
                  );
                  const isIncome = entry.type === 'income';
                  const meta = resolveCategoryMeta(
                    entry.category,
                    entry.type,
                    customCategories
                  );
                  const showOriginal = entry.currency !== displayCurrency;

                  return (
                    <li key={entry.id} className="tx-item">
                      <button
                        type="button"
                        className="tx-row-btn"
                        onClick={() => setEditingEntry(entry)}
                        aria-label={`Edit ${entry.note?.trim() || entry.category}`}
                      >
                        <span
                          className="tx-row-icon"
                          style={{
                            color: isIncome
                              ? 'var(--color-positive)'
                              : meta.colorHex,
                          }}
                        >
                          <CategoryIcon icon={meta.icon} size={20} />
                        </span>

                        <div className="tx-row-info">
                          <span className="tx-row-name">
                            {entry.note?.trim() ? entry.note : entry.category}
                          </span>
                          <span className="tx-row-cat">
                            {entry.category}
                            {isIncome ? ' · Income' : ''}
                          </span>
                        </div>

                        <div className="tx-row-amount-col">
                          <span className={`tx-row-amount ${isIncome ? 'is-income' : ''}`}>
                            {isIncome
                              ? formatMoney(converted, displayCurrency, { signed: true })
                              : formatMoney(converted, displayCurrency)}
                          </span>
                          {showOriginal && (
                            <span className="tx-row-orig">
                              {formatMoney(entry.amount, entry.currency)}
                            </span>
                          )}
                        </div>

                        <span className="tx-row-edit-icon" aria-hidden="true">
                          <EditIcon width={16} height={16} />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      <EditTransactionModal
        entry={editingEntry}
        customCategories={customCategories}
        onClose={() => setEditingEntry(null)}
        onSave={onUpdateTransaction}
        onDelete={onDeleteTransaction}
      />
    </div>
  );
}
