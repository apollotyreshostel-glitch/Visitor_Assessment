import { env, validateEnv } from './config/env.js';
import { connectDB } from './config/db.js';
import { ensureSeedData } from './utils/seed.js';
import { createApp } from './app.js';

async function startServer() {
  try {
    validateEnv();
    await connectDB(env.mongoUri, { useInMemoryDb: env.useInMemoryDb });
    await ensureSeedData();
    const app = createApp();
    app.listen(env.port, '0.0.0.0', () => {
      console.log(
        `Apollo Tyres Visitor Assessment API running on 0.0.0.0:${env.port} (${env.nodeEnv})`
      );
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

startServer();
