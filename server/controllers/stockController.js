const db = require('../config/db');
const { apiSuccess, apiError } = require('../utils/helpers');
const marketDataService = require('../services/marketDataService');
const stockLogoService = require('../services/stockLogoService');
const yahooStreamService = require('../services/yahooStreamService');
const {
  getDerivativeContracts,
  getLotSizeForUnderlying,
  getExpiryForUnderlying
} = require('../config/derivativeUniverse');

/**
 * Generate synthetic realistic historical candlestick / area series
 * for TradingView Lightweight Charts based on stock's price range.
 */
function generateHistoricalChartData(basePrice, days = 60) {
  const data = [];
  let price = basePrice * 0.88; // start from earlier level
  const now = new Date();
  
  for (let i = days; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];
    
    // Controlled daily random fluctuation (-2.5% to +2.7%)
    const pctChange = (Math.sin(i * 0.45) * 0.015) + ((Math.random() - 0.48) * 0.03);
    const open = price;
    const close = Math.round((open * (1 + pctChange)) * 100) / 100;
    const high = Math.round((Math.max(open, close) * (1 + Math.random() * 0.012)) * 100) / 100;
    const low = Math.round((Math.min(open, close) * (1 - Math.random() * 0.012)) * 100) / 100;
    const volume = Math.floor(500000 + Math.random() * 4000000);

    data.push({
      time: dateStr,
      open,
      high,
      low,
      close,
      value: close, // for line/area chart
      volume
    });

    price = close;
  }

  // Ensure last entry matches actual current price
  if (data.length > 0) {
    data[data.length - 1].close = basePrice;
    data[data.length - 1].value = basePrice;
  }

  return data;
}

const parseMarketCapCr = (cap) => parseFloat(String(cap || '0').replace(/[^0-9.]/g, '')) || 0;

const sortStocksList = (stocks, sort = 'market_cap', order = 'desc') => {
  const dir = String(order).toLowerCase() === 'asc' ? 1 : -1;
  return [...stocks].sort((a, b) => {
    if (sort === 'market_cap') {
      return (parseMarketCapCr(a.market_cap) - parseMarketCapCr(b.market_cap)) * dir;
    }
    if (sort === 'pe_ratio') {
      return ((Number(a.pe_ratio) || 0) - (Number(b.pe_ratio) || 0)) * dir;
    }
    if (sort === 'current_price') {
      return (Number(a.current_price) - Number(b.current_price)) * dir;
    }
    if (sort === 'day_change_percent') {
      return (Number(a.day_change_percent) - Number(b.day_change_percent)) * dir;
    }
    if (sort === 'symbol') {
      return String(a.symbol || '').localeCompare(String(b.symbol || '')) * dir;
    }
    return (b.id - a.id);
  });
};

/**
 * Get benchmark market indices (NIFTY 50, SENSEX, BANK NIFTY, NIFTY IT)
 * GET /api/stocks/indices
 */
const getIndices = async (req, res, next) => {
  try {
    if (req.query.refresh === 'true') {
      marketDataService.clearCache();
    }
    const { indices, feedMeta } = await marketDataService.getMarketIndices();
    return apiSuccess(res, 'Market indices retrieved', { indices, feedMeta });
  } catch (err) {
    next(err);
  }
};

/**
 * Get all active stocks with filtering & search
 * GET /api/stocks
 */
const getAllStocks = async (req, res, next) => {
  try {
    const {
      category,
      search,
      sector,
      sort = 'market_cap',
      order = 'desc',
      refresh,
      page = '1',
      limit = '60'
    } = req.query;

    if (refresh === 'true') {
      marketDataService.clearCache();
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const pageLimit = Math.min(Math.max(1, parseInt(limit, 10) || 60), 250);

    let stocks = [];
    if (db.isMySQLConnected()) {
      let sql = 'SELECT * FROM stocks WHERE is_active = TRUE';
      const params = [];

      if (category && category !== 'All') {
        sql += ' AND category = ?';
        params.push(category);
      }
      if (sector && sector !== 'All') {
        sql += ' AND sector = ?';
        params.push(sector);
      }
      if (search) {
        sql += ' AND (symbol LIKE ? OR name LIKE ?)';
        params.push(`%${search}%`, `%${search}%`);
      }

      stocks = await db.query(sql, params);
    } else {
      const store = db.getFallbackStore();
      stocks = [...store.stocks];

      if (category && category !== 'All') {
        stocks = stocks.filter(s => s.category.toLowerCase() === category.toLowerCase());
      }
      if (sector && sector !== 'All') {
        stocks = stocks.filter(s => s.sector.toLowerCase() === sector.toLowerCase());
      }
      if (search) {
        const q = search.toLowerCase();
        stocks = stocks.filter(s => s.symbol.toLowerCase().includes(q) || s.name.toLowerCase().includes(q));
      }
    }

    const totalMatching = stocks.length;
    const preSorted = sortStocksList(stocks, sort, order);
    const offset = (pageNum - 1) * pageLimit;
    const pageSlice = preSorted.slice(offset, offset + pageLimit);

    // On-demand Yahoo Finance live quotes ONLY for up to 60 visible stocks on the current page
    const toEnrich = pageSlice.slice(0, 60);
    const remainder = pageSlice.slice(60);
    const { stocks: enrichedVisible, feedMeta } = await marketDataService.enrichStocksWithLiveQuotes(toEnrich);
    const sortedStocks = sortStocksList([...enrichedVisible, ...remainder], sort, order);

    const dataSourceNotice =
      feedMeta.mode === 'LIVE'
        ? feedMeta.provider === 'YAHOO'
          ? `Real-time preview NSE/BSE prices via Yahoo Finance (${feedMeta.cacheTtlSeconds}s server cache). Showing ${sortedStocks.length} of ${totalMatching} listed stocks.`
          : `Live NSE/BSE market quotes powered by ${feedMeta.provider} (auto-refreshed with ${feedMeta.cacheTtlSeconds}s server cache).`
        : 'Market quotes are currently in DEMO MODE. Configure YAHOO (free preview) or ANGEL_ONE / UPSTOX / DHAN credentials in server/.env.';

    return apiSuccess(res, 'Stocks retrieved', {
      stocks: sortedStocks,
      total: totalMatching,
      page: pageNum,
      limit: pageLimit,
      feedMeta,
      dataSourceNotice
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Get single stock by ID or Symbol
 * GET /api/stocks/:id
 */
const DEMO_DAYS_MAP = { '1W': 7, '1M': 30, '3M': 90, '6M': 180, '1Y': 365 };

const getStockById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const timeframe = String(req.query.range || '3M').toUpperCase();
    if (req.query.refresh === 'true') {
      marketDataService.clearCache();
    }

    let stock = null;

    if (db.isMySQLConnected()) {
      const isNum = !isNaN(id);
      const sql = isNum ? 'SELECT * FROM stocks WHERE id = ?' : 'SELECT * FROM stocks WHERE symbol = ?';
      const rows = await db.query(sql, [id]);
      if (rows.length > 0) stock = rows[0];
    } else {
      const store = db.getFallbackStore();
      const isNum = !isNaN(id);
      stock = isNum
        ? store.stocks.find(s => s.id === parseInt(id, 10))
        : store.stocks.find(s => s.symbol.toUpperCase() === id.toUpperCase());
    }

    if (!stock) {
      const isNum = !isNaN(id);
      if (!isNum) {
        const externalStock = await marketDataService.fetchYahooSingleStock(id);
        if (externalStock) {
          const liveCandles = await marketDataService.fetchHistoricalCandles(
            externalStock.yahoo_symbol || externalStock.symbol,
            timeframe
          );
          const historicalData =
            Array.isArray(liveCandles) && liveCandles.length > 0
              ? liveCandles
              : generateHistoricalChartData(Number(externalStock.current_price), DEMO_DAYS_MAP[timeframe] || 90);

          return apiSuccess(res, 'Stock details retrieved', {
            stock: externalStock,
            historicalData,
            timeframe,
            feedMeta: {
              mode: 'LIVE',
              provider: 'YAHOO',
              lastUpdated: externalStock.last_updated,
              cacheTtlSeconds: Math.round(marketDataService.CACHE_TTL_MS / 1000),
              fallbackReason: null
            },
            isDemoData: false
          });
        }
      }
      return apiError(res, 'Stock not found', 404);
    }

    const { stocks: enrichedList, feedMeta } = await marketDataService.enrichStocksWithLiveQuotes([stock]);
    const liveStock = enrichedList[0] || stock;

    // Use real exchange OHLC candles when live feed provides them, otherwise deterministic demo series
    const liveCandles = await marketDataService.fetchHistoricalCandles(liveStock.symbol, timeframe);
    const historicalData =
      Array.isArray(liveCandles) && liveCandles.length > 0
        ? liveCandles
        : generateHistoricalChartData(Number(liveStock.current_price), DEMO_DAYS_MAP[timeframe] || 90);

    return apiSuccess(res, 'Stock details retrieved', {
      stock: liveStock,
      historicalData,
      timeframe,
      feedMeta,
      isDemoData: liveStock.data_source !== 'LIVE'
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Quick search stocks
 * GET /api/stocks/search
 */
const searchStocks = async (req, res, next) => {
  try {
    const { q } = req.query;
    if (!q || q.trim().length === 0) {
      return apiSuccess(res, 'Search results', { results: [] });
    }

    let rawResults = [];
    if (db.isMySQLConnected()) {
      rawResults = await db.query(
        'SELECT id, symbol, name, exchange, category, current_price, day_change, day_change_percent, data_source FROM stocks WHERE is_active = TRUE AND (symbol LIKE ? OR name LIKE ?) LIMIT 8',
        [`%${q}%`, `%${q}%`]
      );
    } else {
      const store = db.getFallbackStore();
      const query = q.toLowerCase();
      rawResults = store.stocks
        .filter(s => s.symbol.toLowerCase().includes(query) || s.name.toLowerCase().includes(query))
        .slice(0, 8)
        .map(s => ({
          id: s.id,
          symbol: s.symbol,
          name: s.name,
          exchange: s.exchange,
          category: s.category,
          current_price: s.current_price,
          day_change: s.day_change,
          day_change_percent: s.day_change_percent,
          data_source: s.data_source
        }));
    }

    const { stocks: localResults } = await marketDataService.enrichStocksWithLiveQuotes(rawResults);

    // Also query Yahoo Finance for any NSE/BSE stocks beyond the local catalog
    const localSymbols = new Set(localResults.map((s) => String(s.symbol || '').toUpperCase()));
    const yahooResults =
      String(q).trim().length >= 2
        ? await marketDataService.searchYahooIndianEquities(q, 8)
        : [];
    const extraResults = yahooResults.filter(
      (s) => !localSymbols.has(String(s.symbol || '').toUpperCase())
    );

    const results = [...localResults, ...extraResults].slice(0, 12);
    return apiSuccess(res, 'Search results', { results });
  } catch (err) {
    next(err);
  }
};

/**
 * Get historical OHLCV chart data for any index key (NIFTY50, SENSEX, BANKNIFTY, NIFTYIT) or stock symbol
 * GET /api/stocks/chart/:symbol
 */
const getSymbolChart = async (req, res, next) => {
  try {
    const sym = String(req.params.symbol || '').toUpperCase();
    const timeframe = String(req.query.range || '3M').toUpperCase();
    const candles = await marketDataService.fetchHistoricalCandles(sym, timeframe);

    return apiSuccess(res, 'Chart candles retrieved', {
      symbol: sym,
      timeframe,
      historicalData: Array.isArray(candles) ? candles : [],
      isLiveCandles: Array.isArray(candles) && candles.length > 0
    });
  } catch (err) {
    next(err);
  }
};

const getDerivatives = async (req, res, next) => {
  try {
    const { exchange = 'ALL', instrument_type = 'ALL', search = '', refresh = 'false' } = req.query;
    const baseContracts = getDerivativeContracts({ exchange, instrument_type, search });
    const forceRefresh = String(refresh).toLowerCase() === 'true';
    const contracts = await marketDataService.enrichDerivativesWithLiveQuotes(baseContracts, forceRefresh);
    return apiSuccess(res, 'Derivative & MCX contracts retrieved', { contracts });
  } catch (err) {
    next(err);
  }
};

const INDEX_OPTION_META = {
  NIFTY: { step: 50, indexKey: 'NIFTY50' },
  NIFTY50: { step: 50, indexKey: 'NIFTY50' },
  BANKNIFTY: { step: 100, indexKey: 'BANKNIFTY' },
  FINNIFTY: { step: 50, indexKey: 'NIFTY50' },
  MIDCPNIFTY: { step: 25, indexKey: 'NIFTY50' },
  SENSEX: { step: 100, indexKey: 'SENSEX' },
  BANKEX: { step: 100, indexKey: 'BANKNIFTY' }
};

function getStrikeStep(symbol, spot) {
  if (INDEX_OPTION_META[symbol]?.step) return INDEX_OPTION_META[symbol].step;
  if (spot >= 5000) return 100;
  if (spot >= 2000) return 50;
  if (spot >= 1000) return 20;
  if (spot >= 300) return 10;
  if (spot >= 100) return 5;
  return 2;
}

function getStockLotSize(spot) {
  if (spot >= 4000) return 125;
  if (spot >= 2000) return 250;
  if (spot >= 1000) return 500;
  if (spot >= 400) return 1000;
  return 1500;
}

/**
 * Get live underlying quote + Option Chain strikes (CE / PE) for any Index or Stock
 * GET /api/stocks/option-chain/:symbol?exchange=NSE|BSE
 */
const getOptionChain = async (req, res, next) => {
  try {
    const rawSym = String(req.params.symbol || '').trim().toUpperCase().replace(/\.(NS|BO)$/i, '');
    const exParam = String(req.query.exchange || 'NSE').trim().toUpperCase();
    const exchange = exParam === 'BSE' ? 'BSE' : 'NSE';
    const fallbackSpot = Number(req.query.spot) || 0;

    if (!rawSym) {
      return apiError(res, 'Symbol is required for option chain', 400);
    }

    let spotPrice = fallbackSpot;
    let dayChange = 0;
    let dayChangePct = 0;
    let dataSource = 'DEMO';
    let lotSize = getLotSizeForUnderlying(rawSym, 0);

    // 1. Try live index feed if it's an index symbol
    if (INDEX_OPTION_META[rawSym]) {
      const { indices } = await marketDataService.getMarketIndices();
      const targetKey = INDEX_OPTION_META[rawSym].indexKey;
      const match = (indices || []).find((idx) => idx.key === targetKey || idx.symbol === rawSym);
      if (match && Number(match.value) > 0) {
        spotPrice = Number(match.value);
        dayChange = Number(match.change || 0);
        dayChangePct = Number(match.changePercent || 0);
        dataSource = match.dataSource || 'LIVE';
      }
    } else {
      // 2. Try live Yahoo quote for the stock on NSE (.NS) or BSE (.BO)
      const suffix = exchange === 'BSE' ? 'BO' : 'NS';
      const yahooQuote = await marketDataService.fetchYahooSingleStock(`${rawSym}.${suffix}`);
      if (yahooQuote && Number(yahooQuote.current_price) > 0) {
        spotPrice = Number(yahooQuote.current_price);
        dayChange = Number(yahooQuote.day_change || 0);
        dayChangePct = Number(yahooQuote.day_change_percent || 0);
        dataSource = 'LIVE';
      } else if (db.isMySQLConnected()) {
        const rows = await db.query(
          'SELECT symbol, current_price, day_change, day_change_percent FROM stocks WHERE symbol = ? LIMIT 1',
          [rawSym]
        );
        if (rows.length > 0) {
          const { stocks: enriched } = await marketDataService.enrichStocksWithLiveQuotes(rows);
          const s = enriched[0] || rows[0];
          spotPrice = Number(s.current_price || spotPrice);
          dayChange = Number(s.day_change || 0);
          dayChangePct = Number(s.day_change_percent || 0);
          dataSource = s.data_source || 'DEMO';
        }
      } else {
        const store = db.getFallbackStore();
        const local = store.stocks.find((s) => s.symbol === rawSym);
        if (local) {
          spotPrice = Number(local.current_price || spotPrice);
          dayChange = Number(local.day_change || 0);
          dayChangePct = Number(local.day_change_percent || 0);
        }
      }
    }

    if (!spotPrice || spotPrice <= 0) {
      spotPrice = 1000;
    }
    if (!lotSize) {
      lotSize = getStockLotSize(spotPrice);
    }

    const step = getStrikeStep(rawSym, spotPrice);
    const atmStrike = Math.round(spotPrice / step) * step;
    const baseIv = INDEX_OPTION_META[rawSym] ? 14.5 : 24.0;
    const timeValueAtAtm = Math.max(2, spotPrice * (INDEX_OPTION_META[rawSym] ? 0.0075 : 0.014));

    const chain = [];
    for (let offset = -4; offset <= 4; offset += 1) {
      const strike = Math.round((atmStrike + offset * step) * 100) / 100;
      const distRatio = Math.abs(strike - spotPrice) / Math.max(spotPrice * 0.03, step);
      const timeValue = Math.max(1.2, timeValueAtAtm * Math.exp(-distRatio * 0.85));

      const ceIntrinsic = Math.max(0, spotPrice - strike);
      const peIntrinsic = Math.max(0, strike - spotPrice);

      const ceLtp = Math.max(0.5, Math.round((ceIntrinsic + timeValue) * 100) / 100);
      const peLtp = Math.max(0.5, Math.round((peIntrinsic + timeValue * 0.98) * 100) / 100);

      const ceChangePct = Math.round((dayChangePct * (strike <= spotPrice ? 2.4 : 1.7)) * 100) / 100;
      const peChangePct = Math.round((-dayChangePct * (strike >= spotPrice ? 2.4 : 1.7)) * 100) / 100;

      const ceOi = Math.round((180000 + (offset >= 0 ? (4 - offset) * 42000 : 18000)) * (lotSize / 50));
      const peOi = Math.round((180000 + (offset <= 0 ? (4 + offset) * 42000 : 18000)) * (lotSize / 50));

      chain.push({
        strike_price: strike,
        is_atm: offset === 0,
        ce: {
          symbol: `${rawSym} ${strike} CE`,
          ltp: ceLtp,
          change_pct: ceChangePct,
          oi: ceOi,
          iv: Math.round((baseIv + Math.abs(offset) * 0.6) * 10) / 10
        },
        pe: {
          symbol: `${rawSym} ${strike} PE`,
          ltp: peLtp,
          change_pct: peChangePct,
          oi: peOi,
          iv: Math.round((baseIv + 0.4 + Math.abs(offset) * 0.65) * 10) / 10
        }
      });
    }

    return apiSuccess(res, 'Option chain retrieved', {
      symbol: rawSym,
      exchange,
      spot_price: Math.round(spotPrice * 100) / 100,
      day_change: Math.round(dayChange * 100) / 100,
      day_change_percent: Math.round(dayChangePct * 100) / 100,
      atm_strike: atmStrike,
      lot_size: lotSize,
      expiry_date: getExpiryForUnderlying(rawSym),
      data_source: dataSource,
      last_updated: new Date().toISOString(),
      chain
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Proxy / serve company logo image with SVG monogram fallback (never 404s)
 * GET /api/stocks/logo/:symbol
 */
const getStockLogo = async (req, res, next) => {
  try {
    const symbol = req.params.symbol || 'STK';
    const { buffer, contentType } = await stockLogoService.getStockLogo(symbol);
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.status(200).send(buffer);
  } catch (err) {
    next(err);
  }
};

/**
 * Stream live Yahoo Finance ticks over Server-Sent Events (SSE)
 * GET /api/stocks/stream?symbols=TCS,RELIANCE,INFY
 */
const streamLiveQuotes = (req, res) => {
  const raw = String(req.query.symbols || '');
  const symbols = raw
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
  yahooStreamService.subscribeSseClient(req, res, symbols);
};

module.exports = {
  getIndices,
  getAllStocks,
  getDerivatives,
  getOptionChain,
  getStockById,
  searchStocks,
  getSymbolChart,
  getStockLogo,
  streamLiveQuotes
};
