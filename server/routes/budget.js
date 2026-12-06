import express from 'express';
import { z } from 'zod';
import { Budget, User } from '../models/index.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

const saveBudgetSchema = z.object({
  month: z
    .string()
    .regex(MONTH_REGEX, 'month must be YYYY-MM or null.')
    .nullable()
    .optional()
    .default(null),
  amount: z.coerce.number().min(0, 'Budget amount cannot be negative.'),
  currency: z.enum(['PHP', 'NZD', 'AUD']),
});

function firstZodMessage(error) {
  return error.issues?.[0]?.message || 'Invalid input.';
}

function serializeBudget(doc) {
  if (!doc) return null;
  return {
    id: String(doc._id),
    month: doc.month ?? null,
    amount: doc.amount,
    currency: doc.currency,
  };
}

// All /api/budget routes require authentication
router.use(requireAuth);

/**
 * GET /api/budget
 * Returns the logged-in user's default budget (month: null) and optional
 * per-month override (if ?month=YYYY-MM is provided, or all overrides).
 */
router.get('/', async (req, res) => {
  try {
    const monthParam = req.query.month ? String(req.query.month) : null;
    if (monthParam && !MONTH_REGEX.test(monthParam)) {
      return res.status(400).json({ error: 'month must be in YYYY-MM format.' });
    }

    const docs = await Budget.find({ userId: req.userId }).lean();
    const defaultBudget = docs.find((d) => d.month === null) || null;
    const monthOverride = monthParam
      ? docs.find((d) => d.month === monthParam) || null
      : null;
    const overrides = docs
      .filter((d) => d.month !== null)
      .sort((a, b) => b.month.localeCompare(a.month))
      .map(serializeBudget);

    const activeBudget = monthOverride || defaultBudget;

    return res.json({
      defaultBudget: serializeBudget(defaultBudget),
      monthOverride: serializeBudget(monthOverride),
      activeBudget: serializeBudget(activeBudget),
      overrides,
    });
  } catch (err) {
    console.error('GET /api/budget error:', err.message);
    return res.status(500).json({ error: 'Could not load budget.' });
  }
});

/**
 * PUT /api/budget
 * Saves the default budget (month: null) or a per-month override (month: "YYYY-MM").
 */
router.put('/', async (req, res) => {
  const parsed = saveBudgetSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: firstZodMessage(parsed.error) });
  }

  try {
    const { month, amount, currency } = parsed.data;

    const saved = await Budget.findOneAndUpdate(
      { userId: req.userId, month },
      { $set: { amount, currency } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    ).lean();

    // Keep user's preferredCurrency in sync when saving the default budget
    if (month === null) {
      await User.updateOne(
        { _id: req.userId },
        { $set: { preferredCurrency: currency } }
      );
    }

    return res.json({ budget: serializeBudget(saved) });
  } catch (err) {
    console.error('PUT /api/budget error:', err.message);
    return res.status(500).json({ error: 'Could not save budget.' });
  }
});

/**
 * DELETE /api/budget/:month
 * Removes a per-month budget override (YYYY-MM) for the logged-in user.
 */
router.delete('/:month', async (req, res) => {
  const month = String(req.params.month);
  if (!MONTH_REGEX.test(month)) {
    return res.status(400).json({ error: 'month must be in YYYY-MM format.' });
  }

  try {
    const deleted = await Budget.findOneAndDelete({
      userId: req.userId,
      month,
    });
    if (!deleted) {
      return res.status(404).json({ error: 'Monthly override not found.' });
    }
    return res.json({ deleted: true });
  } catch (err) {
    console.error('DELETE /api/budget/:month error:', err.message);
    return res.status(500).json({ error: 'Could not remove monthly override.' });
  }
});

export default router;
