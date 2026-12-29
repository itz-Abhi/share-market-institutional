const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const dotenv = require('dotenv');
const { STOCK_UNIVERSE } = require('../config/stockUniverse');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const REQUIRED_USER_COLUMNS = [
  ['client_code', 'VARCHAR(30) NULL UNIQUE'],
  ['security_pin_hash', "VARCHAR(255) NOT NULL DEFAULT ''"],
  ['total_deposit', 'DECIMAL(14, 2) NOT NULL DEFAULT 0.00'],
  ['total_withdrawn', 'DECIMAL(14, 2) NOT NULL DEFAULT 0.00'],
  ['net_profit', 'DECIMAL(14, 2) NOT NULL DEFAULT 0.00'],
  ['bank_name', "VARCHAR(120) DEFAULT ''"],
  ['bank_account_number', "VARCHAR(40) DEFAULT ''"],
  ['bank_ifsc', "VARCHAR(20) DEFAULT ''"],
  ['bank_branch', "VARCHAR(120) DEFAULT ''"],
  ['address', "VARCHAR(500) DEFAULT ''"],
  ['date_of_birth', "VARCHAR(20) DEFAULT ''"],
  ['pan_number', "VARCHAR(20) DEFAULT ''"],
  ['income_range', "VARCHAR(80) DEFAULT ''"],
  ['occupation', "VARCHAR(80) DEFAULT ''"],
  ['nominees', 'JSON NULL'],
  ['demat_account_no', "VARCHAR(30) DEFAULT ''"],
  ['bo_id', "VARCHAR(30) DEFAULT ''"],
  ['dp_id', "VARCHAR(20) DEFAULT ''"],
  ['dp_name', "VARCHAR(150) DEFAULT ''"],
  ['depository', "VARCHAR(20) DEFAULT 'CDSL'"],
  ['demat_status', "VARCHAR(40) DEFAULT 'Not Linked'"],
  ['aadhaar_number', "VARCHAR(20) DEFAULT ''"],
  ['gender', "VARCHAR(20) DEFAULT ''"],
  ['city', "VARCHAR(100) DEFAULT ''"],
  ['state', "VARCHAR(100) DEFAULT ''"],
  ['pincode', "VARCHAR(10) DEFAULT ''"],
  ['source_of_income', "VARCHAR(100) DEFAULT ''"],
  ['trading_experience', "VARCHAR(80) DEFAULT ''"],
  ['email_verified', 'BOOLEAN DEFAULT FALSE'],
  ['kyc_documents', 'JSON NULL'],
];

async function ensureUserSchemaColumns(connection, dbName) {
  const [cols] = await connection.query(
    `SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'users'`,
    [dbName]
  );
  const existing = new Set(cols.map((c) => c.COLUMN_NAME));

  for (const [colName, colDef] of REQUIRED_USER_COLUMNS) {
    if (!existing.has(colName)) {
      await connection.query(`ALTER TABLE users ADD COLUMN ${colName} ${colDef}`);
    }
  }

  // Ensure users.status ENUM includes BLOCKED
  await connection.query(
    `ALTER TABLE users MODIFY COLUMN status ENUM('ACTIVE', 'INACTIVE', 'SUSPENDED', 'BLOCKED') DEFAULT 'ACTIVE'`
  );

  // Ensure client_trades.position_type exists
  const [tradeCols] = await connection.query(
    `SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'client_trades'`,
    [dbName]
  );
  const existingTradeCols = new Set(tradeCols.map((c) => c.COLUMN_NAME));
  if (tradeCols.length > 0 && !existingTradeCols.has('position_type')) {
    await connection.query(
      `ALTER TABLE client_trades ADD COLUMN position_type ENUM('POSITION', 'HOLDING') NOT NULL DEFAULT 'POSITION' AFTER instrument_type`
    );
  }
}

async function seedAllUniverseStocks(connection) {
  const sql = `
    INSERT INTO stocks (
      id, symbol, name, exchange, category, sector,
      current_price, previous_close, day_high, day_low, year_high, year_low,
      volume, market_cap, pe_ratio, dividend_yield, description, is_active, data_source
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'DEMO')
    ON DUPLICATE KEY UPDATE
      name = VALUES(name),
      category = VALUES(category),
      sector = VALUES(sector),
      current_price = VALUES(current_price),
      previous_close = VALUES(previous_close),
      day_high = VALUES(day_high),
      day_low = VALUES(day_low),
      year_high = VALUES(year_high),
      year_low = VALUES(year_low),
      volume = VALUES(volume),
      market_cap = VALUES(market_cap),
      pe_ratio = VALUES(pe_ratio),
      dividend_yield = VALUES(dividend_yield),
      description = VALUES(description),
      is_active = VALUES(is_active)
  `;

  for (const s of STOCK_UNIVERSE) {
    await connection.execute(sql, [
      s.id,
      s.symbol,
      s.name,
      s.exchange || 'NSE',
      s.category,
      s.sector,
      s.current_price,
      s.previous_close,
      s.day_high,
      s.day_low,
      s.year_high,
      s.year_low,
      s.volume,
      s.market_cap,
      s.pe_ratio,
      s.dividend_yield,
      s.description,
      s.is_active ? 1 : 0,
    ]);
  }
}

/**
 * Executes schema.sql, schema column checks, seed.sql, and 59-stock universe upsert against MySQL
 */
async function runMigrationsAndSeed() {
  const dbName = process.env.DB_NAME || 'finvexa_db';
  console.log('[FINVEXA SEED RUNNER] Connecting to MySQL server...');

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: parseInt(process.env.DB_PORT, 10) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true,
  });

  try {
    console.log('[FINVEXA SEED RUNNER] Executing database schema migration...');
    const schemaPath = path.join(__dirname, '..', '..', 'database', 'schema.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');
    await connection.query(schemaSql);
    await connection.query(`USE \`${dbName}\``);
    await ensureUserSchemaColumns(connection, dbName);
    console.log('[FINVEXA SEED RUNNER] Schema migration completed successfully.');

    console.log('[FINVEXA SEED RUNNER] Seeding baseline roles, users, and enquiries...');
    const seedPath = path.join(__dirname, '..', '..', 'database', 'seed.sql');
    const seedSql = fs.readFileSync(seedPath, 'utf8');
    await connection.query(seedSql);

    console.log(`[FINVEXA SEED RUNNER] Syncing all ${STOCK_UNIVERSE.length} NSE equities into MySQL...`);
    await seedAllUniverseStocks(connection);
    console.log('[FINVEXA SEED RUNNER] MySQL database ready!');
    return true;
  } catch (error) {
    console.error('[FINVEXA SEED RUNNER] Migration error:', error.message);
    process.exitCode = 1;
    return false;
  } finally {
    await connection.end();
  }
}

if (require.main === module) {
  runMigrationsAndSeed();
}

module.exports = runMigrationsAndSeed;
