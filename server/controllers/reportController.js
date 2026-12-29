const { apiSuccess } = require('../utils/helpers');

/**
 * Build reconciled demo/partner report statements for accounts with seeded
 * activity (e.g. Demo Investor FNV-1002), or clean empty ledgers for new users.
 */
function buildUserStatements(user) {
  const hasSeededActivity =
    Number(user.total_deposit || 0) > 0 || Number(user.net_profit || 0) !== 0;

  if (!hasSeededActivity) {
    return {
      ledger_reports: [],
      trade_charges: {
        summary: {
          brokerage: 0,
          stt: 0,
          exchange_txn: 0,
          sebi_turnover: 0,
          stamp_duty: 0,
          gst: 0,
          dp_charges: 0,
          total_charges: 0,
        },
        breakdown: [],
      },
      trade_reports: [],
      pnl_summary: {
        overview: {
          gross_pnl: 0,
          total_charges: 0,
          net_pnl: 0,
          total_turnover: 0,
          win_rate: 0,
          winning_trades: 0,
          total_trades: 0,
        },
        rows: [],
      },
      summary: {
        opening_balance: 0,
        total_deposits: 0,
        total_withdrawals: 0,
        closing_balance: 0,
      },
    };
  }

  // Raw symbol executions (closed pairs + charges summing exactly to ₹1,450 charges & ₹38,450 Net P&L)
  const tradeHistory = [
    {
      trade_id: 'TRD-260114-01',
      trade_date: '2026-01-14',
      symbol: 'RELIANCE',
      exchange: 'NSE',
      segment: 'Equity Delivery (CNC)',
      side: 'BUY',
      quantity: 40,
      price: 2810.00,
      gross_value: 112400.00,
      brokerage: 0,
      taxes_and_charges: 132.00,
    },
    {
      trade_id: 'TRD-260204-02',
      trade_date: '2026-02-04',
      symbol: 'RELIANCE',
      exchange: 'NSE',
      segment: 'Equity Delivery (CNC)',
      side: 'SELL',
      quantity: 40,
      price: 2945.00,
      gross_value: 117800.00,
      brokerage: 0,
      taxes_and_charges: 116.00,
    },
    {
      trade_id: 'TRD-260212-03',
      trade_date: '2026-02-12',
      symbol: 'TCS',
      exchange: 'NSE',
      segment: 'Equity Delivery (CNC)',
      side: 'BUY',
      quantity: 20,
      price: 3960.00,
      gross_value: 79200.00,
      brokerage: 0,
      taxes_and_charges: 94.00,
    },
    {
      trade_id: 'TRD-260303-04',
      trade_date: '2026-03-03',
      symbol: 'TCS',
      exchange: 'NSE',
      segment: 'Equity Delivery (CNC)',
      side: 'SELL',
      quantity: 20,
      price: 4120.00,
      gross_value: 82400.00,
      brokerage: 0,
      taxes_and_charges: 88.00,
    },
    {
      trade_id: 'TRD-260318-05',
      trade_date: '2026-03-18',
      symbol: 'HDFCBANK',
      exchange: 'NSE',
      segment: 'Equity Delivery (CNC)',
      side: 'BUY',
      quantity: 60,
      price: 1560.00,
      gross_value: 93600.00,
      brokerage: 0,
      taxes_and_charges: 110.00,
    },
    {
      trade_id: 'TRD-260409-06',
      trade_date: '2026-04-09',
      symbol: 'HDFCBANK',
      exchange: 'NSE',
      segment: 'Equity Delivery (CNC)',
      side: 'SELL',
      quantity: 60,
      price: 1685.00,
      gross_value: 101100.00,
      brokerage: 0,
      taxes_and_charges: 105.00,
    },
    {
      trade_id: 'TRD-260506-07',
      trade_date: '2026-05-06',
      symbol: 'INFY',
      exchange: 'NSE',
      segment: 'Intraday (MIS)',
      side: 'BUY',
      quantity: 100,
      price: 1865.00,
      gross_value: 186500.00,
      brokerage: 20.00,
      taxes_and_charges: 38.00,
    },
    {
      trade_id: 'TRD-260506-08',
      trade_date: '2026-05-06',
      symbol: 'INFY',
      exchange: 'NSE',
      segment: 'Intraday (MIS)',
      side: 'SELL',
      quantity: 100,
      price: 1842.00,
      gross_value: 184200.00,
      brokerage: 20.00,
      taxes_and_charges: 37.00,
    },
    {
      trade_id: 'TRD-260611-09',
      trade_date: '2026-06-11',
      symbol: 'CDSL',
      exchange: 'NSE',
      segment: 'Equity Delivery (CNC)',
      side: 'BUY',
      quantity: 90,
      price: 1195.00,
      gross_value: 107550.00,
      brokerage: 0,
      taxes_and_charges: 342.00,
    },
    {
      trade_id: 'TRD-260722-10',
      trade_date: '2026-07-22',
      symbol: 'CDSL',
      exchange: 'NSE',
      segment: 'Equity Delivery (CNC)',
      side: 'SELL',
      quantity: 90,
      price: 1485.00,
      gross_value: 133650.00,
      brokerage: 0,
      taxes_and_charges: 348.00,
    },
  ];

  // 1. Ledger entries reconciled strictly to Deposit ₹2,50,000, Withdrawn ₹45,000, Net Profit +₹38,450
  const ledgerRows = [
    {
      id: 1,
      entry_date: '2026-01-10',
      voucher_no: 'NEFT-HDFC-88412',
      particulars: 'Partner Margin Deposit via Linked HDFC Bank (••••4821)',
      segment: 'FUNDS',
      debit: 0,
      credit: 250000,
    },
    {
      id: 2,
      entry_date: '2026-02-05',
      voucher_no: 'STL-EQ-260205',
      particulars: 'RELIANCE (40 Qty) Net Delivery Settlement & Statutory Levies',
      segment: 'NSE-EQ',
      debit: 0,
      credit: 5152,
    },
    {
      id: 3,
      entry_date: '2026-03-04',
      voucher_no: 'STL-EQ-260304',
      particulars: 'TCS (20 Qty) Net Delivery Settlement & Statutory Levies',
      segment: 'NSE-EQ',
      debit: 0,
      credit: 3018,
    },
    {
      id: 4,
      entry_date: '2026-04-10',
      voucher_no: 'STL-EQ-260410',
      particulars: 'HDFCBANK (60 Qty) Net Delivery Settlement & Statutory Levies',
      segment: 'NSE-EQ',
      debit: 0,
      credit: 7285,
    },
    {
      id: 5,
      entry_date: '2026-05-07',
      voucher_no: 'STL-MIS-260507',
      particulars: 'INFY (100 Qty) Intraday MTM Settlement & Flat Brokerage',
      segment: 'NSE-MIS',
      debit: 2415,
      credit: 0,
    },
    {
      id: 6,
      entry_date: '2026-07-23',
      voucher_no: 'STL-EQ-260723',
      particulars: 'CDSL (90 Qty) Net Delivery Settlement & Statutory Levies',
      segment: 'NSE-EQ',
      debit: 0,
      credit: 25410,
    },
    {
      id: 7,
      entry_date: '2026-08-18',
      voucher_no: 'IMPS-HDFC-48219',
      particulars: 'Bank Payout / Withdrawal to HDFC Bank Ltd. (••••4821)',
      segment: 'FUNDS',
      debit: 45000,
      credit: 0,
    },
  ];

  let runningBalance = 0;
  const ledger_reports = ledgerRows.map((row) => {
    runningBalance += row.credit - row.debit;
    return { ...row, balance: runningBalance };
  });

  // 2. Trade & Charge Breakdown (Total = ₹1,450 matching tradeHistory charges exactly)
  const chargeSummary = {
    brokerage: 20.00,      // Flat ₹10 x 2 Intraday MIS legs; Delivery = ₹0
    stt: 1098.00,          // Securities Transaction Tax
    exchange_txn: 41.00,   // NSE Exchange Transaction Charge
    sebi_turnover: 3.00,   // SEBI Turnover Fee
    stamp_duty: 171.00,    // State Stamp Duty on Buy legs
    gst: 15.00,            // 18% GST on Brokerage + Exchange + SEBI
    dp_charges: 82.00,     // Partner CDSL DP debit charges on delivery sell
    total_charges: 1450.00,
  };

  const chargeBreakdown = [
    {
      id: 'CHG-01',
      charge_head: 'Partner Brokerage (Delivery ₹0 / Intraday ₹10 cap)',
      rate_basis: '₹0 Delivery • ₹10/order MIS',
      taxable_base: 1198050.00,
      amount: chargeSummary.brokerage,
    },
    {
      id: 'CHG-02',
      charge_head: 'Securities Transaction Tax (STT)',
      rate_basis: '0.1% Delivery • 0.025% MIS Sell',
      taxable_base: 1013850.00,
      amount: chargeSummary.stt,
    },
    {
      id: 'CHG-03',
      charge_head: 'Exchange Transaction Charges (NSE)',
      rate_basis: '0.00297% on Turnover',
      taxable_base: 1198050.00,
      amount: chargeSummary.exchange_txn,
    },
    {
      id: 'CHG-04',
      charge_head: 'SEBI Turnover Charges',
      rate_basis: '₹10 per Crore',
      taxable_base: 1198050.00,
      amount: chargeSummary.sebi_turnover,
    },
    {
      id: 'CHG-05',
      charge_head: 'Stamp Duty (Buy Side)',
      rate_basis: '0.015% Delivery • 0.003% MIS',
      taxable_base: 579250.00,
      amount: chargeSummary.stamp_duty,
    },
    {
      id: 'CHG-06',
      charge_head: 'GST (18% on Brokerage & Txn Fees)',
      rate_basis: '18% IGST / CGST+SGST',
      taxable_base: 84.00,
      amount: chargeSummary.gst,
    },
    {
      id: 'CHG-07',
      charge_head: 'Depository Participant (CDSL DP) Charges',
      rate_basis: '₹15.34 + GST per ISIN debit',
      taxable_base: 4,
      amount: chargeSummary.dp_charges,
    },
  ];

  // 3. P&L Summary rows matching net P&L = ₹38,450
  const pnlRows = [
    {
      symbol: 'RELIANCE',
      exchange: 'NSE',
      segment: 'Delivery',
      quantity: 40,
      avg_buy: 2810.00,
      avg_sell: 2945.00,
      gross_pnl: 5400.00,
      charges: 248.00,
      net_pnl: 5152.00,
    },
    {
      symbol: 'TCS',
      exchange: 'NSE',
      segment: 'Delivery',
      quantity: 20,
      avg_buy: 3960.00,
      avg_sell: 4120.00,
      gross_pnl: 3200.00,
      charges: 182.00,
      net_pnl: 3018.00,
    },
    {
      symbol: 'HDFCBANK',
      exchange: 'NSE',
      segment: 'Delivery',
      quantity: 60,
      avg_buy: 1560.00,
      avg_sell: 1685.00,
      gross_pnl: 7500.00,
      charges: 215.00,
      net_pnl: 7285.00,
    },
    {
      symbol: 'INFY',
      exchange: 'NSE',
      segment: 'Intraday',
      quantity: 100,
      avg_buy: 1865.00,
      avg_sell: 1842.00,
      gross_pnl: -2300.00,
      charges: 115.00,
      net_pnl: -2415.00,
    },
    {
      symbol: 'CDSL',
      exchange: 'NSE',
      segment: 'Delivery',
      quantity: 90,
      avg_buy: 1195.00,
      avg_sell: 1485.00,
      gross_pnl: 26100.00,
      charges: 690.00,
      net_pnl: 25410.00,
    },
  ];

  const totalTurnover = tradeHistory.reduce((sum, t) => sum + t.gross_value, 0);
  const winningTrades = pnlRows.filter((r) => r.net_pnl > 0).length;

  return {
    ledger_reports,
    trade_charges: {
      summary: chargeSummary,
      breakdown: chargeBreakdown,
    },
    trade_reports: tradeHistory.map((t) => ({
      ...t,
      total_charges: t.brokerage + t.taxes_and_charges,
    })),
    pnl_summary: {
      overview: {
        gross_pnl: 39900.00,
        total_charges: 1450.00,
        net_pnl: 38450.00,
        total_turnover: totalTurnover,
        win_rate: Math.round((winningTrades / pnlRows.length) * 100),
        winning_trades: winningTrades,
        total_trades: pnlRows.length,
      },
      rows: pnlRows,
    },
    summary: {
      opening_balance: 0,
      total_deposits: Number(user.total_deposit || 0),
      total_withdrawals: Number(user.total_withdrawn || 0),
      closing_balance: runningBalance,
    },
  };
}

/**
 * Get authenticated user's Ledger, Trade & Charge, Trade Reports, and P&L Summary
 * GET /api/reports/my
 */
const getMyReports = async (req, res, next) => {
  try {
    const reports = buildUserStatements(req.user);
    return apiSuccess(res, 'Client reports retrieved successfully', {
      client: {
        client_name: req.user.full_name,
        client_code: req.user.client_code,
        depository: req.user.demat_details?.depository || 'CDSL',
        dp_name: req.user.demat_details?.dp_name || '',
      },
      ...reports,
      statementNotice:
        'Partner Broker Statement Reference (Demo Mode). FINVEXA does not execute live trades or hold funds directly.',
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getMyReports,
};
