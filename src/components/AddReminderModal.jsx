import React, { useState } from 'react';
import { CURRENCY_MAP } from '../data/currencies';
import { getTodayISO } from '../data/dates';
import Modal from './Modal';
import DateField from './DateField';

export default function AddReminderModal({ isOpen, onClose, defaultCurrency, onSave }) {
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState(getTodayISO);
  const [repeat, setRepeat] = useState('monthly');

  const currencySymbol = CURRENCY_MAP[defaultCurrency]?.symbol ?? '₱';
  const numericAmount = parseFloat(amount);
  const isValid = name.trim().length > 0 && !Number.isNaN(numericAmount) && numericAmount > 0 && Boolean(dueDate);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!isValid) return;

    onSave({
      id: `rem-${Date.now()}`,
      name: name.trim(),
      amount: numericAmount,
      currency: defaultCurrency,
      dueDate,
      repeat,
      icon: 'bills',
      paid: false,
      paidDate: null,
    });

    setName('');
    setAmount('');
    setDueDate(getTodayISO());
    setRepeat('monthly');
    onClose();
  };

  return (
    <Modal isOpen={isOpen} title="Add reminder" onClose={onClose}>
      <form className="modal-body" onSubmit={handleSubmit}>
        <div className="field-group">
          <label htmlFor="rem-name" className="field-label">
            Name
          </label>
          <input
            id="rem-name"
            type="text"
            className="input-control"
            placeholder="e.g. Water bill"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={50}
            autoFocus
            required
          />
        </div>

        <div className="field-group">
          <label htmlFor="rem-amount" className="field-label">
            Amount ({currencySymbol})
          </label>
          <input
            id="rem-amount"
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            className="input-control"
            placeholder="0"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
        </div>

        <div className="field-group">
          <label htmlFor="rem-due" className="field-label">
            Due date
          </label>
          <DateField
            id="rem-due"
            value={dueDate}
            onChange={setDueDate}
            required
          />
        </div>

        <div className="field-group">
          <label htmlFor="rem-repeat" className="field-label">
            Repeat
          </label>
          <select
            id="rem-repeat"
            className="select-control"
            value={repeat}
            onChange={(e) => setRepeat(e.target.value)}
          >
            <option value="once">Once</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </select>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={!isValid}>
            Save reminder
          </button>
        </div>
      </form>
    </Modal>
  );
}
