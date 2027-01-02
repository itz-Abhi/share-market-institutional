const db = require('../config/db');

const NSE_EQUITY_CSV_URL = 'https://archives.nseindia.com/content/equities/EQUITY_L.csv';

function parseCsvLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

/**
 * Fetch official NSE EQUITY_L.csv (~2,200+ EQ equities) and insert missing symbols into MySQL `stocks`.
 * Existing curated stocks are preserved via INSERT IGNORE.
 */
async function syncAllNseEquities() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  let csvText = '';
  try {
    const res = await fetch(NSE_EQUITY_CSV_URL, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/csv,text/plain,*/*',
        'Accept-Language': 'en-US,en;q=0.9',
        'Referer': 'https://www.nseindia.com/'
      },
      signal: controller.signal
    });
    if (!res.ok) {
      throw new Error(`NSE archive returned HTTP ${res.status}`);
    }
    csvText = await res.text();
  } finally {
    clearTimeout(timer);
  }

  const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    throw new Error('NSE equity CSV is empty or malformed');
  }

  const parsedStocks = [];
  for (let i = 1; i < lines.length; i += 1) {
    const cols = parseCsvLine(lines[i]);
    const symbol = String(cols[0] || '').trim().toUpperCase();
    const name = String(cols[1] || '').trim();
    const series = String(cols[2] || '').trim().toUpperCase();
    const isin = String(cols[6] || '').trim().toUpperCase();

    if (!symbol || !name || symbol.length > 30) continue;
    if (series !== 'EQ') continue;

    parsedStocks.push({
      symbol,
      name: name.slice(0, 200),
      isin
    });
  }

  if (!db.isMySQLConnected()) {
    const store = db.getFallbackStore();
    const existing = new Set(store.stocks.map((s) => s.symbol));
    let inserted = 0;
    for (const item of parsedStocks) {
      if (existing.has(item.symbol)) continue;
      existing.add(item.symbol);
      store.stocks.push({
        id: store.stocks.length + 1,
        symbol: item.symbol,
        name: item.name,
        exchange: 'NSE',
        category: 'Mid Cap',
        sector: 'NSE Equity',
        current_price: 100,
        previous_close: 100,
        day_change: 0,
        day_change_percent: 0,
        day_high: 100,
        day_low: 100,
        year_high: 100,
        year_low: 100,
        volume: 0,
        market_cap: 'NSE Listed',
        pe_ratio: 0,
        dividend_yield: 0,
        description: `${item.name} (${item.symbol}) — NSE Listed Equity${item.isin ? ` · ISIN: ${item.isin}` : ''}`,
        is_active: 1,
        data_source: 'DEMO',
        last_updated_at: new Date().toISOString()
      });
      inserted += 1;
    }
    return {
      totalParsed: parsedStocks.length,
      insertedCount: inserted,
      totalInDb: store.stocks.length
    };
  }

  const pool = db.getPool();
  let insertedCount = 0;
  const CHUNK_SIZE = 250;

  for (let i = 0; i < parsedStocks.length; i += CHUNK_SIZE) {
    const chunk = parsedStocks.slice(i, i + CHUNK_SIZE);
    const values = chunk.map((item) => [
      item.symbol,
      item.name,
      'NSE',
      'Mid Cap',
      'NSE Equity',
      100.0,
      100.0,
      100.0,
      100.0,
      100.0,
      100.0,
      'NSE Listed',
      `${item.name} (${item.symbol}) — NSE Listed Equity${item.isin ? ` · ISIN: ${item.isin}` : ''}`,
      1,
      'DEMO'
    ]);

    const [result] = await pool.query(
      `INSERT IGNORE INTO stocks (
        symbol, name, exchange, category, sector,
        current_price, previous_close, day_high, day_low, year_high, year_low,
        market_cap, description, is_active, data_source
      ) VALUES ?`,
      [values]
    );
    insertedCount += Number(result.affectedRows || 0);
  }

  const countRows = await db.query('SELECT COUNT(*) as total FROM stocks WHERE is_active = TRUE');
  return {
    totalParsed: parsedStocks.length,
    insertedCount,
    totalInDb: Number(countRows[0]?.total || 0)
  };
}

module.exports = {
  syncAllNseEquities
};
