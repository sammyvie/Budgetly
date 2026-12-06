import React, { useEffect, useState } from 'react';
import { CURRENCIES, CURRENCY_MAP, convertAmount, formatMoney } from '../data/currencies';
import { formatDisplayDate, getTodayISO } from '../data/dates';
import { estimateGoalFinish } from '../data/helpers';
import {
  AppIcon,
  CalendarIcon,
  CheckIcon,
  ChevronDownIcon,
  EditIcon,
  GoalsIcon,
  MoreIcon,
  PinIcon,
  PlusIcon,
  TrashIcon,
} from '../components/Icons';
import Modal from '../components/Modal';
import DateField from '../components/DateField';
import './GoalsScreen.css';

const MILESTONES = [25, 50, 75, 100];

export default function GoalsScreen({
  goals,
  displayCurrency,
  eurRates,
  onAddGoal,
  onUpdateGoal,
  onDeleteGoal,
  onLogGoalContribution,
  onUpdateGoalContribution,
  onDeleteGoalContribution,
  onUpdateGoalBalance,
  onTogglePinGoal,
}) {
  // Open three-dot menu id
  const [openMenuGoalId, setOpenMenuGoalId] = useState(null);

  // Create / Edit Goal Modal state
  const [goalModalMode, setGoalModalMode] = useState(null); // null | 'create' | 'edit'
  const [editingGoal, setEditingGoal] = useState(null);
  const [goalName, setGoalName] = useState('');
  const [goalType, setGoalType] = useState('save');
  const [targetAmount, setTargetAmount] = useState('');
  const [currentAmount, setCurrentAmount] = useState('');
  const [monthlyAmount, setMonthlyAmount] = useState('');
  const [goalCurrency, setGoalCurrency] = useState(displayCurrency);
  const [targetDate, setTargetDate] = useState('');
  const [showMoreDetails, setShowMoreDetails] = useState(false);
  const [interestRate, setInterestRate] = useState('');
  const [loanTermYears, setLoanTermYears] = useState('');
  const [countTowardBudget, setCountTowardBudget] = useState(false);
  const [savingGoal, setSavingGoal] = useState(false);

  // Delete Goal Confirmation Modal state
  const [deletingGoal, setDeletingGoal] = useState(null);
  const [isDeletingGoal, setIsDeletingGoal] = useState(false);

  // Edit Contributions Modal state
  const [contributionsGoalId, setContributionsGoalId] = useState(null);
  const [editingContribIndex, setEditingContribIndex] = useState(null);
  const [editContribAmount, setEditContribAmount] = useState('');
  const [editContribDate, setEditContribDate] = useState('');
  const [confirmDeleteContribIndex, setConfirmDeleteContribIndex] = useState(null);
  const [mutatingContrib, setMutatingContrib] = useState(false);

  // Add Savings / Log Payment Modal state
  const [activeContributeGoal, setActiveContributeGoal] = useState(null);
  const [contribAmount, setContribAmount] = useState('');
  const [contribDate, setContribDate] = useState(getTodayISO);
  const [savingContrib, setSavingContrib] = useState(false);

  // Edit Remaining Balance Modal state (for Pay off goals)
  const [activeBalanceGoal, setActiveBalanceGoal] = useState(null);
  const [remainingBalanceInput, setRemainingBalanceInput] = useState('');
  const [savingBalance, setSavingBalance] = useState(false);

  // Close open 3-dot menu on outside click or Escape
  useEffect(() => {
    if (!openMenuGoalId) return;
    const handlePointerDown = (e) => {
      if (!e.target.closest('.goal-menu-wrap')) {
        setOpenMenuGoalId(null);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpenMenuGoalId(null);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenuGoalId]);

  const openNewGoalModal = () => {
    setEditingGoal(null);
    setGoalName('');
    setGoalType('save');
    setTargetAmount('');
    setCurrentAmount('');
    setMonthlyAmount('');
    setGoalCurrency(displayCurrency);
    setTargetDate('');
    setShowMoreDetails(false);
    setInterestRate('');
    setLoanTermYears('');
    setCountTowardBudget(false);
    setSavingGoal(false);
    setGoalModalMode('create');
  };

  const openEditGoalModal = (goal) => {
    setOpenMenuGoalId(null);
    setEditingGoal(goal);
    setGoalName(goal.name || '');
    setGoalType(goal.type || 'save');
    setTargetAmount(String(goal.targetAmount ?? ''));
    setCurrentAmount(String(goal.currentAmount ?? 0));
    setMonthlyAmount(goal.monthlyAmount ? String(goal.monthlyAmount) : '');
    setGoalCurrency(goal.currency || displayCurrency);
    setTargetDate(goal.targetDate || '');
    setShowMoreDetails(
      Boolean(
        (goal.interestRate !== '' && goal.interestRate !== null && goal.interestRate !== undefined) ||
          (goal.loanTermYears !== '' && goal.loanTermYears !== null && goal.loanTermYears !== undefined)
      )
    );
    setInterestRate(
      goal.interestRate !== '' && goal.interestRate !== null && goal.interestRate !== undefined
        ? String(goal.interestRate)
        : ''
    );
    setLoanTermYears(
      goal.loanTermYears !== '' && goal.loanTermYears !== null && goal.loanTermYears !== undefined
        ? String(goal.loanTermYears)
        : ''
    );
    setCountTowardBudget(Boolean(goal.countTowardBudget));
    setSavingGoal(false);
    setGoalModalMode('edit');
  };

  const closeGoalModal = () => {
    setGoalModalMode(null);
    setEditingGoal(null);
    setSavingGoal(false);
  };

  const parsedTarget = parseFloat(targetAmount);
  const parsedCurrent = parseFloat(currentAmount || '0');
  const parsedMonthly = parseFloat(monthlyAmount || '0');
  const isGoalFormValid =
    goalName.trim().length > 0 &&
    !Number.isNaN(parsedTarget) &&
    parsedTarget > 0 &&
    !Number.isNaN(parsedCurrent) &&
    parsedCurrent >= 0;

  const handleSubmitGoalForm = async (e) => {
    e.preventDefault();
    if (!isGoalFormValid || savingGoal) return;

    setSavingGoal(true);
    const payload = {
      name: goalName.trim(),
      type: goalType,
      icon: goalType === 'payoff' ? 'home' : 'savings',
      targetAmount: parsedTarget,
      currentAmount: Number.isNaN(parsedCurrent) || parsedCurrent < 0 ? 0 : parsedCurrent,
      monthlyAmount: Number.isNaN(parsedMonthly) || parsedMonthly < 0 ? 0 : parsedMonthly,
      currency: goalCurrency,
      targetDate,
      interestRate: goalType === 'payoff' ? interestRate : '',
      loanTermYears: goalType === 'payoff' ? loanTermYears : '',
      countTowardBudget,
    };

    let ok = true;
    if (goalModalMode === 'edit' && editingGoal) {
      ok = await onUpdateGoal(editingGoal.id, payload);
    } else {
      ok = await onAddGoal({
        ...payload,
        pinned: goals.length === 0,
      });
    }

    setSavingGoal(false);
    if (ok !== false) {
      closeGoalModal();
    }
  };

  const handleConfirmDeleteGoal = async () => {
    if (!deletingGoal || isDeletingGoal) return;
    setIsDeletingGoal(true);
    const ok = await onDeleteGoal(deletingGoal.id);
    setIsDeletingGoal(false);
    if (ok !== false) {
      setDeletingGoal(null);
    }
  };

  const openContributeModal = (goal) => {
    setActiveContributeGoal(goal);
    setContribAmount(goal.monthlyAmount ? String(goal.monthlyAmount) : '');
    setContribDate(getTodayISO());
    setSavingContrib(false);
  };

  const handleSaveContribution = async (e) => {
    e.preventDefault();
    if (!activeContributeGoal || savingContrib) return;
    const amt = parseFloat(contribAmount);
    if (Number.isNaN(amt) || amt <= 0) return;

    setSavingContrib(true);
    const ok = await onLogGoalContribution(activeContributeGoal.id, amt, contribDate);
    setSavingContrib(false);
    if (ok !== false) {
      setActiveContributeGoal(null);
    }
  };

  const openEditBalanceModal = (goal) => {
    const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
    setActiveBalanceGoal(goal);
    setRemainingBalanceInput(String(Math.round(remaining)));
    setSavingBalance(false);
  };

  const handleSaveRemainingBalance = async (e) => {
    e.preventDefault();
    if (!activeBalanceGoal || savingBalance) return;
    const rem = parseFloat(remainingBalanceInput);
    if (Number.isNaN(rem) || rem < 0) return;

    setSavingBalance(true);
    const ok = await onUpdateGoalBalance(activeBalanceGoal.id, rem);
    setSavingBalance(false);
    if (ok !== false) {
      setActiveBalanceGoal(null);
    }
  };

  const activeContributionsGoal = contributionsGoalId
    ? goals.find((g) => g.id === contributionsGoalId) || null
    : null;

  const indexedContributions = activeContributionsGoal
    ? (activeContributionsGoal.contributions || [])
        .map((item, origIndex) => {
          const iso =
            typeof item.date === 'string'
              ? item.date.slice(0, 10)
              : item.date
              ? new Date(item.date).toISOString().slice(0, 10)
              : '';
          return { ...item, iso, origIndex };
        })
        .sort((a, b) => String(b.iso || '').localeCompare(String(a.iso || '')))
    : [];

  const closeContributionsModal = () => {
    setContributionsGoalId(null);
    setEditingContribIndex(null);
    setConfirmDeleteContribIndex(null);
    setMutatingContrib(false);
  };

  const startEditContribution = (item) => {
    setConfirmDeleteContribIndex(null);
    setEditingContribIndex(item.origIndex);
    setEditContribAmount(String(item.amount));
    setEditContribDate(item.iso || getTodayISO());
  };

  const handleSaveEditedContribution = async (e) => {
    e.preventDefault();
    if (!activeContributionsGoal || editingContribIndex === null || mutatingContrib) return;
    const amt = parseFloat(editContribAmount);
    if (Number.isNaN(amt) || amt <= 0) return;

    setMutatingContrib(true);
    const ok = await onUpdateGoalContribution(
      activeContributionsGoal.id,
      editingContribIndex,
      { amount: amt, date: editContribDate }
    );
    setMutatingContrib(false);
    if (ok !== false) {
      setEditingContribIndex(null);
    }
  };

  const handleConfirmDeleteContribution = async (origIndex) => {
    if (!activeContributionsGoal || mutatingContrib) return;
    setMutatingContrib(true);
    const ok = await onDeleteGoalContribution(activeContributionsGoal.id, origIndex);
    setMutatingContrib(false);
    if (ok !== false) {
      setConfirmDeleteContribIndex(null);
      if (editingContribIndex === origIndex) {
        setEditingContribIndex(null);
      }
    }
  };

  const goalCurrencySymbol = CURRENCY_MAP[goalCurrency]?.symbol ?? '₱';

  return (
    <div className="screen-container">
      {/* Header */}
      <header className="goals-header">
        <h1 className="screen-title">Your goals</h1>
        <button
          type="button"
          className="btn-primary goals-new-btn"
          onClick={openNewGoalModal}
        >
          <PlusIcon width={18} height={18} />
          <span>New goal</span>
        </button>
      </header>

      {/* Goals List or Friendly Empty State */}
      {goals.length === 0 ? (
        <section className="card">
          <div className="empty-state">
            <span className="empty-state-icon">
              <GoalsIcon width={22} height={22} />
            </span>
            <p>No goals yet. Set one to see your progress here.</p>
          </div>
        </section>
      ) : (
        <div className="goals-list">
          {goals.map((goal) => {
            const targetInDisplay = convertAmount(
              goal.targetAmount,
              goal.currency,
              displayCurrency,
              eurRates
            );
            const currentInDisplay = convertAmount(
              goal.currentAmount,
              goal.currency,
              displayCurrency,
              eurRates
            );
            const remainingInDisplay = Math.max(0, targetInDisplay - currentInDisplay);
            const percent = Math.min(
              100,
              Math.round((goal.currentAmount / Math.max(1, goal.targetAmount)) * 100)
            );
            const reachedMilestones = MILESTONES.filter((m) => percent >= m);
            const estimate = estimateGoalFinish(goal);
            const isPayoff = goal.type === 'payoff';
            const isMenuOpen = openMenuGoalId === goal.id;

            return (
              <article key={goal.id} className="card goal-card">
                <div className="goal-card-top">
                  <div className="goal-identity">
                    <span className="goal-icon">
                      <AppIcon name={goal.icon || (isPayoff ? 'home' : 'savings')} size={22} />
                    </span>
                    <div className="goal-title-col">
                      <h2 className="goal-name">{goal.name}</h2>
                      <span className="goal-type-tag">
                        {isPayoff ? 'Pay off' : 'Save up'}
                        {goal.currency !== displayCurrency ? ` · ${goal.currency}` : ''}
                      </span>
                    </div>
                  </div>

                  <div className="goal-top-actions">
                    {/* Pin to Home Toggle */}
                    <button
                      type="button"
                      className={`pin-toggle-btn ${goal.pinned ? 'is-pinned' : ''}`}
                      onClick={() => onTogglePinGoal(goal.id)}
                      aria-pressed={goal.pinned}
                    >
                      <PinIcon width={15} height={15} />
                      <span>{goal.pinned ? 'Pinned' : 'Pin to Home'}</span>
                    </button>

                    {/* Three-dot Menu */}
                    <div className="goal-menu-wrap">
                      <button
                        type="button"
                        className={`goal-menu-btn ${isMenuOpen ? 'is-open' : ''}`}
                        onClick={() =>
                          setOpenMenuGoalId((prev) => (prev === goal.id ? null : goal.id))
                        }
                        aria-haspopup="menu"
                        aria-expanded={isMenuOpen}
                        aria-label={`More options for ${goal.name}`}
                      >
                        <MoreIcon width={20} height={20} />
                      </button>

                      {isMenuOpen && (
                        <div className="goal-menu-popover" role="menu">
                          <button
                            type="button"
                            role="menuitem"
                            className="goal-menu-item"
                            onClick={() => openEditGoalModal(goal)}
                          >
                            <EditIcon width={15} height={15} />
                            <span>Edit goal</span>
                          </button>

                          <button
                            type="button"
                            role="menuitem"
                            className="goal-menu-item"
                            onClick={() => {
                              setOpenMenuGoalId(null);
                              setContributionsGoalId(goal.id);
                            }}
                          >
                            <CalendarIcon width={15} height={15} />
                            <span>Edit contributions</span>
                          </button>

                          <div className="goal-menu-divider" />

                          <button
                            type="button"
                            role="menuitem"
                            className="goal-menu-item is-danger"
                            onClick={() => {
                              setOpenMenuGoalId(null);
                              setDeletingGoal(goal);
                            }}
                          >
                            <TrashIcon width={15} height={15} />
                            <span>Delete goal</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Progress Bar & Percentage */}
                <div className="goal-progress-block">
                  <div className="goal-progress-labels">
                    <span className="goal-progress-summary">
                      <strong>{formatMoney(currentInDisplay, displayCurrency)}</strong>{' '}
                      {isPayoff ? 'paid' : 'saved'} of{' '}
                      {formatMoney(targetInDisplay, displayCurrency)}
                    </span>
                    <span className="goal-percent">{percent}%</span>
                  </div>

                  <div
                    className="goal-track"
                    role="progressbar"
                    aria-valuenow={percent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`${goal.name} progress`}
                  >
                    <div className="goal-fill" style={{ width: `${percent}%` }} />
                  </div>

                  <div className="goal-sub-row">
                    <span className="goal-togo">
                      {remainingInDisplay > 0
                        ? `${formatMoney(remainingInDisplay, displayCurrency)} to go`
                        : 'Complete'}
                    </span>
                    <span className="goal-pace">{estimate.text}</span>
                  </div>
                </div>

                {/* Milestone Badges (25, 50, 75, 100%) once reached */}
                {reachedMilestones.length > 0 && (
                  <div className="milestone-row" aria-label="Milestones reached">
                    {reachedMilestones.map((m) => (
                      <span key={m} className="milestone-badge">
                        <CheckIcon width={13} height={13} />
                        <span>{m}% reached</span>
                      </span>
                    ))}
                  </div>
                )}

                {/* Card Actions */}
                <div className="goal-card-actions">
                  <button
                    type="button"
                    className="btn-primary goal-action-btn"
                    onClick={() => openContributeModal(goal)}
                  >
                    <PlusIcon width={18} height={18} />
                    <span>{isPayoff ? 'Log payment' : 'Add savings'}</span>
                  </button>

                  {isPayoff && (
                    <button
                      type="button"
                      className="btn-text-link"
                      onClick={() => openEditBalanceModal(goal)}
                    >
                      Edit remaining balance
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* New / Edit Goal Modal */}
      <Modal
        isOpen={Boolean(goalModalMode)}
        title={goalModalMode === 'edit' ? 'Edit goal' : 'New goal'}
        onClose={closeGoalModal}
      >
        <form className="modal-body" onSubmit={handleSubmitGoalForm}>
          <div className="field-group">
            <label htmlFor="goal-name-input" className="field-label">
              Goal name
            </label>
            <input
              id="goal-name-input"
              type="text"
              className="input-control"
              placeholder="e.g. Emergency fund, Car loan"
              value={goalName}
              onChange={(e) => setGoalName(e.target.value)}
              maxLength={60}
              autoFocus
              required
            />
          </div>

          {/* Two large buttons for Save up vs Pay off */}
          <div className="field-group">
            <span className="field-label">Goal type</span>
            <div className="goal-type-buttons" role="radiogroup" aria-label="Goal type">
              <button
                type="button"
                role="radio"
                aria-checked={goalType === 'save'}
                className={`goal-type-choice ${goalType === 'save' ? 'is-selected' : ''}`}
                onClick={() => setGoalType('save')}
              >
                <AppIcon name="savings" size={22} />
                <span className="goal-type-choice-title">Save up</span>
                <span className="goal-type-choice-desc">Trip, cushion, purchase</span>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={goalType === 'payoff'}
                className={`goal-type-choice ${goalType === 'payoff' ? 'is-selected' : ''}`}
                onClick={() => setGoalType('payoff')}
              >
                <AppIcon name="home" size={22} />
                <span className="goal-type-choice-title">Pay off</span>
                <span className="goal-type-choice-desc">Mortgage, loan, balance</span>
              </button>
            </div>
          </div>

          <div className="goal-form-two">
            <div className="field-group">
              <label htmlFor="goal-target-input" className="field-label">
                {goalType === 'payoff' ? 'Total amount' : 'Target amount'} ({goalCurrencySymbol})
              </label>
              <input
                id="goal-target-input"
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                className="input-control"
                placeholder="100000"
                value={targetAmount}
                onChange={(e) => setTargetAmount(e.target.value)}
                required
              />
            </div>

            <div className="field-group">
              <label htmlFor="goal-current-input" className="field-label">
                {goalType === 'payoff' ? 'Already paid' : 'Already saved'} ({goalCurrencySymbol})
              </label>
              <input
                id="goal-current-input"
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                className="input-control"
                placeholder="0"
                value={currentAmount}
                onChange={(e) => setCurrentAmount(e.target.value)}
              />
            </div>
          </div>

          <div className="goal-form-two">
            <div className="field-group">
              <label htmlFor="goal-monthly-input" className="field-label">
                Monthly amount ({goalCurrencySymbol})
              </label>
              <input
                id="goal-monthly-input"
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                className="input-control"
                placeholder="3000"
                value={monthlyAmount}
                onChange={(e) => setMonthlyAmount(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label htmlFor="goal-currency-select" className="field-label">
                Currency
              </label>
              <select
                id="goal-currency-select"
                className="select-control"
                value={goalCurrency}
                onChange={(e) => setGoalCurrency(e.target.value)}
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} ({c.symbol})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="field-group">
            <label htmlFor="goal-target-date" className="field-label">
              Target date <span className="optional-tag">(optional)</span>
            </label>
            <DateField
              id="goal-target-date"
              value={targetDate}
              onChange={setTargetDate}
              placeholder="Optional target date"
            />
          </div>

          {/* Collapsed "More details" for Pay off goals */}
          {goalType === 'payoff' && (
            <div className="more-details-box">
              <button
                type="button"
                className="more-details-toggle"
                onClick={() => setShowMoreDetails((v) => !v)}
                aria-expanded={showMoreDetails}
              >
                <span>More details</span>
                <ChevronDownIcon
                  width={18}
                  height={18}
                  style={{
                    transform: showMoreDetails ? 'rotate(180deg)' : 'rotate(0deg)',
                    transition: 'transform 150ms ease',
                  }}
                />
              </button>

              {showMoreDetails && (
                <div className="goal-form-two more-details-fields">
                  <div className="field-group">
                    <label htmlFor="goal-interest-input" className="field-label">
                      Interest rate (% / yr)
                    </label>
                    <input
                      id="goal-interest-input"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.1"
                      className="input-control"
                      placeholder="e.g. 6.5"
                      value={interestRate}
                      onChange={(e) => setInterestRate(e.target.value)}
                    />
                  </div>
                  <div className="field-group">
                    <label htmlFor="goal-term-input" className="field-label">
                      Loan term (years)
                    </label>
                    <input
                      id="goal-term-input"
                      type="number"
                      inputMode="numeric"
                      min="1"
                      step="1"
                      className="input-control"
                      placeholder="e.g. 15"
                      value={loanTermYears}
                      onChange={(e) => setLoanTermYears(e.target.value)}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Count payments toward monthly budget toggle */}
          <div className="goal-toggle-row">
            <div className="goal-toggle-text">
              <span className="field-label">Count payments toward my monthly budget</span>
              <span className="goal-toggle-desc">
                When on, logged payments also appear in your monthly spending.
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={countTowardBudget}
              aria-label="Count payments toward my monthly budget"
              className={`toggle-switch ${countTowardBudget ? 'is-on' : ''}`}
              onClick={() => setCountTowardBudget((v) => !v)}
            >
              <span className="toggle-knob" />
            </button>
          </div>

          <div className="modal-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={closeGoalModal}
              disabled={savingGoal}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-primary modal-save-btn"
              disabled={!isGoalFormValid || savingGoal}
            >
              {savingGoal
                ? 'Saving...'
                : goalModalMode === 'edit'
                ? 'Save'
                : 'Create goal'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Goal Confirmation Modal */}
      <Modal
        isOpen={Boolean(deletingGoal)}
        title="Delete goal?"
        onClose={() => setDeletingGoal(null)}
      >
        <div className="modal-body">
          <p className="modal-delete-msg">
            Delete <strong>{deletingGoal?.name}</strong>? This can&apos;t be undone.
          </p>
          <div className="modal-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setDeletingGoal(null)}
              disabled={isDeletingGoal}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn-danger"
              onClick={handleConfirmDeleteGoal}
              disabled={isDeletingGoal}
            >
              {isDeletingGoal ? 'Deleting...' : 'Delete goal'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Edit Contributions Modal */}
      <Modal
        isOpen={Boolean(activeContributionsGoal)}
        title={`Edit contributions · ${activeContributionsGoal?.name ?? ''}`}
        onClose={closeContributionsModal}
      >
        <div className="modal-body">
          {indexedContributions.length === 0 ? (
            <p className="contrib-empty-msg">
              No contributions logged yet for this goal.
            </p>
          ) : (
            <ul className="contrib-history-list">
              {indexedContributions.map((item) => {
                const isEditing = editingContribIndex === item.origIndex;
                const isConfirmingDelete = confirmDeleteContribIndex === item.origIndex;
                const sym =
                  CURRENCY_MAP[activeContributionsGoal?.currency || displayCurrency]?.symbol ??
                  '₱';

                if (isEditing) {
                  return (
                    <li key={item.origIndex} className="contrib-history-row is-editing">
                      <form
                        className="contrib-inline-form"
                        onSubmit={handleSaveEditedContribution}
                      >
                        <div className="modal-form-two">
                          <div className="field-group">
                            <label
                              htmlFor={`edit-contrib-amt-${item.origIndex}`}
                              className="field-label"
                            >
                              Amount ({sym})
                            </label>
                            <input
                              id={`edit-contrib-amt-${item.origIndex}`}
                              type="number"
                              inputMode="decimal"
                              min="0"
                              step="any"
                              className="input-control"
                              value={editContribAmount}
                              onChange={(e) => setEditContribAmount(e.target.value)}
                              required
                              autoFocus
                            />
                          </div>
                          <div className="field-group">
                            <label
                              htmlFor={`edit-contrib-date-${item.origIndex}`}
                              className="field-label"
                            >
                              Date
                            </label>
                            <DateField
                              id={`edit-contrib-date-${item.origIndex}`}
                              value={editContribDate}
                              onChange={setEditContribDate}
                              required
                            />
                          </div>
                        </div>

                        <div className="contrib-inline-actions">
                          <button
                            type="button"
                            className="btn-secondary"
                            onClick={() => setEditingContribIndex(null)}
                            disabled={mutatingContrib}
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            className="btn-primary modal-save-btn"
                            disabled={
                              mutatingContrib ||
                              !editContribAmount ||
                              parseFloat(editContribAmount) <= 0
                            }
                          >
                            {mutatingContrib ? 'Saving...' : 'Save'}
                          </button>
                        </div>
                      </form>
                    </li>
                  );
                }

                if (isConfirmingDelete) {
                  return (
                    <li key={item.origIndex} className="contrib-history-row is-confirming">
                      <p className="contrib-confirm-text">
                        Remove{' '}
                        <strong>
                          {formatMoney(
                            item.amount,
                            activeContributionsGoal?.currency || displayCurrency
                          )}
                        </strong>
                        ?
                      </p>
                      <div className="contrib-inline-actions">
                        <button
                          type="button"
                          className="btn-secondary"
                          onClick={() => setConfirmDeleteContribIndex(null)}
                          disabled={mutatingContrib}
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          className="btn-danger"
                          onClick={() => handleConfirmDeleteContribution(item.origIndex)}
                          disabled={mutatingContrib}
                        >
                          {mutatingContrib ? 'Removing...' : 'Remove'}
                        </button>
                      </div>
                    </li>
                  );
                }

                return (
                  <li key={item.origIndex} className="contrib-history-row">
                    <div className="contrib-history-meta">
                      <span className="contrib-history-amount">
                        {formatMoney(
                          item.amount,
                          activeContributionsGoal?.currency || displayCurrency
                        )}
                      </span>
                      <span className="contrib-history-date">
                        {item.iso ? formatDisplayDate(item.iso) : 'Logged contribution'}
                      </span>
                    </div>

                    <div className="contrib-row-actions">
                      <button
                        type="button"
                        className="contrib-icon-btn"
                        onClick={() => startEditContribution(item)}
                        aria-label={`Edit contribution from ${
                          item.iso ? formatDisplayDate(item.iso) : 'entry'
                        }`}
                      >
                        <EditIcon width={16} height={16} />
                      </button>
                      <button
                        type="button"
                        className="contrib-icon-btn is-danger"
                        onClick={() => {
                          setEditingContribIndex(null);
                          setConfirmDeleteContribIndex(item.origIndex);
                        }}
                        aria-label={`Remove contribution from ${
                          item.iso ? formatDisplayDate(item.iso) : 'entry'
                        }`}
                      >
                        <TrashIcon width={16} height={16} />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="modal-actions">
            <button
              type="button"
              className="btn-primary modal-save-btn"
              onClick={closeContributionsModal}
            >
              Done
            </button>
          </div>
        </div>
      </Modal>

      {/* Add Savings / Log Payment Modal */}
      <Modal
        isOpen={Boolean(activeContributeGoal)}
        title={
          activeContributeGoal?.type === 'payoff'
            ? `Log payment · ${activeContributeGoal?.name}`
            : `Add savings · ${activeContributeGoal?.name}`
        }
        onClose={() => setActiveContributeGoal(null)}
      >
        <form className="modal-body" onSubmit={handleSaveContribution}>
          <div className="field-group">
            <label htmlFor="contrib-amount" className="field-label">
              Amount ({CURRENCY_MAP[activeContributeGoal?.currency]?.symbol ?? '₱'})
            </label>
            <input
              id="contrib-amount"
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              className="input-control"
              placeholder="0"
              value={contribAmount}
              onChange={(e) => setContribAmount(e.target.value)}
              autoFocus
              required
            />
          </div>

          <div className="field-group">
            <label htmlFor="contrib-date" className="field-label">
              Date
            </label>
            <DateField
              id="contrib-date"
              value={contribDate}
              onChange={setContribDate}
              required
            />
          </div>

          <div className="modal-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setActiveContributeGoal(null)}
              disabled={savingContrib}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-primary modal-save-btn"
              disabled={!contribAmount || parseFloat(contribAmount) <= 0 || savingContrib}
            >
              {savingContrib ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Remaining Balance Modal (Pay off goals) */}
      <Modal
        isOpen={Boolean(activeBalanceGoal)}
        title="Edit remaining balance"
        onClose={() => setActiveBalanceGoal(null)}
      >
        <form className="modal-body" onSubmit={handleSaveRemainingBalance}>
          <p className="balance-modal-helper">
            Enter the current remaining balance from your lender&apos;s statement for{' '}
            <strong>{activeBalanceGoal?.name}</strong>.
          </p>

          <div className="field-group">
            <label htmlFor="remaining-balance-input" className="field-label">
              Remaining balance ({CURRENCY_MAP[activeBalanceGoal?.currency]?.symbol ?? '₱'})
            </label>
            <input
              id="remaining-balance-input"
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              className="input-control"
              value={remainingBalanceInput}
              onChange={(e) => setRemainingBalanceInput(e.target.value)}
              autoFocus
              required
            />
          </div>

          <div className="modal-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setActiveBalanceGoal(null)}
              disabled={savingBalance}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-primary modal-save-btn"
              disabled={savingBalance}
            >
              {savingBalance ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
