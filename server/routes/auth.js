import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { Category, User } from '../models/index.js';
import { requireAuth } from '../middleware/auth.js';
import { buildDefaultCategoriesForUser } from '../utils/defaultCategories.js';

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many attempts. Please wait a few minutes and try again.' },
});

const registerSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password is too long.'),
  name: z
    .string()
    .trim()
    .min(1, 'Please enter your name.')
    .max(60, 'Name must be 60 characters or less.'),
  preferredCurrency: z.enum(['PHP', 'NZD', 'AUD']).optional().default('PHP'),
});

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

function sanitizeUser(user) {
  return {
    id: String(user._id),
    email: user.email,
    name: user.name || '',
    preferredCurrency: user.preferredCurrency || 'PHP',
    notifications: {
      weeklyDigest: user.notifications?.weeklyDigest ?? true,
      billReminders: user.notifications?.billReminders ?? true,
      budgetAlerts: user.notifications?.budgetAlerts ?? true,
    },
    createdAt: user.createdAt,
  };
}

function signToken(userId) {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not configured.');
  }
  return jwt.sign({ userId: String(userId) }, secret, { expiresIn: '7d' });
}

function firstZodMessage(error) {
  return error.issues?.[0]?.message || 'Invalid input.';
}

/**
 * POST /api/auth/register
 * Registers a new user with email + password and seeds their 11 default categories.
 */
router.post('/register', authLimiter, async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: firstZodMessage(parsed.error) });
  }

  try {
    const email = parsed.data.email.toLowerCase();
    const existing = await User.findOne({ email }).select('_id').lean();
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    const user = await User.create({
      email,
      name: parsed.data.name,
      passwordHash,
      preferredCurrency: parsed.data.preferredCurrency,
      notifications: {
        weeklyDigest: true,
        billReminders: true,
        budgetAlerts: true,
      },
    });

    // Seed the 11 default categories (7 expense + 4 income)
    await Category.insertMany(buildDefaultCategoriesForUser(user._id));

    const token = signToken(user._id);
    return res.status(201).json({
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }
    console.error('POST /api/auth/register error:', err.message);
    return res.status(500).json({ error: 'Could not create account.' });
  }
});

/**
 * POST /api/auth/login
 * Authenticates an existing user with email + password and returns a JWT.
 */
router.post('/login', authLimiter, async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: firstZodMessage(parsed.error) });
  }

  try {
    const email = parsed.data.email.toLowerCase();
    const user = await User.findOne({ email });
    if (!user || !user.passwordHash) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = signToken(user._id);
    return res.json({
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    console.error('POST /api/auth/login error:', err.message);
    return res.status(500).json({ error: 'Could not log in.' });
  }
});

/**
 * GET /api/auth/me
 * Returns the currently logged-in user's profile (never passwordHash).
 */
router.get('/me', requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('-passwordHash').lean();
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }
    return res.json({ user: sanitizeUser(user) });
  } catch (err) {
    console.error('GET /api/auth/me error:', err.message);
    return res.status(500).json({ error: 'Could not load user profile.' });
  }
});

export default router;
