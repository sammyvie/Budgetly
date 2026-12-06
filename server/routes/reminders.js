import express from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Category, Reminder, Transaction } from '../models/index.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

const dateSchema = z
  .union([z.string().min(1), z.date()])
  .transform((val) => (val instanceof Date ? val : new Date(val)))
  .refine((d) => !Number.isNaN(d.getTime()), 'Please provide a valid due date.');

const createReminderSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Reminder name is required.')
    .max(60, 'Reminder name must be 60 characters or less.'),
  amount: z.coerce.number().positive('Amount must be greater than 0.'),
  currency: z.enum(['PHP', 'NZD', 'AUD']).optional().default('PHP'),
  dueDate: dateSchema,
  repeat: z.enum(['once', 'weekly', 'monthly']).optional().default('monthly'),
  icon: z.string().trim().max(40).optional().default('bills'),
});

const updateReminderSchema = z
  .object({
    name: z.string().trim().min(1).max(60).optional(),
    amount: z.coerce.number().positive('Amount must be greater than 0.').optional(),
    currency: z.enum(['PHP', 'NZD', 'AUD']).optional(),
    dueDate: dateSchema.optional(),
    repeat: z.enum(['once', 'weekly', 'monthly']).optional(),
    icon: z.string().trim().max(40).optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'Provide at least one field to update.',
  });

function firstZodMessage(error) {
  return error.issues?.[0]?.message || 'Invalid input.';
}

function serializeReminder(rem) {
  return {
    id: String(rem._id),
    name: rem.name,
    amount: rem.amount,
    currency: rem.currency,
    dueDate: rem.dueDate,
    repeat: rem.repeat,
    icon: rem.icon || 'bills',
    paid: Boolean(rem.paid),
    paidAt: rem.paidAt || null,
    createdAt: rem.createdAt,
  };
}

function computeNextDueDate(currentDueDate, repeat) {
  const d = new Date(currentDueDate);
  if (repeat === 'weekly') {
    return new Date(
      Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 7, 12, 0, 0)
    );
  }
  if (repeat === 'monthly') {
    const year = d.getUTCFullYear();
    const nextMonth = d.getUTCMonth() + 1;
    const targetDay = d.getUTCDate();
    const lastDayOfNextMonth = new Date(Date.UTC(year, nextMonth + 1, 0)).getUTCDate();
    return new Date(
      Date.UTC(year, nextMonth, Math.min(targetDay, lastDayOfNextMonth), 12, 0, 0)
    );
  }
  return null;
}

async function findBillsCategoryForUser(userId) {
  let category = await Category.findOne({
    userId,
    type: 'expense',
    name: 'Bills',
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
      name: 'Bills',
      icon: 'bills',
      color: '#5a727c',
      isDefault: true,
    });
  }

  return category;
}

// All /api/reminders routes require authentication
router.use(requireAuth);

/**
 * GET /api/reminders
 * Lists all reminders for the logged-in user, sorted by dueDate ascending.
 */
router.get('/', async (req, res) => {
  try {
    const list = await Reminder.find({ userId: req.userId })
      .sort({ dueDate: 1 })
      .lean();
    return res.json({ reminders: list.map(serializeReminder) });
  } catch (err) {
    console.error('GET /api/reminders error:', err.message);
    return res.status(500).json({ error: 'Could not load reminders.' });
  }
});

/**
 * POST /api/reminders
 * Creates a reminder owned by the logged-in user.
 */
router.post('/', async (req, res) => {
  const parsed = createReminderSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: firstZodMessage(parsed.error) });
  }

  try {
    const created = await Reminder.create({
      userId: req.userId,
      ...parsed.data,
      paid: false,
      paidAt: null,
    });

    return res.status(201).json({ reminder: serializeReminder(created) });
  } catch (err) {
    console.error('POST /api/reminders error:', err.message);
    return res.status(500).json({ error: 'Could not create reminder.' });
  }
});

/**
 * PATCH /api/reminders/:id
 * Updates a reminder owned by the logged-in user.
 */
router.patch('/:id', async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ error: 'Reminder not found.' });
  }

  const parsed = updateReminderSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: firstZodMessage(parsed.error) });
  }

  try {
    const updated = await Reminder.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId },
      { $set: parsed.data },
      { new: true, runValidators: true }
    ).lean();

    if (!updated) {
      return res.status(404).json({ error: 'Reminder not found.' });
    }

    return res.json({ reminder: serializeReminder(updated) });
  } catch (err) {
    console.error('PATCH /api/reminders/:id error:', err.message);
    return res.status(500).json({ error: 'Could not update reminder.' });
  }
});

/**
 * DELETE /api/reminders/:id
 * Deletes a reminder owned by the logged-in user.
 */
router.delete('/:id', async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ error: 'Reminder not found.' });
  }

  try {
    const deleted = await Reminder.findOneAndDelete({
      _id: req.params.id,
      userId: req.userId,
    });

    if (!deleted) {
      return res.status(404).json({ error: 'Reminder not found.' });
    }

    return res.json({ deleted: true });
  } catch (err) {
    console.error('DELETE /api/reminders/:id error:', err.message);
    return res.status(500).json({ error: 'Could not delete reminder.' });
  }
});

/**
 * POST /api/reminders/:id/pay
 * Marks a reminder paid, creates a matching expense transaction, and for
 * weekly/monthly repeating reminders, automatically creates the next reminder.
 */
router.post('/:id/pay', async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ error: 'Reminder not found.' });
  }

  try {
    const reminder = await Reminder.findOne({
      _id: req.params.id,
      userId: req.userId,
    });

    if (!reminder) {
      return res.status(404).json({ error: 'Reminder not found.' });
    }

    if (reminder.paid) {
      return res.status(400).json({ error: 'This reminder is already marked as paid.' });
    }

    const now = new Date();
    reminder.paid = true;
    reminder.paidAt = now;
    await reminder.save();

    // Create the matching expense transaction in the user's Bills category
    const billsCategory = await findBillsCategoryForUser(req.userId);
    const transaction = await Transaction.create({
      userId: req.userId,
      type: 'expense',
      amount: reminder.amount,
      currency: reminder.currency,
      categoryId: billsCategory._id,
      date: now,
      note: reminder.name,
    });
    await transaction.populate('categoryId', 'name type icon color');

    // Create next reminder automatically if repeating
    let nextReminder = null;
    const nextDue = computeNextDueDate(reminder.dueDate, reminder.repeat);
    if (nextDue) {
      nextReminder = await Reminder.create({
        userId: req.userId,
        name: reminder.name,
        amount: reminder.amount,
        currency: reminder.currency,
        dueDate: nextDue,
        repeat: reminder.repeat,
        icon: reminder.icon,
        paid: false,
        paidAt: null,
      });
    }

    return res.json({
      reminder: serializeReminder(reminder),
      transaction: {
        id: String(transaction._id),
        type: transaction.type,
        amount: transaction.amount,
        currency: transaction.currency,
        categoryId: String(transaction.categoryId._id),
        category: {
          id: String(transaction.categoryId._id),
          name: transaction.categoryId.name,
          type: transaction.categoryId.type,
          icon: transaction.categoryId.icon,
          color: transaction.categoryId.color,
        },
        date: transaction.date,
        note: transaction.note,
      },
      nextReminder: nextReminder ? serializeReminder(nextReminder) : null,
    });
  } catch (err) {
    console.error('POST /api/reminders/:id/pay error:', err.message);
    return res.status(500).json({ error: 'Could not mark reminder as paid.' });
  }
});

export default router;
