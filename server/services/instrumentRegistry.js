/**
 * Instrument Mapping Registry for Indian Equities & Indices
 * Derives NSE equity ISINs & Yahoo overrides from stockUniverse.js (59 NSE equities + 4 benchmark indices).
 */

const { STOCK_UNIVERSE } = require('../config/stockUniverse');

const STOCK_ISIN_MAP = Object.fromEntries(
  STOCK_UNIVERSE.map((s) => [s.symbol.toUpperCase(), s.isin])
);

const YAHOO_SYMBOL_OVERRIDES = Object.fromEntries(
  STOCK_UNIVERSE.map((s) => [s.symbol.toUpperCase(), s.yahoo_symbol])
);

const BENCHMARK_INDICES = [
  {
    key: 'NIFTY50',
    name: 'NIFTY 50',
    exchange: 'NSE',
    upstoxKey: 'NSE_INDEX|Nifty 50',
    angelSymbol: 'Nifty 50',
    dhanSymbol: 'NIFTY',
    yahooSymbol: '^NSEI',
    fallbackValue: 25615.25,
    fallbackChange: -276.8,
    fallbackPct: -1.07,
  },
  {
    key: 'SENSEX',
    name: 'SENSEX',
    exchange: 'BSE',
    upstoxKey: 'BSE_INDEX|SENSEX',
    angelSymbol: 'SENSEX',
    dhanSymbol: 'SENSEX',
    yahooSymbol: '^BSESN',
    fallbackValue: 83436.29,
    fallbackChange: -1047.5,
    fallbackPct: -1.24,
  },
  {
    key: 'BANKNIFTY',
    name: 'BANK NIFTY',
    exchange: 'NSE',
    upstoxKey: 'NSE_INDEX|Nifty Bank',
    angelSymbol: 'Nifty Bank',
    dhanSymbol: 'BANKNIFTY',
    yahooSymbol: '^NSEBANK',
    fallbackValue: 63502.0,
    fallbackChange: -667.4,
    fallbackPct: -1.04,
  },
  {
    key: 'NIFTYIT',
    name: 'NIFTY IT',
    exchange: 'NSE',
    upstoxKey: 'NSE_INDEX|Nifty IT',
    angelSymbol: 'Nifty IT',
    dhanSymbol: 'NIFTYIT',
    yahooSymbol: '^CNXIT',
    fallbackValue: 32371.55,
    fallbackChange: -922.1,
    fallbackPct: -2.77,
  },
];

const getUpstoxInstrumentKey = (symbol) => {
  const isin = STOCK_ISIN_MAP[String(symbol || '').toUpperCase()];
  return isin ? `NSE_EQ|${isin}` : null;
};

const getYahooEquitySymbol = (symbol) => {
  const sym = String(symbol || '').toUpperCase();
  return YAHOO_SYMBOL_OVERRIDES[sym] || `${sym}.NS`;
};

module.exports = {
  STOCK_ISIN_MAP,
  BENCHMARK_INDICES,
  getUpstoxInstrumentKey,
  getYahooEquitySymbol,
};
