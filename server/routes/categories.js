import express from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Category, Transaction } from '../models/index.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

const MAX_CUSTOM_PER_TYPE = 10;

const createCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Category name is required.')
    .max(20, 'Category name must be 20 characters or less.'),
  type: z.enum(['expense', 'income']),
  icon: z.string().trim().min(1).max(40).optional().default('other'),
  color: z.string().trim().min(1).max(30).optional().default('#1a7f7f'),
});

const updateCategorySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Category name cannot be empty.')
      .max(20, 'Category name must be 20 characters or less.')
      .optional(),
    icon: z.string().trim().min(1).max(40).optional(),
    color: z.string().trim().min(1).max(30).optional(),
  })
  .refine(
    (data) =>
      data.name !== undefined ||
      data.icon !== undefined ||
      data.color !== undefined,
    { message: 'Provide name, icon, or color to update.' }
  );

function firstZodMessage(error) {
  return error.issues?.[0]?.message || 'Invalid input.';
}

function serializeCategory(cat) {
  return {
    id: String(cat._id),
    name: cat.name,
    type: cat.type,
    icon: cat.icon,
    color: cat.color,
    isDefault: Boolean(cat.isDefault),
  };
}

// All /api/categories routes require authentication
router.use(requireAuth);

/**
 * GET /api/categories
 * Lists the logged-in user's categories (optionally filtered by ?type=expense|income).
 */
router.get('/', async (req, res) => {
  try {
    const filter = { userId: req.userId };
    if (req.query.type === 'expense' || req.query.type === 'income') {
      filter.type = req.query.type;
    }

    const categories = await Category.find(filter)
      .sort({ isDefault: -1, createdAt: 1 })
      .lean();

    // Keep "Other" at the end of each type for a clean grid
    categories.sort((a, b) => {
      if (a.type !== b.type) return a.type.localeCompare(b.type);
      if (a.name === 'Other' && b.name !== 'Other') return 1;
      if (b.name === 'Other' && a.name !== 'Other') return -1;
      return 0;
    });

    return res.json({ categories: categories.map(serializeCategory) });
  } catch (err) {
    console.error('GET /api/categories error:', err.message);
    return res.status(500).json({ error: 'Could not load categories.' });
  }
});

/**
 * POST /api/categories
 * Creates a custom category (max 10 custom per type, no duplicate names per type).
 */
router.post('/', async (req, res) => {
  const parsed = createCategorySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: firstZodMessage(parsed.error) });
  }

  try {
    const { name, type, icon, color } = parsed.data;

    const customCount = await Category.countDocuments({
      userId: req.userId,
      type,
      isDefault: false,
    });
    if (customCount >= MAX_CUSTOM_PER_TYPE) {
      return res.status(400).json({
        error:
          "You've reached 10 custom categories. Delete one in Settings to add another.",
      });
    }

    // Case-insensitive duplicate check within the same user + type
    const existingList = await Category.find({ userId: req.userId, type })
      .select('name')
      .lean();
    if (existingList.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
      return res.status(409).json({ error: `"${name}" already exists.` });
    }

    const created = await Category.create({
      userId: req.userId,
      name,
      type,
      icon,
      color,
      isDefault: false,
    });

    return res.status(201).json({ category: serializeCategory(created) });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: 'A category with that name already exists.' });
    }
    console.error('POST /api/categories error:', err.message);
    return res.status(500).json({ error: 'Could not create category.' });
  }
});

/**
 * PATCH /api/categories/:id
 * Renames or changes the icon/color of a category owned by the logged-in user.
 */
router.patch('/:id', async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ error: 'Category not found.' });
  }

  const parsed = updateCategorySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: firstZodMessage(parsed.error) });
  }

  try {
    const category = await Category.findOne({
      _id: req.params.id,
      userId: req.userId,
    });
    if (!category) {
      return res.status(404).json({ error: 'Category not found.' });
    }

    if (parsed.data.name !== undefined) {
      if (category.isDefault && category.name === 'Other') {
        return res.status(400).json({ error: 'The "Other" category cannot be renamed.' });
      }
      const siblings = await Category.find({
        userId: req.userId,
        type: category.type,
        _id: { $ne: category._id },
      })
        .select('name')
        .lean();

      if (
        siblings.some(
          (c) => c.name.toLowerCase() === parsed.data.name.toLowerCase()
        )
      ) {
        return res
          .status(409)
          .json({ error: `"${parsed.data.name}" already exists.` });
      }
      category.name = parsed.data.name;
    }

    if (parsed.data.icon !== undefined) category.icon = parsed.data.icon;
    if (parsed.data.color !== undefined) category.color = parsed.data.color;

    await category.save();
    return res.json({ category: serializeCategory(category) });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: 'A category with that name already exists.' });
    }
    console.error('PATCH /api/categories/:id error:', err.message);
    return res.status(500).json({ error: 'Could not update category.' });
  }
});

/**
 * DELETE /api/categories/:id
 * Deletes a custom category owned by the logged-in user and moves its
 * transactions to that user's "Other" category of the same type.
 */
router.delete('/:id', async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ error: 'Category not found.' });
  }

  try {
    const category = await Category.findOne({
      _id: req.params.id,
      userId: req.userId,
    });
    if (!category) {
      return res.status(404).json({ error: 'Category not found.' });
    }

    if (category.isDefault) {
      return res.status(400).json({ error: 'Default categories cannot be deleted.' });
    }

    // Find (or recreate if ever missing) the user's "Other" category for the same type
    let otherCategory = await Category.findOne({
      userId: req.userId,
      type: category.type,
      name: 'Other',
    });

    if (!otherCategory) {
      otherCategory = await Category.create({
        userId: req.userId,
        type: category.type,
        name: 'Other',
        icon: 'other',
        color: '#8ea09e',
        isDefault: true,
      });
    }

    // Move all of this user's transactions in the deleted category to "Other"
    const moveResult = await Transaction.updateMany(
      { userId: req.userId, categoryId: category._id },
      { $set: { categoryId: otherCategory._id } }
    );

    await Category.deleteOne({ _id: category._id, userId: req.userId });

    return res.json({
      deleted: true,
      movedTransactions: moveResult.modifiedCount,
      fallbackCategoryId: String(otherCategory._id),
    });
  } catch (err) {
    console.error('DELETE /api/categories/:id error:', err.message);
    return res.status(500).json({ error: 'Could not delete category.' });
  }
});

export default router;
