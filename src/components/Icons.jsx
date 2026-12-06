import React from 'react';

const baseProps = {
  width: 22,
  height: 22,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.85,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
};

export function HomeIcon(props) {
  return (
    <svg {...baseProps} {...props}>
      <path d="M3 10.5L12 3l9 7.5" />
      <path d="M5.5 9.5V20a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9.5" />
      <path d="M9.5 21v-6a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v6" />
    </svg>
  );
}

export function GoalsIcon(props) {
  return (
    <svg {...baseProps} {...props}>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function ReportsIcon(props) {
  return (
    <svg {...baseProps} {...props}>
      <path d="M21 12A9 9 0 1 1 12 3" />
      <path d="M21 12h-9V3a9 9 0 0 1 9 9Z" />
    </svg>
  );
}

export function BudgetIcon(props) {
  return (
    <svg {...baseProps} {...props}>
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <path d="M3 10h18" />
      <path d="M7 15h4" />
    </svg>
  );
}

export function IncomeIcon(props) {
  return (
    <svg {...baseProps} {...props}>
      <path d="M3 17l6-6 4 4 8-8" />
      <path d="M15 7h6v6" />
    </svg>
  );
}

export function MoreIcon(props) {
  return (
    <svg {...baseProps} {...props}>
      <circle cx="5.5" cy="12" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="18.5" cy="12" r="1.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function PlusIcon(props) {
  return (
    <svg {...baseProps} {...props}>
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </svg>
  );
}

export function SettingsIcon(props) {
  return (
    <svg {...baseProps} {...props}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
    </svg>
  );
}

export function ChevronLeftIcon(props) {
  return (
    <svg {...baseProps} {...props}>
      <path d="M15 18l-6-6 6-6" />
    </svg>
  );
}

export function ChevronRightIcon(props) {
  return (
    <svg {...baseProps} {...props}>
      <path d="M9 18l6-6-6-6" />
    </svg>
  );
}

export function ChevronDownIcon(props) {
  return (
    <svg {...baseProps} {...props}>
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

export function CheckIcon(props) {
  return (
    <svg {...baseProps} {...props}>
      <path d="M20 6L9 17l-5-5" />
    </svg>
  );
}

export function CloseIcon(props) {
  return (
    <svg {...baseProps} {...props}>
      <path d="M18 6L6 18" />
      <path d="M6 6l12 12" />
    </svg>
  );
}

export function WarningIcon(props) {
  return (
    <svg {...baseProps} {...props}>
      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
      <path d="M12 9v4" />
      <circle cx="12" cy="17" r="0.8" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function CalendarIcon(props) {
  return (
    <svg {...baseProps} {...props}>
      <rect x="3" y="5" width="18" height="16" rx="2.5" />
      <path d="M16 3v4" />
      <path d="M8 3v4" />
      <path d="M3 10h18" />
    </svg>
  );
}

export function BellIcon(props) {
  return (
    <svg {...baseProps} {...props}>
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 8.5-3 8.5h18s-3-1.5-3-8.5" />
      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
    </svg>
  );
}

export function PinIcon(props) {
  return (
    <svg {...baseProps} {...props}>
      <path d="M12 17v5" />
      <path d="M9 4h6l1 6 2 2v2H6v-2l2-2 1-6Z" />
    </svg>
  );
}

export function EditIcon(props) {
  return (
    <svg {...baseProps} {...props}>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5Z" />
    </svg>
  );
}

export function TrashIcon(props) {
  return (
    <svg {...baseProps} {...props}>
      <path d="M3 6h18" />
      <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
    </svg>
  );
}

export function DownloadIcon(props) {
  return (
    <svg {...baseProps} {...props}>
      <path d="M12 3v12" />
      <path d="M7 10l5 5 5-5" />
      <path d="M5 20h14" />
    </svg>
  );
}

export function LogOutIcon(props) {
  return (
    <svg {...baseProps} {...props}>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="M16 17l5-5-5-5" />
      <path d="M21 12H9" />
    </svg>
  );
}

export function WalletLogoIcon(props) {
  return (
    <svg {...baseProps} width={24} height={24} {...props}>
      <rect x="3" y="6" width="18" height="13" rx="3" />
      <path d="M3 10h18" />
      <circle cx="16.5" cy="14.5" r="1.25" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function GoogleIcon(props) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3.02h3.88c2.27-2.09 3.54-5.17 3.54-8.89Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.96-1.07 7.95-2.91l-3.88-3.02c-1.07.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.27v3.12A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.26A7.2 7.2 0 0 1 4.9 12c0-.78.14-1.54.37-2.26V6.62H1.27A12 12 0 0 0 0 12c0 1.94.46 3.77 1.27 5.38l4-3.12Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.78c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.23 0 12 0A12 12 0 0 0 1.27 6.62l4 3.12C6.22 6.89 8.87 4.78 12 4.78Z"
      />
    </svg>
  );
}

/**
 * Unified Icon renderer supporting built-in categories, income categories,
 * goals, reminders, and all 24 custom category icons.
 */
export function AppIcon({ name, size = 20 }) {
  const key = (name || 'other').toLowerCase();
  const props = { ...baseProps, width: size, height: size };

  switch (key) {
    /* Built-in Expense & Income icons */
    case 'food':
      return (
        <svg {...props}>
          <path d="M7 3v7a3 3 0 0 0 6 0V3" />
          <path d="M10 3v18" />
          <path d="M17 3v18" />
          <path d="M17 3a3 3 0 0 1 3 3v4a2 2 0 0 1-2 2h-1" />
        </svg>
      );
    case 'transport':
      return (
        <svg {...props}>
          <rect x="4" y="5" width="16" height="11" rx="2.5" />
          <path d="M4 11h16" />
          <circle cx="8" cy="18.5" r="1.5" />
          <circle cx="16" cy="18.5" r="1.5" />
        </svg>
      );
    case 'bills':
      return (
        <svg {...props}>
          <path d="M6 3h12a1 1 0 0 1 1 1v17l-3-2-2 2-2-2-2 2-2-2-3 2V4a1 1 0 0 1 1-1Z" />
          <path d="M9 8h6" />
          <path d="M9 12h6" />
        </svg>
      );
    case 'shopping':
      return (
        <svg {...props}>
          <path d="M6 8h12l1 12H5L6 8Z" />
          <path d="M9 8V6a3 3 0 0 1 6 0v2" />
        </svg>
      );
    case 'health':
    case 'heart':
      return (
        <svg {...props}>
          <path d="M12 20s-7-4.5-8.5-9A4.8 4.8 0 0 1 12 6.5 4.8 4.8 0 0 1 20.5 11C19 15.5 12 20 12 20Z" />
        </svg>
      );
    case 'fun':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" />
          <path d="M8.5 14.5s1.2 2 3.5 2 3.5-2 3.5-2" />
          <circle cx="9" cy="10" r="0.8" fill="currentColor" stroke="none" />
          <circle cx="15" cy="10" r="0.8" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'salary':
      return (
        <svg {...props}>
          <rect x="3" y="6" width="18" height="12" rx="2" />
          <circle cx="12" cy="12" r="2.5" />
          <path d="M7 9v6" />
          <path d="M17 9v6" />
        </svg>
      );
    case 'freelance':
      return (
        <svg {...props}>
          <rect x="4" y="5" width="16" height="11" rx="2" />
          <path d="M2 19h20" />
          <path d="M9 11l2 2 4-4" />
        </svg>
      );
    case 'gift':
      return (
        <svg {...props}>
          <rect x="3" y="8" width="18" height="4" rx="1" />
          <path d="M5 12v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8" />
          <path d="M12 8v13" />
          <path d="M12 8H8.5a2 2 0 1 1 0-4C11 4 12 8 12 8Z" />
          <path d="M12 8h3.5a2 2 0 1 0 0-4C13 4 12 8 12 8Z" />
        </svg>
      );

    /* 24 Custom Category Icons */
    case 'pet':
      return (
        <svg {...props}>
          <circle cx="7" cy="9.5" r="1.5" />
          <circle cx="10.5" cy="6.5" r="1.5" />
          <circle cx="14.5" cy="6.5" r="1.5" />
          <circle cx="17.5" cy="9.5" r="1.5" />
          <path d="M12 11.5c-2.6 0-4.8 2.2-4.8 4.4 0 1.4 1.1 2.4 2.5 2.4 1 0 1.6-.4 2.3-.4s1.3.4 2.3.4c1.4 0 2.5-1 2.5-2.4 0-2.2-2.2-4.4-4.8-4.4Z" />
        </svg>
      );
    case 'school':
      return (
        <svg {...props}>
          <path d="M2 10l10-5 10 5-10 5-10-5Z" />
          <path d="M6 12v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5" />
          <path d="M22 10v6" />
        </svg>
      );
    case 'car':
      return (
        <svg {...props}>
          <path d="M5 11l2-5h10l2 5" />
          <rect x="3" y="11" width="18" height="6" rx="2" />
          <circle cx="7.5" cy="17.5" r="1.5" />
          <circle cx="16.5" cy="17.5" r="1.5" />
        </svg>
      );
    case 'home':
      return (
        <svg {...props}>
          <path d="M3 10.5L12 3l9 7.5" />
          <path d="M5.5 9.5V20a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9.5" />
        </svg>
      );
    case 'baby':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="8" />
          <path d="M12 4c0 2 1.5 3 3 3" />
          <circle cx="9.5" cy="11.5" r="0.8" fill="currentColor" stroke="none" />
          <circle cx="14.5" cy="11.5" r="0.8" fill="currentColor" stroke="none" />
          <path d="M9.5 15a3.5 3.5 0 0 0 5 0" />
        </svg>
      );
    case 'plane':
      return (
        <svg {...props}>
          <path d="M17.8 19.2L16 11l3.5-3.5a2.12 2.12 0 0 0-3-3L13 8 4.8 6.2 3 8l7 4-3 3-2.5-.5L3 16l3.5 1.5L8 21l1.5-1.5-.5-2.5 3-3 4 7 1.8-1.8Z" />
        </svg>
      );
    case 'church':
      return (
        <svg {...props}>
          <path d="M12 3v5" />
          <path d="M9.5 5.5h5" />
          <path d="M5 21v-9l7-4 7 4v9" />
          <path d="M10 21v-5a2 2 0 0 1 4 0v5" />
        </svg>
      );
    case 'gym':
      return (
        <svg {...props}>
          <path d="M6.5 6.5v11" />
          <path d="M17.5 6.5v11" />
          <path d="M3.5 9v6" />
          <path d="M20.5 9v6" />
          <path d="M6.5 12h11" />
        </svg>
      );
    case 'phone':
      return (
        <svg {...props}>
          <rect x="7" y="2.5" width="10" height="19" rx="2.5" />
          <path d="M11 18h2" />
        </svg>
      );
    case 'coffee':
      return (
        <svg {...props}>
          <path d="M4 9h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9Z" />
          <path d="M16 10h2a2.5 2.5 0 0 1 0 5h-2" />
          <path d="M8 4v2" />
          <path d="M12 4v2" />
        </svg>
      );
    case 'music':
      return (
        <svg {...props}>
          <path d="M9 18V6l11-2v12" />
          <circle cx="6.5" cy="18" r="2.5" />
          <circle cx="17.5" cy="16" r="2.5" />
        </svg>
      );
    case 'book':
      return (
        <svg {...props}>
          <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22V5.5Z" />
          <path d="M8 7h8" />
          <path d="M8 11h6" />
        </svg>
      );
    case 'tools':
      return (
        <svg {...props}>
          <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4l-5.6 5.6a1.8 1.8 0 0 0 2.6 2.6l5.6-5.6a4 4 0 0 0 5.4-5.4l-2.2 2.2-2.6-2.6 2.2-2.2Z" />
        </svg>
      );
    case 'medical':
      return (
        <svg {...props}>
          <rect x="4" y="4" width="16" height="16" rx="3" />
          <path d="M12 8v8" />
          <path d="M8 12h8" />
        </svg>
      );
    case 'savings':
      return (
        <svg {...props}>
          <path d="M5 13a7 7 0 0 1 13-3.5L21 10v4l-2 1v4h-3v-2h-6v2H7v-3.5A6.9 6.9 0 0 1 5 13Z" />
          <path d="M11 8.5h3" />
          <circle cx="16.5" cy="11.5" r="0.8" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'camera':
      return (
        <svg {...props}>
          <path d="M4 8h3l2-2.5h6L17 8h3a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 20 20H4a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 4 8Z" />
          <circle cx="12" cy="14" r="3" />
        </svg>
      );
    case 'laundry':
      return (
        <svg {...props}>
          <rect x="4" y="3" width="16" height="18" rx="2" />
          <path d="M4 7.5h16" />
          <circle cx="12" cy="14" r="4" />
          <path d="M9.5 14c1-1 2 1 5 0" />
        </svg>
      );
    case 'internet':
      return (
        <svg {...props}>
          <path d="M5 12.5a10 10 0 0 1 14 0" />
          <path d="M8.5 15.8a5.5 5.5 0 0 1 7 0" />
          <circle cx="12" cy="19" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'insurance':
      return (
        <svg {...props}>
          <path d="M12 3l7 3v5c0 4.8-3 8.5-7 10-4-1.5-7-5.2-7-10V6l7-3Z" />
          <path d="M9.5 12l1.8 1.8L15 10" />
        </svg>
      );
    case 'plant':
      return (
        <svg {...props}>
          <path d="M12 21v-9" />
          <path d="M12 12C7 12 4 8.5 4 4c4.5 0 8 3 8 8Z" />
          <path d="M12 14c5 0 8-3 8-7.5-4.5 0-8 2.8-8 7.5Z" />
        </svg>
      );
    case 'game':
      return (
        <svg {...props}>
          <rect x="3" y="8" width="18" height="10" rx="4" />
          <path d="M8 11v4" />
          <path d="M6 13h4" />
          <circle cx="15.5" cy="12" r="0.8" fill="currentColor" stroke="none" />
          <circle cx="17.5" cy="14" r="0.8" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'shirt':
      return (
        <svg {...props}>
          <path d="M8 4l4 2 4-2 5 3-2 4-3-1.5V20H8V9.5L5 11 3 7l5-3Z" />
        </svg>
      );

    case 'other':
    default:
      return (
        <svg {...props}>
          <circle cx="6.5" cy="12" r="1.5" fill="currentColor" stroke="none" />
          <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
          <circle cx="17.5" cy="12" r="1.5" fill="currentColor" stroke="none" />
        </svg>
      );
  }
}

export function CategoryIcon({ icon, category, size = 20 }) {
  return <AppIcon name={icon || category} size={size} />;
}
