const db = require('../config/db');
const { apiSuccess, apiError } = require('../utils/helpers');
const marketDataService = require('../services/marketDataService');

/**
 * Get user's watchlist with stock details
 * GET /api/watchlist
 */
const getWatchlist = async (req, res, next) => {
  try {
    const userId = req.user.id;
    let items = [];

    if (db.isMySQLConnected()) {
      // Find or create watchlist
      let wlRows = await db.query('SELECT id, name FROM watchlists WHERE user_id = ? LIMIT 1', [userId]);
      let watchlistId;
      if (wlRows.length === 0) {
        const createWl = await db.query('INSERT INTO watchlists (user_id, name) VALUES (?, ?)', [userId, 'My Watchlist']);
        watchlistId = createWl.insertId;
      } else {
        watchlistId = wlRows[0].id;
      }

      items = await db.query(
        `SELECT wi.id as watchlist_item_id, wi.created_at as added_at, s.*
         FROM watchlist_items wi
         JOIN stocks s ON wi.stock_id = s.id
         WHERE wi.watchlist_id = ?
         ORDER BY wi.created_at DESC`,
        [watchlistId]
      );
    } else {
      const store = db.getFallbackStore();
      let wl = store.watchlists.find(w => w.user_id === userId);
      if (!wl) {
        wl = { id: store.watchlists.length + 1, user_id: userId, stock_ids: [] };
        store.watchlists.push(wl);
      }

      items = wl.stock_ids
        .map(id => {
          const s = store.stocks.find(stock => stock.id === id);
          return s ? { ...s, watchlist_item_id: id, added_at: new Date().toISOString() } : null;
        })
        .filter(Boolean);
    }

    const toEnrich = items.slice(0, 60);
    const remainder = items.slice(60);
    const { stocks: enrichedItems } = await marketDataService.enrichStocksWithLiveQuotes(toEnrich);

    return apiSuccess(res, 'Watchlist retrieved', { items: [...enrichedItems, ...remainder] });
  } catch (err) {
    next(err);
  }
};

/**
 * Add stock to watchlist
 * POST /api/watchlist
 */
const addToWatchlist = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { stock_id } = req.body;

    if (!stock_id) {
      return apiError(res, 'Stock ID is required');
    }

    if (db.isMySQLConnected()) {
      let wlRows = await db.query('SELECT id FROM watchlists WHERE user_id = ? LIMIT 1', [userId]);
      let watchlistId;
      if (wlRows.length === 0) {
        const createWl = await db.query('INSERT INTO watchlists (user_id, name) VALUES (?, ?)', [userId, 'My Watchlist']);
        watchlistId = createWl.insertId;
      } else {
        watchlistId = wlRows[0].id;
      }

      // Check duplicate
      const exists = await db.query('SELECT id FROM watchlist_items WHERE watchlist_id = ? AND stock_id = ?', [watchlistId, stock_id]);
      if (exists.length > 0) {
        return apiSuccess(res, 'Stock is already in your watchlist.');
      }

      await db.query('INSERT INTO watchlist_items (watchlist_id, stock_id) VALUES (?, ?)', [watchlistId, stock_id]);
    } else {
      const store = db.getFallbackStore();
      let wl = store.watchlists.find(w => w.user_id === userId);
      if (!wl) {
        wl = { id: store.watchlists.length + 1, user_id: userId, stock_ids: [] };
        store.watchlists.push(wl);
      }
      if (!wl.stock_ids.includes(Number(stock_id))) {
        wl.stock_ids.push(Number(stock_id));
      }
    }

    return apiSuccess(res, 'Stock added to your watchlist.');
  } catch (err) {
    next(err);
  }
};

/**
 * Remove stock from watchlist
 * DELETE /api/watchlist/:id
 */
const removeFromWatchlist = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const stockId = parseInt(req.params.id, 10);

    if (db.isMySQLConnected()) {
      const wlRows = await db.query('SELECT id FROM watchlists WHERE user_id = ? LIMIT 1', [userId]);
      if (wlRows.length > 0) {
        const watchlistId = wlRows[0].id;
        await db.query('DELETE FROM watchlist_items WHERE watchlist_id = ? AND stock_id = ?', [watchlistId, stockId]);
      }
    } else {
      const store = db.getFallbackStore();
      const wl = store.watchlists.find(w => w.user_id === userId);
      if (wl) {
        wl.stock_ids = wl.stock_ids.filter(id => id !== stockId);
      }
    }

    return apiSuccess(res, 'Stock removed from your watchlist.');
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getWatchlist,
  addToWatchlist,
  removeFromWatchlist
};
