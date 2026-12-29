const db = require('../config/db');
const { generateEnquiryReference, apiSuccess, apiError } = require('../utils/helpers');
const { listActiveBrokers } = require('./brokerController');

/**
 * Submit a Buy or Sell Broker Enquiry
 * POST /api/enquiries
 */
const createEnquiry = async (req, res, next) => {
  try {
    const { stock_id, enquiry_type, full_name, email, mobile_number, quantity = 0, message = '', consent_given, broker_code } = req.body;
    const userId = req.user ? req.user.id : null;

    if (!consent_given) {
      return apiError(res, 'Consent is required: you must acknowledge that this is a broker enquiry and not an exchange trade.', 422);
    }

    const activeBrokers = await listActiveBrokers();
    const requestedCode = String(broker_code || '').trim().toUpperCase();
    const assignedBroker =
      (requestedCode && activeBrokers.find((b) => String(b.broker_code).toUpperCase() === requestedCode)) ||
      activeBrokers[0] ||
      null;

    const brokerTag = assignedBroker
      ? `[Broker: ${assignedBroker.broker_code} | ${assignedBroker.mobile_number}]`
      : '';
    const finalMessage = [brokerTag, String(message || '').trim()].filter(Boolean).join(' ');

    const reference_id = generateEnquiryReference();

    // Verify stock exists
    let stock = null;
    if (db.isMySQLConnected()) {
      const stockRows = await db.query('SELECT id, symbol, name, current_price FROM stocks WHERE id = ?', [stock_id]);
      if (stockRows.length === 0) return apiError(res, 'Stock not found', 404);
      stock = stockRows[0];

      await db.query(
        `INSERT INTO enquiries (reference_id, user_id, stock_id, enquiry_type, full_name, email, mobile_number, quantity, message, consent_given, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE, 'NEW')`,
        [reference_id, userId, stock_id, enquiry_type, full_name, email, mobile_number, quantity || 0, finalMessage]
      );
    } else {
      const store = db.getFallbackStore();
      stock = store.stocks.find(s => s.id === Number(stock_id));
      if (!stock) return apiError(res, 'Stock not found', 404);

      const newEnq = {
        id: store.enquiries.length + 1,
        reference_id,
        user_id: userId,
        stock_id: Number(stock_id),
        enquiry_type,
        full_name,
        email,
        mobile_number,
        quantity: Number(quantity) || 0,
        message: finalMessage,
        broker_code: assignedBroker ? assignedBroker.broker_code : null,
        broker_mobile: assignedBroker ? assignedBroker.mobile_number : null,
        consent_given: 1,
        status: 'NEW',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        notes: []
      };
      store.enquiries.unshift(newEnq);
    }

    return apiSuccess(res, 'Enquiry submitted successfully. A partner broker will reach out to you shortly.', {
      enquiry: {
        reference_id,
        stock_name: stock.name,
        stock_symbol: stock.symbol,
        enquiry_type,
        status: 'NEW',
        submitted_at: new Date().toISOString(),
        broker_code: assignedBroker ? assignedBroker.broker_code : null,
        broker_name: assignedBroker ? assignedBroker.broker_name : null,
        broker_mobile: assignedBroker ? assignedBroker.mobile_number : null
      },
      notice: 'FINVEXA is an informational discovery platform. No money has been deducted and no trade has been placed.'
    }, 201);
  } catch (err) {
    next(err);
  }
};

/**
 * Get enquiries belonging to logged-in user
 * GET /api/enquiries/my
 */
const getMyEnquiries = async (req, res, next) => {
  try {
    const userId = req.user.id;
    let enquiries = [];

    if (db.isMySQLConnected()) {
      enquiries = await db.query(
        `SELECT e.id, e.reference_id, e.enquiry_type, e.quantity, e.message, e.status, e.created_at, e.updated_at,
                s.symbol as stock_symbol, s.name as stock_name, s.current_price
         FROM enquiries e
         JOIN stocks s ON e.stock_id = s.id
         WHERE e.user_id = ?
         ORDER BY e.created_at DESC`,
        [userId]
      );
    } else {
      const store = db.getFallbackStore();
      enquiries = store.enquiries
        .filter(e => e.user_id === userId)
        .map(e => {
          const s = store.stocks.find(st => st.id === e.stock_id);
          return {
            id: e.id,
            reference_id: e.reference_id,
            enquiry_type: e.enquiry_type,
            quantity: e.quantity,
            message: e.message,
            status: e.status,
            created_at: e.created_at,
            updated_at: e.updated_at,
            stock_symbol: s ? s.symbol : 'UNKNOWN',
            stock_name: s ? s.name : 'Unknown Stock',
            current_price: s ? s.current_price : 0,
            notes: e.notes || []
          };
        });
    }

    return apiSuccess(res, 'My enquiries retrieved', { enquiries });
  } catch (err) {
    next(err);
  }
};

/**
 * Get single enquiry details
 * GET /api/enquiries/:id
 */
const getEnquiryById = async (req, res, next) => {
  try {
    const { id } = req.params;
    let enquiry = null;

    if (db.isMySQLConnected()) {
      const rows = await db.query(
        `SELECT e.*, s.symbol as stock_symbol, s.name as stock_name, s.current_price
         FROM enquiries e
         JOIN stocks s ON e.stock_id = s.id
         WHERE e.id = ? OR e.reference_id = ?`,
        [id, id]
      );
      if (rows.length > 0) {
        enquiry = rows[0];
        // If not admin, verify ownership
        if (!req.user.roles.includes('ADMIN') && enquiry.user_id !== req.user.id) {
          return apiError(res, 'Access denied', 403);
        }
      }
    } else {
      const store = db.getFallbackStore();
      const found = store.enquiries.find(e => e.id === Number(id) || e.reference_id === id);
      if (found) {
        if (!req.user.roles.includes('ADMIN') && found.user_id !== req.user.id) {
          return apiError(res, 'Access denied', 403);
        }
        const s = store.stocks.find(st => st.id === found.stock_id);
        enquiry = {
          ...found,
          stock_symbol: s ? s.symbol : 'UNKNOWN',
          stock_name: s ? s.name : 'Unknown Stock',
          current_price: s ? s.current_price : 0
        };
      }
    }

    if (!enquiry) {
      return apiError(res, 'Enquiry not found', 404);
    }

    return apiSuccess(res, 'Enquiry details retrieved', { enquiry });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  createEnquiry,
  getMyEnquiries,
  getEnquiryById
};
