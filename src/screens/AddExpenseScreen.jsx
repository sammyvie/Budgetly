import React, { useEffect, useRef, useState } from 'react';
import { CURRENCIES, CURRENCY_MAP } from '../data/currencies';
import {
  CUSTOM_COLOR_SWATCHES,
  CUSTOM_ICON_OPTIONS,
  MAX_CUSTOM_CATEGORIES_PER_TAB,
  getCategoriesForType,
} from '../data/categories';
import { getTodayISO } from '../data/dates';
import { AppIcon, CategoryIcon } from '../components/Icons';
import DateField from '../components/DateField';
import './AddExpenseScreen.css';

export default function AddExpenseScreen({
  defaultCurrency,
  customCategories,
  lastUsedCategories,
  onAddCustomCategory,
  onSave,
}) {
  const [type, setType] = useState('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(() => {
    const prev = lastUsedCategories?.expense;
    return prev && prev !== 'Other' ? prev : '';
  });
  const [date, setDate] = useState(getTodayISO);
  const [note, setNote] = useState('');
  const [currency, setCurrency] = useState(defaultCurrency);
  const [showCurrencyPicker, setShowCurrencyPicker] = useState(false);
  const [categoryHint, setCategoryHint] = useState('');

  // Custom category panel state (opens directly below grid when "Other" is tapped)
  const [showCustomPanel, setShowCustomPanel] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customIcon, setCustomIcon] = useState('pet');
  const [customColor, setCustomColor] = useState(CUSTOM_COLOR_SWATCHES[0].hex);
  const [customError, setCustomError] = useState('');

  const amountInputRef = useRef(null);

  useEffect(() => {
    if (amountInputRef.current) {
      amountInputRef.current.focus();
    }
  }, []);

  const categories = getCategoriesForType(type, customCategories);
  const tabCustomCount = (customCategories?.[type] ?? []).length;
  const atCustomLimit = tabCustomCount >= MAX_CUSTOM_CATEGORIES_PER_TAB;
  const activeCurrencyMeta = CURRENCY_MAP[currency] ?? CURRENCY_MAP.PHP;

  const handleTypeChange = (nextType) => {
    setType(nextType);
    const prev = lastUsedCategories?.[nextType];
    setCategory(prev && prev !== 'Other' ? prev : '');
    setCategoryHint('');
    setShowCustomPanel(false);
    setCustomName('');
    setCustomError('');
  };

  const handleSelectCategory = (catId) => {
    setCategoryHint('');
    if (catId === 'Other') {
      setShowCustomPanel(true);
      setCustomError('');
      return;
    }
    setCategory(catId);
    setShowCustomPanel(false);
  };

  const handleUseOther = () => {
    setCategory('Other');
    setCategoryHint('');
    setShowCustomPanel(false);
    setCustomName('');
    setCustomError('');
  };

  const handleSaveCustomCategory = () => {
    const trimmed = customName.trim();
    if (!trimmed) {
      setCustomError('Please enter a name for your category.');
      return;
    }
    if (trimmed.length > 20) {
      setCustomError('Keep category names under 20 characters.');
      return;
    }

    const exists = categories.some(
      (c) => c.label.toLowerCase() === trimmed.toLowerCase()
    );
    if (exists) {
      setCustomError(`"${trimmed}" already exists in this tab.`);
      return;
    }

    const newCat = {
      id: trimmed,
      label: trimmed,
      icon: customIcon,
      colorHex: customColor,
      isCustom: true,
    };

    onAddCustomCategory(type, newCat);
    setCategory(newCat.id);
    setCategoryHint('');
    setShowCustomPanel(false);
    setCustomName('');
    setCustomError('');
  };

  const numericAmount = parseFloat(amount);
  const hasValidAmount = !Number.isNaN(numericAmount) && numericAmount > 0;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!hasValidAmount) {
      amountInputRef.current?.focus();
      return;
    }
    if (!category) {
      setCategoryHint('Please pick a category before saving.');
      return;
    }

    onSave({
      id: `tx-${Date.now()}`,
      type,
      amount: numericAmount,
      currency,
      category,
      date,
      note: note.trim(),
      createdAt: Date.now(),
    });
  };

  return (
    <div className="screen-container">
      {/* Top Expense / Income Toggle */}
      <div className="type-toggle" role="tablist" aria-label="Entry type">
        <button
          type="button"
          role="tab"
          aria-selected={type === 'expense'}
          className={`type-toggle-btn ${type === 'expense' ? 'is-active' : ''}`}
          onClick={() => handleTypeChange('expense')}
        >
          Expense
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={type === 'income'}
          className={`type-toggle-btn ${type === 'income' ? 'is-active' : ''}`}
          onClick={() => handleTypeChange('income')}
        >
          Income
        </button>
      </div>

      <form className="card add-form" onSubmit={handleSubmit} noValidate>
        {/* Large Auto-Focused Amount Input */}
        <div className="amount-section">
          <label htmlFor="amount-input" className="field-label">
            {type === 'expense' ? 'How much did you spend?' : 'How much did you receive?'}
          </label>
          <div className="amount-input-wrap">
            <span className="amount-symbol">{activeCurrencyMeta.symbol}</span>
            <input
              ref={amountInputRef}
              id="amount-input"
              type="number"
              inputMode="decimal"
              step="any"
              min="0"
              placeholder="0"
              className="amount-input"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              onFocus={(e) => {
                const el = e.target;
                setTimeout(() => {
                  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }, 150);
              }}
              required
            />
          </div>

          {/* Hidden-by-default "Different currency?" option */}
          <div className="currency-toggle-row">
            {!showCurrencyPicker ? (
              <button
                type="button"
                className="currency-link"
                onClick={() => setShowCurrencyPicker(true)}
              >
                Different currency?
              </button>
            ) : (
              <div className="currency-inline-picker">
                <span className="field-label">Currency</span>
                <div className="currency-pill-group" role="radiogroup" aria-label="Currency">
                  {CURRENCIES.map((c) => (
                    <button
                      key={c.code}
                      type="button"
                      role="radio"
                      aria-checked={currency === c.code}
                      className={`currency-pill ${currency === c.code ? 'is-selected' : ''}`}
                      onClick={() => setCurrency(c.code)}
                    >
                      {c.code} ({c.symbol})
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Category Icon Buttons */}
        <div className="field-group">
          <span className="field-label">Category</span>
          <div className="category-grid" role="radiogroup" aria-label="Category">
            {categories.map((cat) => {
              const isOtherOpen = cat.id === 'Other' && showCustomPanel;
              const isSelected = !showCustomPanel && category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  className={`category-btn ${isSelected || isOtherOpen ? 'is-selected' : ''}`}
                  onClick={() => handleSelectCategory(cat.id)}
                >
                  <span
                    className="category-btn-icon"
                    style={cat.isCustom && !isSelected ? { color: cat.colorHex } : undefined}
                  >
                    <CategoryIcon icon={cat.icon} size={22} />
                  </span>
                  <span className="category-btn-label">{cat.label}</span>
                </button>
              );
            })}
          </div>

          {categoryHint && (
            <p className="inline-hint-error" role="alert">
              {categoryHint}
            </p>
          )}

          {/* Inline Custom Category Panel (opens right under grid on "Other") */}
          {showCustomPanel && (
            <div className="custom-cat-panel" aria-label="Create custom category">
              {atCustomLimit ? (
                <div className="custom-cat-limit">
                  <p className="custom-cat-limit-text">
                    You&apos;ve reached 10 custom categories. Delete one in Settings to add another.
                  </p>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={handleUseOther}
                  >
                    Just use Other
                  </button>
                </div>
              ) : (
                <>
                  <div className="field-group">
                    <div className="custom-cat-label-row">
                      <label htmlFor="custom-cat-name" className="field-label">
                        Name your category
                      </label>
                      <span className="char-counter">{customName.length}/20</span>
                    </div>
                    <input
                      id="custom-cat-name"
                      type="text"
                      className="input-control"
                      placeholder={type === 'expense' ? 'e.g. Coffee, Pets, Gym' : 'e.g. Bonus, Rent income'}
                      value={customName}
                      maxLength={20}
                      onChange={(e) => {
                        setCustomName(e.target.value);
                        setCustomError('');
                      }}
                    />
                    {customError && (
                      <p className="inline-hint-error" role="alert">
                        {customError}
                      </p>
                    )}
                  </div>

                  {/* 24 Icons in One Scrollable Area */}
                  <div className="field-group">
                    <span className="field-label">Pick an icon</span>
                    <div
                      className="icon-picker-scroll"
                      role="radiogroup"
                      aria-label="Choose category icon"
                    >
                      {CUSTOM_ICON_OPTIONS.map((opt) => {
                        const selected = customIcon === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            aria-label={opt.label}
                            title={opt.label}
                            className={`icon-pick-btn ${selected ? 'is-selected' : ''}`}
                            onClick={() => setCustomIcon(opt.id)}
                          >
                            <AppIcon name={opt.id} size={20} />
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 6 Color Swatches */}
                  <div className="field-group">
                    <span className="field-label">Color</span>
                    <div className="swatch-row" role="radiogroup" aria-label="Category color">
                      {CUSTOM_COLOR_SWATCHES.map((swatch) => {
                        const selected = customColor === swatch.hex;
                        return (
                          <button
                            key={swatch.id}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            aria-label={swatch.label}
                            className={`swatch-btn ${selected ? 'is-selected' : ''}`}
                            style={{ backgroundColor: swatch.hex }}
                            onClick={() => setCustomColor(swatch.hex)}
                          />
                        );
                      })}
                    </div>
                  </div>

                  {/* Panel Actions */}
                  <div className="custom-cat-actions">
                    <button
                      type="button"
                      className="btn-primary custom-save-btn"
                      onClick={handleSaveCustomCategory}
                    >
                      Save category
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={handleUseOther}
                    >
                      Just use Other
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Date (human format "Dec 5, 2026") & Optional Note */}
        <div className="form-row-two">
          <div className="field-group">
            <label htmlFor="entry-date" className="field-label">
              Date
            </label>
            <DateField
              id="entry-date"
              value={date}
              onChange={setDate}
              required
            />
          </div>

          <div className="field-group">
            <label htmlFor="entry-note" className="field-label">
              Note <span className="optional-tag">(optional)</span>
            </label>
            <input
              id="entry-note"
              type="text"
              className="input-control"
              placeholder={type === 'expense' ? 'e.g. Lunch with team' : 'e.g. Monthly pay'}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={60}
            />
          </div>
        </div>

        {/* Save Button */}
        <button type="submit" className="btn-primary save-btn" disabled={!hasValidAmount}>
          Save {type === 'expense' ? 'expense' : 'income'}
        </button>
      </form>
    </div>
  );
}
