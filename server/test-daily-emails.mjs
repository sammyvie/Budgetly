import 'dotenv/config';
import assert from 'node:assert/strict';
import http from 'node:http';
import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from './db.js';
import { createApp } from './app.js';
import {
  Budget,
  Category,
  EmailLog,
  Reminder,
  Transaction,
  User,
} from './models/index.js';
import {
  getTomorrowBoundsUtc,
  getZonedDateParts,
  zonedLocalToUtc,
} from './utils/emailHelpers.js';

function requestJson(baseUrl, path, apiKey) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, baseUrl);
    const headers = {};
    if (apiKey !== undefined) headers['x-api-key'] = apiKey;
    const req = http.request(url, { method: 'GET', headers }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve({ status: res.statusCode, json: JSON.parse(raw) });
      });
    });
    req.on('error', reject);
    req.end();
  });
}

async function runDailyEmailsTests() {
  await connectDB();
  const app = createApp();
  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const apiKey = process.env.INTERNAL_API_KEY;
  assert.ok(apiKey, 'INTERNAL_API_KEY must be set in server/.env');

  const timeZone =
    process.env.TIMEZONE || process.env.DEFAULT_TIMEZONE || 'Asia/Manila';
  const now = new Date();
  const todayParts = getZonedDateParts(now, timeZone);
  const tomorrow = getTomorrowBoundsUtc(
    todayParts.year,
    todayParts.month,
    todayParts.day,
    timeZone
  );
  const todayNoonUtc = zonedLocalToUtc(
    todayParts.year,
    todayParts.month,
    todayParts.day,
    12,
    0,
    0,
    0,
    timeZone
  );
  const tomorrowNoonUtc = new Date(tomorrow.start.getTime() + 12 * 3600 * 1000);
  const inFiveDaysUtc = new Date(todayNoonUtc.getTime() + 5 * 86400000);

  const stamp = Date.now();
  const emailActive = `daily-test-active-${stamp}@example.com`;
  const emailOff = `daily-test-off-${stamp}@example.com`;
  const emailNzd = `daily-test-nzd-${stamp}@example.com`;
  const createdUserIds = [];

  try {
    // 1. Auth checks
    const noKey = await requestJson(baseUrl, '/internal/daily-emails');
    assert.equal(noKey.status, 401, 'Missing x-api-key must return 401');

    const badKey = await requestJson(baseUrl, '/internal/daily-emails', 'wrong-key-value');
    assert.equal(badKey.status, 401, 'Wrong x-api-key must return 401');

    const badForce = await requestJson(
      baseUrl,
      '/internal/daily-emails?force=invalid',
      apiKey
    );
    assert.equal(badForce.status, 400, 'Invalid force param must return 400');

    const hash = await bcrypt.hash('TestPassword123', 10);

    // User 1: PHP, all toggles ON, 85% budget, 4 expense categories, 2 unpaid bills tomorrow + 1 paid tomorrow + 1 in 5 days
    const userActive = await User.create({
      email: emailActive,
      name: 'Maya',
      passwordHash: hash,
      preferredCurrency: 'PHP',
      notifications: { weeklyDigest: true, billReminders: true, budgetAlerts: true },
    });
    createdUserIds.push(userActive._id);

    const [catFood, catRent, catTransport, catCoffee, catSalary] =
      await Category.insertMany([
        { userId: userActive._id, name: 'Food & Dining', type: 'expense', icon: 'food', color: '#6B1A2A' },
        { userId: userActive._id, name: 'Housing', type: 'expense', icon: 'home', color: '#6B1A2A' },
        { userId: userActive._id, name: 'Transport', type: 'expense', icon: 'car', color: '#6B1A2A' },
        { userId: userActive._id, name: 'Coffee', type: 'expense', icon: 'coffee', color: '#6B1A2A' },
        { userId: userActive._id, name: 'Salary', type: 'income', icon: 'wallet', color: '#2F6F5B' },
      ]);

    await Budget.create({
      userId: userActive._id,
      month: null,
      amount: 20000,
      currency: 'PHP',
    });

    await Transaction.insertMany([
      { userId: userActive._id, type: 'expense', amount: 9000, currency: 'PHP', categoryId: catRent._id, date: todayNoonUtc, note: 'Rent' },
      { userId: userActive._id, type: 'expense', amount: 5000, currency: 'PHP', categoryId: catFood._id, date: todayNoonUtc, note: 'Groceries' },
      { userId: userActive._id, type: 'expense', amount: 2500, currency: 'PHP', categoryId: catTransport._id, date: todayNoonUtc, note: 'Commute' },
      { userId: userActive._id, type: 'expense', amount: 500, currency: 'PHP', categoryId: catCoffee._id, date: todayNoonUtc, note: 'Latte' },
      { userId: userActive._id, type: 'income', amount: 30000, currency: 'PHP', categoryId: catSalary._id, date: todayNoonUtc, note: 'Payday' },
    ]);

    await Reminder.insertMany([
      { userId: userActive._id, name: 'Fiber Internet', amount: 1699, currency: 'PHP', dueDate: tomorrowNoonUtc, paid: false },
      { userId: userActive._id, name: 'Electricity', amount: 3200, currency: 'PHP', dueDate: tomorrowNoonUtc, paid: false },
      { userId: userActive._id, name: 'Already Paid Water', amount: 600, currency: 'PHP', dueDate: tomorrowNoonUtc, paid: true },
      { userId: userActive._id, name: 'Phone Plan', amount: 999, currency: 'PHP', dueDate: inFiveDaysUtc, paid: false },
    ]);

    // User 2: all toggles OFF
    const userOff = await User.create({
      email: emailOff,
      name: 'Quiet',
      passwordHash: hash,
      preferredCurrency: 'PHP',
      notifications: { weeklyDigest: false, billReminders: false, budgetAlerts: false },
    });
    createdUserIds.push(userOff._id);
    await Budget.create({ userId: userOff._id, month: null, amount: 1000, currency: 'PHP' });
    const catOff = await Category.create({ userId: userOff._id, name: 'Food', type: 'expense', icon: 'food', color: '#6B1A2A' });
    await Transaction.create({ userId: userOff._id, type: 'expense', amount: 1500, currency: 'PHP', categoryId: catOff._id, date: todayNoonUtc });
    await Reminder.create({ userId: userOff._id, name: 'Rent', amount: 500, currency: 'PHP', dueDate: tomorrowNoonUtc, paid: false });

    // User 3: NZD currency, under 80%, bill due in 5 days
    const userNzd = await User.create({
      email: emailNzd,
      name: 'Liam',
      passwordHash: hash,
      preferredCurrency: 'NZD',
      notifications: { weeklyDigest: true, billReminders: true, budgetAlerts: true },
    });
    createdUserIds.push(userNzd._id);
    await Budget.create({ userId: userNzd._id, month: null, amount: 2000, currency: 'NZD' });
    const catNzd = await Category.create({ userId: userNzd._id, name: 'Groceries', type: 'expense', icon: 'food', color: '#6B1A2A' });
    await Transaction.create({ userId: userNzd._id, type: 'expense', amount: 400, currency: 'NZD', categoryId: catNzd._id, date: todayNoonUtc });
    await Reminder.create({ userId: userNzd._id, name: 'Power Bill', amount: 145.5, currency: 'NZD', dueDate: inFiveDaysUtc, paid: false });

    // 2. dryRun=true returns 2 bills + 1 budget80 without writing EmailLog
    const dryRes = await requestJson(
      baseUrl,
      `/internal/daily-emails?dryRun=true&email=${encodeURIComponent(emailActive)}`,
      apiKey
    );
    assert.equal(dryRes.status, 200);
    assert.deepEqual(Object.keys(dryRes.json), ['emails']);
    assert.equal(dryRes.json.emails.length, 3);
    for (const item of dryRes.json.emails) {
      assert.deepEqual(Object.keys(item).sort(), ['html', 'subject', 'to', 'type']);
      assert.equal(item.to, emailActive);
      assert.ok(item.html.includes('#6B1A2A'));
    }
    assert.equal(await EmailLog.countDocuments({ userId: userActive._id }), 0);

    // 3. Normal run logs entries; second run returns empty (no duplicates)
    const realRes1 = await requestJson(
      baseUrl,
      `/internal/daily-emails?email=${encodeURIComponent(emailActive)}`,
      apiKey
    );
    assert.equal(realRes1.status, 200);
    assert.equal(realRes1.json.emails.length, 3);
    assert.equal(await EmailLog.countDocuments({ userId: userActive._id }), 3);

    const realRes2 = await requestJson(
      baseUrl,
      `/internal/daily-emails?email=${encodeURIComponent(emailActive)}`,
      apiKey
    );
    assert.deepEqual(realRes2.json, { emails: [] });

    // 4. Crossing 100% triggers over-budget alert once
    await Transaction.create({
      userId: userActive._id,
      type: 'expense',
      amount: 5000,
      currency: 'PHP',
      categoryId: catFood._id,
      date: todayNoonUtc,
      note: 'Dinner out',
    });

    const overRes1 = await requestJson(
      baseUrl,
      `/internal/daily-emails?email=${encodeURIComponent(emailActive)}`,
      apiKey
    );
    assert.equal(overRes1.json.emails.length, 1);
    assert.equal(overRes1.json.emails[0].type, 'budget');

    const overRes2 = await requestJson(
      baseUrl,
      `/internal/daily-emails?email=${encodeURIComponent(emailActive)}`,
      apiKey
    );
    assert.deepEqual(overRes2.json, { emails: [] });

    // 5. Toggles OFF user gets nothing
    const offRes = await requestJson(
      baseUrl,
      `/internal/daily-emails?dryRun=true&email=${encodeURIComponent(emailOff)}`,
      apiKey
    );
    assert.deepEqual(offRes.json, { emails: [] });

    // 6. force=weekly includes top 3 categories only
    const forceWeekly = await requestJson(
      baseUrl,
      `/internal/daily-emails?force=weekly&email=${encodeURIComponent(emailActive)}`,
      apiKey
    );
    assert.equal(forceWeekly.json.emails.length, 1);
    assert.equal(forceWeekly.json.emails[0].type, 'weekly');
    assert.ok(forceWeekly.json.emails[0].html.includes('Food &amp; Dining'));
    assert.ok(!forceWeekly.json.emails[0].html.includes('Coffee'));

    // 7. force=bill and force=budget in NZD
    const forceBillNzd = await requestJson(
      baseUrl,
      `/internal/daily-emails?force=bill&email=${encodeURIComponent(emailNzd)}`,
      apiKey
    );
    assert.equal(forceBillNzd.json.emails.length, 1);
    assert.ok(forceBillNzd.json.emails[0].html.includes('NZ$145.50'));

    const forceBudgetNzd = await requestJson(
      baseUrl,
      `/internal/daily-emails?force=budget&email=${encodeURIComponent(emailNzd)}`,
      apiKey
    );
    assert.equal(forceBudgetNzd.json.emails.length, 1);
    assert.ok(forceBudgetNzd.json.emails[0].html.includes('NZ$1,600'));
    assert.equal(await EmailLog.countDocuments({ userId: userNzd._id }), 0);

    console.log('PASS: All /internal/daily-emails checks succeeded!');
  } finally {
    if (createdUserIds.length > 0) {
      await Promise.all([
        EmailLog.deleteMany({ userId: { $in: createdUserIds } }),
        Transaction.deleteMany({ userId: { $in: createdUserIds } }),
        Category.deleteMany({ userId: { $in: createdUserIds } }),
        Budget.deleteMany({ userId: { $in: createdUserIds } }),
        Reminder.deleteMany({ userId: { $in: createdUserIds } }),
        User.deleteMany({ _id: { $in: createdUserIds } }),
      ]);
    }
    server.close();
    await disconnectDB();
  }
}

runDailyEmailsTests().catch((err) => {
  console.error('FAIL:', err);
  process.exit(1);
});
