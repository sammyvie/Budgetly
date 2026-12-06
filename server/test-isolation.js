import 'dotenv/config';
import assert from 'node:assert/strict';
import http from 'node:http';
import ExcelJS from 'exceljs';
import { connectDB, disconnectDB } from './db.js';
import { createApp } from './app.js';
import {
  Budget,
  Category,
  Goal,
  Reminder,
  Transaction,
  User,
} from './models/index.js';

function apiRequest(
  baseUrl,
  path,
  { method = 'GET', token, body, expectBinary = false } = {}
) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, baseUrl);
    const headers = {};
    if (token) headers.authorization = `Bearer ${token}`;
    const payload = body !== undefined ? JSON.stringify(body) : null;
    if (payload !== null) {
      headers['content-type'] = 'application/json';
      headers['content-length'] = Buffer.byteLength(payload);
    }

    const req = http.request(url, { method, headers }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => {
        const buf = Buffer.concat(chunks);
        if (expectBinary) {
          return resolve({
            status: res.statusCode,
            headers: res.headers,
            buffer: buf,
          });
        }
        const raw = buf.toString('utf8');
        try {
          resolve({ status: res.statusCode, headers: res.headers, json: JSON.parse(raw) });
        } catch {
          resolve({ status: res.statusCode, headers: res.headers, text: raw });
        }
      });
    });

    req.on('error', reject);
    if (payload !== null) req.write(payload);
    req.end();
  });
}

async function runIsolationTests() {
  await connectDB();
  const app = createApp();
  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  const stamp = Date.now();
  const emailA = `isolation-a-${stamp}@example.com`;
  const emailB = `isolation-b-${stamp}@example.com`;
  const passA = 'PasswordA123';
  const passB = 'PasswordB123';

  let userAId = null;
  let userBId = null;

  try {
    console.log('1. Checking GET /health...');
    const healthRes = await apiRequest(baseUrl, '/health');
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.json.ok, true);
    assert.equal(healthRes.json.database, 'connected');

    console.log('2. Registering User A and User B...');
    const regA = await apiRequest(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: { email: emailA, password: passA, name: 'User A' },
    });
    assert.equal(regA.status, 201);
    assert.equal(regA.json.user.passwordHash, undefined, 'Never return passwordHash');
    const tokenA = regA.json.token;
    userAId = regA.json.user.id;

    const regB = await apiRequest(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: { email: emailB, password: passB, name: 'User B' },
    });
    assert.equal(regB.status, 201);
    assert.equal(regB.json.user.passwordHash, undefined, 'Never return passwordHash');
    const tokenB = regB.json.token;
    userBId = regB.json.user.id;

    console.log('3. Stage 1: User A creates category, transaction, and budget...');
    const createCatA = await apiRequest(baseUrl, '/api/categories', {
      method: 'POST',
      token: tokenA,
      body: { name: 'Pets', type: 'expense', icon: 'pet', color: '#4c9678' },
    });
    assert.equal(createCatA.status, 201);
    const catAId = createCatA.json.category.id;

    const createTxA = await apiRequest(baseUrl, '/api/transactions', {
      method: 'POST',
      token: tokenA,
      body: {
        type: 'expense',
        amount: 55,
        currency: 'NZD',
        categoryId: catAId,
        date: '2026-12-05',
        note: 'Dog food',
        userId: userBId,
      },
    });
    assert.equal(createTxA.status, 201);
    assert.equal(createTxA.json.transaction.amount, 55);
    assert.equal(createTxA.json.transaction.currency, 'NZD');
    const txAId = createTxA.json.transaction.id;

    await apiRequest(baseUrl, '/api/budget', {
      method: 'PUT',
      token: tokenA,
      body: { month: null, amount: 20000, currency: 'PHP' },
    });

    console.log('4. Stage 1 isolation: User B blocked from User A transactions/categories/budget...');
    assert.equal((await apiRequest(baseUrl, '/api/transactions', { token: tokenB })).json.transactions.length, 0);
    assert.equal((await apiRequest(baseUrl, `/api/transactions/${txAId}`, { method: 'PATCH', token: tokenB, body: { note: 'X' } })).status, 404);
    assert.equal((await apiRequest(baseUrl, `/api/transactions/${txAId}`, { method: 'DELETE', token: tokenB })).status, 404);
    assert.equal((await apiRequest(baseUrl, `/api/categories/${catAId}`, { method: 'PATCH', token: tokenB, body: { name: 'X' } })).status, 404);
    assert.equal((await apiRequest(baseUrl, `/api/categories/${catAId}`, { method: 'DELETE', token: tokenB })).status, 404);
    assert.equal((await apiRequest(baseUrl, '/api/budget', { token: tokenB })).json.defaultBudget, null);

    console.log('5. Stage 2: Reminders isolation + pay flow...');
    const createRemA = await apiRequest(baseUrl, '/api/reminders', {
      method: 'POST',
      token: tokenA,
      body: {
        name: 'Fiber internet bill',
        amount: 1699,
        currency: 'PHP',
        dueDate: '2026-12-12',
        repeat: 'monthly',
      },
    });
    assert.equal(createRemA.status, 201);
    const remAId = createRemA.json.reminder.id;

    // User B cannot read, edit, delete, or pay User A's reminder
    assert.equal((await apiRequest(baseUrl, '/api/reminders', { token: tokenB })).json.reminders.length, 0);
    assert.equal((await apiRequest(baseUrl, `/api/reminders/${remAId}`, { method: 'PATCH', token: tokenB, body: { name: 'Stolen' } })).status, 404);
    assert.equal((await apiRequest(baseUrl, `/api/reminders/${remAId}`, { method: 'DELETE', token: tokenB })).status, 404);
    assert.equal((await apiRequest(baseUrl, `/api/reminders/${remAId}/pay`, { method: 'POST', token: tokenB })).status, 404);

    // User A pays the monthly reminder -> marks paid, creates expense tx, creates Jan 12 reminder
    const payRemA = await apiRequest(baseUrl, `/api/reminders/${remAId}/pay`, {
      method: 'POST',
      token: tokenA,
    });
    assert.equal(payRemA.status, 200);
    assert.equal(payRemA.json.reminder.paid, true);
    assert.ok(payRemA.json.reminder.paidAt, 'paidAt must be set');
    assert.equal(payRemA.json.transaction.amount, 1699);
    assert.ok(payRemA.json.nextReminder, 'Monthly reminder must auto-create next month reminder');
    assert.ok(String(payRemA.json.nextReminder.dueDate).startsWith('2027-01-12'));

    console.log('6. Stage 2: Goals isolation + contribution flow...');
    const createGoalA = await apiRequest(baseUrl, '/api/goals', {
      method: 'POST',
      token: tokenA,
      body: {
        name: 'Emergency fund',
        type: 'save',
        targetAmount: 100000,
        currentAmount: 40000,
        currency: 'PHP',
        monthlyAmount: 3000,
        pinned: true,
        countTowardBudget: true,
      },
    });
    assert.equal(createGoalA.status, 201);
    const goalAId = createGoalA.json.goal.id;

    // User B cannot read, edit, delete, or contribute to User A's goal
    assert.equal((await apiRequest(baseUrl, '/api/goals', { token: tokenB })).json.goals.length, 0);
    assert.equal((await apiRequest(baseUrl, `/api/goals/${goalAId}`, { method: 'PATCH', token: tokenB, body: { name: 'Stolen' } })).status, 404);
    assert.equal((await apiRequest(baseUrl, `/api/goals/${goalAId}`, { method: 'DELETE', token: tokenB })).status, 404);
    assert.equal(
      (await apiRequest(baseUrl, `/api/goals/${goalAId}/contributions`, {
        method: 'POST',
        token: tokenB,
        body: { amount: 5000 },
      })).status,
      404
    );

    // User A logs a contribution -> updates currentAmount, appends contributions, creates expense tx
    const contribA = await apiRequest(baseUrl, `/api/goals/${goalAId}/contributions`, {
      method: 'POST',
      token: tokenA,
      body: { amount: 5000, date: '2026-12-05' },
    });
    assert.equal(contribA.status, 201);
    assert.equal(contribA.json.goal.currentAmount, 45000);
    assert.equal(contribA.json.goal.contributions.length, 1);
    assert.equal(contribA.json.goal.contributions[0].amount, 5000);
    assert.ok(contribA.json.transaction, 'countTowardBudget=true must create matching expense transaction');
    assert.equal(contribA.json.transaction.amount, 5000);

    console.log('7. Stage 2: GET /api/export returns valid .xlsx with ONLY logged-in user data...');
    const exportA = await apiRequest(baseUrl, '/api/export', {
      token: tokenA,
      expectBinary: true,
    });
    assert.equal(exportA.status, 200);
    assert.match(
      exportA.headers['content-type'],
      /spreadsheetml\.sheet/
    );

    const wbA = new ExcelJS.Workbook();
    await wbA.xlsx.load(exportA.buffer);
    const sheetA = wbA.getWorksheet('Transactions');
    assert.ok(sheetA, 'Workbook must contain Transactions sheet');
    // 1 header row + 3 transactions (Dog food, Fiber internet bill, Emergency fund)
    assert.equal(sheetA.rowCount, 4, `Expected 4 rows in User A export, got ${sheetA.rowCount}`);

    const exportB = await apiRequest(baseUrl, '/api/export', {
      token: tokenB,
      expectBinary: true,
    });
    assert.equal(exportB.status, 200);
    const wbB = new ExcelJS.Workbook();
    await wbB.xlsx.load(exportB.buffer);
    const sheetB = wbB.getWorksheet('Transactions');
    assert.equal(sheetB.rowCount, 1, 'User B export must only contain header row (0 transactions)');

    console.log('8. Cleaning up test users via DELETE /api/me...');
    assert.equal((await apiRequest(baseUrl, '/api/me', { method: 'DELETE', token: tokenA, body: { password: passA } })).status, 200);
    assert.equal((await apiRequest(baseUrl, '/api/me', { method: 'DELETE', token: tokenB, body: { password: passB } })).status, 200);

    console.log('\nPASS: All Stage 1 + Stage 2 isolation & feature checks succeeded!');
  } finally {
    const cleanupIds = [userAId, userBId].filter(Boolean);
    if (cleanupIds.length > 0) {
      await Promise.all([
        Transaction.deleteMany({ userId: { $in: cleanupIds } }),
        Category.deleteMany({ userId: { $in: cleanupIds } }),
        Budget.deleteMany({ userId: { $in: cleanupIds } }),
        Reminder.deleteMany({ userId: { $in: cleanupIds } }),
        Goal.deleteMany({ userId: { $in: cleanupIds } }),
        User.deleteMany({ _id: { $in: cleanupIds } }),
      ]);
    }
    server.close();
    await disconnectDB();
  }
}

runIsolationTests().catch((err) => {
  console.error('\nFAIL:', err);
  process.exit(1);
});
