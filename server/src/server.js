import { createApp } from './app.js';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';

async function start() {
  try {
    await connectDB();
    // eslint-disable-next-line no-console
    console.log(`[db] connected to ${env.MONGODB_URI}`);
    const app = createApp();
    app.listen(env.PORT, () => {
      // eslint-disable-next-line no-console
      console.log(`[server] NAVISION API listening on port ${env.PORT} (${env.NODE_ENV})`);
    });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[server] failed to start:', err);
    process.exit(1);
  }
}

start();
