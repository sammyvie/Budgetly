import React, { useEffect, useMemo, useState } from 'react';
import { CURRENCIES, CURRENCY_MAP } from '../data/currencies';
import { getCategoriesForType } from '../data/categories';
import { TrashIcon } from './Icons';
import Modal from './Modal';
import DateField from './DateField';

export default function EditTransactionModal({
  entry,
  customCategories,
  onClose,
  onSave,
  onDelete,
}) {
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('PHP');
  const [category, setCategory] = useState('');
  const [date, setDate] = useState('');
  const [note, setNote] = useState('');
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!entry) return;
    setAmount(String(entry.amount));
    setCurrency(entry.currency || 'PHP');
    setCategory(entry.category || 'Other');
    setDate(entry.date || '');
    setNote(entry.note || '');
    setConfirmingDelete(false);
    setSubmitting(false);
  }, [entry]);

  const categoriesForEntry = useMemo(() => {
    if (!entry) return [];
    return getCategoriesForType(entry.type, customCategories);
  }, [entry, customCategories]);

  const parsedAmount = parseFloat(amount);
  const isValid =
    !Number.isNaN(parsedAmount) &&
    parsedAmount > 0 &&
    Boolean(currency) &&
    Boolean(category) &&
    Boolean(date);

  const currencySymbol = CURRENCY_MAP[currency]?.symbol ?? '₱';

  const handleSave = async (e) => {
    e.preventDefault();
    if (!entry || !isValid || submitting) return;
    setSubmitting(true);
    const ok = await onSave(entry.id, {
      amount: parsedAmount,
      currency,
      category,
      date,
      note: note.trim(),
    });
    setSubmitting(false);
    if (ok !== false) {
      onClose();
    }
  };

  const handleConfirmDelete = async () => {
    if (!entry || submitting) return;
    setSubmitting(true);
    const ok = await onDelete(entry.id);
    setSubmitting(false);
    if (ok !== false) {
      onClose();
    }
  };

  return (
    <Modal
      isOpen={Boolean(entry)}
      title={confirmingDelete ? 'Delete entry?' : 'Edit entry'}
      onClose={onClose}
    >
      {confirmingDelete ? (
        <div className="modal-body">
          <p className="modal-delete-msg">
            Delete this entry? This can&apos;t be undone.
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
          <div className="modal-form-two">
            <div className="field-group">
              <label htmlFor="edit-tx-amount" className="field-label">
                Amount ({currencySymbol})
              </label>
              <input
                id="edit-tx-amount"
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
              <label htmlFor="edit-tx-currency" className="field-label">
                Currency
              </label>
              <select
                id="edit-tx-currency"
                className="select-control"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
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
            <label htmlFor="edit-tx-category" className="field-label">
              Category
            </label>
            <select
              id="edit-tx-category"
              className="select-control"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {categoriesForEntry.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          <div className="field-group">
            <label htmlFor="edit-tx-date" className="field-label">
              Date
            </label>
            <DateField
              id="edit-tx-date"
              value={date}
              onChange={setDate}
              required
            />
          </div>

          <div className="field-group">
            <label htmlFor="edit-tx-note" className="field-label">
              Note <span className="optional-tag">(optional)</span>
            </label>
            <input
              id="edit-tx-note"
              type="text"
              className="input-control"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={60}
              placeholder="Add a note"
            />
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
