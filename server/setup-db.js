import 'dotenv/config';
import { connectDB, disconnectDB } from './db.js';
import { ALL_MODELS } from './models/index.js';

async function setupDatabase() {
  console.log('Connecting to MongoDB Atlas...');
  const conn = await connectDB();

  try {
    console.log(`Connected to database "${conn.name}". Creating collections and indexes...\n`);

    for (const Model of ALL_MODELS) {
      const colName = Model.collection.collectionName;
      try {
        await Model.createCollection();
      } catch (err) {
        // Ignore "NamespaceExists" if the collection already exists
        if (err.codeName !== 'NamespaceExists') {
          throw err;
        }
      }
      await Model.syncIndexes();
      console.log(`Ready: ${colName}`);
    }

    console.log('\n--- Verified collections & indexes in "budgetly" ---');
    const collections = await conn.db.listCollections().toArray();
    const sortedNames = collections.map((c) => c.name).sort();

    for (const name of sortedNames) {
      const indexes = await conn.db.collection(name).indexes();
      const summary = indexes
        .map((idx) => {
          const keys = Object.entries(idx.key)
            .map(([k, v]) => `${k}:${v}`)
            .join(', ');
          return `${idx.name} (${keys}${idx.unique ? ', UNIQUE' : ''})`;
        })
        .join(' | ');
      console.log(`- ${name}: ${summary}`);
    }
  } finally {
    await disconnectDB();
  }
}

setupDatabase().catch((err) => {
  console.error('Setup failed:', err.message);
  process.exit(1);
});
