import express from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Category, Transaction } from '../models/index.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

const dateSchema = z
  .union([z.string().min(1), z.date()])
  .transform((val) => (val instanceof Date ? val : new Date(val)))
  .refine((d) => !Number.isNaN(d.getTime()), 'Please provide a valid date.');

const createTxSchema = z.object({
  type: z.enum(['expense', 'income']),
  amount: z.coerce.number().positive('Amount must be greater than 0.'),
  currency: z.enum(['PHP', 'NZD', 'AUD']),
  categoryId: z
    .string()
    .refine((v) => mongoose.Types.ObjectId.isValid(v), 'Invalid category.'),
  date: dateSchema,
  note: z.string().trim().max(120, 'Note must be 120 characters or less.').optional().default(''),
});

const updateTxSchema = z
  .object({
    type: z.enum(['expense', 'income']).optional(),
    amount: z.coerce.number().positive('Amount must be greater than 0.').optional(),
    currency: z.enum(['PHP', 'NZD', 'AUD']).optional(),
    categoryId: z
      .string()
      .refine((v) => mongoose.Types.ObjectId.isValid(v), 'Invalid category.')
      .optional(),
    date: dateSchema.optional(),
    note: z.string().trim().max(120, 'Note must be 120 characters or less.').optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'Provide at least one field to update.',
  });

function firstZodMessage(error) {
  return error.issues?.[0]?.message || 'Invalid input.';
}

function serializeTransaction(tx) {
  const populatedCat =
    tx.categoryId && typeof tx.categoryId === 'object' && tx.categoryId.name
      ? {
          id: String(tx.categoryId._id),
          name: tx.categoryId.name,
          type: tx.categoryId.type,
          icon: tx.categoryId.icon,
          color: tx.categoryId.color,
        }
      : null;

  return {
    id: String(tx._id),
    type: tx.type,
    amount: tx.amount,
    currency: tx.currency,
    categoryId: populatedCat ? populatedCat.id : String(tx.categoryId),
    category: populatedCat,
    date: tx.date,
    note: tx.note || '',
    createdAt: tx.createdAt,
    updatedAt: tx.updatedAt,
  };
}

// All /api/transactions routes require authentication
router.use(requireAuth);

/**
 * GET /api/transactions
 * Lists the logged-in user's transactions.
 * Optional query filters: ?month=YYYY-MM, ?type=expense|income, ?categoryId=<id>
 */
router.get('/', async (req, res) => {
  try {
    const filter = { userId: req.userId };

    if (req.query.type === 'expense' || req.query.type === 'income') {
      filter.type = req.query.type;
    }

    if (req.query.categoryId) {
      if (!mongoose.Types.ObjectId.isValid(String(req.query.categoryId))) {
        return res.status(400).json({ error: 'Invalid categoryId filter.' });
      }
      filter.categoryId = req.query.categoryId;
    }

    if (req.query.month) {
      const monthStr = String(req.query.month);
      if (!MONTH_REGEX.test(monthStr)) {
        return res.status(400).json({ error: 'month must be in YYYY-MM format.' });
      }
      const [y, m] = monthStr.split('-').map(Number);
      const start = new Date(Date.UTC(y, m - 1, 1, 0, 0, 0, 0));
      const end = new Date(Date.UTC(y, m, 0, 23, 59, 59, 999));
      filter.date = { $gte: start, $lte: end };
    }

    const list = await Transaction.find(filter)
      .populate('categoryId', 'name type icon color')
      .sort({ date: -1, createdAt: -1 })
      .lean();

    return res.json({ transactions: list.map(serializeTransaction) });
  } catch (err) {
    console.error('GET /api/transactions error:', err.message);
    return res.status(500).json({ error: 'Could not load transactions.' });
  }
});

/**
 * POST /api/transactions
 * Creates a transaction storing the ORIGINAL amount and currency.
 */
router.post('/', async (req, res) => {
  const parsed = createTxSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: firstZodMessage(parsed.error) });
  }

  try {
    const { type, amount, currency, categoryId, date, note } = parsed.data;

    // Verify category belongs to the logged-in user and matches the entry type
    const category = await Category.findOne({
      _id: categoryId,
      userId: req.userId,
    }).lean();

    if (!category) {
      return res.status(404).json({ error: 'Category not found.' });
    }
    if (category.type !== type) {
      return res
        .status(400)
        .json({ error: `Category "${category.name}" is for ${category.type} entries.` });
    }

    const created = await Transaction.create({
      userId: req.userId,
      type,
      amount,
      currency,
      categoryId: category._id,
      date,
      note,
    });

    await created.populate('categoryId', 'name type icon color');
    return res.status(201).json({ transaction: serializeTransaction(created) });
  } catch (err) {
    console.error('POST /api/transactions error:', err.message);
    return res.status(500).json({ error: 'Could not create transaction.' });
  }
});

/**
 * PATCH /api/transactions/:id
 * Updates a transaction owned by the logged-in user.
 */
router.patch('/:id', async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ error: 'Transaction not found.' });
  }

  const parsed = updateTxSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: firstZodMessage(parsed.error) });
  }

  try {
    const tx = await Transaction.findOne({
      _id: req.params.id,
      userId: req.userId,
    });
    if (!tx) {
      return res.status(404).json({ error: 'Transaction not found.' });
    }

    const nextType = parsed.data.type ?? tx.type;
    const nextCategoryId = parsed.data.categoryId ?? String(tx.categoryId);

    if (parsed.data.categoryId !== undefined || parsed.data.type !== undefined) {
      const category = await Category.findOne({
        _id: nextCategoryId,
        userId: req.userId,
      }).lean();

      if (!category) {
        return res.status(404).json({ error: 'Category not found.' });
      }
      if (category.type !== nextType) {
        return res
          .status(400)
          .json({ error: `Category "${category.name}" is for ${category.type} entries.` });
      }
      tx.categoryId = category._id;
    }

    if (parsed.data.type !== undefined) tx.type = parsed.data.type;
    if (parsed.data.amount !== undefined) tx.amount = parsed.data.amount;
    if (parsed.data.currency !== undefined) tx.currency = parsed.data.currency;
    if (parsed.data.date !== undefined) tx.date = parsed.data.date;
    if (parsed.data.note !== undefined) tx.note = parsed.data.note;

    await tx.save();
    await tx.populate('categoryId', 'name type icon color');
    return res.json({ transaction: serializeTransaction(tx) });
  } catch (err) {
    console.error('PATCH /api/transactions/:id error:', err.message);
    return res.status(500).json({ error: 'Could not update transaction.' });
  }
});

/**
 * DELETE /api/transactions/:id
 * Deletes a transaction owned by the logged-in user.
 */
router.delete('/:id', async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ error: 'Transaction not found.' });
  }

  try {
    const deleted = await Transaction.findOneAndDelete({
      _id: req.params.id,
      userId: req.userId,
    });

    if (!deleted) {
      return res.status(404).json({ error: 'Transaction not found.' });
    }

    return res.json({ deleted: true });
  } catch (err) {
    console.error('DELETE /api/transactions/:id error:', err.message);
    return res.status(500).json({ error: 'Could not delete transaction.' });
  }
});

export default router;
