import React, { useEffect, useState } from 'react';
import { CURRENCY_MAP } from '../data/currencies';
import { TrashIcon } from './Icons';
import Modal from './Modal';
import DateField from './DateField';

export default function EditReminderModal({
  reminder,
  onClose,
  onSave,
  onDelete,
}) {
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [repeat, setRepeat] = useState('monthly');
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!reminder) return;
    setName(reminder.name || '');
    setAmount(String(reminder.amount));
    setDueDate(reminder.dueDate || '');
    setRepeat(reminder.repeat || 'monthly');
    setConfirmingDelete(false);
    setSubmitting(false);
  }, [reminder]);

  const parsedAmount = parseFloat(amount);
  const isValid =
    name.trim().length > 0 &&
    !Number.isNaN(parsedAmount) &&
    parsedAmount > 0 &&
    Boolean(dueDate);

  const currencySymbol = reminder
    ? CURRENCY_MAP[reminder.currency]?.symbol ?? '₱'
    : '₱';

  const handleSave = async (e) => {
    e.preventDefault();
    if (!reminder || !isValid || submitting) return;
    setSubmitting(true);
    const ok = await onSave(reminder.id, {
      name: name.trim(),
      amount: parsedAmount,
      dueDate,
      repeat,
    });
    setSubmitting(false);
    if (ok !== false) {
      onClose();
    }
  };

  const handleConfirmDelete = async () => {
    if (!reminder || submitting) return;
    setSubmitting(true);
    const ok = await onDelete(reminder.id);
    setSubmitting(false);
    if (ok !== false) {
      onClose();
    }
  };

  return (
    <Modal
      isOpen={Boolean(reminder)}
      title={confirmingDelete ? 'Delete reminder?' : 'Edit reminder'}
      onClose={onClose}
    >
      {confirmingDelete ? (
        <div className="modal-body">
          <p className="modal-delete-msg">
            Delete <strong>{reminder?.name}</strong>? This can&apos;t be undone.
          </p>
          <div className="modal-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setConfirmingDelete(false)}
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn-danger"
              onClick={handleConfirmDelete}
              disabled={submitting}
            >
              {submitting ? 'Deleting...' : 'Delete'}
            </button>
          </div>
        </div>
      ) : (
        <form className="modal-body" onSubmit={handleSave}>
          <div className="field-group">
            <label htmlFor="edit-rem-name" className="field-label">
              Name
            </label>
            <input
              id="edit-rem-name"
              type="text"
              className="input-control"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={60}
              required
            />
          </div>

          <div className="field-group">
            <label htmlFor="edit-rem-amount" className="field-label">
              Amount ({currencySymbol} · {reminder?.currency || 'PHP'})
            </label>
            <input
              id="edit-rem-amount"
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              className="input-control"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </div>

          <div className="field-group">
            <label htmlFor="edit-rem-due" className="field-label">
              Due date
            </label>
            <DateField
              id="edit-rem-due"
              value={dueDate}
              onChange={setDueDate}
              required
            />
          </div>

          <div className="field-group">
            <label htmlFor="edit-rem-repeat" className="field-label">
              Repeat
            </label>
            <select
              id="edit-rem-repeat"
              className="select-control"
              value={repeat}
              onChange={(e) => setRepeat(e.target.value)}
            >
              <option value="once">Once</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
          </div>

          <div className="modal-edit-actions">
            <button
              type="button"
              className="btn-delete-outline"
              onClick={() => setConfirmingDelete(true)}
              disabled={submitting}
            >
              <TrashIcon width={16} height={16} />
              <span>Delete</span>
            </button>

            <div className="modal-edit-actions-right">
              <button
                type="button"
                className="btn-secondary"
                onClick={onClose}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn-primary modal-save-btn"
                disabled={!isValid || submitting}
              >
                {submitting ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
        </form>
      )}
    </Modal>
  );
}
