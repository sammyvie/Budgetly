import express from 'express';
import { ExchangeRate } from '../models/index.js';

const router = express.Router();

const FRANKFURTER_URL =
  'https://api.frankfurter.dev/v1/latest?symbols=PHP,NZD,AUD';
const REQUIRED_SYMBOLS = ['PHP', 'NZD', 'AUD'];

// Simple in-memory lock to prevent concurrent duplicate upstream fetches
let inFlightFetchPromise = null;

function normalizeRatesMap(rates) {
  if (!rates) return {};
  if (rates instanceof Map) {
    return Object.fromEntries(rates.entries());
  }
  return { ...rates };
}

function serializeRateDoc(doc, stale = false) {
  const rawRates = normalizeRatesMap(doc.rates);
  return {
    base: doc.base || 'EUR',
    rates: {
      PHP: Number(rawRates.PHP),
      NZD: Number(rawRates.NZD),
      AUD: Number(rawRates.AUD),
    },
    rateDate: doc.rateDate || '',
    fetchedAt: doc.fetchedAt,
    source: doc.source || 'frankfurter',
    stale,
  };
}

function getMaxAgeMs() {
  const parsed = Number(process.env.RATES_MAX_AGE_HOURS);
  const hours = !Number.isNaN(parsed) && parsed > 0 ? parsed : 12;
  return hours * 60 * 60 * 1000;
}

async function fetchAndSaveFromFrankfurter(fetchImpl = fetch) {
  const response = await fetchImpl(FRANKFURTER_URL, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(8000),
  });

  if (!response.ok) {
    throw new Error(`Frankfurter returned HTTP ${response.status}`);
  }

  const data = await response.json();
  if (!data || !data.rates) {
    throw new Error('Frankfurter response missing rates');
  }

  const rates = {};
  for (const code of REQUIRED_SYMBOLS) {
    const val = Number(data.rates[code]);
    if (!Number.isFinite(val) || val <= 0) {
      throw new Error(`Invalid rate for ${code}`);
    }
    rates[code] = val;
  }

  const saved = await ExchangeRate.create({
    base: 'EUR',
    rates,
    rateDate: typeof data.date === 'string' ? data.date : '',
    fetchedAt: new Date(),
    source: 'frankfurter',
  });

  return saved.toObject();
}

/**
 * GET /api/rates/latest
 * Returns the newest ExchangeRate doc if fresher than RATES_MAX_AGE_HOURS;
 * otherwise fetches from Frankfurter (base EUR), saves, and returns it.
 * Falls back to newest saved doc with stale: true on failure, or 503 if none exists.
 */
router.get('/latest', async (req, res) => {
  try {
    const latest = await ExchangeRate.findOne().sort({ fetchedAt: -1 }).lean();
    const maxAgeMs = getMaxAgeMs();
    const isFresh =
      latest &&
      latest.fetchedAt &&
      Date.now() - new Date(latest.fetchedAt).getTime() < maxAgeMs;

    if (isFresh) {
      return res.json(serializeRateDoc(latest, false));
    }

    // Share one in-flight upstream fetch across concurrent requests
    if (!inFlightFetchPromise) {
      const fetchImpl = req.app.get('ratesFetchImpl') || fetch;
      inFlightFetchPromise = fetchAndSaveFromFrankfurter(fetchImpl).finally(
        () => {
          inFlightFetchPromise = null;
        }
      );
    }

    try {
      const freshDoc = await inFlightFetchPromise;
      return res.json(serializeRateDoc(freshDoc, false));
    } catch (fetchErr) {
      console.error('Frankfurter fetch failed:', fetchErr.message);
      if (latest) {
        return res.json(serializeRateDoc(latest, true));
      }
      return res.status(503).json({
        error:
          'Exchange rates are temporarily unavailable. Please try again in a few minutes.',
      });
    }
  } catch (err) {
    console.error('GET /api/rates/latest error:', err.message);
    return res.status(500).json({ error: 'Could not load exchange rates.' });
  }
});

export default router;
