const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const connectDB = require('../config/db');
const { bootstrapFirstSuperAdmin } = require('../utils/adminSetup');

async function run() {
  const { ADMIN_NAME, ADMIN_USERNAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;

  if (!ADMIN_EMAIL || !ADMIN_USERNAME || !ADMIN_PASSWORD) {
    console.error(
      'Missing required environment variables: ADMIN_EMAIL, ADMIN_USERNAME, ADMIN_PASSWORD (and optional ADMIN_NAME).'
    );
    process.exit(1);
  }

  await connectDB();
  try {
    const admin = await bootstrapFirstSuperAdmin({
      name: ADMIN_NAME || 'Dearly Super Admin',
      username: ADMIN_USERNAME,
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
    });
    console.log(`Initial Super Admin created successfully: @${admin.username} (${admin.email})`);
    process.exit(0);
  } catch (err) {
    console.error(`Admin setup failed: ${err.message}`);
    process.exit(1);
  }
}

run();
