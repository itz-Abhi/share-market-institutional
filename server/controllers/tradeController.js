const db = require('../config/db');
const { apiSuccess, apiError } = require('../utils/helpers');
const { getScopedBrokerId } = require('../utils/brokerHelper');

async function assertTradeClientAccess(panelUser, targetUserId) {
  const scopedBrokerId = getScopedBrokerId(panelUser);
  if (scopedBrokerId === null) return;
  let targetUser = null;
  if (db.isMySQLConnected()) {
    const rows = await db.query('SELECT id, broker_id FROM users WHERE id = ?', [Number(targetUserId)]);
    targetUser = rows[0] || null;
  } else {
    const store = db.getFallbackStore();
    targetUser = store.users.find(u => u.id === Number(targetUserId)) || null;
  }
  if (!targetUser) {
    const err = new Error('Client account not found.');
    err.statusCode = 404;
    throw err;
  }
  if (Number(targetUser.broker_id || 0) !== scopedBrokerId) {
    const err = new Error('Access Denied: This client is not assigned to your broker account.');
    err.statusCode = 403;
    throw err;
  }
}
const { getDerivativeContracts, buildAdminInstrumentCatalog } = require('../config/derivativeUniverse');
const marketDataService = require('../services/marketDataService');
const { getActiveTaxSlabs } = require('./adminOpsController');

function generateTradeRef() {
  const now = new Date();
  const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `TRD-${ym}-${rand}`;
}

function computeTradePnl({ side, quantity, entry_price, exit_price, charges = 0 }) {
  if (exit_price === null || exit_price === undefined || exit_price === '') return 0;
  const qty = Number(quantity || 0);
  const entry = Number(entry_price || 0);
  const exit = Number(exit_price);
  const fee = Number(charges || 0);
  const gross = side === 'SELL' ? (entry - exit) * qty : (exit - entry) * qty;
  return Math.round((gross - fee) * 100) / 100;
}

function formatTradeRow(row) {
  const entryPrice = Number(row.entry_price || 0);
  const exitPrice = row.exit_price !== null && row.exit_price !== undefined ? Number(row.exit_price) : null;
  const charges = Number(row.charges || 0);
  const qty = Number(row.quantity || 0);
  const realizedPnl = Number(row.realized_pnl || 0);
  const unrealizedPnl =
    row.status === 'OPEN' && exitPrice !== null
      ? computeTradePnl({ side: row.side, quantity: qty, entry_price: entryPrice, exit_price: exitPrice, charges })
      : 0;

  const rawNote = String(row.admin_note || '');
  const orderType = row.order_type || (rawNote.startsWith('[LIMIT]') ? 'LIMIT' : 'MARKET');
  const cleanNote = rawNote.replace(/^\[(LIMIT|MARKET)\]\s*/i, '');
  const orderValue = Math.round(qty * entryPrice * 100) / 100;
  const leverage = Math.max(1, Number(row.leverage || 1));
  const marginUsed =
    row.margin_used !== null && row.margin_used !== undefined
      ? Math.round(Number(row.margin_used) * 100) / 100
      : Math.round((orderValue / leverage) * 100) / 100;

  return {
    id: row.id,
    trade_ref: row.trade_ref,
    user_id: row.user_id,
    client_code: row.client_code || '',
    client_name: row.client_name || '',
    client_email: row.client_email || '',
    exchange: row.exchange,
    instrument_type: row.instrument_type,
    position_type: row.position_type || 'POSITION',
    order_type: orderType,
    leverage,
    symbol: row.symbol,
    contract_name: row.contract_name || '',
    expiry_date: row.expiry_date || '',
    strike_price: row.strike_price !== null && row.strike_price !== undefined ? Number(row.strike_price) : null,
    option_type: row.option_type || null,
    side: row.side,
    lots: Number(row.lots || 1),
    lot_size: Number(row.lot_size || 1),
    quantity: qty,
    entry_price: entryPrice,
    exit_price: exitPrice,
    order_value: orderValue,
    margin_used: marginUsed,
    charges,
    realized_pnl: realizedPnl,
    unrealized_pnl: unrealizedPnl,
    display_pnl: row.status === 'CLOSED' ? realizedPnl : unrealizedPnl,
    status: row.status,
    admin_note: cleanNote,
    placed_by: row.placed_by || null,
    placed_by_name: row.placed_by_name || '',
    closed_at: row.closed_at || null,
    created_at: row.created_at,
    updated_at: row.updated_at || row.created_at
  };
}

async function writeTradeAdminLog(adminId, action, entityId, details, ip = '127.0.0.1') {
  try {
    if (db.isMySQLConnected()) {
      await db.query(
        'INSERT INTO admin_activity_logs (admin_id, action, entity_type, entity_id, details, ip_address) VALUES (?, ?, ?, ?, ?, ?)',
        [adminId, action, 'CLIENT_TRADE', String(entityId), details, ip]
      );
    } else {
      const store = db.getFallbackStore();
      store.admin_activity_logs.unshift({
        id: store.admin_activity_logs.length + 1,
        admin_id: adminId,
        action,
        entity_type: 'CLIENT_TRADE',
        entity_id: String(entityId),
        details,
        ip_address: ip,
        created_at: new Date().toISOString()
      });
    }
  } catch (err) {
    console.error('Failed to log trade admin action:', err.message);
  }
}

async function enrichOpenTradesWithLiveLtp(trades) {
  if (!Array.isArray(trades) || trades.length === 0) return trades;
  const openNeedingLtp = trades.filter(t => t.status === 'OPEN' && t.exit_price === null);
  if (openNeedingLtp.length === 0) return trades;

  const livePriceBySymbol = new Map();
  try {
    const uniqueSymbols = [...new Set(
      openNeedingLtp
        .filter(t => t.instrument_type === 'EQUITY' && t.symbol)
        .map(t => String(t.symbol).trim().toUpperCase())
    )];
    if (uniqueSymbols.length > 0) {
      const { stocks: quoted } = await marketDataService.enrichStocksWithLiveQuotes(
        uniqueSymbols.map(symbol => ({ symbol }))
      );
      for (const q of quoted || []) {
        const price = Number(q.current_price || 0);
        if (price > 0 && q.symbol) {
          livePriceBySymbol.set(String(q.symbol).toUpperCase(), price);
        }
      }
    }
  } catch {
    // non-fatal: fall back to stored values if live quote lookup fails
  }

  return trades.map(t => {
    const investedValue = Math.round(Number(t.quantity || 0) * Number(t.entry_price || 0) * 100) / 100;

    if (t.status !== 'OPEN' || t.exit_price !== null) {
      const refPrice = t.exit_price !== null && t.exit_price !== undefined ? Number(t.exit_price) : Number(t.entry_price || 0);
      const pnl = Number(t.display_pnl || 0);
      const currentValue = Math.round((investedValue + pnl) * 100) / 100;
      const pnlPercent = investedValue > 0 ? Math.round((pnl / investedValue) * 10000) / 100 : 0;
      return {
        ...t,
        invested_value: investedValue,
        live_price: refPrice,
        current_value: currentValue,
        pnl_percent: pnlPercent
      };
    }

    const sym = String(t.symbol || '').trim().toUpperCase();
    const livePrice = livePriceBySymbol.get(sym);
    if (!livePrice || livePrice <= 0) {
      const pnl = Number(t.display_pnl || 0);
      return {
        ...t,
        invested_value: investedValue,
        live_price: Number(t.entry_price || 0),
        current_value: Math.round((investedValue + pnl) * 100) / 100,
        pnl_percent: investedValue > 0 ? Math.round((pnl / investedValue) * 10000) / 100 : 0
      };
    }

    const cleanLtp = Math.round(livePrice * 100) / 100;
    const unrealizedPnl = computeTradePnl({
      side: t.side,
      quantity: t.quantity,
      entry_price: t.entry_price,
      exit_price: cleanLtp,
      charges: t.charges
    });
    const currentValue = Math.round((investedValue + unrealizedPnl) * 100) / 100;
    const pnlPercent = investedValue > 0 ? Math.round((unrealizedPnl / investedValue) * 10000) / 100 : 0;
    return {
      ...t,
      exit_price: cleanLtp,
      live_price: cleanLtp,
      invested_value: investedValue,
      current_value: currentValue,
      unrealized_pnl: unrealizedPnl,
      display_pnl: unrealizedPnl,
      pnl_percent: pnlPercent,
      ltp_source: 'LIVE'
    };
  });
}

/**
 * Client: View own Admin-placed trades (Equity, NFO F&O, MCX Options & Futures)
 * GET /api/trades/my
 */
const getMyTrades = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { exchange, instrument_type, status } = req.query;
    let allUserTrades = [];
    let userNetProfit = Number(req.user.net_profit || 0);

    if (db.isMySQLConnected()) {
      const userRows = await db.query('SELECT net_profit FROM users WHERE id = ?', [userId]);
      if (userRows[0]) userNetProfit = Number(userRows[0].net_profit || 0);

      const rows = await db.query(
        `SELECT ct.*, u.client_code, u.full_name as client_name, u.email as client_email,
                adm.full_name as placed_by_name
         FROM client_trades ct
         JOIN users u ON ct.user_id = u.id
         LEFT JOIN users adm ON ct.placed_by = adm.id
         WHERE ct.user_id = ?
         ORDER BY ct.created_at DESC, ct.id DESC`,
        [userId]
      );
      allUserTrades = rows.map(formatTradeRow);
    } else {
      const store = db.getFallbackStore();
      const userRow = store.users.find(u => u.id === userId) || req.user;
      userNetProfit = Number(userRow.net_profit || 0);
      allUserTrades = [...(store.client_trades || [])]
        .filter(t => t.user_id === userId)
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at) || b.id - a.id)
        .map(t => {
          const adm = t.placed_by ? store.users.find(u => u.id === t.placed_by) : null;
          return formatTradeRow({
            ...t,
            client_code: userRow.client_code,
            client_name: userRow.full_name,
            client_email: userRow.email,
            placed_by_name: adm?.full_name || ''
          });
        });
    }

    allUserTrades = await enrichOpenTradesWithLiveLtp(allUserTrades);

    const openTradesList = allUserTrades.filter(t => t.status === 'OPEN');
    const holdingTradesList = openTradesList.filter(t => t.position_type === 'HOLDING');
    const holdingAmount = Math.round(
      holdingTradesList
        .reduce((s, t) => s + Number(t.margin_used ?? t.order_value ?? 0), 0) * 100
    ) / 100;
    const positionAmount = Math.round(
      openTradesList
        .filter(t => t.position_type !== 'HOLDING')
        .reduce((s, t) => s + Number(t.margin_used ?? t.order_value ?? 0), 0) * 100
    ) / 100;

    const openInvested = Math.round(openTradesList.reduce((s, t) => s + Number(t.invested_value || 0), 0) * 100) / 100;
    const openCurrentValue = Math.round(openTradesList.reduce((s, t) => s + Number(t.current_value || 0), 0) * 100) / 100;
    const totalUnrealizedPnl = Math.round(openTradesList.reduce((s, t) => s + Number(t.unrealized_pnl || 0), 0) * 100) / 100;
    const unrealizedPnlPct = openInvested > 0 ? Math.round((totalUnrealizedPnl / openInvested) * 10000) / 100 : 0;

    const holdingInvested = Math.round(holdingTradesList.reduce((s, t) => s + Number(t.invested_value || 0), 0) * 100) / 100;
    const holdingCurrentValue = Math.round(holdingTradesList.reduce((s, t) => s + Number(t.current_value || 0), 0) * 100) / 100;
    const holdingPnl = Math.round(holdingTradesList.reduce((s, t) => s + Number(t.unrealized_pnl || 0), 0) * 100) / 100;
    const holdingPnlPct = holdingInvested > 0 ? Math.round((holdingPnl / holdingInvested) * 10000) / 100 : 0;

    const summary = {
      total_trades: allUserTrades.length,
      open_trades: openTradesList.length,
      open_positions_count: openTradesList.filter(t => t.position_type !== 'HOLDING').length,
      holding_positions_count: holdingTradesList.length,
      holding_amount: holdingAmount,
      position_amount: positionAmount,
      total_margin_used: Math.round((holdingAmount + positionAmount) * 100) / 100,
      closed_trades: allUserTrades.filter(t => t.status === 'CLOSED').length,
      mcx_trades: allUserTrades.filter(t => t.exchange === 'MCX').length,
      fno_trades: allUserTrades.filter(t => t.exchange === 'NFO' || t.instrument_type !== 'EQUITY').length,
      realized_pnl: Math.round(allUserTrades.filter(t => t.status === 'CLOSED').reduce((s, t) => s + t.realized_pnl, 0) * 100) / 100,
      unrealized_pnl: totalUnrealizedPnl,
      unrealized_pnl_pct: unrealizedPnlPct,
      open_invested: openInvested,
      open_current_value: openCurrentValue,
      holding_invested: holdingInvested,
      holding_current_value: holdingCurrentValue,
      holding_pnl: holdingPnl,
      holding_pnl_pct: holdingPnlPct,
      account_net_profit: userNetProfit
    };

    let trades = allUserTrades;
    if (exchange && ['NSE', 'BSE', 'NFO', 'MCX'].includes(String(exchange).toUpperCase())) {
      trades = trades.filter(t => t.exchange === String(exchange).toUpperCase());
    }
    if (instrument_type && ['EQUITY', 'FUTURES', 'OPTIONS'].includes(String(instrument_type).toUpperCase())) {
      trades = trades.filter(t => t.instrument_type === String(instrument_type).toUpperCase());
    }
    if (status && ['OPEN', 'CLOSED'].includes(String(status).toUpperCase())) {
      trades = trades.filter(t => t.status === String(status).toUpperCase());
    }
    if (req.query.position_type && ['POSITION', 'HOLDING'].includes(String(req.query.position_type).toUpperCase())) {
      trades = trades.filter(t => t.position_type === String(req.query.position_type).toUpperCase());
    }

    return apiSuccess(res, 'Client trades retrieved', { summary, trades });
  } catch (err) {
    if (err.statusCode) return apiError(res, err.message, err.statusCode);
    next(err);
  }
};

/**
 * Admin: List all client trades, summary, clients, and MCX/NFO derivative presets
 * GET /api/admin/trades
 */
const getAllClientTrades = async (req, res, next) => {
  try {
    const { user_id, exchange, instrument_type, status, search } = req.query;
    const scopedBrokerId = getScopedBrokerId(req.user);
    let allTrades = [];
    let clients = [];

    if (db.isMySQLConnected()) {
      const clientRows = await db.query(
        `SELECT u.id, u.client_code, u.broker_id, u.full_name, u.email, u.mobile_number, u.dp_id, u.demat_account_no, u.status,
                u.total_deposit, u.total_withdrawn, u.net_profit,
                GROUP_CONCAT(r.name) as roles
         FROM users u
         LEFT JOIN user_roles ur ON u.id = ur.user_id
         LEFT JOIN roles r ON ur.role_id = r.id
         GROUP BY u.id
         ORDER BY u.full_name ASC`
      );
      clients = clientRows
        .filter(u => {
          const roles = String(u.roles || '').split(',');
          if (roles.includes('ADMIN') || roles.includes('BROKER')) return false;
          if (scopedBrokerId !== null && Number(u.broker_id || 0) !== scopedBrokerId) return false;
          return true;
        })
        .map(u => ({
          id: u.id,
          client_code: u.client_code || '',
          full_name: u.full_name,
          email: u.email,
          mobile_number: u.mobile_number || '',
          broker_id: u.dp_id || u.demat_account_no || 'FINVEXA-BRK',
          status: u.status,
          net_profit: Number(u.net_profit || 0),
          available_balance: Math.round((Number(u.total_deposit || 0) + Number(u.net_profit || 0) - Number(u.total_withdrawn || 0)) * 100) / 100
        }));

      const scopedClientIds = new Set(clients.map(c => Number(c.id)));
      const rows = await db.query(
        `SELECT ct.*, u.client_code, u.full_name as client_name, u.email as client_email,
                adm.full_name as placed_by_name
         FROM client_trades ct
         JOIN users u ON ct.user_id = u.id
         LEFT JOIN users adm ON ct.placed_by = adm.id
         ORDER BY ct.created_at DESC, ct.id DESC`
      );
      allTrades = rows
        .filter(r => scopedBrokerId === null || scopedClientIds.has(Number(r.user_id)))
        .map(formatTradeRow);
    } else {
      const store = db.getFallbackStore();
      clients = store.users
        .filter(u => {
          const roles = u.roles || ['USER'];
          if (roles.includes('ADMIN') || roles.includes('BROKER')) return false;
          if (scopedBrokerId !== null && Number(u.broker_id || 0) !== scopedBrokerId) return false;
          return true;
        })
        .map(u => ({
          id: u.id,
          client_code: u.client_code || '',
          full_name: u.full_name,
          email: u.email,
          mobile_number: u.mobile_number || '',
          broker_id: u.dp_id || u.demat_account_no || 'FINVEXA-BRK',
          status: u.status,
          net_profit: Number(u.net_profit || 0),
          available_balance: Math.round((Number(u.total_deposit || 0) + Number(u.net_profit || 0) - Number(u.total_withdrawn || 0)) * 100) / 100
        }));

      const scopedClientIds = new Set(clients.map(c => Number(c.id)));
      allTrades = [...(store.client_trades || [])]
        .filter(t => scopedBrokerId === null || scopedClientIds.has(Number(t.user_id)))
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at) || b.id - a.id)
        .map(t => {
          const client = store.users.find(u => u.id === t.user_id);
          const adm = t.placed_by ? store.users.find(u => u.id === t.placed_by) : null;
          return formatTradeRow({
            ...t,
            client_code: client?.client_code || '',
            client_name: client?.full_name || 'Unknown Client',
            client_email: client?.email || '',
            placed_by_name: adm?.full_name || ''
          });
        });
    }

    allTrades = await enrichOpenTradesWithLiveLtp(allTrades);

    // Enrich each client with live used_margin, holding_amount, and wallet_available
    clients = clients.map((c) => {
      const clientOpen = allTrades.filter((t) => t.user_id === c.id && t.status === 'OPEN');
      const usedMargin = Math.round(clientOpen.reduce((s, t) => s + Number(t.margin_used ?? t.order_value ?? 0), 0) * 100) / 100;
      const holdingAmt = Math.round(
        clientOpen.filter((t) => t.position_type === 'HOLDING').reduce((s, t) => s + Number(t.margin_used ?? t.order_value ?? 0), 0) * 100
      ) / 100;
      const ledgerBalance = Number(c.available_balance || 0);
      return {
        ...c,
        ledger_balance: ledgerBalance,
        used_margin: usedMargin,
        holding_amount: holdingAmt,
        wallet_available: Math.max(0, Math.round((ledgerBalance - usedMargin) * 100) / 100)
      };
    });

    const summary = {
      total_trades: allTrades.length,
      open_trades: allTrades.filter(t => t.status === 'OPEN').length,
      open_positions_count: allTrades.filter(t => t.status === 'OPEN' && t.position_type !== 'HOLDING').length,
      holding_positions_count: allTrades.filter(t => t.status === 'OPEN' && t.position_type === 'HOLDING').length,
      closed_trades: allTrades.filter(t => t.status === 'CLOSED').length,
      mcx_trades: allTrades.filter(t => t.exchange === 'MCX').length,
      fno_trades: allTrades.filter(t => t.exchange === 'NFO').length,
      total_realized_pnl: Math.round(allTrades.filter(t => t.status === 'CLOSED').reduce((s, t) => s + t.realized_pnl, 0) * 100) / 100,
      total_unrealized_pnl: Math.round(allTrades.filter(t => t.status === 'OPEN').reduce((s, t) => s + t.unrealized_pnl, 0) * 100) / 100
    };

    let trades = allTrades;
    if (user_id) {
      trades = trades.filter(t => Number(t.user_id) === Number(user_id));
    }
    if (exchange && ['NSE', 'BSE', 'NFO', 'MCX'].includes(String(exchange).toUpperCase())) {
      trades = trades.filter(t => t.exchange === String(exchange).toUpperCase());
    }
    if (instrument_type && ['EQUITY', 'FUTURES', 'OPTIONS'].includes(String(instrument_type).toUpperCase())) {
      trades = trades.filter(t => t.instrument_type === String(instrument_type).toUpperCase());
    }
    if (status && ['OPEN', 'CLOSED'].includes(String(status).toUpperCase())) {
      trades = trades.filter(t => t.status === String(status).toUpperCase());
    }
    if (search && String(search).trim()) {
      const q = String(search).trim().toLowerCase();
      trades = trades.filter(
        t =>
          t.trade_ref.toLowerCase().includes(q) ||
          t.symbol.toLowerCase().includes(q) ||
          t.contract_name.toLowerCase().includes(q) ||
          t.client_name.toLowerCase().includes(q) ||
          t.client_code.toLowerCase().includes(q)
      );
    }

    const [indicesRes, taxPlans] = await Promise.all([
      marketDataService.getMarketIndices().catch(() => ({ indices: [] })),
      getActiveTaxSlabs().catch(() => [])
    ]);
    const { indices } = indicesRes;
    let activeStocks = [];
    if (db.isMySQLConnected()) {
      activeStocks = await db.query('SELECT symbol, current_price FROM stocks WHERE is_active = 1 LIMIT 200').catch(() => []);
    } else {
      activeStocks = (db.getFallbackStore().stocks || []).filter((s) => s.is_active !== false);
    }

    return apiSuccess(res, 'Admin client trades retrieved', {
      summary,
      trades,
      clients,
      derivatives: getDerivativeContracts(),
      catalog: buildAdminInstrumentCatalog({ indices, stocks: activeStocks }),
      taxPlans
    });
  } catch (err) {
    if (err.statusCode) return apiError(res, err.message, err.statusCode);
    next(err);
  }
};

/**
 * Admin: Place a trade for a client (NSE/BSE Equity, NFO Future & Options, MCX Options & Futures)
 * POST /api/admin/trades
 */
const adminPlaceTrade = async (req, res, next) => {
  try {
    const {
      user_id,
      exchange = 'NSE',
      instrument_type = 'EQUITY',
      position_type = 'POSITION',
      order_type = 'MARKET',
      symbol,
      contract_name = '',
      expiry_date = '',
      strike_price = null,
      option_type = null,
      side,
      lots = 1,
      lot_size = 1,
      entry_price,
      exit_price = null,
      charges = 0,
      leverage = 1,
      status = 'OPEN',
      admin_note = ''
    } = req.body;

    const cleanExchange = String(exchange).toUpperCase();
    const cleanInstrument = String(instrument_type).toUpperCase();
    const cleanPositionType = ['POSITION', 'HOLDING'].includes(String(position_type || '').toUpperCase())
      ? String(position_type).toUpperCase()
      : 'POSITION';
    const cleanSide = String(side).toUpperCase();
    const cleanStatus = String(status).toUpperCase();
    const cleanOrderType = String(order_type || '').toUpperCase() === 'LIMIT' ? 'LIMIT' : 'MARKET';
    const parsedLeverage = Number(leverage);
    const cleanLeverage =
      cleanPositionType === 'HOLDING'
        ? 1
        : [1, 2, 5, 10].includes(parsedLeverage)
        ? parsedLeverage
        : 1;
    const cleanSymbol = String(symbol).trim().toUpperCase();

    const cleanLots = Math.max(1, parseInt(lots, 10) || 1);
    const cleanLotSize = Math.max(1, parseInt(lot_size, 10) || 1);
    const quantity = cleanLots * cleanLotSize;

    const cleanEntry = Math.round(Number(entry_price) * 100) / 100;
    const orderValue = Math.round(quantity * cleanEntry * 100) / 100;
    const requiredMargin = Math.round((orderValue / cleanLeverage) * 100) / 100;
    const trimmedNote = String(admin_note || '').trim();
    const storedNote = cleanOrderType === 'LIMIT'
      ? (trimmedNote ? `[LIMIT] ${trimmedNote}` : '[LIMIT]')
      : trimmedNote;
    const hasExit = exit_price !== null && exit_price !== undefined && exit_price !== '';
    const cleanExit = hasExit ? Math.round(Number(exit_price) * 100) / 100 : null;
    const cleanCharges = Math.round(Number(charges || 0) * 100) / 100;

    if (cleanInstrument === 'OPTIONS') {
      if (!['CE', 'PE'].includes(String(option_type || '').toUpperCase())) {
        return apiError(res, 'Option Type (CE or PE) is required for Options trades.', 422);
      }
      if (!strike_price || Number(strike_price) <= 0) {
        return apiError(res, 'Valid Strike Price is required for Options trades.', 422);
      }
    }

    if (cleanStatus === 'CLOSED' && cleanExit === null) {
      return apiError(res, 'Exit Price is required when placing a Closed/Settled trade.', 422);
    }

    const cleanOptionType = cleanInstrument === 'OPTIONS' ? String(option_type).toUpperCase() : null;
    const cleanStrike = cleanInstrument === 'OPTIONS' ? Math.round(Number(strike_price) * 100) / 100 : null;
    const realizedPnl =
      cleanStatus === 'CLOSED'
        ? computeTradePnl({ side: cleanSide, quantity, entry_price: cleanEntry, exit_price: cleanExit, charges: cleanCharges })
        : 0;

    const tradeRef = generateTradeRef();
    await assertTradeClientAccess(req.user, user_id);
    let createdTrade = null;

    if (db.isMySQLConnected()) {
      const pool = db.getPool();
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const [userRows] = await conn.execute(
          'SELECT id, client_code, full_name, total_deposit, total_withdrawn, net_profit FROM users WHERE id = ? FOR UPDATE',
          [Number(user_id)]
        );
        if (userRows.length === 0) {
          await conn.rollback();
          return apiError(res, 'Client account not found.', 404);
        }

        if (cleanStatus === 'OPEN') {
          const u = userRows[0];
          const ledgerBalance = Number(u.total_deposit || 0) + Number(u.net_profit || 0) - Number(u.total_withdrawn || 0);
          const [openRows] = await conn.execute(
            "SELECT COALESCE(SUM(COALESCE(margin_used, quantity * entry_price)), 0) AS used_margin FROM client_trades WHERE user_id = ? AND status = 'OPEN'",
            [Number(user_id)]
          );
          const usedMargin = Number(openRows[0]?.used_margin || 0);
          const availableWallet = Math.max(0, Math.round((ledgerBalance - usedMargin) * 100) / 100);
          if (requiredMargin > availableWallet + 0.01) {
            await conn.rollback();
            return apiError(
              res,
              `Insufficient client wallet balance for this ${cleanOrderType} order (${cleanLeverage}x margin). Available: ₹${availableWallet.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}, Required Margin: ₹${requiredMargin.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}.`,
              422
            );
          }
        }

        const [ins] = await conn.execute(
          `INSERT INTO client_trades (
            trade_ref, user_id, exchange, instrument_type, position_type, leverage, symbol, contract_name,
            expiry_date, strike_price, option_type, side, lots, lot_size, quantity,
            entry_price, margin_used, exit_price, charges, realized_pnl, status, admin_note, placed_by, closed_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            tradeRef,
            Number(user_id),
            cleanExchange,
            cleanInstrument,
            cleanPositionType,
            cleanLeverage,
            cleanSymbol,
            String(contract_name || '').trim() || cleanSymbol,
            String(expiry_date || '').trim(),
            cleanStrike,
            cleanOptionType,
            cleanSide,
            cleanLots,
            cleanLotSize,
            quantity,
            cleanEntry,
            requiredMargin,
            cleanExit,
            cleanCharges,
            realizedPnl,
            cleanStatus,
            storedNote,
            req.user.id,
            cleanStatus === 'CLOSED' ? new Date() : null
          ]
        );

        if (cleanStatus === 'CLOSED' && realizedPnl !== 0) {
          await conn.execute('UPDATE users SET net_profit = net_profit + ? WHERE id = ?', [realizedPnl, Number(user_id)]);
        }

        await conn.commit();

        const rows = await db.query(
          `SELECT ct.*, u.client_code, u.full_name as client_name, u.email as client_email,
                  adm.full_name as placed_by_name
           FROM client_trades ct
           JOIN users u ON ct.user_id = u.id
           LEFT JOIN users adm ON ct.placed_by = adm.id
           WHERE ct.id = ?`,
          [ins.insertId]
        );
        createdTrade = formatTradeRow(rows[0]);
      } catch (txErr) {
        await conn.rollback();
        throw txErr;
      } finally {
        conn.release();
      }
    } else {
      const store = db.getFallbackStore();
      const client = store.users.find(u => u.id === Number(user_id));
      if (!client) return apiError(res, 'Client account not found.', 404);

      if (cleanStatus === 'OPEN') {
        const ledgerBalance = Number(client.total_deposit || 0) + Number(client.net_profit || 0) - Number(client.total_withdrawn || 0);
        const usedMargin = (store.client_trades || [])
          .filter(t => t.user_id === Number(user_id) && t.status === 'OPEN')
          .reduce((s, t) => s + Number(t.margin_used ?? (Number(t.quantity || 0) * Number(t.entry_price || 0))), 0);
        const availableWallet = Math.max(0, Math.round((ledgerBalance - usedMargin) * 100) / 100);
        if (requiredMargin > availableWallet + 0.01) {
          return apiError(
            res,
            `Insufficient client wallet balance for this ${cleanOrderType} order (${cleanLeverage}x margin). Available: ₹${availableWallet.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}, Required Margin: ₹${requiredMargin.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}.`,
            422
          );
        }
      }

      if (cleanStatus === 'CLOSED' && realizedPnl !== 0) {
        client.net_profit = Math.round((Number(client.net_profit || 0) + realizedPnl) * 100) / 100;
      }

      const nowIso = new Date().toISOString();
      const newTrade = {
        id: (store.client_trades?.length || 0) + 1,
        trade_ref: tradeRef,
        user_id: Number(user_id),
        exchange: cleanExchange,
        instrument_type: cleanInstrument,
        position_type: cleanPositionType,
        leverage: cleanLeverage,
        symbol: cleanSymbol,
        contract_name: String(contract_name || '').trim() || cleanSymbol,
        expiry_date: String(expiry_date || '').trim(),
        strike_price: cleanStrike,
        option_type: cleanOptionType,
        side: cleanSide,
        lots: cleanLots,
        lot_size: cleanLotSize,
        quantity,
        entry_price: cleanEntry,
        margin_used: requiredMargin,
        exit_price: cleanExit,
        charges: cleanCharges,
        realized_pnl: realizedPnl,
        status: cleanStatus,
        admin_note: storedNote,
        placed_by: req.user.id,
        closed_at: cleanStatus === 'CLOSED' ? nowIso : null,
        created_at: nowIso,
        updated_at: nowIso
      };
      if (!store.client_trades) store.client_trades = [];
      store.client_trades.unshift(newTrade);
      createdTrade = formatTradeRow({
        ...newTrade,
        client_code: client.client_code,
        client_name: client.full_name,
        client_email: client.email,
        placed_by_name: req.user.full_name
      });
    }

    await writeTradeAdminLog(
      req.user.id,
      'ADMIN_PLACE_TRADE',
      createdTrade.id,
      `Placed ${cleanExchange} ${cleanInstrument} ${cleanSide} ${cleanSymbol} (${quantity} Qty @ ₹${cleanEntry}) for ${createdTrade.client_code}`,
      req.ip
    );

    return apiSuccess(
      res,
      `Trade ${tradeRef} (${cleanExchange} ${cleanInstrument}) placed for ${createdTrade.client_name}.`,
      { trade: createdTrade },
      201
    );
  } catch (err) {
    if (err.statusCode) return apiError(res, err.message, err.statusCode);
    next(err);
  }
};

/**
 * Admin: Close / Square Off an OPEN client trade and settle realized P&L into user's net_profit
 * PATCH /api/admin/trades/:id/close
 */
const adminCloseTrade = async (req, res, next) => {
  try {
    const tradeId = Number(req.params.id);
    const { exit_price, charges, admin_note } = req.body;
    const cleanExit = Number(exit_price);
    if (!Number.isFinite(cleanExit) || cleanExit <= 0) {
      return apiError(res, 'Valid Exit Price is required to close the trade.', 422);
    }

    let updatedTrade = null;

    if (db.isMySQLConnected()) {
      const pool = db.getPool();
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const [tradeRows] = await conn.execute('SELECT * FROM client_trades WHERE id = ? FOR UPDATE', [tradeId]);
        if (tradeRows.length === 0) {
          await conn.rollback();
          return apiError(res, 'Trade record not found.', 404);
        }
        const trade = tradeRows[0];
        if (getScopedBrokerId(req.user) !== null) {
          const [uRows] = await conn.execute('SELECT broker_id FROM users WHERE id = ?', [trade.user_id]);
          if (!uRows.length || Number(uRows[0].broker_id || 0) !== getScopedBrokerId(req.user)) {
            await conn.rollback();
            return apiError(res, 'Access Denied: This client is not assigned to your broker account.', 403);
          }
        }
        if (trade.status === 'CLOSED') {
          await conn.rollback();
          return apiError(res, 'This trade is already closed.', 409);
        }

        const nextCharges =
          charges !== undefined && charges !== '' ? Math.round(Number(charges) * 100) / 100 : Number(trade.charges || 0);
        const realizedPnl = computeTradePnl({
          side: trade.side,
          quantity: trade.quantity,
          entry_price: trade.entry_price,
          exit_price: cleanExit,
          charges: nextCharges
        });
        const nextNote = String(admin_note || '').trim() || trade.admin_note || 'Squared off by Admin';

        await conn.execute(
          `UPDATE client_trades
           SET exit_price = ?, charges = ?, realized_pnl = ?, status = 'CLOSED', admin_note = ?, closed_at = NOW()
           WHERE id = ?`,
          [cleanExit, nextCharges, realizedPnl, nextNote, tradeId]
        );

        if (realizedPnl !== 0) {
          await conn.execute('UPDATE users SET net_profit = net_profit + ? WHERE id = ?', [realizedPnl, trade.user_id]);
        }

        await conn.commit();

        const rows = await db.query(
          `SELECT ct.*, u.client_code, u.full_name as client_name, u.email as client_email,
                  adm.full_name as placed_by_name
           FROM client_trades ct
           JOIN users u ON ct.user_id = u.id
           LEFT JOIN users adm ON ct.placed_by = adm.id
           WHERE ct.id = ?`,
          [tradeId]
        );
        updatedTrade = formatTradeRow(rows[0]);
      } catch (txErr) {
        await conn.rollback();
        throw txErr;
      } finally {
        conn.release();
      }
    } else {
      const store = db.getFallbackStore();
      const trade = (store.client_trades || []).find(t => t.id === tradeId);
      if (!trade) return apiError(res, 'Trade record not found.', 404);
      await assertTradeClientAccess(req.user, trade.user_id);
      if (trade.status === 'CLOSED') return apiError(res, 'This trade is already closed.', 409);

      const client = store.users.find(u => u.id === trade.user_id);
      if (!client) return apiError(res, 'Client account not found.', 404);

      const nextCharges =
        charges !== undefined && charges !== '' ? Math.round(Number(charges) * 100) / 100 : Number(trade.charges || 0);
      const realizedPnl = computeTradePnl({
        side: trade.side,
        quantity: trade.quantity,
        entry_price: trade.entry_price,
        exit_price: cleanExit,
        charges: nextCharges
      });

      const nowIso = new Date().toISOString();
      trade.exit_price = cleanExit;
      trade.charges = nextCharges;
      trade.realized_pnl = realizedPnl;
      trade.status = 'CLOSED';
      trade.admin_note = String(admin_note || '').trim() || trade.admin_note || 'Squared off by Admin';
      trade.closed_at = nowIso;
      trade.updated_at = nowIso;

      if (realizedPnl !== 0) {
        client.net_profit = Math.round((Number(client.net_profit || 0) + realizedPnl) * 100) / 100;
      }

      const adm = trade.placed_by ? store.users.find(u => u.id === trade.placed_by) : null;
      updatedTrade = formatTradeRow({
        ...trade,
        client_code: client.client_code,
        client_name: client.full_name,
        client_email: client.email,
        placed_by_name: adm?.full_name || ''
      });
    }

    await writeTradeAdminLog(
      req.user.id,
      'ADMIN_CLOSE_TRADE',
      updatedTrade.id,
      `Closed ${updatedTrade.trade_ref} (${updatedTrade.symbol}) @ ₹${cleanExit} · Realized P&L: ₹${updatedTrade.realized_pnl}`,
      req.ip
    );

    return apiSuccess(res, `Trade ${updatedTrade.trade_ref} closed & P&L settled.`, { trade: updatedTrade });
  } catch (err) {
    if (err.statusCode) return apiError(res, err.message, err.statusCode);
    next(err);
  }
};

/**
 * Admin: Update live mark-to-market price (LTP) on an OPEN trade
 * PATCH /api/admin/trades/:id/ltp
 */
const adminUpdateTradeLtp = async (req, res, next) => {
  try {
    const tradeId = Number(req.params.id);
    const ltp = Number(req.body.exit_price);
    if (!Number.isFinite(ltp) || ltp <= 0) {
      return apiError(res, 'Valid LTP price is required.', 422);
    }

    let updatedTrade = null;

    if (db.isMySQLConnected()) {
      const existing = await db.query('SELECT id, user_id, status FROM client_trades WHERE id = ?', [tradeId]);
      if (existing.length === 0) return apiError(res, 'Trade not found.', 404);
      await assertTradeClientAccess(req.user, existing[0].user_id);
      if (existing[0].status !== 'OPEN') return apiError(res, 'Only OPEN trades can update LTP.', 409);

      await db.query('UPDATE client_trades SET exit_price = ? WHERE id = ?', [Math.round(ltp * 100) / 100, tradeId]);
      const rows = await db.query(
        `SELECT ct.*, u.client_code, u.full_name as client_name, u.email as client_email,
                adm.full_name as placed_by_name
         FROM client_trades ct
         JOIN users u ON ct.user_id = u.id
         LEFT JOIN users adm ON ct.placed_by = adm.id
         WHERE ct.id = ?`,
        [tradeId]
      );
      updatedTrade = formatTradeRow(rows[0]);
    } else {
      const store = db.getFallbackStore();
      const trade = (store.client_trades || []).find(t => t.id === tradeId);
      if (!trade) return apiError(res, 'Trade not found.', 404);
      await assertTradeClientAccess(req.user, trade.user_id);
      if (trade.status !== 'OPEN') return apiError(res, 'Only OPEN trades can update LTP.', 409);

      trade.exit_price = Math.round(ltp * 100) / 100;
      trade.updated_at = new Date().toISOString();
      const client = store.users.find(u => u.id === trade.user_id);
      const adm = trade.placed_by ? store.users.find(u => u.id === trade.placed_by) : null;
      updatedTrade = formatTradeRow({
        ...trade,
        client_code: client?.client_code || '',
        client_name: client?.full_name || '',
        client_email: client?.email || '',
        placed_by_name: adm?.full_name || ''
      });
    }

    return apiSuccess(res, 'Position LTP updated', { trade: updatedTrade });
  } catch (err) {
    if (err.statusCode) return apiError(res, err.message, err.statusCode);
    next(err);
  }
};

/**
 * Admin: Convert an OPEN position between Open Position (POSITION) and Holding Position (HOLDING)
 * PATCH /api/admin/trades/:id/convert
 */
const adminConvertPositionType = async (req, res, next) => {
  try {
    const tradeId = Number(req.params.id);
    const nextType = String(req.body.position_type || '').toUpperCase();
    if (!['POSITION', 'HOLDING'].includes(nextType)) {
      return apiError(res, 'position_type must be POSITION or HOLDING.', 422);
    }

    let updatedTrade = null;
    if (db.isMySQLConnected()) {
      const existing = await db.query('SELECT id, user_id, status FROM client_trades WHERE id = ?', [tradeId]);
      if (existing.length === 0) return apiError(res, 'Trade not found.', 404);
      await assertTradeClientAccess(req.user, existing[0].user_id);
      if (existing[0].status !== 'OPEN') return apiError(res, 'Only OPEN trades can change position type.', 409);

      await db.query('UPDATE client_trades SET position_type = ? WHERE id = ?', [nextType, tradeId]);
      const rows = await db.query(
        `SELECT ct.*, u.client_code, u.full_name as client_name, u.email as client_email,
                adm.full_name as placed_by_name
         FROM client_trades ct
         JOIN users u ON ct.user_id = u.id
         LEFT JOIN users adm ON ct.placed_by = adm.id
         WHERE ct.id = ?`,
        [tradeId]
      );
      updatedTrade = formatTradeRow(rows[0]);
    } else {
      const store = db.getFallbackStore();
      const trade = (store.client_trades || []).find(t => t.id === tradeId);
      if (!trade) return apiError(res, 'Trade not found.', 404);
      await assertTradeClientAccess(req.user, trade.user_id);
      if (trade.status !== 'OPEN') return apiError(res, 'Only OPEN trades can change position type.', 409);

      trade.position_type = nextType;
      trade.updated_at = new Date().toISOString();
      const client = store.users.find(u => u.id === trade.user_id);
      const adm = trade.placed_by ? store.users.find(u => u.id === trade.placed_by) : null;
      updatedTrade = formatTradeRow({
        ...trade,
        client_code: client?.client_code || '',
        client_name: client?.full_name || '',
        client_email: client?.email || '',
        placed_by_name: adm?.full_name || ''
      });
    }

    await writeTradeAdminLog(
      req.user.id,
      'ADMIN_CONVERT_POSITION',
      updatedTrade.id,
      `Moved ${updatedTrade.trade_ref} (${updatedTrade.symbol}) to ${nextType === 'HOLDING' ? 'Holding Position' : 'Open Position'}`,
      req.ip
    );

    return apiSuccess(
      res,
      `Moved to ${nextType === 'HOLDING' ? 'Holding Position' : 'Open Position'}`,
      { trade: updatedTrade }
    );
  } catch (err) {
    if (err.statusCode) return apiError(res, err.message, err.statusCode);
    next(err);
  }
};

module.exports = {
  getMyTrades,
  getAllClientTrades,
  adminPlaceTrade,
  adminCloseTrade,
  adminUpdateTradeLtp,
  adminConvertPositionType
};
