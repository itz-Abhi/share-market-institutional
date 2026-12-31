const crypto = require('crypto');
const { STOCK_ISIN_MAP, BENCHMARK_INDICES, getUpstoxInstrumentKey, getYahooEquitySymbol } = require('./instrumentRegistry');
const { DERIVATIVE_UNDERLYING_YAHOO, computeOptionPremium } = require('../config/derivativeUniverse');

const CACHE_TTL_MS = Math.max(5000, Number(process.env.MARKET_CACHE_TTL_MS) || 15000);
const SCRIP_MASTER_TTL_MS = 24 * 60 * 60 * 1000;
const HISTORICAL_CACHE_TTL_MS = 5 * 60 * 1000;

const quoteCache = {
  provider: 'DEMO',
  expiresAt: 0,
  quotesBySymbol: {},
  indicesByKey: {},
  lastUpdated: null,
  fallbackReason: null,
};

const scripMasterCache = {
  angel: { expiresAt: 0, bySymbol: {} },
  dhan: { expiresAt: 0, bySymbol: {} },
};

const historicalCache = new Map();

const normalizeProvider = () => {
  const raw = String(process.env.MARKET_DATA_PROVIDER || 'DEMO').trim().toUpperCase();
  if (['YAHOO', 'UPSTOX', 'ANGEL_ONE', 'DHAN'].includes(raw)) return raw;
  return 'DEMO';
};

const fetchJsonWithTimeout = async (url, options = {}, timeoutMs = 8000) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
    if (!res.ok) {
      const detail = json?.errors?.[0]?.message || json?.message || `HTTP ${res.status}`;
      throw new Error(detail);
    }
    return json;
  } finally {
    clearTimeout(timer);
  }
};

const buildNormalizedQuote = ({ currentPrice, previousClose, dayHigh, dayLow, volume, yearHigh, yearLow }) => {
  const ltp = Number(currentPrice);
  const prev = Number(previousClose) || ltp;
  if (!Number.isFinite(ltp) || ltp <= 0) return null;

  const dayChange = Number((ltp - prev).toFixed(2));
  const dayChangePercent = prev > 0 ? Number(((dayChange / prev) * 100).toFixed(2)) : 0;

  const quote = {
    current_price: Number(ltp.toFixed(2)),
    previous_close: Number(prev.toFixed(2)),
    day_high: Number((Number(dayHigh) || Math.max(ltp, prev)).toFixed(2)),
    day_low: Number((Number(dayLow) || Math.min(ltp, prev)).toFixed(2)),
    day_change: dayChange,
    day_change_percent: dayChangePercent,
    volume: Number(volume) || 0,
    data_source: 'LIVE',
  };

  if (Number.isFinite(Number(yearHigh)) && Number(yearHigh) > 0) {
    quote.year_high = Number(Number(yearHigh).toFixed(2));
  }
  if (Number.isFinite(Number(yearLow)) && Number(yearLow) > 0) {
    quote.year_low = Number(Number(yearLow).toFixed(2));
  }

  return quote;
};

// ---------------- UPSTOX v2 ADAPTER ----------------
const fetchFromUpstox = async (symbols) => {
  const token = process.env.UPSTOX_ACCESS_TOKEN;
  if (!token) {
    throw new Error('UPSTOX_ACCESS_TOKEN is not configured in server/.env');
  }

  const keyToSymbol = {};
  const keyToIndex = {};
  const instrumentKeys = [];

  for (const sym of symbols) {
    const k = getUpstoxInstrumentKey(sym);
    if (k) {
      keyToSymbol[k] = sym;
      instrumentKeys.push(k);
    }
  }
  for (const idx of BENCHMARK_INDICES) {
    keyToIndex[idx.upstoxKey] = idx.key;
    instrumentKeys.push(idx.upstoxKey);
  }

  if (!instrumentKeys.length) {
    return { quotesBySymbol: {}, indicesByKey: {} };
  }

  const url = `https://api.upstox.com/v2/market-quote/quotes?instrument_key=${encodeURIComponent(instrumentKeys.join(','))}`;
  const payload = await fetchJsonWithTimeout(url, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
  });

  const data = payload?.data || {};
  const quotesBySymbol = {};
  const indicesByKey = {};

  for (const [respKey, item] of Object.entries(data)) {
    const tokenKey = item?.instrument_token || respKey.replace(':', '|');
    const ltp = item?.last_price;
    const ohlc = item?.ohlc || {};
    const prevClose = ohlc?.close ?? (item?.net_change != null ? ltp - Number(item.net_change) : ltp);
    const normalized = buildNormalizedQuote({
      currentPrice: ltp,
      previousClose: prevClose,
      dayHigh: ohlc?.high,
      dayLow: ohlc?.low,
      volume: item?.volume,
    });
    if (!normalized) continue;

    if (keyToSymbol[tokenKey]) {
      quotesBySymbol[keyToSymbol[tokenKey]] = normalized;
    } else if (keyToIndex[tokenKey]) {
      indicesByKey[keyToIndex[tokenKey]] = normalized;
    }
  }

  return { quotesBySymbol, indicesByKey };
};

// ---------------- ANGEL ONE SMARTAPI ADAPTER ----------------
const angelSessionCache = {
  jwtToken: null,
  expiresAt: 0,
};

/**
 * Pure Node.js RFC 6238 6-digit TOTP generator (Base32 secret -> 6-digit code)
 */
const generateTotpCode = (base32Secret) => {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const cleaned = String(base32Secret || '').toUpperCase().replace(/=+$/, '').replace(/\s+/g, '');
  let bits = '';
  for (const ch of cleaned) {
    const val = alphabet.indexOf(ch);
    if (val === -1) throw new Error('Invalid ANGEL_TOTP_SECRET Base32 format');
    bits += val.toString(2).padStart(5, '0');
  }

  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(parseInt(bits.slice(i, i + 8), 2));
  }
  const keyBuffer = Buffer.from(bytes);

  const epochStep = Math.floor(Date.now() / 1000 / 30);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(epochStep));

  const hmac = crypto.createHmac('sha1', keyBuffer).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  return String(code % 1000000).padStart(6, '0');
};

const getAngelHeaders = (apiKey, accessToken = null) => {
  const headers = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'X-PrivateKey': apiKey,
    'X-SourceID': 'WEB',
    'X-UserType': 'USER',
    'X-ClientLocalIP': process.env.ANGEL_LOCAL_IP || '127.0.0.1',
    'X-ClientPublicIP': process.env.ANGEL_PUBLIC_IP || '127.0.0.1',
    'X-MACAddress': process.env.ANGEL_MAC_ADDRESS || '00:00:00:00:00:00',
  };
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }
  return headers;
};

const getAngelSessionExpiryMs = () => {
  const istNow = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  const endOfIstDay = new Date(istNow);
  endOfIstDay.setUTCHours(23, 50, 0, 0);
  const targetUtcMs = endOfIstDay.getTime() - 5.5 * 60 * 60 * 1000;
  return targetUtcMs > Date.now() ? targetUtcMs : Date.now() + 6 * 60 * 60 * 1000;
};

const getAngelAccessToken = async (apiKey, forceRefresh = false) => {
  const clientCode = process.env.ANGEL_CLIENT_CODE;
  const mpin = process.env.ANGEL_MPIN;
  const totpSecret = process.env.ANGEL_TOTP_SECRET;

  // Prefer automatic TOTP login if full SmartAPI auto-login credentials exist
  if (clientCode && mpin && totpSecret) {
    if (!forceRefresh && angelSessionCache.jwtToken && Date.now() < angelSessionCache.expiresAt) {
      return angelSessionCache.jwtToken;
    }

    const totp = generateTotpCode(totpSecret);
    const loginRes = await fetchJsonWithTimeout('https://apiconnect.angelone.in/rest/auth/angelbroking/user/v1/loginByPassword', {
      method: 'POST',
      headers: getAngelHeaders(apiKey),
      body: JSON.stringify({
        clientcode: clientCode,
        password: mpin,
        totp,
      }),
    });

    if (!loginRes?.status || !loginRes?.data?.jwtToken) {
      throw new Error(loginRes?.message || 'Angel One TOTP login failed');
    }

    angelSessionCache.jwtToken = loginRes.data.jwtToken;
    angelSessionCache.expiresAt = getAngelSessionExpiryMs();
    return angelSessionCache.jwtToken;
  }

  if (process.env.ANGEL_ACCESS_TOKEN) {
    return process.env.ANGEL_ACCESS_TOKEN;
  }

  throw new Error('Configure ANGEL_API_KEY + (ANGEL_CLIENT_CODE, ANGEL_MPIN, ANGEL_TOTP_SECRET) or ANGEL_ACCESS_TOKEN in server/.env');
};

const loadAngelTokens = async () => {
  if (Date.now() < scripMasterCache.angel.expiresAt && Object.keys(scripMasterCache.angel.bySymbol).length) {
    return scripMasterCache.angel.bySymbol;
  }

  const masterUrl =
    process.env.ANGEL_SCRIP_MASTER_URL ||
    'https://margincalculator.angelone.in/OpenAPI_File/files/OpenAPIScripMaster.json';
  const list = await fetchJsonWithTimeout(masterUrl, { method: 'GET' }, 15000);
  const bySymbol = {};

  if (Array.isArray(list)) {
    const wantedEq = new Set(Object.keys(STOCK_ISIN_MAP).map((s) => `${s}-EQ`));
    const wantedIdx = new Set(BENCHMARK_INDICES.map((i) => i.angelSymbol.toUpperCase()));

    for (const row of list) {
      const exch = String(row.exch_seg || '').toUpperCase();
      const tsym = String(row.symbol || '');
      const nameUpper = String(row.name || '').toUpperCase();
      const instType = String(row.instrumenttype || '').toUpperCase();

      if (exch === 'NSE' && wantedEq.has(tsym)) {
        const baseSymbol = tsym.replace(/-EQ$/, '');
        bySymbol[baseSymbol] = { exchange: 'NSE', token: String(row.token) };
      } else if ((exch === 'NSE' || exch === 'BSE') && instType === 'AMXIDX') {
        const matchedIdx = Array.from(wantedIdx).find((w) => w === tsym.toUpperCase() || w === nameUpper);
        if (matchedIdx) {
          bySymbol[`IDX_${matchedIdx}`] = { exchange: exch, token: String(row.token) };
        }
      }
    }
  }

  scripMasterCache.angel = {
    expiresAt: Date.now() + SCRIP_MASTER_TTL_MS,
    bySymbol,
  };
  return bySymbol;
};

const fetchFromAngelOne = async (symbols) => {
  const apiKey = process.env.ANGEL_API_KEY;
  if (!apiKey) {
    throw new Error('ANGEL_API_KEY is required in server/.env');
  }

  let accessToken = await getAngelAccessToken(apiKey, false);
  const tokenMap = await loadAngelTokens();
  const exchangeTokens = { NSE: [], BSE: [] };
  const tokenToTarget = {};

  for (const sym of symbols) {
    const entry = tokenMap[sym];
    if (entry?.token) {
      exchangeTokens[entry.exchange].push(entry.token);
      tokenToTarget[entry.token] = { type: 'stock', key: sym };
    }
  }
  for (const idx of BENCHMARK_INDICES) {
    const entry = tokenMap[`IDX_${idx.angelSymbol.toUpperCase()}`];
    if (entry?.token) {
      exchangeTokens[entry.exchange].push(entry.token);
      tokenToTarget[entry.token] = { type: 'index', key: idx.key };
    }
  }

  if (!exchangeTokens.NSE.length && !exchangeTokens.BSE.length) {
    return { quotesBySymbol: {}, indicesByKey: {} };
  }

  // Angel One quote API caps total symbols at 50 per request -> batch NSE tokens in chunks of 45
  const nseChunks = [];
  for (let i = 0; i < exchangeTokens.NSE.length; i += 45) {
    nseChunks.push(exchangeTokens.NSE.slice(i, i + 45));
  }
  const batches = nseChunks.map((nseSlice, idx) => {
    const batchExch = { NSE: nseSlice };
    if (idx === 0 && exchangeTokens.BSE.length) batchExch.BSE = exchangeTokens.BSE;
    return batchExch;
  });
  if (!batches.length && exchangeTokens.BSE.length) {
    batches.push({ BSE: exchangeTokens.BSE });
  }

  const callQuoteBatch = (token, batchTokens) =>
    fetchJsonWithTimeout('https://apiconnect.angelone.in/rest/secure/angelbroking/market/v1/quote/', {
      method: 'POST',
      headers: getAngelHeaders(apiKey, token),
      body: JSON.stringify({ mode: 'FULL', exchangeTokens: batchTokens }),
    });

  const fetchedAll = [];
  for (const batchTokens of batches) {
    let payload = await callQuoteBatch(accessToken, batchTokens);
    if (payload?.status === false && process.env.ANGEL_CLIENT_CODE && process.env.ANGEL_TOTP_SECRET) {
      accessToken = await getAngelAccessToken(apiKey, true);
      payload = await callQuoteBatch(accessToken, batchTokens);
    }
    if (payload?.status === false) {
      throw new Error(payload?.message || 'Angel One quote fetch rejected');
    }
    if (Array.isArray(payload?.data?.fetched)) {
      fetchedAll.push(...payload.data.fetched);
    }
  }

  const quotesBySymbol = {};
  const indicesByKey = {};

  for (const item of fetchedAll) {
    const target = tokenToTarget[String(item.symbolToken)];
    if (!target) continue;

    const normalized = buildNormalizedQuote({
      currentPrice: item.ltp,
      previousClose: item.close,
      dayHigh: item.high,
      dayLow: item.low,
      volume: item.tradeVolume,
    });
    if (!normalized) continue;

    if (target.type === 'stock') quotesBySymbol[target.key] = normalized;
    else indicesByKey[target.key] = normalized;
  }

  return { quotesBySymbol, indicesByKey };
};

// ---------------- DHANHQ v2 ADAPTER ----------------
const loadDhanTokens = async () => {
  if (process.env.DHAN_TOKEN_MAP_JSON) {
    try {
      return JSON.parse(process.env.DHAN_TOKEN_MAP_JSON);
    } catch {
      // Fallback to official CSV lookup below if custom JSON is malformed
    }
  }

  if (Date.now() < scripMasterCache.dhan.expiresAt && Object.keys(scripMasterCache.dhan.bySymbol).length) {
    return scripMasterCache.dhan.bySymbol;
  }

  const csvUrl = process.env.DHAN_SCRIP_MASTER_URL || 'https://images.dhan.co/api-data/api-scrip-master.csv';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(csvUrl, { signal: controller.signal });
    if (!res.ok) throw new Error(`Dhan scrip master HTTP ${res.status}`);
    const csvText = await res.text();
    const lines = csvText.split(/\r?\n/);
    const headers = (lines[0] || '').split(',');

    const idxExch = headers.indexOf('SEM_EXM_EXCH_ID');
    const idxSeg = headers.indexOf('SEM_SEGMENT');
    const idxSecId = headers.indexOf('SEM_SMST_SECURITY_ID');
    const idxSym = headers.indexOf('SEM_TRADING_SYMBOL');
    const idxSeries = headers.indexOf('SEM_SERIES');

    const wantedStocks = new Set(Object.keys(STOCK_ISIN_MAP));
    const wantedIndices = new Set(BENCHMARK_INDICES.map((i) => i.dhanSymbol));
    const bySymbol = {};

    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',');
      if (cols.length < 5) continue;

      const exch = cols[idxExch];
      const seg = cols[idxSeg];
      const secId = Number(cols[idxSecId]);
      const sym = cols[idxSym];
      const series = idxSeries >= 0 ? cols[idxSeries] : '';
      if (!secId || !sym) continue;

      if (exch === 'NSE' && seg === 'E' && series === 'EQ' && wantedStocks.has(sym)) {
        bySymbol[sym] = { segment: 'NSE_EQ', securityId: secId };
      } else if (seg === 'I' && wantedIndices.has(sym)) {
        bySymbol[`IDX_${sym}`] = { segment: 'IDX_I', securityId: secId };
      }
    }

    scripMasterCache.dhan = {
      expiresAt: Date.now() + SCRIP_MASTER_TTL_MS,
      bySymbol,
    };
    return bySymbol;
  } finally {
    clearTimeout(timer);
  }
};

const fetchFromDhan = async (symbols) => {
  const clientId = process.env.DHAN_CLIENT_ID;
  const accessToken = process.env.DHAN_ACCESS_TOKEN;
  if (!clientId || !accessToken) {
    throw new Error('DHAN_CLIENT_ID and DHAN_ACCESS_TOKEN are required in server/.env');
  }

  const tokenMap = await loadDhanTokens();
  const requestBody = { NSE_EQ: [], IDX_I: [] };
  const idToTarget = {};

  for (const sym of symbols) {
    const entry = tokenMap[sym];
    if (entry?.securityId) {
      requestBody[entry.segment].push(Number(entry.securityId));
      idToTarget[`${entry.segment}:${entry.securityId}`] = { type: 'stock', key: sym };
    }
  }
  for (const idx of BENCHMARK_INDICES) {
    const entry = tokenMap[`IDX_${idx.dhanSymbol}`];
    if (entry?.securityId) {
      requestBody[entry.segment].push(Number(entry.securityId));
      idToTarget[`${entry.segment}:${entry.securityId}`] = { type: 'index', key: idx.key };
    }
  }

  if (!requestBody.NSE_EQ.length) delete requestBody.NSE_EQ;
  if (!requestBody.IDX_I.length) delete requestBody.IDX_I;
  if (!Object.keys(requestBody).length) {
    return { quotesBySymbol: {}, indicesByKey: {} };
  }

  const payload = await fetchJsonWithTimeout('https://api.dhan.co/v2/marketfeed/quote', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'client-id': clientId,
      'access-token': accessToken,
    },
    body: JSON.stringify(requestBody),
  });

  const data = payload?.data || {};
  const quotesBySymbol = {};
  const indicesByKey = {};

  for (const segment of ['NSE_EQ', 'IDX_I']) {
    const bucket = data[segment] || {};
    for (const [secId, item] of Object.entries(bucket)) {
      const target = idToTarget[`${segment}:${secId}`];
      if (!target) continue;

      const ohlc = item.ohlc || {};
      const normalized = buildNormalizedQuote({
        currentPrice: item.last_price,
        previousClose: ohlc.close,
        dayHigh: ohlc.high,
        dayLow: ohlc.low,
        volume: item.volume,
      });
      if (!normalized) continue;

      if (target.type === 'stock') quotesBySymbol[target.key] = normalized;
      else indicesByKey[target.key] = normalized;
    }
  }

  return { quotesBySymbol, indicesByKey };
};

// ---------------- YAHOO FINANCE NO-LOGIN PREVIEW ADAPTER ----------------
const resolveYahooTicker = (symbol = '') => {
  const s = String(symbol || '').trim().toUpperCase();
  if (!s) return '';
  if (s.endsWith('.NS') || s.endsWith('.BO') || s.startsWith('^')) return s;
  return getYahooEquitySymbol(s);
};

const fetchYahooChartMeta = async (yahooTicker) => {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooTicker)}?interval=1d&range=1d`;
  const json = await fetchJsonWithTimeout(
    url,
    {
      method: 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        Accept: 'application/json',
      },
    },
    7000
  );
  return json?.chart?.result?.[0]?.meta || null;
};

const runInBatches = async (items, batchSize, taskFn) => {
  const results = [];
  for (let i = 0; i < items.length; i += batchSize) {
    const chunk = items.slice(i, i + batchSize);
    const settled = await Promise.allSettled(chunk.map(taskFn));
    results.push(...settled);
  }
  return results;
};

const fetchFromYahoo = async (symbols) => {
  const fetchStockQuote = async (sym) => {
    const meta = await fetchYahooChartMeta(getYahooEquitySymbol(sym));
    if (!meta?.regularMarketPrice) return null;
    const normalized = buildNormalizedQuote({
      currentPrice: meta.regularMarketPrice,
      previousClose: meta.chartPreviousClose ?? meta.previousClose,
      dayHigh: meta.regularMarketDayHigh,
      dayLow: meta.regularMarketDayLow,
      volume: meta.regularMarketVolume,
      yearHigh: meta.fiftyTwoWeekHigh,
      yearLow: meta.fiftyTwoWeekLow,
    });
    return normalized ? { sym, normalized } : null;
  };

  const fetchIndexQuote = async (idx) => {
    const meta = await fetchYahooChartMeta(idx.yahooSymbol);
    if (!meta?.regularMarketPrice) return null;
    const normalized = buildNormalizedQuote({
      currentPrice: meta.regularMarketPrice,
      previousClose: meta.chartPreviousClose ?? meta.previousClose,
      dayHigh: meta.regularMarketDayHigh,
      dayLow: meta.regularMarketDayLow,
      volume: meta.regularMarketVolume,
    });
    return normalized ? { key: idx.key, normalized } : null;
  };

  const [stockResults, indexResults] = await Promise.all([
    runInBatches(symbols, 15, fetchStockQuote),
    Promise.allSettled(BENCHMARK_INDICES.map(fetchIndexQuote)),
  ]);

  const quotesBySymbol = {};
  const indicesByKey = {};

  for (const res of stockResults) {
    if (res.status === 'fulfilled' && res.value) {
      quotesBySymbol[res.value.sym] = res.value.normalized;
    }
  }
  for (const res of indexResults) {
    if (res.status === 'fulfilled' && res.value) {
      indicesByKey[res.value.key] = res.value.normalized;
    }
  }

  if (!Object.keys(quotesBySymbol).length) {
    throw new Error('Yahoo Finance live quote feed temporarily unavailable');
  }

  return { quotesBySymbol, indicesByKey };
};

const RANGE_CONFIG_MAP = {
  '1W': { range: '5d', interval: '1h', isIntraday: true },
  '1M': { range: '1mo', interval: '1d', isIntraday: false },
  '3M': { range: '3mo', interval: '1d', isIntraday: false },
  '6M': { range: '6mo', interval: '1d', isIntraday: false },
  '1Y': { range: '1y', interval: '1d', isIntraday: false },
};

const fetchHistoricalCandles = async (symbol, timeframe = '3M') => {
  const provider = normalizeProvider();
  if (provider !== 'YAHOO') return null;

  const tfKey = String(timeframe || '3M').toUpperCase();
  const cfg = RANGE_CONFIG_MAP[tfKey] || RANGE_CONFIG_MAP['3M'];
  const symUpper = String(symbol || '').toUpperCase();
  const cacheKey = `${symUpper}_${tfKey}`;
  const cached = historicalCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.candles;
  }

  try {
    const matchedIndex = BENCHMARK_INDICES.find((b) => b.key === symUpper);
    const yahooSym = matchedIndex ? matchedIndex.yahooSymbol : resolveYahooTicker(symUpper);
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSym)}?interval=${cfg.interval}&range=${cfg.range}`;
    const json = await fetchJsonWithTimeout(
      url,
      {
        method: 'GET',
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          Accept: 'application/json',
        },
      },
      7000
    );

    const result = json?.chart?.result?.[0];
    const timestamps = result?.timestamp || [];
    const quote = result?.indicators?.quote?.[0] || {};
    const candles = [];
    const seenKeys = new Set();

    for (let i = 0; i < timestamps.length; i++) {
      const o = Number(quote.open?.[i]);
      const h = Number(quote.high?.[i]);
      const l = Number(quote.low?.[i]);
      const c = Number(quote.close?.[i]);
      if (!Number.isFinite(c) || c <= 0) continue;

      const timeVal = cfg.isIntraday
        ? Math.floor(Number(timestamps[i]))
        : new Date(timestamps[i] * 1000).toISOString().split('T')[0];

      if (seenKeys.has(timeVal)) continue;
      seenKeys.add(timeVal);

      const close = Number(c.toFixed(2));
      candles.push({
        time: timeVal,
        open: Number((Number.isFinite(o) && o > 0 ? o : close).toFixed(2)),
        high: Number((Number.isFinite(h) && h > 0 ? h : close).toFixed(2)),
        low: Number((Number.isFinite(l) && l > 0 ? l : close).toFixed(2)),
        close,
        value: close,
        volume: Number(quote.volume?.[i]) || 0,
      });
    }

    if (!candles.length) return null;
    historicalCache.set(cacheKey, { expiresAt: Date.now() + HISTORICAL_CACHE_TTL_MS, candles });
    return candles;
  } catch {
    return null;
  }
};

// ---------------- PUBLIC SERVICE METHODS ----------------
const refreshLiveSnapshot = async (symbols) => {
  const provider = normalizeProvider();
  if (provider === 'DEMO') {
    return {
      mode: 'DEMO',
      provider: 'DEMO',
      quotesBySymbol: {},
      indicesByKey: {},
      lastUpdated: new Date().toISOString(),
      fallbackReason: null,
    };
  }

  const cacheHit =
    quoteCache.provider === provider &&
    Date.now() < quoteCache.expiresAt &&
    Object.keys(quoteCache.quotesBySymbol).length > 0;

  if (cacheHit) {
    return {
      mode: quoteCache.fallbackReason ? 'DEMO' : 'LIVE',
      provider,
      quotesBySymbol: quoteCache.quotesBySymbol,
      indicesByKey: quoteCache.indicesByKey,
      lastUpdated: quoteCache.lastUpdated,
      fallbackReason: quoteCache.fallbackReason,
    };
  }

  try {
    let result = { quotesBySymbol: {}, indicesByKey: {} };
    if (provider === 'YAHOO') result = await fetchFromYahoo(symbols);
    else if (provider === 'UPSTOX') result = await fetchFromUpstox(symbols);
    else if (provider === 'ANGEL_ONE') result = await fetchFromAngelOne(symbols);
    else if (provider === 'DHAN') result = await fetchFromDhan(symbols);

    const hasQuotes = Object.keys(result.quotesBySymbol).length > 0;
    const nowIso = new Date().toISOString();

    quoteCache.provider = provider;
    quoteCache.expiresAt = Date.now() + CACHE_TTL_MS;
    quoteCache.quotesBySymbol = result.quotesBySymbol;
    quoteCache.indicesByKey = result.indicesByKey;
    quoteCache.lastUpdated = nowIso;
    quoteCache.fallbackReason = hasQuotes ? null : `${provider} returned no matching instrument quotes`;

    return {
      mode: hasQuotes ? 'LIVE' : 'DEMO',
      provider,
      quotesBySymbol: result.quotesBySymbol,
      indicesByKey: result.indicesByKey,
      lastUpdated: nowIso,
      fallbackReason: quoteCache.fallbackReason,
    };
  } catch (err) {
    const nowIso = new Date().toISOString();
    quoteCache.provider = provider;
    quoteCache.expiresAt = Date.now() + Math.min(CACHE_TTL_MS, 10000);
    quoteCache.lastUpdated = nowIso;
    quoteCache.fallbackReason = err.message;

    return {
      mode: 'DEMO',
      provider,
      quotesBySymbol: {},
      indicesByKey: {},
      lastUpdated: nowIso,
      fallbackReason: err.message,
    };
  }
};

const extraQuoteCache = new Map(); // symbol -> { quote, expiresAt }

const enrichStocksWithLiveQuotes = async (stocks) => {
  const provider = normalizeProvider();
  const baseSymbols = Object.keys(STOCK_ISIN_MAP);
  const snapshot = await refreshLiveSnapshot(baseSymbols);

  if (snapshot.mode !== 'LIVE') {
    return {
      stocks,
      feedMeta: {
        mode: 'DEMO',
        provider: snapshot.provider,
        lastUpdated: snapshot.lastUpdated,
        cacheTtlSeconds: Math.round(CACHE_TTL_MS / 1000),
        fallbackReason: snapshot.fallbackReason,
      },
    };
  }

  // On-demand fetch for any NSE/BSE symbols beyond the initial 59 (e.g. 2,445 NSE Equity list)
  if (provider === 'YAHOO' && Array.isArray(stocks) && stocks.length > 0) {
    const now = Date.now();
    const missing = [];
    for (const s of stocks) {
      const sym = String(s.symbol || '').toUpperCase();
      if (!sym || snapshot.quotesBySymbol[sym]) continue;
      const cached = extraQuoteCache.get(sym);
      if (cached && now < cached.expiresAt) continue;
      missing.push(sym);
    }

    if (missing.length > 0) {
      try {
        const extraResult = await fetchFromYahoo(missing.slice(0, 60));
        const expiresAt = Date.now() + CACHE_TTL_MS;
        for (const [sym, q] of Object.entries(extraResult.quotesBySymbol || {})) {
          extraQuoteCache.set(sym, { quote: q, expiresAt });
        }
      } catch {
        // non-fatal: keep DB fallback quote for symbols that failed
      }
    }
  }

  const enriched = stocks.map((stock) => {
    const sym = String(stock.symbol || '').toUpperCase();
    const live = snapshot.quotesBySymbol[sym] || extraQuoteCache.get(sym)?.quote;
    if (!live) return stock;
    return { ...stock, ...live };
  });

  return {
    stocks: enriched,
    feedMeta: {
      mode: 'LIVE',
      provider: snapshot.provider,
      lastUpdated: snapshot.lastUpdated,
      cacheTtlSeconds: Math.round(CACHE_TTL_MS / 1000),
      fallbackReason: null,
    },
  };
};

const getMarketIndices = async () => {
  const symbols = Object.keys(STOCK_ISIN_MAP);
  const snapshot = await refreshLiveSnapshot(symbols);

  const indices = BENCHMARK_INDICES.map((idx) => {
    const live = snapshot.mode === 'LIVE' ? snapshot.indicesByKey[idx.key] : null;
    const value = live ? live.current_price : idx.fallbackValue;
    const change = live ? live.day_change : idx.fallbackChange;
    const changePercent = live ? live.day_change_percent : idx.fallbackPct;
    const isUp = change >= 0;

    return {
      key: idx.key,
      name: idx.name,
      exchange: idx.exchange,
      value,
      formattedValue: Number(value).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }),
      change,
      formattedChange: `${isUp ? '+' : ''}${Number(change).toFixed(2)}`,
      changePercent,
      formattedPct: `${isUp ? '+' : ''}${Number(changePercent).toFixed(2)}%`,
      isUp,
      dataSource: live ? 'LIVE' : 'DEMO',
    };
  });

  return {
    indices,
    feedMeta: {
      mode: snapshot.mode,
      provider: snapshot.provider,
      lastUpdated: snapshot.lastUpdated,
      cacheTtlSeconds: Math.round(CACHE_TTL_MS / 1000),
      fallbackReason: snapshot.fallbackReason,
    },
  };
};

const yahooSearchCache = new Map();

const buildExternalStockObject = (ticker, meta) => {
  const normalized = buildNormalizedQuote({
    currentPrice: meta.regularMarketPrice,
    previousClose: meta.chartPreviousClose ?? meta.previousClose,
    dayHigh: meta.regularMarketDayHigh,
    dayLow: meta.regularMarketDayLow,
    volume: meta.regularMarketVolume,
    yearHigh: meta.fiftyTwoWeekHigh,
    yearLow: meta.fiftyTwoWeekLow,
  });
  if (!normalized) return null;

  const isBse = ticker.endsWith('.BO');
  const displaySymbol = ticker.endsWith('.NS') ? ticker.slice(0, -3) : ticker;

  return {
    id: null,
    symbol: displaySymbol,
    yahoo_symbol: ticker,
    name: meta.longName || meta.shortName || displaySymbol,
    exchange: isBse ? 'BSE' : 'NSE',
    category: isBse ? 'BSE Equity' : 'NSE Equity',
    sector: 'Listed Equity',
    market_cap: '—',
    pe_ratio: null,
    ...normalized,
    is_external: true,
    data_source: 'LIVE',
    last_updated: new Date().toISOString(),
  };
};

const fetchYahooSingleStock = async (symbolOrTicker) => {
  const raw = String(symbolOrTicker || '').trim().toUpperCase();
  if (!raw) return null;

  const candidates =
    raw.endsWith('.NS') || raw.endsWith('.BO')
      ? [raw]
      : [resolveYahooTicker(raw), `${raw}.BO`];

  for (const ticker of candidates) {
    try {
      const meta = await fetchYahooChartMeta(ticker);
      if (meta?.regularMarketPrice) {
        const obj = buildExternalStockObject(ticker, meta);
        if (obj) return obj;
      }
    } catch {
      // Try next exchange suffix
    }
  }
  return null;
};

const searchYahooIndianEquities = async (query, limit = 8) => {
  const q = String(query || '').trim();
  if (q.length < 2) return [];

  const cacheKey = `${q.toLowerCase()}_${limit}`;
  const cached = yahooSearchCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.results;
  }

  try {
    const url = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=15&newsCount=0`;
    const json = await fetchJsonWithTimeout(
      url,
      {
        method: 'GET',
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          Accept: 'application/json',
        },
      },
      7000
    );

    const rawQuotes = Array.isArray(json?.quotes) ? json.quotes : [];
    const byBase = new Map();
    for (const item of rawQuotes) {
      const sym = String(item?.symbol || '').toUpperCase();
      if (item?.quoteType !== 'EQUITY') continue;
      if (!sym.endsWith('.NS') && !sym.endsWith('.BO')) continue;
      const base = sym.replace(/\.(NS|BO)$/, '');
      // Prefer NSE (.NS) over BSE (.BO) if both appear
      if (!byBase.has(base) || sym.endsWith('.NS')) {
        byBase.set(base, {
          ticker: sym,
          name: item.longname || item.shortname || base,
        });
      }
    }

    const targets = Array.from(byBase.values()).slice(0, limit);
    const settled = await Promise.allSettled(
      targets.map(async (t) => {
        const meta = await fetchYahooChartMeta(t.ticker);
        if (!meta?.regularMarketPrice) return null;
        const obj = buildExternalStockObject(t.ticker, meta);
        if (obj && !meta.longName && !meta.shortName) {
          obj.name = t.name;
        }
        return obj;
      })
    );

    const results = settled
      .filter((r) => r.status === 'fulfilled' && r.value)
      .map((r) => r.value);

    yahooSearchCache.set(cacheKey, {
      expiresAt: Date.now() + 30000,
      results,
    });
    return results;
  } catch {
    return [];
  }
};

const clearCache = () => {
  quoteCache.expiresAt = 0;
  quoteCache.quotesBySymbol = {};
  quoteCache.indicesByKey = {};
  quoteCache.fallbackReason = null;
};

const derivativeQuoteCache = {
  expiresAt: 0,
  quotesByTicker: {},
  usdinr: { price: 85.0, prev: 85.0 },
};

const enrichDerivativesWithLiveQuotes = async (contracts = [], forceRefresh = false) => {
  if (!Array.isArray(contracts) || contracts.length === 0) return [];

  const now = Date.now();
  if (forceRefresh || now >= derivativeQuoteCache.expiresAt) {
    const tickers = new Set(['USDINR=X']);
    for (const c of contracts) {
      const meta = DERIVATIVE_UNDERLYING_YAHOO[String(c.underlying || '').toUpperCase()];
      if (meta?.yahooSymbol) tickers.add(meta.yahooSymbol);
    }

    const tickerList = Array.from(tickers);
    const settled = await runInBatches(tickerList, 12, async (ticker) => {
      const meta = await fetchYahooChartMeta(ticker);
      if (!meta?.regularMarketPrice) return null;
      const price = Number(meta.regularMarketPrice);
      const prev = Number(meta.chartPreviousClose ?? meta.previousClose ?? price) || price;
      return { ticker, price, prev };
    });

    const nextMap = { ...derivativeQuoteCache.quotesByTicker };
    for (const res of settled) {
      if (res.status === 'fulfilled' && res.value) {
        nextMap[res.value.ticker] = { price: res.value.price, prev: res.value.prev };
      }
    }

    if (nextMap['USDINR=X']) {
      derivativeQuoteCache.usdinr = nextMap['USDINR=X'];
    }
    derivativeQuoteCache.quotesByTicker = nextMap;
    derivativeQuoteCache.expiresAt = now + CACHE_TTL_MS;
  }

  const usdinr = derivativeQuoteCache.usdinr;
  const quotesByTicker = derivativeQuoteCache.quotesByTicker;

  return contracts.map((c) => {
    const underlyingKey = String(c.underlying || '').toUpperCase();
    const meta = DERIVATIVE_UNDERLYING_YAHOO[underlyingKey];
    const q = meta ? quotesByTicker[meta.yahooSymbol] : null;
    if (!meta || !q || !Number.isFinite(q.price) || q.price <= 0) {
      return { ...c, data_source: c.data_source || 'CATALOG' };
    }

    const liveSpot = meta.isUsdCommodity
      ? q.price * usdinr.price * meta.unitScale
      : q.price * meta.unitScale;
    const prevSpot = meta.isUsdCommodity
      ? q.prev * usdinr.prev * meta.unitScale
      : q.prev * meta.unitScale;

    let currentPrice = c.current_price;
    let previousClose = c.previous_close;
    let strikePrice = c.strike_price;
    let symbol = c.symbol;
    let name = c.name;

    if (c.instrument_type === 'FUTURES') {
      currentPrice = Number((liveSpot * (1 + meta.futPremiumPct)).toFixed(2));
      previousClose = Number((prevSpot * (1 + meta.futPremiumPct)).toFixed(2));
    } else if (c.instrument_type === 'OPTIONS') {
      const step = meta.step || 50;
      const staticStrike = Number(c.strike_price) || 0;
      const isStaleStrike = !staticStrike || Math.abs(staticStrike - liveSpot) / liveSpot > 0.12;
      if (isStaleStrike) {
        const atm = Math.round(liveSpot / step) * step;
        const offsetSteps =
          typeof c.strike_offset === 'number'
            ? c.strike_offset
            : c.option_type === 'CE'
            ? 1
            : -1;
        strikePrice = Math.max(step, atm + offsetSteps * step);
        const symHead = String(c.symbol || underlyingKey).split(' ')[0];
        symbol = `${symHead} ${strikePrice} ${c.option_type}`;
        name = `${underlyingKey} ${strikePrice} ${c.option_type === 'CE' ? 'Call' : 'Put'} Option`;
      }
      const isMcx = c.exchange === 'MCX';
      currentPrice = computeOptionPremium(liveSpot, strikePrice, c.option_type, step, isMcx);
      previousClose = computeOptionPremium(prevSpot, strikePrice, c.option_type, step, isMcx);
    }

    const dayChange = Number((currentPrice - previousClose).toFixed(2));
    const dayChangePercent =
      previousClose > 0 ? Number(((dayChange / previousClose) * 100).toFixed(2)) : 0;

    return {
      ...c,
      symbol,
      name,
      strike_price: strikePrice,
      current_price: currentPrice,
      previous_close: previousClose,
      day_change: dayChange,
      day_change_percent: dayChangePercent,
      underlying_spot: Number(liveSpot.toFixed(2)),
      usdinr_rate: meta.isUsdCommodity ? Number(usdinr.price.toFixed(4)) : 1,
      data_source: 'LIVE',
    };
  });
};

module.exports = {
  enrichStocksWithLiveQuotes,
  enrichDerivativesWithLiveQuotes,
  getMarketIndices,
  fetchHistoricalCandles,
  searchYahooIndianEquities,
  fetchYahooSingleStock,
  clearCache,
  CACHE_TTL_MS,
};
