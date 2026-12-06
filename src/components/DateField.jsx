import React, { useRef } from 'react';
import { formatDisplayDate } from '../data/dates';
import { CalendarIcon } from './Icons';
import './DateField.css';

/**
 * Displays a clear human-friendly date ("Dec 5, 2026") while preserving the
 * native browser date picker on tap/click.
 */
export default function DateField({ id, value, onChange, required = false, placeholder = 'Pick a date' }) {
  const inputRef = useRef(null);

  const handleOpenPicker = () => {
    if (inputRef.current && typeof inputRef.current.showPicker === 'function') {
      try {
        inputRef.current.showPicker();
      } catch {
        inputRef.current.focus();
      }
    } else if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  return (
    <div className="date-field-wrap" onClick={handleOpenPicker}>
      <span className={`date-field-text ${!value ? 'is-placeholder' : ''}`}>
        {value ? formatDisplayDate(value) : placeholder}
      </span>
      <span className="date-field-icon">
        <CalendarIcon width={18} height={18} />
      </span>
      <input
        ref={inputRef}
        id={id}
        type="date"
        className="date-field-native"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        aria-label={value ? formatDisplayDate(value) : placeholder}
      />
    </div>
  );
}
