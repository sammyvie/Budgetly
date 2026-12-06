import 'dotenv/config';
import { connectDB, disconnectDB } from './db.js';

async function runTest() {
  console.log('Testing connection to MongoDB Atlas...');

  try {
    const conn = await connectDB();
    await conn.db.admin().command({ ping: 1 });
    console.log(`SUCCESS: Connected to database "${conn.name}" on ${conn.host}.`);
  } catch (err) {
    console.error('CONNECTION FAILED:', err.message);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
}

runTest();
