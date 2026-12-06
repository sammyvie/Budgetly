import React from 'react';
import { CheckIcon, WarningIcon } from './Icons';
import './Toast.css';

export default function Toast({ message, tone = 'default' }) {
  if (!message) return null;

  const isAlert = tone === 'error' || tone === 'warn' || tone === 'over';

  return (
    <div
      className={`toast toast-${tone}`}
      role={isAlert ? 'alert' : 'status'}
      aria-live={isAlert ? 'assertive' : 'polite'}
    >
      <span className={`toast-icon toast-icon-${tone}`}>
        {isAlert ? <WarningIcon width={15} height={15} /> : <CheckIcon width={16} height={16} />}
      </span>
      <span>{message}</span>
    </div>
  );
}
