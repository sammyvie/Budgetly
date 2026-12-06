import express from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import {
  Budget,
  Category,
  EmailLog,
  Goal,
  Reminder,
  Transaction,
  User,
} from '../models/index.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

const notificationsSchema = z
  .object({
    weeklyDigest: z.boolean().optional(),
    billReminders: z.boolean().optional(),
    budgetAlerts: z.boolean().optional(),
  })
  .refine(
    (data) =>
      data.weeklyDigest !== undefined ||
      data.billReminders !== undefined ||
      data.budgetAlerts !== undefined,
    {
      message:
        'Provide at least one switch: weeklyDigest, billReminders, or budgetAlerts.',
    }
  );

const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Please enter your name.')
    .max(60, 'Name must be 60 characters or less.'),
});

const deleteAccountSchema = z.object({
  password: z.string().min(1, 'Please confirm your password to delete your account.'),
});

function firstZodMessage(error) {
  return error.issues?.[0]?.message || 'Invalid input.';
}

// All /api/me routes require authentication
router.use(requireAuth);

/**
 * PATCH /api/me
 * Updates the logged-in user's own display name only.
 */
router.patch('/', async (req, res) => {
  const parsed = updateProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: firstZodMessage(parsed.error) });
  }

  try {
    const updatedUser = await User.findByIdAndUpdate(
      req.userId,
      { $set: { name: parsed.data.name } },
      { new: true, runValidators: true }
    )
      .select('_id email name preferredCurrency notifications')
      .lean();

    if (!updatedUser) {
      return res.status(404).json({ error: 'User not found.' });
    }

    return res.json({
      user: {
        id: String(updatedUser._id),
        email: updatedUser.email,
        name: updatedUser.name || '',
        preferredCurrency: updatedUser.preferredCurrency || 'PHP',
        notifications: {
          weeklyDigest: updatedUser.notifications?.weeklyDigest ?? true,
          billReminders: updatedUser.notifications?.billReminders ?? true,
          budgetAlerts: updatedUser.notifications?.budgetAlerts ?? true,
        },
      },
    });
  } catch (err) {
    console.error('PATCH /api/me error:', err.message);
    return res.status(500).json({ error: 'Could not update your name.' });
  }
});

/**
 * PATCH /api/me/notifications
 * Updates the logged-in user's own notification switches.
 */
router.patch('/notifications', async (req, res) => {
  const parsed = notificationsSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: firstZodMessage(parsed.error) });
  }

  try {
    const updateFields = {};
    if (parsed.data.weeklyDigest !== undefined) {
      updateFields['notifications.weeklyDigest'] = parsed.data.weeklyDigest;
    }
    if (parsed.data.billReminders !== undefined) {
      updateFields['notifications.billReminders'] = parsed.data.billReminders;
    }
    if (parsed.data.budgetAlerts !== undefined) {
      updateFields['notifications.budgetAlerts'] = parsed.data.budgetAlerts;
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.userId,
      { $set: updateFields },
      { new: true, runValidators: true }
    )
      .select('notifications')
      .lean();

    if (!updatedUser) {
      return res.status(404).json({ error: 'User not found.' });
    }

    return res.json({
      notifications: {
        weeklyDigest: updatedUser.notifications?.weeklyDigest ?? true,
        billReminders: updatedUser.notifications?.billReminders ?? true,
        budgetAlerts: updatedUser.notifications?.budgetAlerts ?? true,
      },
    });
  } catch (err) {
    console.error('PATCH /api/me/notifications error:', err.message);
    return res.status(500).json({ error: 'Could not update notification settings.' });
  }
});

/**
 * DELETE /api/me
 * Confirms the user's password and deletes their account and all their data.
 */
router.delete('/', async (req, res) => {
  const parsed = deleteAccountSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: firstZodMessage(parsed.error) });
  }

  try {
    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const passwordMatches = await bcrypt.compare(
      parsed.data.password,
      user.passwordHash
    );
    if (!passwordMatches) {
      return res
        .status(401)
        .json({ error: 'Password is incorrect.', code: 'wrong_password' });
    }

    await Promise.all([
      Transaction.deleteMany({ userId: req.userId }),
      Category.deleteMany({ userId: req.userId }),
      Budget.deleteMany({ userId: req.userId }),
      Reminder.deleteMany({ userId: req.userId }),
      Goal.deleteMany({ userId: req.userId }),
      EmailLog.deleteMany({ userId: req.userId }),
    ]);

    await User.deleteOne({ _id: req.userId });

    return res.json({ deleted: true });
  } catch (err) {
    console.error('DELETE /api/me error:', err.message);
    return res.status(500).json({ error: 'Could not delete account.' });
  }
});

export default router;
