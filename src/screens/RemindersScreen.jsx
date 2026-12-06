import React, { useMemo, useState } from 'react';
import { convertAmount, formatMoney } from '../data/currencies';
import { formatShortMonthDay } from '../data/dates';
import { getReminderDueInfo } from '../data/helpers';
import {
  AppIcon,
  BellIcon,
  CheckIcon,
  ChevronLeftIcon,
  EditIcon,
  PlusIcon,
  TrashIcon,
} from '../components/Icons';
import AddReminderModal from '../components/AddReminderModal';
import EditReminderModal from '../components/EditReminderModal';
import Modal from '../components/Modal';
import './RemindersScreen.css';

const REPEAT_LABELS = {
  once: 'Once',
  weekly: 'Weekly',
  monthly: 'Monthly',
};

export default function RemindersScreen({
  reminders,
  displayCurrency,
  eurRates,
  onMarkReminderPaid,
  onAddReminder,
  onUpdateReminder,
  onDeleteReminder,
  onBackHome,
}) {
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingReminder, setEditingReminder] = useState(null);
  const [deletingPaidReminder, setDeletingPaidReminder] = useState(null);
  const [deletingPaid, setDeletingPaid] = useState(false);

  const { upcoming, paid } = useMemo(() => {
    const up = reminders
      .filter((r) => !r.paid)
      .slice()
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    const done = reminders
      .filter((r) => r.paid)
      .slice()
      .sort((a, b) => (b.paidDate || b.dueDate).localeCompare(a.paidDate || a.dueDate));
    return { upcoming: up, paid: done };
  }, [reminders]);

  const handleConfirmDeletePaid = async () => {
    if (!deletingPaidReminder || deletingPaid) return;
    setDeletingPaid(true);
    const ok = await onDeleteReminder(deletingPaidReminder.id);
    setDeletingPaid(false);
    if (ok !== false) {
      setDeletingPaidReminder(null);
    }
  };

  return (
    <div className="screen-container">
      {/* Header */}
      <header className="reminders-header">
        <div className="reminders-title-group">
          <button
            type="button"
            className="back-circle-btn"
            onClick={onBackHome}
            aria-label="Back to Home"
          >
            <ChevronLeftIcon width={20} height={20} />
          </button>
          <h1 className="screen-title">Reminders</h1>
        </div>

        <button
          type="button"
          className="btn-primary reminders-add-btn"
          onClick={() => setIsAddModalOpen(true)}
        >
          <PlusIcon width={18} height={18} />
          <span>Add reminder</span>
        </button>
      </header>

      {/* Upcoming Reminders */}
      <section className="card reminders-section-card" aria-label="Upcoming reminders">
        <div className="card-header-row">
          <h2 className="section-heading">Upcoming</h2>
          {upcoming.length > 0 && (
            <span className="card-caption">{upcoming.length} due</span>
          )}
        </div>

        {upcoming.length === 0 ? (
          <div className="empty-state">
            <span className="empty-state-icon">
              <BellIcon width={22} height={22} />
            </span>
            <p>No upcoming bills. Add one so you never miss a payment.</p>
          </div>
        ) : (
          <ul className="reminders-full-list">
            {upcoming.map((rem) => {
              const dueInfo = getReminderDueInfo(rem.dueDate);
              const converted = convertAmount(
                rem.amount,
                rem.currency,
                displayCurrency,
                eurRates
              );
              const showOriginal = rem.currency !== displayCurrency;

              return (
                <li key={rem.id} className="rem-full-row">
                  <span className={`rem-full-icon due-${dueInfo.status}`}>
                    <AppIcon name={rem.icon || 'bills'} size={20} />
                  </span>

                  <div className="rem-full-info">
                    <div className="rem-full-top">
                      <span className="rem-full-name">{rem.name}</span>
                      <span className="rem-repeat-pill">
                        {REPEAT_LABELS[rem.repeat] ?? 'Once'}
                      </span>
                    </div>
                    <span className={`rem-full-due due-text-${dueInfo.status}`}>
                      {dueInfo.label}
                    </span>
                  </div>

                  <div className="rem-full-right">
                    <div className="rem-full-amount-col">
                      <span className="rem-full-amount">
                        {formatMoney(converted, displayCurrency)}
                      </span>
                      {showOriginal && (
                        <span className="rem-full-orig">
                          {formatMoney(rem.amount, rem.currency)}
                        </span>
                      )}
                    </div>

                    <div className="rem-full-actions">
                      <button
                        type="button"
                        className="rem-mark-paid-btn"
                        onClick={() => onMarkReminderPaid(rem.id)}
                      >
                        Mark as paid
                      </button>
                      <button
                        type="button"
                        className="rem-icon-action-btn"
                        onClick={() => setEditingReminder(rem)}
                        aria-label={`Edit ${rem.name}`}
                      >
                        <EditIcon width={16} height={16} />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Paid Reminders (shown below upcoming; can be deleted, never re-opened) */}
      {paid.length > 0 && (
        <section className="card reminders-section-card" aria-label="Paid reminders">
          <div className="card-header-row">
            <h2 className="section-heading">Paid</h2>
            <span className="card-caption">{paid.length} completed</span>
          </div>

          <ul className="reminders-full-list">
            {paid.map((rem) => {
              const converted = convertAmount(
                rem.amount,
                rem.currency,
                displayCurrency,
                eurRates
              );
              return (
                <li key={rem.id} className="rem-full-row is-paid">
                  <span className="rem-full-icon is-paid-icon">
                    <CheckIcon width={18} height={18} />
                  </span>

                  <div className="rem-full-info">
                    <span className="rem-full-name">{rem.name}</span>
                    <span className="rem-full-due">
                      Paid {formatShortMonthDay(rem.paidDate || rem.dueDate)}
                    </span>
                  </div>

                  <div className="rem-full-right">
                    <span className="rem-full-amount">
                      {formatMoney(converted, displayCurrency)}
                    </span>
                    <button
                      type="button"
                      className="rem-icon-action-btn is-danger"
                      onClick={() => setDeletingPaidReminder(rem)}
                      aria-label={`Delete paid reminder ${rem.name}`}
                    >
                      <TrashIcon width={16} height={16} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <AddReminderModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        defaultCurrency={displayCurrency}
        onSave={onAddReminder}
      />

      <EditReminderModal
        reminder={editingReminder}
        onClose={() => setEditingReminder(null)}
        onSave={onUpdateReminder}
        onDelete={onDeleteReminder}
      />

      {/* Delete Paid Reminder Confirmation Modal */}
      <Modal
        isOpen={Boolean(deletingPaidReminder)}
        title="Delete reminder?"
        onClose={() => setDeletingPaidReminder(null)}
      >
        <div className="modal-body">
          <p className="modal-delete-msg">
            Delete <strong>{deletingPaidReminder?.name}</strong>? This can&apos;t be undone.
          </p>
          <div className="modal-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setDeletingPaidReminder(null)}
              disabled={deletingPaid}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn-danger"
              onClick={handleConfirmDeletePaid}
              disabled={deletingPaid}
            >
              {deletingPaid ? 'Deleting...' : 'Delete'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
