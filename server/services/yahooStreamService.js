const { BENCHMARK_INDICES, getYahooEquitySymbol } = require('./instrumentRegistry');
const { DERIVATIVE_UNDERLYING_YAHOO } = require('../config/derivativeUniverse');

const INDEX_YAHOO_MAP = Object.fromEntries(
  BENCHMARK_INDICES.map((idx) => [String(idx.key).toUpperCase(), idx.yahooSymbol])
);

const DERIVATIVE_STREAM_YAHOO_MAP = {
  ...Object.fromEntries(
    Object.values(DERIVATIVE_UNDERLYING_YAHOO).map((m) => [String(m.streamKey).toUpperCase(), m.yahooSymbol])
  ),
  FX_USDINR: 'USDINR=X',
};

function resolveYahooSymbol(appSymbol) {
  const sym = String(appSymbol || '').trim().toUpperCase();
  if (INDEX_YAHOO_MAP[sym]) return INDEX_YAHOO_MAP[sym];
  if (DERIVATIVE_STREAM_YAHOO_MAP[sym]) return DERIVATIVE_STREAM_YAHOO_MAP[sym];
  if (sym.startsWith('^') || sym.includes('=')) return sym;
  return getYahooEquitySymbol(sym);
}

const YAHOO_STREAM_URL = 'wss://streamer.finance.yahoo.com/';
const KEEPALIVE_INTERVAL_MS = 25000;
const RECONNECT_DELAYS_MS = [3000, 6000, 15000, 30000];

const clients = new Set(); // { res, symbols: Set<string> }
const yahooRefCounts = new Map(); // yahooSymbol -> count
const yahooToAppSymbols = new Map(); // yahooSymbol -> Set<appSymbol>
const latestTicks = new Map(); // appSymbol -> tickObject

let upstreamWs = null;
let reconnectAttempt = 0;
let reconnectTimer = null;
let keepaliveTimer = null;

/**
 * Decode Yahoo Finance PricingData protobuf payload (base64).
 */
function decodeYahooPricingData(base64Payload) {
  if (!base64Payload || typeof base64Payload !== 'string') return null;
  const buf = Buffer.from(base64Payload, 'base64');
  let offset = 0;

  const readVarint = () => {
    let result = 0;
    let shift = 0;
    while (offset < buf.length) {
      const byte = buf[offset++];
      result += (byte & 0x7f) * Math.pow(2, shift);
      if ((byte & 0x80) === 0) break;
      shift += 7;
      if (shift > 56) break;
    }
    return result;
  };

  const out = {};
  while (offset < buf.length) {
    const tag = readVarint();
    const fieldNum = tag >>> 3;
    const wireType = tag & 0x07;

    if (wireType === 0) {
      const val = readVarint();
      if (fieldNum === 9) out.volume = val;
    } else if (wireType === 1) {
      offset += 8;
    } else if (wireType === 2) {
      const len = readVarint();
      if (offset + len > buf.length) break;
      const slice = buf.subarray(offset, offset + len);
      offset += len;
      if (fieldNum === 1) out.id = slice.toString('utf8');
    } else if (wireType === 5) {
      if (offset + 4 > buf.length) break;
      const fVal = buf.readFloatLE(offset);
      offset += 4;
      if (fieldNum === 2) out.price = Math.round(fVal * 100) / 100;
      else if (fieldNum === 8) out.changePercent = Math.round(fVal * 100) / 100;
      else if (fieldNum === 10) out.dayHigh = Math.round(fVal * 100) / 100;
      else if (fieldNum === 11) out.dayLow = Math.round(fVal * 100) / 100;
      else if (fieldNum === 12) out.change = Math.round(fVal * 100) / 100;
    } else {
      break;
    }
  }

  if (!out.id || !Number.isFinite(out.price) || out.price <= 0) return null;
  return out;
}

function sendSseEvent(res, eventName, data) {
  try {
    res.write(`event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`);
  } catch {
    // Client socket already closed
  }
}

function ensureKeepaliveTimer() {
  if (keepaliveTimer) return;
  keepaliveTimer = setInterval(() => {
    for (const client of clients) {
      try {
        client.res.write(': keepalive\n\n');
      } catch {
        // Ignore broken pipe; close listener cleans up
      }
    }
  }, KEEPALIVE_INTERVAL_MS);
}

function stopKeepaliveTimerIfIdle() {
  if (clients.size === 0 && keepaliveTimer) {
    clearInterval(keepaliveTimer);
    keepaliveTimer = null;
  }
}

function sendUpstreamMessage(payload) {
  if (upstreamWs && upstreamWs.readyState === WebSocket.OPEN) {
    try {
      upstreamWs.send(JSON.stringify(payload));
    } catch {
      // Ignore send errors; reconnect handles recovery
    }
  }
}

function scheduleReconnect() {
  if (reconnectTimer || clients.size === 0 || yahooRefCounts.size === 0) return;
  const delay = RECONNECT_DELAYS_MS[Math.min(reconnectAttempt, RECONNECT_DELAYS_MS.length - 1)];
  reconnectAttempt += 1;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    connectUpstream();
  }, delay);
}

function connectUpstream() {
  if (clients.size === 0 || yahooRefCounts.size === 0) return;
  if (upstreamWs && (upstreamWs.readyState === WebSocket.OPEN || upstreamWs.readyState === WebSocket.CONNECTING)) {
    return;
  }

  if (typeof WebSocket === 'undefined') {
    console.warn('[YahooStream] Global WebSocket is unavailable in this Node runtime.');
    return;
  }

  try {
    const ws = new WebSocket(YAHOO_STREAM_URL);
    upstreamWs = ws;

    ws.addEventListener('open', () => {
      reconnectAttempt = 0;
      const allYahooSymbols = [...yahooRefCounts.keys()];
      if (allYahooSymbols.length > 0) {
        sendUpstreamMessage({ subscribe: allYahooSymbols });
      }
      for (const client of clients) {
        sendSseEvent(client.res, 'status', { connected: true, source: 'YAHOO_WS' });
      }
    });

    ws.addEventListener('message', (event) => {
      const decoded = decodeYahooPricingData(event.data);
      if (!decoded) return;

      const appSymbols = yahooToAppSymbols.get(decoded.id);
      if (!appSymbols || appSymbols.size === 0) return;

      const ts = Date.now();
      for (const appSym of appSymbols) {
        const tick = {
          symbol: appSym,
          yahooSymbol: decoded.id,
          price: decoded.price,
          change: decoded.change ?? null,
          changePercent: decoded.changePercent ?? null,
          dayHigh: decoded.dayHigh ?? null,
          dayLow: decoded.dayLow ?? null,
          volume: decoded.volume ?? null,
          ts,
          source: 'YAHOO_WS'
        };
        latestTicks.set(appSym, tick);

        for (const client of clients) {
          if (client.symbols.has(appSym)) {
            sendSseEvent(client.res, 'tick', tick);
          }
        }
      }
    });

    ws.addEventListener('close', () => {
      if (upstreamWs === ws) upstreamWs = null;
      for (const client of clients) {
        sendSseEvent(client.res, 'status', { connected: false, source: 'YAHOO_WS' });
      }
      scheduleReconnect();
    });

    ws.addEventListener('error', () => {
      // Close event will trigger reconnect
    });
  } catch {
    upstreamWs = null;
    scheduleReconnect();
  }
}

function closeUpstreamIfIdle() {
  if (clients.size > 0 && yahooRefCounts.size > 0) return;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (upstreamWs) {
    try {
      upstreamWs.close();
    } catch {
      // ignore
    }
    upstreamWs = null;
  }
  stopKeepaliveTimerIfIdle();
}

/**
 * Subscribe an Express SSE response to live ticks for the given symbols.
 */
function subscribeSseClient(req, res, rawSymbols = []) {
  const normalizedSymbols = [...new Set(
    rawSymbols
      .map((s) => String(s || '').trim().toUpperCase())
      .filter(Boolean)
  )].slice(0, 60);

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no'
  });

  if (typeof res.flushHeaders === 'function') {
    res.flushHeaders();
  }

  const client = { res, symbols: new Set(normalizedSymbols) };
  clients.add(client);
  ensureKeepaliveTimer();

  const newlyAddedYahoo = [];
  for (const appSym of normalizedSymbols) {
    const yahooSym = resolveYahooSymbol(appSym);
    if (!yahooToAppSymbols.has(yahooSym)) {
      yahooToAppSymbols.set(yahooSym, new Set());
    }
    yahooToAppSymbols.get(yahooSym).add(appSym);

    const prevCount = yahooRefCounts.get(yahooSym) || 0;
    yahooRefCounts.set(yahooSym, prevCount + 1);
    if (prevCount === 0) {
      newlyAddedYahoo.push(yahooSym);
    }

    const cachedTick = latestTicks.get(appSym);
    if (cachedTick) {
      sendSseEvent(res, 'tick', cachedTick);
    }
  }

  sendSseEvent(res, 'status', {
    connected: Boolean(upstreamWs && upstreamWs.readyState === WebSocket.OPEN),
    subscribed: normalizedSymbols,
    source: 'YAHOO_WS'
  });

  if (upstreamWs && upstreamWs.readyState === WebSocket.OPEN && newlyAddedYahoo.length > 0) {
    sendUpstreamMessage({ subscribe: newlyAddedYahoo });
  } else {
    connectUpstream();
  }

  req.on('close', () => {
    clients.delete(client);
    const toUnsubscribe = [];

    for (const appSym of client.symbols) {
      const yahooSym = resolveYahooSymbol(appSym);
      const nextCount = (yahooRefCounts.get(yahooSym) || 1) - 1;
      if (nextCount <= 0) {
        yahooRefCounts.delete(yahooSym);
        toUnsubscribe.push(yahooSym);
      } else {
        yahooRefCounts.set(yahooSym, nextCount);
      }
    }

    if (toUnsubscribe.length > 0 && upstreamWs && upstreamWs.readyState === WebSocket.OPEN) {
      sendUpstreamMessage({ unsubscribe: toUnsubscribe });
    }
    closeUpstreamIfIdle();
  });
}

function getLatestTick(symbol) {
  return latestTicks.get(String(symbol || '').trim().toUpperCase()) || null;
}

module.exports = {
  subscribeSseClient,
  getLatestTick,
  decodeYahooPricingData
};
