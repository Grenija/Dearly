const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const app = require('./app');
const connectDB = require('./config/db');
const { startScheduler, stopScheduler } = require('./jobs/scheduler');

const PORT = Number(process.env.PORT) || 5000;

if (!process.env.JWT_SECRET) {
  console.warn('Warning: JWT_SECRET not set. Using ephemeral fallback secret for local development only.');
  process.env.JWT_SECRET = 'dearly_dev_only_secret_replace_in_production';
}

async function bootstrap() {
  try {
    await connectDB();
    startScheduler();
    const server = app.listen(PORT, () => {
      console.log(`Dearly server listening on http://localhost:${PORT}`);
    });

    const shutdown = () => {
      stopScheduler();
      server.close(() => process.exit(0));
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (err) {
    console.error('Failed to start Dearly server:', err.message);
    process.exit(1);
  }
}

bootstrap();
