function pad(n) {
  return String(n).padStart(2, '0');
}

export function formatDateISO(year, monthIndex, day) {
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const safeDay = Math.max(1, Math.min(day, daysInMonth));
  return `${year}-${pad(monthIndex + 1)}-${pad(safeDay)}`;
}

export function getTodayISO() {
  const d = new Date();
  return formatDateISO(d.getFullYear(), d.getMonth(), d.getDate());
}

export function formatDisplayDate(isoStr) {
  if (!isoStr) return '';
  const [y, m, d] = isoStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortMonthDay(isoStr) {
  if (!isoStr) return '';
  const [y, m, d] = isoStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
