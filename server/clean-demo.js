import 'dotenv/config';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { connectDB, disconnectDB } from './db.js';
import {
  Budget,
  Category,
  EmailLog,
  Goal,
  Reminder,
  Transaction,
  User,
} from './models/index.js';

async function runCleanDemo() {
  const rawEmail = (process.env.SEED_EMAIL || '').trim().toLowerCase();
  if (!rawEmail) {
    console.error(
      'Missing SEED_EMAIL in server/.env.\n' +
        'Set SEED_EMAIL to the demo account email you want to remove, then run "npm run clean-demo" again.'
    );
    process.exit(1);
  }

  await connectDB();

  try {
    const demoUser = await User.findOne({ email: rawEmail })
      .select('_id email name')
      .lean();

    if (!demoUser) {
      console.log(`No demo user found for "${rawEmail}". Nothing to delete.`);
      return;
    }

    console.log('');
    console.log(
      `This will permanently delete the demo user "${demoUser.email}" and ALL of their data:`
    );
    console.log(
      '  transactions, categories, budgets, reminders, goals, email_logs, and the user account.'
    );
    console.log(
      'Other users and the exchange_rates collection will NOT be touched.'
    );
    console.log('');

    const rl = readline.createInterface({ input, output });
    let answer = '';
    try {
      answer = (await rl.question('Type "yes" to confirm deletion: ')).trim();
    } finally {
      rl.close();
    }

    if (answer !== 'yes') {
      console.log('Cancelled. Nothing was deleted.');
      return;
    }

    const userId = demoUser._id;

    // Delete ONLY this demo user's documents; never touch other users or exchange_rates
    const [txRes, catRes, budgetRes, remRes, goalRes, emailLogRes] =
      await Promise.all([
        Transaction.deleteMany({ userId }),
        Category.deleteMany({ userId }),
        Budget.deleteMany({ userId }),
        Reminder.deleteMany({ userId }),
        Goal.deleteMany({ userId }),
        EmailLog.deleteMany({ userId }),
      ]);

    const userRes = await User.deleteOne({ _id: userId });

    console.log('\nDeleted demo data:');
    console.log(`- transactions: ${txRes.deletedCount}`);
    console.log(`- categories:   ${catRes.deletedCount}`);
    console.log(`- budgets:      ${budgetRes.deletedCount}`);
    console.log(`- reminders:    ${remRes.deletedCount}`);
    console.log(`- goals:        ${goalRes.deletedCount}`);
    console.log(`- email_logs:   ${emailLogRes.deletedCount}`);
    console.log(`- users:        ${userRes.deletedCount}`);
    console.log('\nDone. exchange_rates and all other users were untouched.');
  } finally {
    await disconnectDB();
  }
}

runCleanDemo().catch((err) => {
  console.error('clean-demo failed:', err.message);
  process.exit(1);
});
