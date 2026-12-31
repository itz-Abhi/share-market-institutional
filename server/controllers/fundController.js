const db = require('../config/db');
const { apiSuccess, apiError, detectValidImageFormat } = require('../utils/helpers');
const { getScopedBrokerId } = require('../utils/brokerHelper');

const MAX_QR_IMAGE_BYTES = 3 * 1024 * 1024; // 3 MB (matches AdminFundsPage UI)
const ALLOWED_QR_IMAGE_HOSTS = String(process.env.ALLOWED_QR_IMAGE_HOSTS || '')
  .split(',')
  .map((h) => h.trim().toLowerCase())
  .filter(Boolean);

function generateFundReference(txnType) {
  const now = new Date();
  const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
  const rand = Math.floor(1000 + Math.random() * 9000);
  const prefix = txnType === 'PAYIN' ? 'PAYIN' : 'PAYOUT';
  return `${prefix}-${ym}-${rand}`;
}

function computeAvailableBalance(user) {
  const deposit = Number(user?.total_deposit || 0);
  const profit = Number(user?.net_profit || 0);
  const withdrawn = Number(user?.total_withdrawn || 0);
  return Math.round((deposit + profit - withdrawn) * 100) / 100;
}

function formatBankSnapshot(user) {
  const bankName = String(user?.bank_name || '').trim();
  const accDigits = String(user?.bank_account_number || '').replace(/\D/g, '');
  const ifsc = String(user?.bank_ifsc || '').trim().toUpperCase();
  if (!bankName && !accDigits) return 'Linked Settlement Bank';
  const last4 = accDigits.length >= 4 ? `••••${accDigits.slice(-4)}` : accDigits;
  const base = bankName ? (last4 ? `${bankName} (${last4})` : bankName) : `Account (${last4})`;
  return (ifsc ? `${base} · ${ifsc}` : base).slice(0, 120);
}

function getDefaultPaymentConfig() {
  return {
    upi: {
      upi_id: process.env.FINVEXA_UPI_ID || 'finvexa.pay@icici',
      payee_name: process.env.FINVEXA_PAYEE_NAME || 'GrowSmart Capital Services',
      qr_note: 'Scan with any UPI app (GPay, PhonePe, Paytm, BHIM)',
      qr_mode: 'DYNAMIC',
      custom_qr_image: ''
    },
    bank: {
      account_name: process.env.FINVEXA_BANK_ACCOUNT_NAME || 'GrowSmart Capital Services Pvt. Ltd.',
      bank_name: process.env.FINVEXA_BANK_NAME || 'HDFC Bank Ltd.',
      account_number: process.env.FINVEXA_BANK_ACCOUNT_NO || '50200084910245',
      ifsc_code: process.env.FINVEXA_BANK_IFSC || 'HDFC0000240',
      account_type: process.env.FINVEXA_BANK_ACCOUNT_TYPE || 'Current Account',
      branch: process.env.FINVEXA_BANK_BRANCH || 'Mumbai Fort Branch'
    }
  };
}

function mergePaymentConfig(override) {
  const defaults = getDefaultPaymentConfig();
  if (!override || typeof override !== 'object') return defaults;
  const upiIn = override.upi && typeof override.upi === 'object' ? override.upi : {};
  const bankIn = override.bank && typeof override.bank === 'object' ? override.bank : {};
  const qrMode = upiIn.qr_mode === 'CUSTOM_IMAGE' ? 'CUSTOM_IMAGE' : 'DYNAMIC';
  return {
    upi: {
      upi_id: String(upiIn.upi_id || defaults.upi.upi_id).trim(),
      payee_name: String(upiIn.payee_name || defaults.upi.payee_name).trim(),
      qr_note: String(upiIn.qr_note || defaults.upi.qr_note).trim(),
      qr_mode: qrMode,
      custom_qr_image: String(upiIn.custom_qr_image || '').trim()
    },
    bank: {
      account_name: String(bankIn.account_name || defaults.bank.account_name).trim(),
      bank_name: String(bankIn.bank_name || defaults.bank.bank_name).trim(),
      account_number: String(bankIn.account_number || defaults.bank.account_number).trim(),
      ifsc_code: String(bankIn.ifsc_code || defaults.bank.ifsc_code).trim().toUpperCase(),
      account_type: String(bankIn.account_type || defaults.bank.account_type).trim(),
      branch: String(bankIn.branch || defaults.bank.branch).trim()
    }
  };
}

async function ensurePlatformSettingsTable() {
  if (!db.isMySQLConnected()) return;
  await db.query(
    `CREATE TABLE IF NOT EXISTS platform_settings (
      setting_key VARCHAR(80) PRIMARY KEY,
      setting_value LONGTEXT NOT NULL,
      updated_by INT NULL,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB`
  );
}

async function loadPlatformPaymentConfig() {
  try {
    if (db.isMySQLConnected()) {
      await ensurePlatformSettingsTable();
      const rows = await db.query(
        'SELECT setting_value FROM platform_settings WHERE setting_key = ? LIMIT 1',
        ['payment_config']
      );
      if (rows.length > 0 && rows[0].setting_value) {
        return mergePaymentConfig(JSON.parse(rows[0].setting_value));
      }
      return getDefaultPaymentConfig();
    }
    const store = db.getFallbackStore();
    if (!store.platform_settings) store.platform_settings = {};
    return mergePaymentConfig(store.platform_settings.payment_config);
  } catch (err) {
    console.error('Failed to load platform payment config:', err.message);
    return getDefaultPaymentConfig();
  }
}

async function savePlatformPaymentConfig(nextConfig, adminId) {
  const normalized = mergePaymentConfig(nextConfig);
  if (db.isMySQLConnected()) {
    await ensurePlatformSettingsTable();
    await db.query(
      `INSERT INTO platform_settings (setting_key, setting_value, updated_by)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_by = VALUES(updated_by)`,
      ['payment_config', JSON.stringify(normalized), adminId || null]
    );
  } else {
    const store = db.getFallbackStore();
    if (!store.platform_settings) store.platform_settings = {};
    store.platform_settings.payment_config = normalized;
  }
  return normalized;
}

function formatTxnRow(row) {
  return {
    id: row.id,
    reference_id: row.reference_id,
    user_id: row.user_id,
    client_code: row.client_code || '',
    client_name: row.client_name || '',
    client_email: row.client_email || '',
    txn_type: row.txn_type,
    amount: Number(row.amount || 0),
    payment_method: row.payment_method || 'BANK_TRANSFER',
    utr_reference: row.utr_reference || '',
    bank_account_snapshot: row.bank_account_snapshot || '',
    initiated_by: row.initiated_by || 'CLIENT_REQUEST',
    status: row.status,
    user_note: row.user_note || '',
    admin_note: row.admin_note || '',
    processed_by: row.processed_by || null,
    processed_by_name: row.processed_by_name || '',
    processed_at: row.processed_at || null,
    created_at: row.created_at,
    updated_at: row.updated_at || row.created_at
  };
}

async function writeFundAdminLog(adminId, action, entityId, details, ip = '127.0.0.1') {
  try {
    if (db.isMySQLConnected()) {
      await db.query(
        'INSERT INTO admin_activity_logs (admin_id, action, entity_type, entity_id, details, ip_address) VALUES (?, ?, ?, ?, ?, ?)',
        [adminId, action, 'FUND_TXN', String(entityId), details, ip]
      );
    } else {
      const store = db.getFallbackStore();
      store.admin_activity_logs.unshift({
        id: store.admin_activity_logs.length + 1,
        admin_id: adminId,
        action,
        entity_type: 'FUND_TXN',
        entity_id: String(entityId),
        details,
        ip_address: ip,
        created_at: new Date().toISOString()
      });
    }
  } catch (err) {
    console.error('Failed to write fund admin log:', err.message);
  }
}

/**
 * Client: Get own PayIn / Payout history & live capital balance summary
 * GET /api/funds/my
 */
const getMyFundHistory = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { txn_type, status } = req.query;
    let userRow = null;
    let transactions = [];

    if (db.isMySQLConnected()) {
      const userRows = await db.query(
        'SELECT id, client_code, full_name, total_deposit, total_withdrawn, net_profit, bank_name, bank_account_number, bank_ifsc FROM users WHERE id = ?',
        [userId]
      );
      userRow = userRows[0] || req.user;

      let sql = `
        SELECT ft.*, u.client_code, u.full_name as client_name, u.email as client_email,
               adm.full_name as processed_by_name
        FROM fund_transactions ft
        JOIN users u ON ft.user_id = u.id
        LEFT JOIN users adm ON ft.processed_by = adm.id
        WHERE ft.user_id = ?
      `;
      const params = [userId];
      if (txn_type && ['PAYIN', 'PAYOUT'].includes(String(txn_type).toUpperCase())) {
        sql += ' AND ft.txn_type = ?';
        params.push(String(txn_type).toUpperCase());
      }
      if (status && ['PENDING', 'APPROVED', 'REJECTED'].includes(String(status).toUpperCase())) {
        sql += ' AND ft.status = ?';
        params.push(String(status).toUpperCase());
      }
      sql += ' ORDER BY ft.created_at DESC, ft.id DESC';
      const rows = await db.query(sql, params);
      transactions = rows.map(formatTxnRow);
    } else {
      const store = db.getFallbackStore();
      userRow = store.users.find(u => u.id === userId) || req.user;
      let list = (store.fund_transactions || []).filter(t => t.user_id === userId);
      if (txn_type && ['PAYIN', 'PAYOUT'].includes(String(txn_type).toUpperCase())) {
        list = list.filter(t => t.txn_type === String(txn_type).toUpperCase());
      }
      if (status && ['PENDING', 'APPROVED', 'REJECTED'].includes(String(status).toUpperCase())) {
        list = list.filter(t => t.status === String(status).toUpperCase());
      }
      transactions = [...list]
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at) || b.id - a.id)
        .map(t => {
          const adm = t.processed_by ? store.users.find(u => u.id === t.processed_by) : null;
          return formatTxnRow({
            ...t,
            client_code: userRow.client_code,
            client_name: userRow.full_name,
            client_email: userRow.email,
            processed_by_name: adm?.full_name || ''
          });
        });
    }

    // Compute pending totals across all user transactions
    let pendingPayIn = 0;
    let pendingPayOut = 0;
    let pendingCount = 0;
    if (db.isMySQLConnected()) {
      const pendingRows = await db.query(
        "SELECT txn_type, SUM(amount) as total_amt, COUNT(*) as cnt FROM fund_transactions WHERE user_id = ? AND status = 'PENDING' GROUP BY txn_type",
        [userId]
      );
      for (const r of pendingRows) {
        if (r.txn_type === 'PAYIN') pendingPayIn = Number(r.total_amt || 0);
        if (r.txn_type === 'PAYOUT') pendingPayOut = Number(r.total_amt || 0);
        pendingCount += Number(r.cnt || 0);
      }
    } else {
      const store = db.getFallbackStore();
      const pending = (store.fund_transactions || []).filter(t => t.user_id === userId && t.status === 'PENDING');
      pendingCount = pending.length;
      pendingPayIn = pending.filter(t => t.txn_type === 'PAYIN').reduce((s, t) => s + Number(t.amount || 0), 0);
      pendingPayOut = pending.filter(t => t.txn_type === 'PAYOUT').reduce((s, t) => s + Number(t.amount || 0), 0);
    }

    const availableBalance = computeAvailableBalance(userRow);
    const withdrawableBalance = Math.max(0, Math.round((availableBalance - pendingPayOut) * 100) / 100);
    const linkedBankName = userRow.bank_name || req.user.banking_details?.bank_name || '';
    const linkedAccountNumber = userRow.bank_account_number || req.user.banking_details?.account_number || '';
    const linkedIfsc = userRow.bank_ifsc || req.user.banking_details?.ifsc_code || '';

    return apiSuccess(res, 'PayIn / Payout history retrieved', {
      balanceSummary: {
        total_deposit: Number(userRow.total_deposit || 0),
        total_withdrawn: Number(userRow.total_withdrawn || 0),
        net_profit: Number(userRow.net_profit || 0),
        available_balance: availableBalance,
        withdrawable_balance: withdrawableBalance,
        pending_payin_amount: pendingPayIn,
        pending_payout_amount: pendingPayOut,
        pending_count: pendingCount,
        bank_snapshot: formatBankSnapshot({
          bank_name: linkedBankName,
          bank_account_number: linkedAccountNumber,
          bank_ifsc: linkedIfsc
        }),
        linked_bank: {
          account_holder: userRow.full_name || req.user.full_name || '',
          bank_name: linkedBankName,
          account_number: linkedAccountNumber,
          ifsc_code: linkedIfsc
        }
      },
      paymentConfig: await loadPlatformPaymentConfig(),
      transactions
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Client: Send PayIn or Payout Request (Admin processes & executes actual fund movement)
 * POST /api/funds/request
 */
const createFundRequest = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const {
      txn_type,
      amount,
      payment_method = 'BANK_TRANSFER',
      utr_reference = '',
      upi_id = '',
      bank_name = '',
      bank_account_number = '',
      bank_ifsc = '',
      bank_account_holder = '',
      user_note = ''
    } = req.body;

    const cleanAmount = Math.round(Number(amount) * 100) / 100;
    const cleanType = String(txn_type).toUpperCase();
    const cleanMethod = String(payment_method || 'BANK_TRANSFER').trim().toUpperCase();
    const cleanUpi = String(upi_id || '').trim();
    const cleanBankName = String(bank_name || '').trim();
    const cleanBankAcc = String(bank_account_number || '').replace(/\D/g, '').trim();
    const cleanBankIfsc = String(bank_ifsc || '').trim().toUpperCase();
    const cleanBankHolder = String(bank_account_holder || '').trim();
    const referenceId = generateFundReference(cleanType);

    const activePaymentConfig = await loadPlatformPaymentConfig();
    let destinationSnapshot = '';
    const extraNoteParts = [];
    if (cleanMethod === 'QR') {
      destinationSnapshot = cleanUpi
        ? `QR · ${cleanUpi}`.slice(0, 120)
        : cleanType === 'PAYIN'
        ? `QR Scan (${activePaymentConfig.upi.upi_id})`.slice(0, 120)
        : 'QR / UPI Payout';
      if (cleanUpi) extraNoteParts.push(`UPI ID: ${cleanUpi}`);
    } else if (cleanMethod === 'UPI') {
      destinationSnapshot = cleanUpi
        ? `UPI · ${cleanUpi}`.slice(0, 120)
        : cleanType === 'PAYIN'
        ? `UPI (${activePaymentConfig.upi.upi_id})`.slice(0, 120)
        : 'Client UPI Payout';
      if (cleanUpi) extraNoteParts.push(`UPI ID: ${cleanUpi}`);
    } else {
      const effectiveBankName = cleanBankName || req.user.banking_details?.bank_name;
      const effectiveAccNo = cleanBankAcc || req.user.banking_details?.account_number;
      const effectiveIfsc = cleanBankIfsc || req.user.banking_details?.ifsc_code;
      destinationSnapshot = formatBankSnapshot({
        bank_name: effectiveBankName,
        bank_account_number: effectiveAccNo,
        bank_ifsc: effectiveIfsc
      });
      if (cleanType === 'PAYOUT' && (cleanBankName || cleanBankAcc || cleanBankIfsc)) {
        const accSummary = [
          cleanBankHolder ? `A/C Holder: ${cleanBankHolder}` : '',
          cleanBankName ? `Bank: ${cleanBankName}` : '',
          cleanBankAcc ? `A/C: ${cleanBankAcc}` : '',
          cleanBankIfsc ? `IFSC: ${cleanBankIfsc}` : ''
        ]
          .filter(Boolean)
          .join(' | ');
        if (accSummary) extraNoteParts.push(accSummary);
      }
    }

    const combinedNote = [String(user_note || '').trim(), ...extraNoteParts]
      .filter(Boolean)
      .join(' · ')
      .slice(0, 500);
    const bankSnapshot = destinationSnapshot;

    if (db.isMySQLConnected()) {
      const userRows = await db.query(
        'SELECT id, total_deposit, total_withdrawn, net_profit FROM users WHERE id = ?',
        [userId]
      );
      if (userRows.length === 0) return apiError(res, 'Account not found.', 404);

      if (cleanType === 'PAYOUT') {
        const available = computeAvailableBalance(userRows[0]);
        const [pendingRow] = await db.query(
          "SELECT COALESCE(SUM(amount), 0) as pending_amt FROM fund_transactions WHERE user_id = ? AND txn_type = 'PAYOUT' AND status = 'PENDING'",
          [userId]
        );
        const withdrawable = available - Number(pendingRow?.pending_amt || 0);
        if (cleanAmount > withdrawable) {
          return apiError(
            res,
            `Insufficient withdrawable balance. Available for payout request: ₹${withdrawable.toLocaleString('en-IN')}.`,
            422
          );
        }
      }

      const result = await db.query(
        `INSERT INTO fund_transactions
          (reference_id, user_id, txn_type, amount, payment_method, utr_reference, bank_account_snapshot, initiated_by, status, user_note)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'CLIENT_REQUEST', 'PENDING', ?)`,
        [
          referenceId,
          userId,
          cleanType,
          cleanAmount,
          String(payment_method).trim() || 'BANK_TRANSFER',
          String(utr_reference || '').trim(),
          bankSnapshot,
          combinedNote
        ]
      );

      const [created] = await db.query(
        `SELECT ft.*, u.client_code, u.full_name as client_name, u.email as client_email
         FROM fund_transactions ft JOIN users u ON ft.user_id = u.id WHERE ft.id = ?`,
        [result.insertId]
      );

      return apiSuccess(
        res,
        `${cleanType === 'PAYIN' ? 'PayIn' : 'Payout'} request submitted to Admin for processing.`,
        { transaction: formatTxnRow(created) },
        201
      );
    } else {
      const store = db.getFallbackStore();
      const userRow = store.users.find(u => u.id === userId);
      if (!userRow) return apiError(res, 'Account not found.', 404);

      if (cleanType === 'PAYOUT') {
        const available = computeAvailableBalance(userRow);
        const pendingAmt = (store.fund_transactions || [])
          .filter(t => t.user_id === userId && t.txn_type === 'PAYOUT' && t.status === 'PENDING')
          .reduce((s, t) => s + Number(t.amount || 0), 0);
        const withdrawable = available - pendingAmt;
        if (cleanAmount > withdrawable) {
          return apiError(
            res,
            `Insufficient withdrawable balance. Available for payout request: ₹${withdrawable.toLocaleString('en-IN')}.`,
            422
          );
        }
      }

      const nextId = (store.fund_transactions?.length || 0) + 1;
      const newTxn = {
        id: nextId,
        reference_id: referenceId,
        user_id: userId,
        txn_type: cleanType,
        amount: cleanAmount,
        payment_method: String(payment_method).trim() || 'BANK_TRANSFER',
        utr_reference: String(utr_reference || '').trim(),
        bank_account_snapshot: bankSnapshot,
        initiated_by: 'CLIENT_REQUEST',
        status: 'PENDING',
        user_note: combinedNote,
        admin_note: '',
        processed_by: null,
        processed_at: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      store.fund_transactions.unshift(newTxn);

      return apiSuccess(
        res,
        `${cleanType === 'PAYIN' ? 'PayIn' : 'Payout'} request submitted to Admin for processing.`,
        {
          transaction: formatTxnRow({
            ...newTxn,
            client_code: userRow.client_code,
            client_name: userRow.full_name,
            client_email: userRow.email
          })
        },
        201
      );
    }
  } catch (err) {
    next(err);
  }
};

/**
 * Admin: List all client PayIn / Payout requests & history + client balances
 * GET /api/admin/funds
 */
const getAllFundTransactions = async (req, res, next) => {
  try {
    const { user_id, txn_type, status, search } = req.query;
    const scopedBrokerId = getScopedBrokerId(req.user);
    let transactions = [];
    let allTxnsForStats = [];
    let clients = [];

    if (db.isMySQLConnected()) {
      const clientRows = await db.query(
        `SELECT u.id, u.client_code, u.broker_id, u.full_name, u.email, u.mobile_number, u.status, u.demat_status,
                u.total_deposit, u.total_withdrawn, u.net_profit, u.bank_name, u.bank_account_number,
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
          mobile_number: u.mobile_number,
          status: u.status,
          demat_status: u.demat_status || 'Not Linked',
          total_deposit: Number(u.total_deposit || 0),
          total_withdrawn: Number(u.total_withdrawn || 0),
          net_profit: Number(u.net_profit || 0),
          available_balance: computeAvailableBalance(u),
          bank_snapshot: formatBankSnapshot(u)
        }));

      const scopedClientIds = new Set(clients.map(c => Number(c.id)));
      const allRows = await db.query(
        `SELECT ft.*, u.client_code, u.full_name as client_name, u.email as client_email,
                adm.full_name as processed_by_name
         FROM fund_transactions ft
         JOIN users u ON ft.user_id = u.id
         LEFT JOIN users adm ON ft.processed_by = adm.id
         ORDER BY ft.created_at DESC, ft.id DESC`
      );
      allTxnsForStats = allRows
        .filter(r => scopedBrokerId === null || scopedClientIds.has(Number(r.user_id)))
        .map(formatTxnRow);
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
          mobile_number: u.mobile_number,
          status: u.status,
          demat_status: u.demat_status || 'Not Linked',
          total_deposit: Number(u.total_deposit || 0),
          total_withdrawn: Number(u.total_withdrawn || 0),
          net_profit: Number(u.net_profit || 0),
          available_balance: computeAvailableBalance(u),
          bank_snapshot: formatBankSnapshot(u)
        }));

      const scopedClientIds = new Set(clients.map(c => Number(c.id)));
      allTxnsForStats = [...(store.fund_transactions || [])]
        .filter(t => scopedBrokerId === null || scopedClientIds.has(Number(t.user_id)))
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at) || b.id - a.id)
        .map(t => {
          const client = store.users.find(u => u.id === t.user_id);
          const adm = t.processed_by ? store.users.find(u => u.id === t.processed_by) : null;
          return formatTxnRow({
            ...t,
            client_code: client?.client_code || '',
            client_name: client?.full_name || 'Unknown Client',
            client_email: client?.email || '',
            processed_by_name: adm?.full_name || ''
          });
        });
    }

    const pendingByClient = new Map();
    for (const t of allTxnsForStats) {
      if (t.status !== 'PENDING') continue;
      const prev = pendingByClient.get(t.user_id) || { payin: 0, payout: 0, count: 0 };
      if (t.txn_type === 'PAYIN') prev.payin += t.amount;
      if (t.txn_type === 'PAYOUT') prev.payout += t.amount;
      prev.count += 1;
      pendingByClient.set(t.user_id, prev);
    }

    clients = clients.map(c => {
      const pend = pendingByClient.get(c.id) || { payin: 0, payout: 0, count: 0 };
      return {
        ...c,
        pending_payin_amount: pend.payin,
        pending_payout_amount: pend.payout,
        pending_requests_count: pend.count
      };
    });

    const summary = {
      total_approved_payin: allTxnsForStats
        .filter(t => t.txn_type === 'PAYIN' && t.status === 'APPROVED')
        .reduce((s, t) => s + t.amount, 0),
      total_approved_payout: allTxnsForStats
        .filter(t => t.txn_type === 'PAYOUT' && t.status === 'APPROVED')
        .reduce((s, t) => s + t.amount, 0),
      pending_payin_count: allTxnsForStats.filter(t => t.txn_type === 'PAYIN' && t.status === 'PENDING').length,
      pending_payout_count: allTxnsForStats.filter(t => t.txn_type === 'PAYOUT' && t.status === 'PENDING').length,
      pending_payin_amount: allTxnsForStats
        .filter(t => t.txn_type === 'PAYIN' && t.status === 'PENDING')
        .reduce((s, t) => s + t.amount, 0),
      pending_payout_amount: allTxnsForStats
        .filter(t => t.txn_type === 'PAYOUT' && t.status === 'PENDING')
        .reduce((s, t) => s + t.amount, 0)
    };

    transactions = allTxnsForStats;
    if (user_id) {
      transactions = transactions.filter(t => Number(t.user_id) === Number(user_id));
    }
    if (txn_type && ['PAYIN', 'PAYOUT'].includes(String(txn_type).toUpperCase())) {
      transactions = transactions.filter(t => t.txn_type === String(txn_type).toUpperCase());
    }
    if (status && ['PENDING', 'APPROVED', 'REJECTED'].includes(String(status).toUpperCase())) {
      transactions = transactions.filter(t => t.status === String(status).toUpperCase());
    }
    if (search && String(search).trim()) {
      const q = String(search).trim().toLowerCase();
      transactions = transactions.filter(
        t =>
          t.reference_id.toLowerCase().includes(q) ||
          t.client_name.toLowerCase().includes(q) ||
          t.client_code.toLowerCase().includes(q) ||
          t.client_email.toLowerCase().includes(q) ||
          t.utr_reference.toLowerCase().includes(q)
      );
    }

    const paymentConfig = await loadPlatformPaymentConfig();

    return apiSuccess(res, 'Admin PayIn / Payout records retrieved', {
      summary,
      transactions,
      clients,
      paymentConfig
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Admin: Directly Add (PayIn) or Withdraw (Payout) funds for a client
 * POST /api/admin/funds/adjust
 */
const adminAdjustClientFunds = async (req, res, next) => {
  try {
    const {
      user_id,
      txn_type,
      amount,
      payment_method = 'ADMIN_ADJUSTMENT',
      utr_reference = '',
      admin_note = ''
    } = req.body;

    const targetUserId = Number(user_id);
    const scopedBrokerId = getScopedBrokerId(req.user);
    const cleanType = String(txn_type).toUpperCase();
    const cleanAmount = Math.round(Number(amount) * 100) / 100;
    const referenceId = generateFundReference(cleanType);
    let createdTxn = null;

    if (db.isMySQLConnected()) {
      const pool = db.getPool();
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const [userRows] = await conn.execute(
          'SELECT id, broker_id, client_code, full_name, email, total_deposit, total_withdrawn, net_profit, bank_name, bank_account_number FROM users WHERE id = ? FOR UPDATE',
          [targetUserId]
        );
        if (userRows.length === 0) {
          await conn.rollback();
          return apiError(res, 'Client account not found.', 404);
        }
        const client = userRows[0];
        if (scopedBrokerId !== null && Number(client.broker_id || 0) !== scopedBrokerId) {
          await conn.rollback();
          return apiError(res, 'Access Denied: This client is not assigned to your broker account.', 403);
        }

        if (cleanType === 'PAYOUT') {
          const available = computeAvailableBalance(client);
          if (cleanAmount > available) {
            await conn.rollback();
            return apiError(
              res,
              `Cannot withdraw ₹${cleanAmount.toLocaleString('en-IN')}. Client available balance is ₹${available.toLocaleString('en-IN')}.`,
              422
            );
          }
          await conn.execute('UPDATE users SET total_withdrawn = total_withdrawn + ? WHERE id = ?', [
            cleanAmount,
            targetUserId
          ]);
        } else {
          await conn.execute('UPDATE users SET total_deposit = total_deposit + ? WHERE id = ?', [
            cleanAmount,
            targetUserId
          ]);
        }

        const bankSnapshot = formatBankSnapshot(client);
        const [ins] = await conn.execute(
          `INSERT INTO fund_transactions
            (reference_id, user_id, txn_type, amount, payment_method, utr_reference, bank_account_snapshot, initiated_by, status, user_note, admin_note, processed_by, processed_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'ADMIN_DIRECT', 'APPROVED', '', ?, ?, NOW())`,
          [
            referenceId,
            targetUserId,
            cleanType,
            cleanAmount,
            String(payment_method).trim() || 'ADMIN_ADJUSTMENT',
            String(utr_reference || '').trim(),
            bankSnapshot,
            String(admin_note || '').trim() || `Direct ${cleanType === 'PAYIN' ? 'PayIn' : 'Payout'} executed by Admin`,
            req.user.id
          ]
        );

        await conn.commit();

        const rows = await db.query(
          `SELECT ft.*, u.client_code, u.full_name as client_name, u.email as client_email,
                  adm.full_name as processed_by_name
           FROM fund_transactions ft
           JOIN users u ON ft.user_id = u.id
           LEFT JOIN users adm ON ft.processed_by = adm.id
           WHERE ft.id = ?`,
          [ins.insertId]
        );
        createdTxn = formatTxnRow(rows[0]);
      } catch (txErr) {
        await conn.rollback();
        throw txErr;
      } finally {
        conn.release();
      }
    } else {
      const store = db.getFallbackStore();
      const client = store.users.find(u => u.id === targetUserId);
      if (!client) return apiError(res, 'Client account not found.', 404);
      if (scopedBrokerId !== null && Number(client.broker_id || 0) !== scopedBrokerId) {
        return apiError(res, 'Access Denied: This client is not assigned to your broker account.', 403);
      }

      if (cleanType === 'PAYOUT') {
        const available = computeAvailableBalance(client);
        if (cleanAmount > available) {
          return apiError(
            res,
            `Cannot withdraw ₹${cleanAmount.toLocaleString('en-IN')}. Client available balance is ₹${available.toLocaleString('en-IN')}.`,
            422
          );
        }
        client.total_withdrawn = Number(client.total_withdrawn || 0) + cleanAmount;
      } else {
        client.total_deposit = Number(client.total_deposit || 0) + cleanAmount;
      }

      const nowIso = new Date().toISOString();
      const newTxn = {
        id: (store.fund_transactions?.length || 0) + 1,
        reference_id: referenceId,
        user_id: targetUserId,
        txn_type: cleanType,
        amount: cleanAmount,
        payment_method: String(payment_method).trim() || 'ADMIN_ADJUSTMENT',
        utr_reference: String(utr_reference || '').trim(),
        bank_account_snapshot: formatBankSnapshot(client),
        initiated_by: 'ADMIN_DIRECT',
        status: 'APPROVED',
        user_note: '',
        admin_note: String(admin_note || '').trim() || `Direct ${cleanType === 'PAYIN' ? 'PayIn' : 'Payout'} executed by Admin`,
        processed_by: req.user.id,
        processed_at: nowIso,
        created_at: nowIso,
        updated_at: nowIso
      };
      store.fund_transactions.unshift(newTxn);
      createdTxn = formatTxnRow({
        ...newTxn,
        client_code: client.client_code,
        client_name: client.full_name,
        client_email: client.email,
        processed_by_name: req.user.full_name
      });
    }

    await writeFundAdminLog(
      req.user.id,
      cleanType === 'PAYIN' ? 'ADMIN_FUND_PAYIN' : 'ADMIN_FUND_PAYOUT',
      createdTxn.id,
      `${cleanType} ₹${cleanAmount.toLocaleString('en-IN')} (${referenceId}) for ${createdTxn.client_code || targetUserId}`,
      req.ip
    );

    return apiSuccess(
      res,
      cleanType === 'PAYIN'
        ? `₹${cleanAmount.toLocaleString('en-IN')} added to client account.`
        : `₹${cleanAmount.toLocaleString('en-IN')} withdrawn from client account.`,
      { transaction: createdTxn },
      201
    );
  } catch (err) {
    next(err);
  }
};

/**
 * Admin: Approve or Reject a Pending Client PayIn / Payout Request
 * PATCH /api/admin/funds/:id/review
 */
const reviewFundRequest = async (req, res, next) => {
  try {
    const txnId = Number(req.params.id);
    const scopedBrokerId = getScopedBrokerId(req.user);
    const { decision, admin_note = '', utr_reference = '' } = req.body;
    const cleanDecision = String(decision || '').toUpperCase();

    if (!['APPROVE', 'REJECT'].includes(cleanDecision)) {
      return apiError(res, 'Decision must be APPROVE or REJECT.', 422);
    }

    let updatedTxn = null;

    if (db.isMySQLConnected()) {
      const pool = db.getPool();
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const [txnRows] = await conn.execute('SELECT * FROM fund_transactions WHERE id = ? FOR UPDATE', [txnId]);
        if (txnRows.length === 0) {
          await conn.rollback();
          return apiError(res, 'Fund request not found.', 404);
        }
        const txn = txnRows[0];
        if (txn.status !== 'PENDING') {
          await conn.rollback();
          return apiError(res, `This request has already been ${txn.status.toLowerCase()}.`, 409);
        }

        const [userRows] = await conn.execute(
          'SELECT id, broker_id, client_code, full_name, total_deposit, total_withdrawn, net_profit FROM users WHERE id = ? FOR UPDATE',
          [txn.user_id]
        );
        if (userRows.length === 0) {
          await conn.rollback();
          return apiError(res, 'Client account not found.', 404);
        }
        const client = userRows[0];
        if (scopedBrokerId !== null && Number(client.broker_id || 0) !== scopedBrokerId) {
          await conn.rollback();
          return apiError(res, 'Access Denied: This client is not assigned to your broker account.', 403);
        }
        const amt = Number(txn.amount);

        if (cleanDecision === 'APPROVE') {
          if (txn.txn_type === 'PAYOUT') {
            const available = computeAvailableBalance(client);
            if (amt > available) {
              await conn.rollback();
              return apiError(
                res,
                `Cannot approve payout of ₹${amt.toLocaleString('en-IN')}. Client available balance is ₹${available.toLocaleString('en-IN')}.`,
                422
              );
            }
            await conn.execute('UPDATE users SET total_withdrawn = total_withdrawn + ? WHERE id = ?', [amt, client.id]);
          } else {
            await conn.execute('UPDATE users SET total_deposit = total_deposit + ? WHERE id = ?', [amt, client.id]);
          }
        }

        const nextStatus = cleanDecision === 'APPROVE' ? 'APPROVED' : 'REJECTED';
        const nextUtr = String(utr_reference || '').trim() || txn.utr_reference || '';
        const nextNote =
          String(admin_note || '').trim() ||
          (cleanDecision === 'APPROVE'
            ? `${txn.txn_type === 'PAYIN' ? 'PayIn' : 'Payout'} verified & settled by Admin`
            : 'Request declined by Admin');

        await conn.execute(
          'UPDATE fund_transactions SET status = ?, utr_reference = ?, admin_note = ?, processed_by = ?, processed_at = NOW() WHERE id = ?',
          [nextStatus, nextUtr, nextNote, req.user.id, txnId]
        );

        await conn.commit();

        const rows = await db.query(
          `SELECT ft.*, u.client_code, u.full_name as client_name, u.email as client_email,
                  adm.full_name as processed_by_name
           FROM fund_transactions ft
           JOIN users u ON ft.user_id = u.id
           LEFT JOIN users adm ON ft.processed_by = adm.id
           WHERE ft.id = ?`,
          [txnId]
        );
        updatedTxn = formatTxnRow(rows[0]);
      } catch (txErr) {
        await conn.rollback();
        throw txErr;
      } finally {
        conn.release();
      }
    } else {
      const store = db.getFallbackStore();
      const txn = (store.fund_transactions || []).find(t => t.id === txnId);
      if (!txn) return apiError(res, 'Fund request not found.', 404);
      if (txn.status !== 'PENDING') {
        return apiError(res, `This request has already been ${txn.status.toLowerCase()}.`, 409);
      }

      const client = store.users.find(u => u.id === txn.user_id);
      if (!client) return apiError(res, 'Client account not found.', 404);
      if (scopedBrokerId !== null && Number(client.broker_id || 0) !== scopedBrokerId) {
        return apiError(res, 'Access Denied: This client is not assigned to your broker account.', 403);
      }

      const amt = Number(txn.amount);
      if (cleanDecision === 'APPROVE') {
        if (txn.txn_type === 'PAYOUT') {
          const available = computeAvailableBalance(client);
          if (amt > available) {
            return apiError(
              res,
              `Cannot approve payout of ₹${amt.toLocaleString('en-IN')}. Client available balance is ₹${available.toLocaleString('en-IN')}.`,
              422
            );
          }
          client.total_withdrawn = Number(client.total_withdrawn || 0) + amt;
        } else {
          client.total_deposit = Number(client.total_deposit || 0) + amt;
        }
      }

      const nowIso = new Date().toISOString();
      txn.status = cleanDecision === 'APPROVE' ? 'APPROVED' : 'REJECTED';
      txn.utr_reference = String(utr_reference || '').trim() || txn.utr_reference || '';
      txn.admin_note =
        String(admin_note || '').trim() ||
        (cleanDecision === 'APPROVE'
          ? `${txn.txn_type === 'PAYIN' ? 'PayIn' : 'Payout'} verified & settled by Admin`
          : 'Request declined by Admin');
      txn.processed_by = req.user.id;
      txn.processed_at = nowIso;
      txn.updated_at = nowIso;

      updatedTxn = formatTxnRow({
        ...txn,
        client_code: client.client_code,
        client_name: client.full_name,
        client_email: client.email,
        processed_by_name: req.user.full_name
      });
    }

    await writeFundAdminLog(
      req.user.id,
      cleanDecision === 'APPROVE' ? 'FUND_REQUEST_APPROVED' : 'FUND_REQUEST_REJECTED',
      updatedTxn.id,
      `${cleanDecision} ${updatedTxn.txn_type} ₹${updatedTxn.amount.toLocaleString('en-IN')} (${updatedTxn.reference_id})`,
      req.ip
    );

    return apiSuccess(
      res,
      cleanDecision === 'APPROVE'
        ? `${updatedTxn.txn_type === 'PAYIN' ? 'PayIn' : 'Payout'} approved and client balance updated.`
        : 'Fund request marked as rejected.',
      { transaction: updatedTxn }
    );
  } catch (err) {
    next(err);
  }
};

/**
 * Admin: Get Platform Payment & QR Settings
 * GET /api/admin/funds/payment-config
 */
const getAdminPaymentConfig = async (req, res, next) => {
  try {
    const paymentConfig = await loadPlatformPaymentConfig();
    return apiSuccess(res, 'Payment & QR settings retrieved', { paymentConfig });
  } catch (err) {
    next(err);
  }
};

/**
 * Admin: Update Platform Payment & QR Settings (UPI ID, Custom QR Image, Bank Details)
 * PUT /api/admin/funds/payment-config
 */
const updateAdminPaymentConfig = async (req, res, next) => {
  try {
    const { upi = {}, bank = {} } = req.body || {};
    const upiId = String(upi.upi_id || '').trim();
    const payeeName = String(upi.payee_name || '').trim();
    const qrNote = String(upi.qr_note || '').trim();
    const qrMode = upi.qr_mode === 'CUSTOM_IMAGE' ? 'CUSTOM_IMAGE' : 'DYNAMIC';
    const customQrImage = String(upi.custom_qr_image || '').trim();

    if (!upiId || !/^[a-zA-Z0-9.\-_]{2,}@[a-zA-Z]{2,}$/.test(upiId)) {
      return apiError(res, 'Please enter a valid UPI ID (e.g. business@icici).', 400);
    }
    if (!payeeName) {
      return apiError(res, 'Payee / Merchant name is required.', 400);
    }
    if (qrMode === 'CUSTOM_IMAGE') {
      if (!customQrImage) {
        return apiError(res, 'Please upload a QR / Barcode image for Custom Image mode.', 400);
      }
      const dataUriMatch = customQrImage.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=\s]+)$/i);
      if (dataUriMatch) {
        const rawExt = dataUriMatch[1].toLowerCase();
        const claimedExt = rawExt === 'jpeg' ? 'jpg' : rawExt;
        const cleanBase64 = dataUriMatch[2].replace(/\s+/g, '');
        const buffer = Buffer.from(cleanBase64, 'base64');

        if (!buffer.length || buffer.length > MAX_QR_IMAGE_BYTES) {
          return apiError(res, 'QR image size is too large. Please upload an image under 3 MB.', 400);
        }

        const detectedExt = detectValidImageFormat(buffer);
        if (!detectedExt) {
          return apiError(res, 'Invalid or corrupted QR image. Only genuine PNG, JPG, or WebP images are allowed.', 400);
        }
        if (detectedExt !== claimedExt) {
          return apiError(res, 'QR image content does not match its declared format. Please upload a valid PNG, JPG, or WebP image.', 400);
        }
      } else {
        let parsedUrl = null;
        try {
          parsedUrl = new URL(customQrImage);
        } catch {
          parsedUrl = null;
        }
        const hostAllowed =
          parsedUrl &&
          parsedUrl.protocol === 'https:' &&
          ALLOWED_QR_IMAGE_HOSTS.length > 0 &&
          ALLOWED_QR_IMAGE_HOSTS.includes(parsedUrl.hostname.toLowerCase());
        if (!hostAllowed) {
          return apiError(
            res,
            'Custom QR image must be an uploaded PNG, JPG, or WebP image (or an allowlisted HTTPS URL).',
            400
          );
        }
      }
    }

    const accountName = String(bank.account_name || '').trim();
    const bankName = String(bank.bank_name || '').trim();
    const accountNumber = String(bank.account_number || '').trim();
    const ifscCode = String(bank.ifsc_code || '').trim().toUpperCase();
    const accountType = String(bank.account_type || 'Current Account').trim();
    const branch = String(bank.branch || '').trim();

    if (!accountName || !bankName || !accountNumber || !ifscCode) {
      return apiError(res, 'Bank Account Name, Bank Name, Account Number, and IFSC Code are required.', 400);
    }

    const saved = await savePlatformPaymentConfig(
      {
        upi: {
          upi_id: upiId,
          payee_name: payeeName,
          qr_note: qrNote || 'Scan with any UPI app (GPay, PhonePe, Paytm, BHIM)',
          qr_mode: qrMode,
          custom_qr_image: customQrImage
        },
        bank: {
          account_name: accountName,
          bank_name: bankName,
          account_number: accountNumber,
          ifsc_code: ifscCode,
          account_type: accountType,
          branch
        }
      },
      req.user.id
    );

    await writeFundAdminLog(
      req.user.id,
      'UPDATE_PAYMENT_CONFIG',
      'payment_config',
      `Updated PayIn QR (${qrMode}) & UPI (${upiId}) / Bank (${bankName})`,
      req.ip
    );

    return apiSuccess(res, 'Payment & QR settings updated successfully.', { paymentConfig: saved });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getMyFundHistory,
  createFundRequest,
  getAllFundTransactions,
  adminAdjustClientFunds,
  reviewFundRequest,
  getAdminPaymentConfig,
  updateAdminPaymentConfig
};
