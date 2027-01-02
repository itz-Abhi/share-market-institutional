const app = require('./app');
const dotenv = require('dotenv');
const path = require('path');
const db = require('./config/db');
const { syncAllNseEquities } = require('./services/nseEquitySyncService');

dotenv.config({ path: path.join(__dirname, '.env') });

const PORT = process.env.PORT || 5000;

async function autoSyncNseEquitiesOnStartup() {
  if (process.env.AUTO_SYNC_NSE === 'false') return;
  try {
    await db.whenReady();
    let count = 0;
    if (db.isMySQLConnected()) {
      const rows = await db.query('SELECT COUNT(*) as total FROM stocks WHERE is_active = TRUE');
      count = Number(rows[0]?.total || 0);
    } else {
      count = db.getFallbackStore().stocks.length;
    }

    if (count <= 60) {
      console.log(`[FINVEXA NSE SYNC] Only ${count} stocks found. Auto-syncing full NSE equity universe...`);
      const summary = await syncAllNseEquities();
      console.log(
        `[FINVEXA NSE SYNC] Complete: ${summary.insertedCount} added (${summary.totalInDb} total active stocks).`
      );
    }
  } catch (err) {
    console.warn('[FINVEXA NSE SYNC] Startup auto-sync failed:', err.message);
  }
}

const server = app.listen(PORT, () => {
  console.log('====================================================');
  console.log(`  FINVEXA Backend API Service`);
  console.log(`  Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`  URL:         http://localhost:${PORT}`);
  console.log(`  Health:      http://localhost:${PORT}/api/health`);
  console.log('====================================================');
  autoSyncNseEquitiesOnStartup();
});

// Graceful termination handling
process.on('SIGTERM', () => {
  console.log('SIGTERM signal received. Closing FINVEXA HTTP server gracefully...');
  server.close(() => {
    console.log('HTTP server closed.');
    process.exit(0);
  });
});
