import 'dotenv/config';
import { connectDB } from './db.js';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT) || 5000;

async function startServer() {
  await connectDB();
  const app = createApp();

  app.listen(PORT, () => {
    console.log(`Budgetly server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
