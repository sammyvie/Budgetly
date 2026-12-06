import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from './db.js';
import {
  Budget,
  Category,
  Goal,
  Reminder,
  Transaction,
  User,
} from './models/index.js';
import { buildDefaultCategoriesForUser } from './utils/defaultCategories.js';
import {
  getTomorrowBoundsUtc,
  getZonedDateParts,
  zonedLocalToUtc,
} from './utils/emailHelpers.js';

async function runSeed() {
  if (process.env.NODE_ENV === 'production') {
    console.error(
      'Refusing to run seed script when NODE_ENV is "production".'
    );
    process.exit(1);
  }

  const rawEmail = (process.env.SEED_EMAIL || '').trim().toLowerCase();
  const demoPassword = (process.env.SEED_PASSWORD || '').trim();
  if (!rawEmail || demoPassword.length < 8) {
    console.error(
      'Missing SEED_EMAIL or SEED_PASSWORD (min 8 characters) in server/.env.\n' +
        'Set both in server/.env and run "npm run seed" again.'
    );
    process.exit(1);
  }

  await connectDB();

  try {
    const timeZone = process.env.DEFAULT_TIMEZONE || 'Asia/Manila';
    const today = getZonedDateParts(new Date(), timeZone);
    const tomorrow = getTomorrowBoundsUtc(
      today.year,
      today.month,
      today.day,
      timeZone
    );
    const tomorrowNoon = new Date(
      (tomorrow.start.getTime() + tomorrow.end.getTime()) / 2
    );

    const dayInMonth = (daysBack) => {
      const targetDay = Math.max(1, today.day - daysBack);
      return zonedLocalToUtc(
        today.year,
        today.month,
        targetDay,
        12,
        0,
        0,
        0,
        timeZone
      );
    };

    // 1. Find or create demo user (idempotent)
    let user = await User.findOne({ email: rawEmail });
    let userCreated = false;
    if (!user) {
      const passwordHash = await bcrypt.hash(demoPassword, 10);
      user = await User.create({
        email: rawEmail,
        name: 'Sam',
        passwordHash,
        preferredCurrency: 'PHP',
        notifications: {
          weeklyDigest: true,
          billReminders: true,
          budgetAlerts: true,
        },
      });
      userCreated = true;
    }

    // 2. Ensure all 11 default categories exist (upsert, safe on re-run)
    const defaults = buildDefaultCategoriesForUser(user._id);
    for (const cat of defaults) {
      await Category.updateOne(
        { userId: user._id, type: cat.type, name: cat.name },
        { $setOnInsert: cat },
        { upsert: true }
      );
    }

    const allCats = await Category.find({ userId: user._id }).lean();
    const catByKey = new Map(
      allCats.map((c) => [`${c.type}:${c.name}`, c._id])
    );

    // 3. Upsert monthly budget of PHP 20,000
    await Budget.updateOne(
      { userId: user._id, month: null },
      { $setOnInsert: { amount: 20000, currency: 'PHP' } },
      { upsert: true }
    );

    // 4. Seed 10 expenses across this month (skip any that already exist)
    const sampleExpenses = [
      { category: 'Food', note: 'Morning coffee & pastry', amount: 245, currency: 'PHP', date: dayInMonth(0) },
      { category: 'Transport', note: 'Grab ride to work', amount: 320, currency: 'PHP', date: dayInMonth(0) },
      { category: 'Food', note: 'Weekly groceries', amount: 55, currency: 'NZD', date: dayInMonth(1) },
      { category: 'Bills', note: 'Electricity share', amount: 2350, currency: 'PHP', date: dayInMonth(1) },
      { category: 'Health', note: 'Vitamins & pharmacy', amount: 640, currency: 'PHP', date: dayInMonth(2) },
      { category: 'Fun', note: 'Cinema tickets with friends', amount: 24, currency: 'AUD', date: dayInMonth(2) },
      { category: 'Shopping', note: 'Cotton t-shirt & socks', amount: 1150, currency: 'PHP', date: dayInMonth(3) },
      { category: 'Food', note: 'Dinner at local bistro', amount: 780, currency: 'PHP', date: dayInMonth(3) },
      { category: 'Transport', note: 'Train card top-up', amount: 18, currency: 'NZD', date: dayInMonth(4) },
      { category: 'Other', note: 'Laundry pickup', amount: 380, currency: 'PHP', date: dayInMonth(4) },
    ];

    let insertedExpenses = 0;
    for (const item of sampleExpenses) {
      const categoryId =
        catByKey.get(`expense:${item.category}`) ||
        catByKey.get('expense:Other');

      const exists = await Transaction.findOne({
        userId: user._id,
        type: 'expense',
        note: item.note,
        amount: item.amount,
        currency: item.currency,
      })
        .select('_id')
        .lean();

      if (!exists) {
        await Transaction.create({
          userId: user._id,
          type: 'expense',
          amount: item.amount,
          currency: item.currency,
          categoryId,
          date: item.date,
          note: item.note,
        });
        insertedExpenses += 1;
      }
    }

    // 5. Seed 1 unpaid reminder due tomorrow (idempotent)
    const existingReminder = await Reminder.findOne({
      userId: user._id,
      name: 'Phone plan',
      paid: false,
      dueDate: { $gte: tomorrow.start, $lte: tomorrow.end },
    })
      .select('_id')
      .lean();

    let insertedReminders = 0;
    if (!existingReminder) {
      await Reminder.create({
        userId: user._id,
        name: 'Phone plan',
        amount: 799,
        currency: 'PHP',
        dueDate: tomorrowNoon,
        repeat: 'monthly',
        icon: 'phone',
        paid: false,
        paidAt: null,
      });
      insertedReminders = 1;
    }

    // 6. Seed 1 sample pinned goal if user has no goals yet (idempotent)
    const goalCount = await Goal.countDocuments({ userId: user._id });
    if (goalCount === 0) {
      await Goal.create({
        userId: user._id,
        name: 'Emergency fund',
        type: 'save',
        icon: 'savings',
        targetAmount: 100000,
        currentAmount: 42000,
        currency: 'PHP',
        monthlyAmount: 3000,
        pinned: true,
        countTowardBudget: false,
      });
    }

    console.log(`Seed complete for ${rawEmail}:`);
    console.log(`- User: ${userCreated ? 'created (use SEED_PASSWORD from server/.env)' : 'already existed'}`);
    console.log(`- Default budget: PHP 20,000`);
    console.log(`- Expenses added: ${insertedExpenses} (skipped existing)`);
    console.log(`- Reminder due tomorrow added: ${insertedReminders}`);
  } finally {
    await disconnectDB();
  }
}

runSeed().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});
