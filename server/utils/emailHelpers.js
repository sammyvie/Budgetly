const WEEKDAY_MAP = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

const CURRENCY_SYMBOLS = {
  PHP: '₱',
  NZD: 'NZ$',
  AUD: 'A$',
  EUR: '€',
};

// Fallback EUR-based rates matching 1 NZD = 33 PHP, 1 AUD = 37 PHP
const FALLBACK_EUR_RATES = {
  EUR: 1,
  PHP: 60,
  NZD: 60 / 33,
  AUD: 60 / 37,
};

const ACCENT_MAROON = '#6B1A2A';

function pad2(n) {
  return String(n).padStart(2, '0');
}

/**
 * Extracts calendar parts (year, month 1..12, day, weekday 0=Sun..6=Sat)
 * for a Date in the given IANA timezone.
 */
export function getZonedDateParts(date, timeZone) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const parts = {};
  for (const part of formatter.formatToParts(date)) {
    parts[part.type] = part.value;
  }

  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    weekday: WEEKDAY_MAP[parts.weekday] ?? 0,
    hour: Number(parts.hour) % 24,
    minute: Number(parts.minute),
    second: Number(parts.second),
  };
}

/**
 * Converts a wall-clock date/time in `timeZone` to the corresponding UTC Date.
 */
export function zonedLocalToUtc(
  year,
  month,
  day,
  hour,
  minute,
  second,
  ms,
  timeZone
) {
  const targetUtcGuess = Date.UTC(year, month - 1, day, hour, minute, second, ms);
  const zonedAtGuess = getZonedDateParts(new Date(targetUtcGuess), timeZone);
  const zonedWallMs = Date.UTC(
    zonedAtGuess.year,
    zonedAtGuess.month - 1,
    zonedAtGuess.day,
    zonedAtGuess.hour,
    zonedAtGuess.minute,
    zonedAtGuess.second,
    ms
  );
  const offsetMs = zonedWallMs - targetUtcGuess;
  return new Date(targetUtcGuess - offsetMs);
}

/**
 * Computes ISO 8601 week key ("YYYY-Www") for a calendar date.
 */
export function getIsoWeekKey(year, month, day) {
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  const dayNum = utcDate.getUTCDay() || 7; // Mon=1..Sun=7
  utcDate.setUTCDate(utcDate.getUTCDate() + 4 - dayNum); // Nearest Thursday
  const isoYear = utcDate.getUTCFullYear();
  const yearStart = new Date(Date.UTC(isoYear, 0, 1));
  const weekNo = Math.ceil(((utcDate - yearStart) / 86400000 + 1) / 7);
  return `${isoYear}-W${pad2(weekNo)}`;
}

/**
 * Computes UTC boundaries for the current ISO week (Mon 00:00..Sun 23:59:59.999)
 * in `timeZone`.
 */
export function getIsoWeekBoundsUtc(year, month, day, timeZone) {
  const cal = new Date(Date.UTC(year, month - 1, day));
  const dayNum = cal.getUTCDay() || 7; // Mon=1..Sun=7
  const monday = new Date(cal);
  monday.setUTCDate(cal.getUTCDate() - (dayNum - 1));
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);

  return {
    start: zonedLocalToUtc(
      monday.getUTCFullYear(),
      monday.getUTCMonth() + 1,
      monday.getUTCDate(),
      0,
      0,
      0,
      0,
      timeZone
    ),
    end: zonedLocalToUtc(
      sunday.getUTCFullYear(),
      sunday.getUTCMonth() + 1,
      sunday.getUTCDate(),
      23,
      59,
      59,
      999,
      timeZone
    ),
  };
}

/**
 * Computes UTC boundaries and "YYYY-MM" key for a calendar month in `timeZone`.
 */
export function getMonthBoundsUtc(year, month, timeZone) {
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return {
    monthKey: `${year}-${pad2(month)}`,
    start: zonedLocalToUtc(year, month, 1, 0, 0, 0, 0, timeZone),
    end: zonedLocalToUtc(year, month, lastDay, 23, 59, 59, 999, timeZone),
  };
}

/**
 * Computes UTC boundaries and "YYYY-MM-DD" key for tomorrow in `timeZone`.
 */
export function getTomorrowBoundsUtc(year, month, day, timeZone) {
  const next = new Date(Date.UTC(year, month - 1, day + 1));
  const ty = next.getUTCFullYear();
  const tm = next.getUTCMonth() + 1;
  const td = next.getUTCDate();

  return {
    dateKey: `${ty}-${pad2(tm)}-${pad2(td)}`,
    start: zonedLocalToUtc(ty, tm, td, 0, 0, 0, 0, timeZone),
    end: zonedLocalToUtc(ty, tm, td, 23, 59, 59, 999, timeZone),
  };
}

/**
 * Returns the "YYYY-MM-DD" calendar key for a Date in `timeZone`.
 */
export function getDateKeyInZone(date, timeZone) {
  const parts = getZonedDateParts(new Date(date), timeZone);
  return `${parts.year}-${pad2(parts.month)}-${pad2(parts.day)}`;
}

/**
 * Formats a Date as a calm, human-friendly calendar date (e.g. "December 9, 2026")
 * in `timeZone`.
 */
export function formatReadableDate(date, timeZone) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(date));
}

/**
 * Normalizes the rates map from the newest ExchangeRate document (against EUR).
 */
export function extractEurRates(exchangeRateDoc) {
  if (!exchangeRateDoc || !exchangeRateDoc.rates) {
    return { ...FALLBACK_EUR_RATES };
  }
  const raw =
    exchangeRateDoc.rates instanceof Map
      ? Object.fromEntries(exchangeRateDoc.rates.entries())
      : exchangeRateDoc.rates;

  return {
    ...FALLBACK_EUR_RATES,
    ...raw,
    EUR: 1,
  };
}

/**
 * Converts an amount between currencies using cross-rates against EUR.
 */
export function convertUsingEurRates(amount, fromCode, toCode, eurRates) {
  if (!amount || fromCode === toCode) return Number(amount) || 0;
  const rateFrom = fromCode === 'EUR' ? 1 : Number(eurRates[fromCode]);
  const rateTo = toCode === 'EUR' ? 1 : Number(eurRates[toCode]);
  if (!rateFrom || !rateTo) return Number(amount) || 0;
  return (Number(amount) / rateFrom) * rateTo;
}

/**
 * Formats an amount in the user's chosen currency for friendly email display.
 */
export function formatEmailMoney(amount, currencyCode) {
  const symbol = CURRENCY_SYMBOLS[currencyCode] || `${currencyCode} `;
  const absVal = Math.abs(Number(amount) || 0);
  const hasCents = Math.abs(absVal - Math.round(absVal)) > 0.004;
  const showDecimals = currencyCode !== 'PHP' && hasCents;

  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(showDecimals ? absVal : Math.round(absVal));

  const sign = amount < 0 ? '-' : '';
  return `${sign}${symbol}${formatted}`;
}

/**
 * Escapes HTML special characters in user-supplied strings.
 */
export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Builds a clean, calm HTML email with inline styles and Budgetly's dark maroon (#6B1A2A) accent.
 */
export function buildBudgetlyEmailHtml({
  heading,
  greeting,
  intro,
  rows = [],
  listTitle = '',
  listItems = [],
  emptyListText = '',
  closing = 'You can adjust these notifications anytime in Budgetly Settings.',
}) {
  const rowsHtml = rows
    .map((row, idx) => {
      const borderTop = idx === 0 ? '' : 'border-top:1px solid #EFE5E8;';
      const valueColor = row.highlight ? ACCENT_MAROON : '#261C1E';
      return (
        `<tr>` +
        `<td style="padding:10px 0;${borderTop}font-size:14px;color:#6E5C60;">${escapeHtml(row.label)}</td>` +
        `<td style="padding:10px 0;${borderTop}font-size:14px;font-weight:700;color:${valueColor};text-align:right;">${escapeHtml(row.value)}</td>` +
        `</tr>`
      );
    })
    .join('');

  let listSectionHtml = '';
  if (listTitle) {
    const bodyHtml =
      listItems.length > 0
        ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">` +
          listItems
            .map((item, idx) => {
              const borderTop = idx === 0 ? '' : 'border-top:1px solid #EFE5E8;';
              return (
                `<tr>` +
                `<td style="padding:8px 0;${borderTop}font-size:14px;color:#261C1E;">${escapeHtml(item.label)}</td>` +
                `<td style="padding:8px 0;${borderTop}font-size:14px;font-weight:600;color:#261C1E;text-align:right;">${escapeHtml(item.value)}</td>` +
                `</tr>`
              );
            })
            .join('') +
          `</table>`
        : `<p style="margin:6px 0 0 0;font-size:14px;color:#6E5C60;">${escapeHtml(emptyListText)}</p>`;

    listSectionHtml =
      `<div style="margin-top:18px;">` +
      `<div style="font-size:12px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:${ACCENT_MAROON};margin-bottom:6px;">${escapeHtml(listTitle)}</div>` +
      bodyHtml +
      `</div>`;
  }

  return (
    `<div style="margin:0;padding:24px 12px;background-color:#FAF7F5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#261C1E;">` +
    `<div style="max-width:520px;margin:0 auto;background-color:#FFFFFF;border:1px solid #EADFE2;border-radius:12px;overflow:hidden;">` +
    `<div style="height:4px;background-color:${ACCENT_MAROON};"></div>` +
    `<div style="padding:22px 24px 24px 24px;">` +
    `<div style="font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:${ACCENT_MAROON};">Budgetly</div>` +
    `<h1 style="margin:8px 0 12px 0;font-size:20px;line-height:1.3;font-weight:700;color:#261C1E;">${escapeHtml(heading)}</h1>` +
    `<p style="margin:0 0 8px 0;font-size:14px;line-height:1.6;color:#261C1E;">${escapeHtml(greeting)}</p>` +
    `<p style="margin:0 0 18px 0;font-size:14px;line-height:1.6;color:#4A3B3F;">${escapeHtml(intro)}</p>` +
    (rowsHtml
      ? `<div style="background-color:#FCF9FA;border:1px solid #EFE5E8;border-radius:8px;padding:4px 16px;">` +
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">${rowsHtml}</table>` +
        `</div>`
      : '') +
    listSectionHtml +
    `<p style="margin:20px 0 0 0;font-size:12px;line-height:1.5;color:#7A686C;">${escapeHtml(closing)}</p>` +
    `</div>` +
    `</div>` +
    `</div>`
  );
}
