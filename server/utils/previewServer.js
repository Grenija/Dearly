const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../app');
const connectDB = require('../config/db');
const User = require('../models/User');
const { seedDatabase } = require('./seed');
const { bootstrapFirstSuperAdmin } = require('./adminSetup');
const { startScheduler, stopScheduler } = require('../jobs/scheduler');

const PORT = Number(process.env.PORT) || 5000;
if (!process.env.JWT_SECRET) {
  process.env.JWT_SECRET = 'dearly_preview_jwt_secret_for_local_demo';
}

async function ensureAdminFromEnv() {
  const { ADMIN_NAME, ADMIN_USERNAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_USERNAME || !ADMIN_PASSWORD) return;
  const existing = await User.exists({ role: 'super_admin' });
  if (existing) return;
  await bootstrapFirstSuperAdmin({
    name: ADMIN_NAME || 'Dearly Super Admin',
    username: ADMIN_USERNAME,
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
  });
  console.log(`Initial Super Admin provisioned from env: @${ADMIN_USERNAME}`);
}

async function startPreview() {
  let mongoServer = null;
  if (!process.env.MONGODB_URI) {
    mongoServer = await MongoMemoryServer.create();
    await connectDB(mongoServer.getUri());
    await seedDatabase({ skipConnect: true });
    await ensureAdminFromEnv();
    console.log('Running Dearly API in local preview mode with seeded in-memory MongoDB.');
  } else {
    await connectDB();
    await ensureAdminFromEnv();
  }

  startScheduler();
  const server = app.listen(PORT, () => {
    console.log(`Dearly preview API listening on http://localhost:${PORT}`);
  });

  const shutdown = async () => {
    stopScheduler();
    server.close(async () => {
      if (mongoServer) await mongoServer.stop();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startPreview().catch((err) => {
  console.error('Failed to start preview server:', err);
  process.exit(1);
});
