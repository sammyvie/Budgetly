import express from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Category, Goal, Transaction } from '../models/index.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

const optionalDateSchema = z
  .union([z.string(), z.date(), z.null()])
  .optional()
  .transform((val) => {
    if (!val) return null;
    const d = val instanceof Date ? val : new Date(val);
    return Number.isNaN(d.getTime()) ? 'INVALID' : d;
  })
  .refine((val) => val !== 'INVALID', 'Please provide a valid date.');

const optionalNullableNumber = z
  .union([z.coerce.number().min(0), z.literal(''), z.null()])
  .optional()
  .transform((v) => (v === '' || v === undefined ? null : v));

const createGoalSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Goal name is required.')
    .max(60, 'Goal name must be 60 characters or less.'),
  type: z.enum(['save', 'payoff']),
  icon: z.string().trim().max(40).optional(),
  targetAmount: z.coerce.number().positive('Target amount must be greater than 0.'),
  currentAmount: z.coerce.number().min(0).optional().default(0),
  currency: z.enum(['PHP', 'NZD', 'AUD']).optional().default('PHP'),
  monthlyAmount: z.coerce.number().min(0).optional().default(0),
  targetDate: optionalDateSchema,
  pinned: z.boolean().optional().default(false),
  interestRate: optionalNullableNumber,
  termYears: optionalNullableNumber,
  countTowardBudget: z.boolean().optional().default(false),
});

const updateGoalSchema = z
  .object({
    name: z.string().trim().min(1).max(60).optional(),
    type: z.enum(['save', 'payoff']).optional(),
    icon: z.string().trim().max(40).optional(),
    targetAmount: z.coerce.number().positive().optional(),
    currentAmount: z.coerce.number().min(0).optional(),
    currency: z.enum(['PHP', 'NZD', 'AUD']).optional(),
    monthlyAmount: z.coerce.number().min(0).optional(),
    targetDate: optionalDateSchema,
    pinned: z.boolean().optional(),
    interestRate: optionalNullableNumber,
    termYears: optionalNullableNumber,
    countTowardBudget: z.boolean().optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'Provide at least one field to update.',
  });

const contributionSchema = z.object({
  amount: z.coerce.number().positive('Contribution amount must be greater than 0.'),
  date: optionalDateSchema,
});

const updateContributionSchema = z
  .object({
    amount: z.coerce
      .number()
      .positive('Contribution amount must be greater than 0.')
      .optional(),
    date: optionalDateSchema,
  })
  .refine((obj) => obj.amount !== undefined || obj.date !== undefined, {
    message: 'Provide an amount or date to update.',
  });

function firstZodMessage(error) {
  return error.issues?.[0]?.message || 'Invalid input.';
}

function serializeGoal(goal) {
  return {
    id: String(goal._id),
    name: goal.name,
    type: goal.type,
    icon: goal.icon || (goal.type === 'payoff' ? 'home' : 'savings'),
    targetAmount: goal.targetAmount,
    currentAmount: goal.currentAmount,
    currency: goal.currency,
    monthlyAmount: goal.monthlyAmount,
    targetDate: goal.targetDate || null,
    pinned: Boolean(goal.pinned),
    interestRate: goal.interestRate ?? null,
    termYears: goal.termYears ?? null,
    countTowardBudget: Boolean(goal.countTowardBudget),
    contributions: (goal.contributions || []).map((c) => ({
      date: c.date,
      amount: c.amount,
    })),
    createdAt: goal.createdAt,
  };
}

async function findGoalExpenseCategory(userId, goalType) {
  const preferredName = goalType === 'payoff' ? 'Bills' : 'Other';
  let category = await Category.findOne({
    userId,
    type: 'expense',
    name: preferredName,
  }).lean();

  if (!category) {
    category = await Category.findOne({
      userId,
      type: 'expense',
      name: 'Other',
    }).lean();
  }

  if (!category) {
    category = await Category.create({
      userId,
      type: 'expense',
      name: preferredName,
      icon: preferredName === 'Bills' ? 'bills' : 'other',
      color: '#5a727c',
      isDefault: true,
    });
  }

  return category;
}

// All /api/goals routes require authentication
router.use(requireAuth);

/**
 * GET /api/goals
 * Lists all goals owned by the logged-in user.
 */
router.get('/', async (req, res) => {
  try {
    const list = await Goal.find({ userId: req.userId })
      .sort({ pinned: -1, createdAt: -1 })
      .lean();
    return res.json({ goals: list.map(serializeGoal) });
  } catch (err) {
    console.error('GET /api/goals error:', err.message);
    return res.status(500).json({ error: 'Could not load goals.' });
  }
});

/**
 * POST /api/goals
 * Creates a new goal owned by the logged-in user.
 */
router.post('/', async (req, res) => {
  const parsed = createGoalSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: firstZodMessage(parsed.error) });
  }

  try {
    const data = parsed.data;
    if (data.pinned) {
      await Goal.updateMany({ userId: req.userId }, { $set: { pinned: false } });
    }

    const created = await Goal.create({
      userId: req.userId,
      ...data,
      icon: data.icon || (data.type === 'payoff' ? 'home' : 'savings'),
      contributions: [],
    });

    return res.status(201).json({ goal: serializeGoal(created) });
  } catch (err) {
    console.error('POST /api/goals error:', err.message);
    return res.status(500).json({ error: 'Could not create goal.' });
  }
});

/**
 * PATCH /api/goals/:id
 * Updates a goal owned by the logged-in user.
 */
router.patch('/:id', async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ error: 'Goal not found.' });
  }

  const parsed = updateGoalSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: firstZodMessage(parsed.error) });
  }

  try {
    const existing = await Goal.findOne({
      _id: req.params.id,
      userId: req.userId,
    });
    if (!existing) {
      return res.status(404).json({ error: 'Goal not found.' });
    }

    if (parsed.data.pinned === true) {
      await Goal.updateMany(
        { userId: req.userId, _id: { $ne: existing._id } },
        { $set: { pinned: false } }
      );
    }

    Object.assign(existing, parsed.data);
    await existing.save();

    return res.json({ goal: serializeGoal(existing) });
  } catch (err) {
    console.error('PATCH /api/goals/:id error:', err.message);
    return res.status(500).json({ error: 'Could not update goal.' });
  }
});

/**
 * DELETE /api/goals/:id
 * Deletes a goal owned by the logged-in user.
 */
router.delete('/:id', async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ error: 'Goal not found.' });
  }

  try {
    const deleted = await Goal.findOneAndDelete({
      _id: req.params.id,
      userId: req.userId,
    });
    if (!deleted) {
      return res.status(404).json({ error: 'Goal not found.' });
    }
    return res.json({ deleted: true });
  } catch (err) {
    console.error('DELETE /api/goals/:id error:', err.message);
    return res.status(500).json({ error: 'Could not delete goal.' });
  }
});

/**
 * POST /api/goals/:id/contributions
 * Increases currentAmount, appends { date, amount } to contributions,
 * and if countTowardBudget is true, also creates a matching expense transaction.
 */
router.post('/:id/contributions', async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ error: 'Goal not found.' });
  }

  const parsed = contributionSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: firstZodMessage(parsed.error) });
  }

  try {
    const goal = await Goal.findOne({
      _id: req.params.id,
      userId: req.userId,
    });
    if (!goal) {
      return res.status(404).json({ error: 'Goal not found.' });
    }

    const contribDate = parsed.data.date || new Date();
    const contribAmount = parsed.data.amount;

    goal.currentAmount = (goal.currentAmount || 0) + contribAmount;
    goal.contributions.push({ date: contribDate, amount: contribAmount });
    await goal.save();

    let createdTransaction = null;
    if (goal.countTowardBudget) {
      const category = await findGoalExpenseCategory(req.userId, goal.type);
      const tx = await Transaction.create({
        userId: req.userId,
        type: 'expense',
        amount: contribAmount,
        currency: goal.currency,
        categoryId: category._id,
        date: contribDate,
        note: goal.name,
      });
      await tx.populate('categoryId', 'name type icon color');
      createdTransaction = {
        id: String(tx._id),
        type: tx.type,
        amount: tx.amount,
        currency: tx.currency,
        categoryId: String(tx.categoryId._id),
        category: {
          id: String(tx.categoryId._id),
          name: tx.categoryId.name,
          type: tx.categoryId.type,
          icon: tx.categoryId.icon,
          color: tx.categoryId.color,
        },
        date: tx.date,
        note: tx.note,
      };
    }

    return res.status(201).json({
      goal: serializeGoal(goal),
      transaction: createdTransaction,
    });
  } catch (err) {
    console.error('POST /api/goals/:id/contributions error:', err.message);
    return res.status(500).json({ error: 'Could not log contribution.' });
  }
});

/**
 * PATCH /api/goals/:id/contributions/:index
 * Edits a logged contribution amount/date and adjusts currentAmount accordingly.
 */
router.patch('/:id/contributions/:index', async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ error: 'Goal not found.' });
  }

  const index = Number(req.params.index);
  if (!Number.isInteger(index) || index < 0) {
    return res.status(400).json({ error: 'Invalid contribution index.' });
  }

  const parsed = updateContributionSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: firstZodMessage(parsed.error) });
  }

  try {
    const goal = await Goal.findOne({
      _id: req.params.id,
      userId: req.userId,
    });
    if (!goal) {
      return res.status(404).json({ error: 'Goal not found.' });
    }

    if (index >= goal.contributions.length) {
      return res.status(404).json({ error: 'Contribution not found.' });
    }

    const entry = goal.contributions[index];
    const oldAmount = Number(entry.amount) || 0;

    if (parsed.data.amount !== undefined) {
      const nextAmount = parsed.data.amount;
      entry.amount = nextAmount;
      goal.currentAmount = Math.max(0, (goal.currentAmount || 0) - oldAmount + nextAmount);
    }

    if (parsed.data.date) {
      entry.date = parsed.data.date;
    }

    await goal.save();
    return res.json({ goal: serializeGoal(goal) });
  } catch (err) {
    console.error('PATCH /api/goals/:id/contributions/:index error:', err.message);
    return res.status(500).json({ error: 'Could not update contribution.' });
  }
});

/**
 * DELETE /api/goals/:id/contributions/:index
 * Removes a logged contribution and subtracts its amount from currentAmount.
 */
router.delete('/:id/contributions/:index', async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ error: 'Goal not found.' });
  }

  const index = Number(req.params.index);
  if (!Number.isInteger(index) || index < 0) {
    return res.status(400).json({ error: 'Invalid contribution index.' });
  }

  try {
    const goal = await Goal.findOne({
      _id: req.params.id,
      userId: req.userId,
    });
    if (!goal) {
      return res.status(404).json({ error: 'Goal not found.' });
    }

    if (index >= goal.contributions.length) {
      return res.status(404).json({ error: 'Contribution not found.' });
    }

    const [removed] = goal.contributions.splice(index, 1);
    const removedAmount = Number(removed?.amount) || 0;
    goal.currentAmount = Math.max(0, (goal.currentAmount || 0) - removedAmount);

    await goal.save();
    return res.json({ goal: serializeGoal(goal) });
  } catch (err) {
    console.error('DELETE /api/goals/:id/contributions/:index error:', err.message);
    return res.status(500).json({ error: 'Could not delete contribution.' });
  }
});

export default router;
