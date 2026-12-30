import React, { useState, useEffect, useMemo } from 'react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  FileBarChart2, BookOpen, Receipt, ArrowLeftRight, TrendingUp,
  Download, Search, RotateCcw, IdCard, Info, Landmark, Printer, Calendar
} from 'lucide-react';
import { TradePerformanceReport } from '../../components/reports/TradePerformanceReport';

const formatINR = (val, signed = false) => {
  const num = Number(val) || 0;
  const absFormatted = '₹' + Math.abs(Math.round(num * 100) / 100).toLocaleString('en-IN', {
    minimumFractionDigits: num % 1 !== 0 ? 2 : 0,
    maximumFractionDigits: 2,
  });
  if (signed && num > 0) return `+${absFormatted}`;
  if (num < 0) return `-${absFormatted}`;
  return absFormatted;
};

const safeCsvCell = (value) => {
  const str = String(value ?? '');
  const guarded = /^[=+\-@]/.test(str) ? `'${str}` : str;
  return `"${guarded.replace(/"/g, '""')}"`;
};

const reportTabs = [
  { id: 'ledger', label: 'Ledger Reports', icon: BookOpen },
  { id: 'charges', label: 'Trade & Charge', icon: Receipt },
  { id: 'trades', label: 'Trade Reports', icon: ArrowLeftRight },
  { id: 'dailyTrades', label: 'Daily Trade Reports', icon: Calendar },
  { id: 'pnl', label: 'P & L Summary', icon: TrendingUp },
  { id: 'financial', label: 'Financial Reports', icon: Landmark },
];

export const ReportsPage = () => {
  const { user } = useAuth();
  const { addToast } = useToast();

  const [activeTab, setActiveTab] = useState('ledger');
  const [reportData, setReportData] = useState(null);
  const [clientTrades, setClientTrades] = useState([]);
  const [selectedTradeKey, setSelectedTradeKey] = useState('');
  const [dailyDate, setDailyDate] = useState(new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [segmentFilter, setSegmentFilter] = useState('All');

  useEffect(() => {
    const fetchReports = async () => {
      try {
        setLoading(true);
        const [res, tradesRes] = await Promise.all([
          api.get('/reports/my'),
          api.get('/trades/my').catch(() => null),
        ]);
        if (res.success && res.data) {
          setReportData(res.data);
        }
        if (tradesRes?.success && Array.isArray(tradesRes.data?.trades)) {
          setClientTrades(tradesRes.data.trades);
        }
      } catch (err) {
        addToast(err.message || 'Failed to load financial reports', 'error');
      } finally {
        setLoading(false);
      }
    };
    fetchReports();
  }, [addToast]);

  const handleTabSwitch = (tabId) => {
    setActiveTab(tabId);
    setSegmentFilter('All');
    setSearchQuery('');
  };

  const resetFilters = () => {
    setSearchQuery('');
    setFromDate('');
    setToDate('');
    setSegmentFilter('All');
  };

  const matchesDateRange = (dateStr) => {
    if (!dateStr) return true;
    if (fromDate && dateStr < fromDate) return false;
    if (toDate && dateStr > toDate) return false;
    return true;
  };

  const filteredLedger = useMemo(() => {
    const rows = reportData?.ledger_reports || [];
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((r) => {
      if (!matchesDateRange(r.entry_date)) return false;
      if (segmentFilter !== 'All' && r.segment !== segmentFilter) return false;
      if (!q) return true;
      return (
        r.voucher_no.toLowerCase().includes(q) ||
        r.particulars.toLowerCase().includes(q) ||
        r.segment.toLowerCase().includes(q)
      );
    });
  }, [reportData, searchQuery, fromDate, toDate, segmentFilter]);

  const filteredCharges = useMemo(() => {
    const rows = reportData?.trade_charges?.breakdown || [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.charge_head.toLowerCase().includes(q) ||
        r.rate_basis.toLowerCase().includes(q) ||
        r.id.toLowerCase().includes(q)
    );
  }, [reportData, searchQuery]);

  const filteredTrades = useMemo(() => {
    const rows = reportData?.trade_reports || [];
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((r) => {
      if (!matchesDateRange(r.trade_date)) return false;
      if (segmentFilter !== 'All' && !r.segment.toLowerCase().includes(segmentFilter.toLowerCase())) {
        return false;
      }
      if (!q) return true;
      return (
        r.symbol.toLowerCase().includes(q) ||
        r.trade_id.toLowerCase().includes(q) ||
        r.side.toLowerCase().includes(q)
      );
    });
  }, [reportData, searchQuery, fromDate, toDate, segmentFilter]);

  const performanceTrades = useMemo(() => {
    const source =
      clientTrades.length > 0
        ? clientTrades.map((t) => ({
            ...t,
            _key: `ct-${t.id}`,
            trade_date: String(t.created_at || '').slice(0, 10),
            segment: `${t.exchange || 'NSE'} ${t.instrument_type || 'EQUITY'}`,
          }))
        : (reportData?.pnl_summary?.rows || []).map((r, idx) => ({
            id: idx + 1,
            _key: `pnl-${r.symbol}-${idx}`,
            trade_id: `RPT-${idx + 1}`,
            symbol: r.symbol,
            contract_name: r.symbol,
            exchange: r.segment?.includes('MCX') ? 'MCX' : 'NSE',
            instrument_type: r.segment?.includes('OPT')
              ? 'OPTIONS'
              : r.segment?.includes('FUT')
                ? 'FUTURES'
                : 'EQUITY',
            side: 'BUY',
            lots: 1,
            lot_size: r.quantity || 1,
            quantity: r.quantity || 1,
            entry_price: r.avg_buy,
            exit_price: r.avg_sell,
            gross_pnl: r.gross_pnl,
            status: 'CLOSED',
            trade_date: toDate || new Date().toISOString().slice(0, 10),
            segment: r.segment || 'NSE Equity',
          }));

    const q = searchQuery.trim().toLowerCase();
    return source.filter((t) => {
      if (!matchesDateRange(t.trade_date)) return false;
      if (segmentFilter !== 'All' && !String(t.segment || '').toLowerCase().includes(segmentFilter.toLowerCase())) {
        return false;
      }
      if (!q) return true;
      return (
        String(t.symbol || '').toLowerCase().includes(q) ||
        String(t.contract_name || '').toLowerCase().includes(q) ||
        String(t.trade_ref || t.trade_id || '').toLowerCase().includes(q)
      );
    });
  }, [clientTrades, reportData, searchQuery, fromDate, toDate, segmentFilter]);

  const selectedPerformanceTrade = useMemo(() => {
    if (performanceTrades.length === 0) return null;
    return performanceTrades.find((t) => t._key === selectedTradeKey) || performanceTrades[0];
  }, [performanceTrades, selectedTradeKey]);

  const dailyTrades = useMemo(() => {
    const source =
      clientTrades.length > 0
        ? clientTrades.map((t) => ({
            ...t,
            _key: `ct-${t.id}`,
            trade_date: String(t.created_at || '').slice(0, 10),
            segment: `${t.exchange || 'NSE'} ${t.instrument_type || 'EQUITY'}`,
          }))
        : (reportData?.trade_reports || []).map((r, idx) => ({
            ...r,
            _key: `tr-${r.trade_id || idx}`,
            entry_price: r.price,
            exit_price: r.price,
            realized_pnl: 0,
            status: 'CLOSED',
          }));

    const q = searchQuery.trim().toLowerCase();
    return source.filter((t) => {
      if (dailyDate && t.trade_date !== dailyDate) return false;
      if (segmentFilter !== 'All' && !String(t.segment || '').toLowerCase().includes(segmentFilter.toLowerCase())) {
        return false;
      }
      if (!q) return true;
      return (
        String(t.symbol || '').toLowerCase().includes(q) ||
        String(t.contract_name || '').toLowerCase().includes(q) ||
        String(t.trade_ref || t.trade_id || '').toLowerCase().includes(q)
      );
    });
  }, [clientTrades, reportData, dailyDate, searchQuery, segmentFilter]);

  const handlePrintPerformanceReport = () => {
    const el = document.getElementById('trade-performance-printable');
    if (!el) return;
    const printWin = window.open('', '_blank', 'width=900,height=1000');
    if (!printWin) {
      window.print();
      return;
    }
    const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
      .map((node) => node.outerHTML)
      .join('\n');
    printWin.document.write(`
      <!doctype html>
      <html>
        <head>
          <title>Trade Performance Report - ${user?.client_code || 'GrowSmart'}</title>
          ${styles}
          <style>
            @media print {
              body { background: #fff !important; margin: 0; padding: 12px; }
              .print\\:hidden { display: none !important; }
            }
          </style>
        </head>
        <body class="bg-white p-4">
          ${el.outerHTML}
        </body>
      </html>
    `);
    printWin.document.close();
    printWin.focus();
    setTimeout(() => {
      printWin.print();
    }, 350);
  };

  const filteredPnl = useMemo(() => {
    const rows = reportData?.pnl_summary?.rows || [];
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((r) => {
      if (segmentFilter !== 'All' && r.segment.toLowerCase() !== segmentFilter.toLowerCase()) {
        return false;
      }
      if (!q) return true;
      return r.symbol.toLowerCase().includes(q) || r.segment.toLowerCase().includes(q);
    });
  }, [reportData, searchQuery, segmentFilter]);

  const handleExportCsv = () => {
    if (!reportData) return;

    let headers = [];
    let csvRows = [];
    let filePrefix = activeTab;

    if (activeTab === 'ledger') {
      headers = ['Date', 'Voucher No', 'Particulars', 'Segment', 'Debit (INR)', 'Credit (INR)', 'Balance (INR)'];
      csvRows = filteredLedger.map((r) => [
        r.entry_date,
        r.voucher_no,
        r.particulars,
        r.segment,
        r.debit,
        r.credit,
        r.balance,
      ]);
    } else if (activeTab === 'charges') {
      headers = ['Ref ID', 'Charge Head', 'Rate Basis', 'Taxable Base', 'Amount (INR)'];
      csvRows = filteredCharges.map((r) => [
        r.id,
        r.charge_head,
        r.rate_basis,
        r.taxable_base,
        r.amount,
      ]);
      filePrefix = 'trade-charges';
    } else if (activeTab === 'trades') {
      headers = ['Trade Date', 'Trade ID', 'Symbol', 'Exchange', 'Segment', 'Side', 'Qty', 'Price', 'Gross Value', 'Total Charges'];
      csvRows = filteredTrades.map((r) => [
        r.trade_date,
        r.trade_id,
        r.symbol,
        r.exchange,
        r.segment,
        r.side,
        r.quantity,
        r.price,
        r.gross_value,
        r.total_charges,
      ]);
      filePrefix = 'trade-report';
    } else if (activeTab === 'dailyTrades') {
      headers = ['Date', 'Trade ID', 'Contract / Symbol', 'Segment', 'Side', 'Qty', 'Entry Price', 'Exit / LTP', 'P&L', 'Status'];
      csvRows = dailyTrades.map((t) => [
        t.trade_date,
        t.trade_ref || t.trade_id || `TRD-${t.id}`,
        t.contract_name || t.symbol,
        t.segment,
        t.side,
        t.quantity,
        t.entry_price ?? t.price ?? 0,
        t.exit_price ?? t.current_ltp ?? t.entry_price ?? t.price ?? 0,
        t.display_pnl ?? t.realized_pnl ?? 0,
        t.status || 'CLOSED',
      ]);
      filePrefix = `daily-trade-report-${dailyDate || 'all'}`;
    } else if (activeTab === 'pnl') {
      headers = ['Symbol', 'Exchange', 'Segment', 'Qty', 'Avg Buy', 'Avg Sell', 'Gross P&L', 'Charges', 'Net P&L'];
      csvRows = filteredPnl.map((r) => [
        r.symbol,
        r.exchange,
        r.segment,
        r.quantity,
        r.avg_buy,
        r.avg_sell,
        r.gross_pnl,
        r.charges,
        r.net_pnl,
      ]);
      filePrefix = 'pnl-summary';
    } else {
      headers = ['Particulars', 'Category', 'Amount (INR)', 'Notes'];
      csvRows = financialStatementRows.map((r) => [
        r.particulars,
        r.category,
        r.amount,
        r.note,
      ]);
      filePrefix = 'financial-report';
    }

    const csvContent = [
      headers.map(safeCsvCell).join(','),
      ...csvRows.map((row) => row.map(safeCsvCell).join(',')),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `growsmart-${filePrefix}-${user?.client_code || 'client'}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    addToast('Report exported as CSV!', 'success');
  };

  const ledgerSummary = reportData?.summary || {};
  const chargesSummary = reportData?.trade_charges?.summary || {};
  const pnlOverview = reportData?.pnl_summary?.overview || {};

  const financialStatementRows = useMemo(() => {
    const opening = Number(ledgerSummary.opening_balance || 0);
    const deposits = Number(ledgerSummary.total_deposits || user?.total_deposit || 0);
    const withdrawals = Number(ledgerSummary.total_withdrawals || user?.total_withdrawn || 0);
    const grossPnl = Number(pnlOverview.gross_pnl || 0);
    const totalCharges = Number(chargesSummary.total_charges || pnlOverview.total_charges || 0);
    const netPnl = Number(pnlOverview.net_pnl || grossPnl - totalCharges);
    const turnover = Number(pnlOverview.total_turnover || 0);
    const closing = Number(ledgerSummary.closing_balance ?? Math.max(0, opening + deposits - withdrawals + netPnl));

    return [
      { id: 'FIN-01', particulars: 'Opening Capital Balance', category: 'Capital', amount: opening, note: 'Brought forward balance' },
      { id: 'FIN-02', particulars: 'Total PayIn / Capital Deposits', category: 'Cash Inflow', amount: deposits, note: 'Approved bank deposits' },
      { id: 'FIN-03', particulars: 'Total Payout / Withdrawals', category: 'Cash Outflow', amount: -withdrawals, note: 'Settled bank payouts' },
      { id: 'FIN-04', particulars: 'Gross Realised P&L', category: 'Trading P&L', amount: grossPnl, note: `${pnlOverview.total_trades || 0} settled pairs` },
      { id: 'FIN-05', particulars: 'Brokerage & Statutory Charges', category: 'Expenses', amount: -totalCharges, note: 'Brokerage, STT, Exchange, Stamp, SEBI, GST' },
      { id: 'FIN-06', particulars: 'Net Realised P&L', category: 'Trading P&L', amount: netPnl, note: 'Gross P&L minus total charges' },
      { id: 'FIN-07', particulars: 'Total Traded Turnover', category: 'Volume', amount: turnover, note: 'Cumulative buy + sell turnover' },
      { id: 'FIN-08', particulars: 'Closing / Net Account Balance', category: 'Closing', amount: closing, note: 'Reconciled closing statement balance' },
    ];
  }, [ledgerSummary, pnlOverview, chargesSummary, user]);

  const handleExportPdf = () => {
    if (activeTab === 'trades') {
      handlePrintPerformanceReport();
      return;
    }
    const el = document.getElementById('report-printable-area');
    if (!el) return;
    const tabMeta = reportTabs.find((t) => t.id === activeTab);
    const printWin = window.open('', '_blank', 'width=1000,height=900');
    if (!printWin) {
      window.print();
      return;
    }
    const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
      .map((node) => node.outerHTML)
      .join('\n');
    printWin.document.write(`
      <!doctype html>
      <html>
        <head>
          <title>GrowSmart - ${tabMeta?.label || 'Report'} (${user?.client_code || 'CLIENT'})</title>
          ${styles}
          <style>
            @media print {
              body { background: #fff !important; margin: 0; padding: 12px; }
              .print\\:hidden { display: none !important; }
            }
          </style>
        </head>
        <body class="bg-white p-6">
          <div style="border-bottom: 2px solid #0B1528; padding-bottom: 12px; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: center;">
            <div>
              <h1 style="font-size: 18px; font-weight: 800; color: #0B1528; margin: 0;">GrowSmart — ${tabMeta?.label || 'Statement'}</h1>
              <p style="font-size: 11px; color: #64748b; margin: 4px 0 0 0;">Client: ${user?.full_name || 'Investor'} (${user?.client_code || 'GS-1000'})</p>
            </div>
            <div style="text-align: right; font-size: 11px; color: #475569;">
              <div>Generated: ${new Date().toLocaleDateString('en-IN')}</div>
              ${fromDate || toDate ? `<div>Period: ${fromDate || 'Start'} to ${toDate || 'Present'}</div>` : ''}
            </div>
          </div>
          ${el.outerHTML}
        </body>
      </html>
    `);
    printWin.document.close();
    printWin.focus();
    setTimeout(() => {
      printWin.print();
    }, 350);
  };

  const tradeTotals = useMemo(() => {
    const buyVal = filteredTrades
      .filter((t) => t.side === 'BUY')
      .reduce((s, t) => s + t.gross_value, 0);
    const sellVal = filteredTrades
      .filter((t) => t.side === 'SELL')
      .reduce((s, t) => s + t.gross_value, 0);
    return {
      count: filteredTrades.length,
      buyVal,
      sellVal,
      turnover: buyVal + sellVal,
    };
  }, [filteredTrades]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-8">
      {/* Header */}
      <div className="pb-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-950 flex items-center gap-2">
            <FileBarChart2 className="w-6 h-6 text-finblue-600" />
            Reports &amp; Statements
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            View reconciled Ledger statements, Trade &amp; Charge breakdowns, Tradebook history, and P&amp;L summaries.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-white border border-slate-200 shadow-2xs text-xs font-extrabold text-navy-950 tabular-nums">
            <IdCard className="w-4 h-4 text-finblue-600" />
            <span>{user?.client_code || 'GS-1000'}</span>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={loading || !reportData}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-navy-950 hover:bg-finblue-600 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={handleExportPdf}
            disabled={loading || !reportData}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-finblue-600 hover:bg-finblue-700 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-50"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      {/* Report Section Tabs (2x3 Grid on Mobile, Flex Row on Desktop) */}
      <div className="bg-white/95 rounded-2xl sm:rounded-3xl border border-slate-200/90 p-2 sm:p-2.5 shadow-sm grid grid-cols-2 sm:grid-cols-3 lg:flex lg:flex-wrap items-center gap-1.5 sm:gap-2">
        {reportTabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabSwitch(tab.id)}
              className={`flex items-center justify-center lg:justify-start gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 sm:py-2.5 rounded-xl sm:rounded-2xl text-[11px] sm:text-xs font-bold whitespace-nowrap transition-all ${
                active
                  ? 'bg-navy-950 text-white shadow-md'
                  : 'text-slate-600 hover:text-navy-950 bg-slate-50/70 lg:bg-transparent hover:bg-slate-100'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${active ? 'text-blue-400' : 'text-finblue-600'}`} />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* KPI Summary Cards for Active Tab */}
      {!loading && reportData && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {activeTab === 'ledger' && (
            <>
              <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Opening Balance</p>
                <p className="text-lg font-extrabold text-navy-950 tabular-nums mt-1">{formatINR(ledgerSummary.opening_balance)}</p>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Deposits</p>
                <p className="text-lg font-extrabold text-emerald-600 tabular-nums mt-1">{formatINR(ledgerSummary.total_deposits)}</p>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Withdrawals</p>
                <p className="text-lg font-extrabold text-amber-600 tabular-nums mt-1">{formatINR(ledgerSummary.total_withdrawals)}</p>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Closing Balance</p>
                <p className="text-lg font-extrabold text-finblue-600 tabular-nums mt-1">{formatINR(ledgerSummary.closing_balance)}</p>
              </div>
            </>
          )}

          {activeTab === 'charges' && (
            <>
              <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Partner Brokerage</p>
                <p className="text-lg font-extrabold text-navy-950 tabular-nums mt-1">{formatINR(chargesSummary.brokerage)}</p>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">STT + Stamp Duty</p>
                <p className="text-lg font-extrabold text-navy-950 tabular-nums mt-1">
                  {formatINR((chargesSummary.stt || 0) + (chargesSummary.stamp_duty || 0))}
                </p>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Exchange, SEBI, DP &amp; GST</p>
                <p className="text-lg font-extrabold text-navy-950 tabular-nums mt-1">
                  {formatINR(
                    (chargesSummary.exchange_txn || 0) +
                      (chargesSummary.sebi_turnover || 0) +
                      (chargesSummary.dp_charges || 0) +
                      (chargesSummary.gst || 0)
                  )}
                </p>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Statutory Charges</p>
                <p className="text-lg font-extrabold text-rose-600 tabular-nums mt-1">{formatINR(chargesSummary.total_charges)}</p>
              </div>
            </>
          )}

          {activeTab === 'trades' && (
            <>
              <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Executed Legs</p>
                <p className="text-lg font-extrabold text-navy-950 tabular-nums mt-1">{tradeTotals.count}</p>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Buy Value</p>
                <p className="text-lg font-extrabold text-emerald-700 tabular-nums mt-1">{formatINR(tradeTotals.buyVal)}</p>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Sell Value</p>
                <p className="text-lg font-extrabold text-finblue-700 tabular-nums mt-1">{formatINR(tradeTotals.sellVal)}</p>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Gross Turnover</p>
                <p className="text-lg font-extrabold text-navy-950 tabular-nums mt-1">{formatINR(tradeTotals.turnover)}</p>
              </div>
            </>
          )}

          {activeTab === 'pnl' && (
            <>
              <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Gross Realised P&amp;L</p>
                <p className={`text-lg font-extrabold tabular-nums mt-1 ${pnlOverview.gross_pnl >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {formatINR(pnlOverview.gross_pnl, true)}
                </p>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Charges &amp; Taxes</p>
                <p className="text-lg font-extrabold text-rose-600 tabular-nums mt-1">
                  -{formatINR(pnlOverview.total_charges)}
                </p>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Net Realised P&amp;L</p>
                <p className={`text-lg font-extrabold tabular-nums mt-1 ${pnlOverview.net_pnl >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {formatINR(pnlOverview.net_pnl, true)}
                </p>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Win Rate</p>
                <p className="text-lg font-extrabold text-navy-950 tabular-nums mt-1">
                  {pnlOverview.win_rate || 0}% <span className="text-xs font-semibold text-slate-400">({pnlOverview.winning_trades || 0}/{pnlOverview.total_trades || 0})</span>
                </p>
              </div>
            </>
          )}
        </div>
      )}

      {/* Search & Filter Controls */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-3.5 shadow-2xs flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              activeTab === 'ledger'
                ? 'Search voucher no or particulars...'
                : activeTab === 'charges'
                ? 'Search charge head...'
                : 'Search symbol or trade ID...'
            }
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-xs font-medium focus:bg-white focus:ring-2 focus:ring-finblue-500 focus:outline-none"
          />
        </div>

        {(activeTab === 'ledger' || activeTab === 'trades') && (
          <>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              aria-label="From date"
              className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-xs font-medium tabular-nums focus:bg-white focus:outline-none"
            />
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              aria-label="To date"
              className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-xs font-medium tabular-nums focus:bg-white focus:outline-none"
            />
          </>
        )}

        {activeTab !== 'charges' && (
          <select
            value={segmentFilter}
            onChange={(e) => setSegmentFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-xs font-bold text-slate-700 focus:bg-white focus:outline-none"
          >
            <option value="All">All Segments</option>
            {activeTab === 'ledger' ? (
              <>
                <option value="FUNDS">FUNDS</option>
                <option value="NSE-EQ">NSE-EQ</option>
                <option value="NSE-MIS">NSE-MIS</option>
              </>
            ) : (
              <>
                <option value="Delivery">Delivery</option>
                <option value="Intraday">Intraday</option>
              </>
            )}
          </select>
        )}

        <button
          type="button"
          onClick={resetFilters}
          className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 inline-flex items-center gap-1"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset
        </button>
      </div>

      {/* Main Report Table Container */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-xs font-semibold text-slate-500">
            Loading financial reports...
          </div>
        ) : (
          <div id="report-printable-area" className="overflow-x-auto">
            {activeTab === 'ledger' && (
              <>
                <div className="md:hidden divide-y divide-slate-100 px-4">
                  {filteredLedger.length === 0 ? (
                    <div className="py-10 text-center text-xs text-slate-400">
                      No ledger entries found for the selected criteria.
                    </div>
                  ) : (
                    filteredLedger.map((row) => (
                      <div key={`m-led-${row.id}`} className="py-3.5 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-xs text-finblue-700 tabular-nums">{row.voucher_no}</span>
                              <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[9.5px] font-bold text-slate-700">
                                {row.segment}
                              </span>
                            </div>
                            <p className="text-xs font-semibold text-navy-950 mt-0.5">{row.particulars}</p>
                            <span className="text-[10.5px] text-slate-400">{row.entry_date}</span>
                          </div>
                          <div className="text-right shrink-0 tabular-nums">
                            {row.credit > 0 && (
                              <span className="block text-xs font-extrabold text-emerald-600">+{formatINR(row.credit)}</span>
                            )}
                            {row.debit > 0 && (
                              <span className="block text-xs font-extrabold text-rose-600">-{formatINR(row.debit)}</span>
                            )}
                            <span className="block text-[10.5px] font-bold text-navy-950 mt-0.5">
                              Bal: {formatINR(row.balance)}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <table className="hidden md:table w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Date</th>
                    <th className="px-5 py-3.5">Voucher No</th>
                    <th className="px-5 py-3.5">Particulars</th>
                    <th className="px-5 py-3.5">Segment</th>
                    <th className="px-5 py-3.5 text-right">Debit</th>
                    <th className="px-5 py-3.5 text-right">Credit</th>
                    <th className="px-5 py-3.5 text-right">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredLedger.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="px-5 py-10 text-center text-slate-400">
                        No ledger entries found for the selected criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredLedger.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-5 py-3.5 font-semibold text-slate-600 tabular-nums whitespace-nowrap">{row.entry_date}</td>
                        <td className="px-5 py-3.5 font-bold text-finblue-700 tabular-nums whitespace-nowrap">{row.voucher_no}</td>
                        <td className="px-5 py-3.5 text-slate-800 font-medium">{row.particulars}</td>
                        <td className="px-5 py-3.5">
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[10px] font-bold text-slate-700">
                            {row.segment}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right font-bold text-rose-600 tabular-nums whitespace-nowrap">
                          {row.debit > 0 ? formatINR(row.debit) : '—'}
                        </td>
                        <td className="px-5 py-3.5 text-right font-bold text-emerald-600 tabular-nums whitespace-nowrap">
                          {row.credit > 0 ? formatINR(row.credit) : '—'}
                        </td>
                        <td className="px-5 py-3.5 text-right font-extrabold text-navy-950 tabular-nums whitespace-nowrap">
                          {formatINR(row.balance)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
              </>
            )}

            {activeTab === 'charges' && (
              <>
                <div className="md:hidden divide-y divide-slate-100 px-4">
                  {filteredCharges.length === 0 ? (
                    <div className="py-10 text-center text-xs text-slate-400">
                      No trade &amp; charge records available yet.
                    </div>
                  ) : (
                    filteredCharges.map((row) => (
                      <div key={`m-chg-${row.id}`} className="py-3.5 flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-[10.5px] font-bold text-finblue-700 tabular-nums block">{row.id}</span>
                          <p className="text-xs font-bold text-navy-950">{row.charge_head}</p>
                          <p className="text-[10.5px] text-slate-500 mt-0.5">
                            {row.rate_basis} · Base: {row.id === 'CHG-07' ? `${row.taxable_base} Sell Legs` : formatINR(row.taxable_base)}
                          </p>
                        </div>
                        <span className="text-xs font-extrabold text-navy-950 tabular-nums shrink-0">
                          {formatINR(row.amount)}
                        </span>
                      </div>
                    ))
                  )}
                </div>

                <table className="hidden md:table w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Ref ID</th>
                    <th className="px-5 py-3.5">Statutory / Brokerage Head</th>
                    <th className="px-5 py-3.5">Rate Basis</th>
                    <th className="px-5 py-3.5 text-right">Taxable Base / Count</th>
                    <th className="px-5 py-3.5 text-right">Total Charged</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCharges.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="px-5 py-10 text-center text-slate-400">
                        No trade &amp; charge records available yet.
                      </td>
                    </tr>
                  ) : (
                    filteredCharges.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-5 py-3.5 font-bold text-finblue-700 tabular-nums">{row.id}</td>
                        <td className="px-5 py-3.5 font-bold text-navy-950">{row.charge_head}</td>
                        <td className="px-5 py-3.5 text-slate-600">{row.rate_basis}</td>
                        <td className="px-5 py-3.5 text-right font-semibold text-slate-700 tabular-nums">
                          {row.id === 'CHG-07' ? `${row.taxable_base} Sell Legs` : formatINR(row.taxable_base)}
                        </td>
                        <td className="px-5 py-3.5 text-right font-extrabold text-navy-950 tabular-nums">
                          {formatINR(row.amount)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
              </>
            )}

            {activeTab === 'trades' && (
              <div className="p-4 sm:p-6 space-y-4">
                {performanceTrades.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-400">
                    No trades found for the selected filters to generate a Trade Performance Report.
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5">
                      <span className="text-xs font-bold text-navy-950">
                        Select Trade ({performanceTrades.length})
                      </span>
                      <select
                        value={selectedPerformanceTrade?._key || ''}
                        onChange={(e) => setSelectedTradeKey(e.target.value)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-navy-950 focus:outline-none focus:border-finblue-500 max-w-full"
                      >
                        {performanceTrades.map((t) => (
                          <option key={t._key} value={t._key}>
                            {t.trade_ref || t.trade_id || `TRD-${t.id}`} — {t.contract_name || t.symbol} ({t.side}, {t.quantity} qty)
                          </option>
                        ))}
                      </select>
                    </div>

                    <TradePerformanceReport
                      trade={selectedPerformanceTrade}
                      user={user}
                      onPrint={handlePrintPerformanceReport}
                    />
                  </>
                )}
              </div>
            )}

            {activeTab === 'dailyTrades' && (
              <div className="p-4 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-navy-950">Trade Date:</span>
                    <input
                      type="date"
                      value={dailyDate}
                      onChange={(e) => setDailyDate(e.target.value)}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-navy-950 focus:outline-none focus:border-finblue-500"
                    />
                    <button
                      type="button"
                      onClick={() => setDailyDate(new Date().toISOString().slice(0, 10))}
                      className="px-2.5 py-1.5 rounded-lg bg-navy-950 text-white text-[11px] font-bold hover:bg-finblue-600 transition-colors"
                    >
                      Today
                    </button>
                    <button
                      type="button"
                      onClick={() => setDailyDate('')}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 text-[11px] font-bold hover:bg-slate-100 transition-colors"
                    >
                      All Dates
                    </button>
                  </div>
                  <span className="text-xs font-semibold text-slate-500">
                    Showing <strong className="text-navy-950">{dailyTrades.length}</strong> trades
                  </span>
                </div>

                <div className="md:hidden divide-y divide-slate-100 border border-slate-200 rounded-2xl px-3.5">
                  {dailyTrades.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-400">
                      No trades found for {dailyDate || 'selected filters'}. Click &ldquo;All Dates&rdquo; to view all executed trades.
                    </div>
                  ) : (
                    dailyTrades.map((t) => {
                      const pnlVal = Number(t.display_pnl ?? t.realized_pnl ?? 0);
                      return (
                        <div key={`m-dt-${t._key}`} className="py-3 space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[9.5px] font-extrabold ${
                                    t.side === 'BUY'
                                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                      : 'bg-rose-50 text-rose-700 border border-rose-200'
                                  }`}
                                >
                                  {t.side}
                                </span>
                                <span className="text-xs font-extrabold text-navy-950 truncate">
                                  {t.contract_name || t.symbol}
                                </span>
                              </div>
                              <span className="text-[10.5px] text-slate-500 block mt-0.5">
                                {t.trade_date} · {t.segment} · Qty: {t.quantity}
                              </span>
                            </div>
                            <div className="text-right shrink-0">
                              <span className={`text-xs font-extrabold tabular-nums block ${pnlVal >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                                {formatINR(pnlVal, true)}
                              </span>
                              <span className="text-[10px] font-bold text-slate-500">{t.status || 'CLOSED'}</span>
                            </div>
                          </div>
                          <div className="flex items-center justify-between text-[10.5px] text-slate-500 tabular-nums">
                            <span>Entry: <strong className="text-slate-700">{formatINR(t.entry_price ?? t.price ?? 0)}</strong></span>
                            <span>Exit/LTP: <strong className="text-slate-700">{formatINR(t.exit_price ?? t.current_ltp ?? t.entry_price ?? t.price ?? 0)}</strong></span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                <table className="hidden md:table w-full text-left text-xs border border-slate-200 rounded-xl overflow-hidden">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Trade ID</th>
                      <th className="px-4 py-3">Contract / Symbol</th>
                      <th className="px-4 py-3">Segment</th>
                      <th className="px-4 py-3">Side</th>
                      <th className="px-4 py-3 text-right">Qty</th>
                      <th className="px-4 py-3 text-right">Entry</th>
                      <th className="px-4 py-3 text-right">Exit / LTP</th>
                      <th className="px-4 py-3 text-right">P&amp;L</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {dailyTrades.length === 0 ? (
                      <tr>
                        <td colSpan="10" className="px-5 py-10 text-center text-slate-400">
                          No trades found for {dailyDate || 'selected filters'}. Click &ldquo;All Dates&rdquo; to view all executed trades.
                        </td>
                      </tr>
                    ) : (
                      dailyTrades.map((t) => {
                        const pnlVal = Number(t.display_pnl ?? t.realized_pnl ?? 0);
                        return (
                          <tr key={t._key} className="hover:bg-slate-50/70 transition-colors">
                            <td className="px-4 py-3 font-semibold text-slate-600 tabular-nums whitespace-nowrap">{t.trade_date}</td>
                            <td className="px-4 py-3 font-mono font-bold text-finblue-700 whitespace-nowrap">
                              {t.trade_ref || t.trade_id || `TRD-${t.id}`}
                            </td>
                            <td className="px-4 py-3 font-extrabold text-navy-950">{t.contract_name || t.symbol}</td>
                            <td className="px-4 py-3 text-slate-600">{t.segment}</td>
                            <td className="px-4 py-3">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                                t.side === 'BUY'
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-rose-50 text-rose-700 border border-rose-200'
                              }`}>
                                {t.side}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right font-bold text-slate-800 tabular-nums">{t.quantity}</td>
                            <td className="px-4 py-3 text-right font-semibold text-slate-700 tabular-nums">
                              {formatINR(t.entry_price ?? t.price ?? 0)}
                            </td>
                            <td className="px-4 py-3 text-right font-semibold text-slate-700 tabular-nums">
                              {formatINR(t.exit_price ?? t.current_ltp ?? t.entry_price ?? t.price ?? 0)}
                            </td>
                            <td className={`px-4 py-3 text-right font-extrabold tabular-nums ${
                              pnlVal >= 0 ? 'text-emerald-600' : 'text-rose-600'
                            }`}>
                              {formatINR(pnlVal, true)}
                            </td>
                            <td className="px-4 py-3">
                              <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                t.status === 'OPEN'
                                  ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              }`}>
                                {t.status || 'CLOSED'}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {activeTab === 'pnl' && (
              <>
                <div className="md:hidden divide-y divide-slate-100 px-4">
                  {filteredPnl.length === 0 ? (
                    <div className="py-10 text-center text-xs text-slate-400">
                      No P&amp;L records found for the selected filters.
                    </div>
                  ) : (
                    filteredPnl.map((row) => (
                      <div key={`m-pnl-${row.symbol}`} className="py-3.5 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="text-xs font-extrabold text-navy-950">{row.symbol}</span>
                            <span className="ml-1.5 text-[10px] font-semibold text-slate-400">({row.exchange} · {row.segment})</span>
                            <span className="block text-[10.5px] text-slate-500 mt-0.5 tabular-nums">
                              Qty: {row.quantity} · Avg Buy {formatINR(row.avg_buy)} · Avg Sell {formatINR(row.avg_sell)}
                            </span>
                          </div>
                          <div className="text-right shrink-0 tabular-nums">
                            <span className={`text-xs font-extrabold block ${row.net_pnl >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                              {formatINR(row.net_pnl, true)}
                            </span>
                            <span className="text-[10px] text-slate-400 block">Net P&amp;L</span>
                          </div>
                        </div>
                        <div className="flex items-center justify-between text-[10.5px] bg-slate-50 rounded-xl px-2.5 py-1.5 tabular-nums">
                          <span>Gross: <strong className={row.gross_pnl >= 0 ? 'text-emerald-600' : 'text-rose-600'}>{formatINR(row.gross_pnl, true)}</strong></span>
                          <span>Charges: <strong className="text-rose-600">{formatINR(row.charges)}</strong></span>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <table className="hidden md:table w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Symbol</th>
                    <th className="px-5 py-3.5">Segment</th>
                    <th className="px-5 py-3.5 text-right">Qty</th>
                    <th className="px-5 py-3.5 text-right">Avg Buy</th>
                    <th className="px-5 py-3.5 text-right">Avg Sell</th>
                    <th className="px-5 py-3.5 text-right">Gross P&amp;L</th>
                    <th className="px-5 py-3.5 text-right">Charges</th>
                    <th className="px-5 py-3.5 text-right">Net P&amp;L</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredPnl.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="px-5 py-10 text-center text-slate-400">
                        No P&amp;L records found for the selected filters.
                      </td>
                    </tr>
                  ) : (
                    filteredPnl.map((row) => (
                      <tr key={row.symbol} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-5 py-3.5 font-extrabold text-navy-950">
                          {row.symbol} <span className="text-[10px] font-semibold text-slate-400">({row.exchange})</span>
                        </td>
                        <td className="px-5 py-3.5">
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[10px] font-bold text-slate-700">
                            {row.segment}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right font-bold text-slate-800 tabular-nums">{row.quantity}</td>
                        <td className="px-5 py-3.5 text-right font-semibold text-slate-700 tabular-nums">{formatINR(row.avg_buy)}</td>
                        <td className="px-5 py-3.5 text-right font-semibold text-slate-700 tabular-nums">{formatINR(row.avg_sell)}</td>
                        <td className={`px-5 py-3.5 text-right font-bold tabular-nums ${row.gross_pnl >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                          {formatINR(row.gross_pnl, true)}
                        </td>
                        <td className="px-5 py-3.5 text-right font-semibold text-rose-600 tabular-nums">{formatINR(row.charges)}</td>
                        <td className={`px-5 py-3.5 text-right font-extrabold tabular-nums ${row.net_pnl >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                          {formatINR(row.net_pnl, true)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
              </>
            )}

            {activeTab === 'financial' && (
              <div className="p-4 sm:p-6 space-y-5">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Deposits</p>
                    <p className="text-base sm:text-lg font-extrabold text-emerald-600 tabular-nums mt-0.5">
                      {formatINR(ledgerSummary.total_deposits || user?.total_deposit || 0)}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Withdrawals</p>
                    <p className="text-base sm:text-lg font-extrabold text-amber-600 tabular-nums mt-0.5">
                      {formatINR(ledgerSummary.total_withdrawals || user?.total_withdrawn || 0)}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Net Realised P&amp;L</p>
                    <p className={`text-base sm:text-lg font-extrabold tabular-nums mt-0.5 ${
                      Number(pnlOverview.net_pnl || 0) >= 0 ? 'text-emerald-600' : 'text-rose-600'
                    }`}>
                      {formatINR(pnlOverview.net_pnl || 0, true)}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Closing Balance</p>
                    <p className="text-base sm:text-lg font-extrabold text-navy-950 tabular-nums mt-0.5">
                      {formatINR(ledgerSummary.closing_balance || 0)}
                    </p>
                  </div>
                </div>

                <div className="md:hidden divide-y divide-slate-100 border border-slate-200 rounded-2xl px-3.5">
                  {financialStatementRows.map((row) => (
                    <div key={`m-fin-${row.id}`} className="py-3 flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[10.5px] font-bold text-finblue-700">{row.id}</span>
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[9.5px] font-bold text-slate-700">
                            {row.category}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-navy-950 mt-0.5">{row.particulars}</p>
                        {row.note && <p className="text-[10.5px] text-slate-500 mt-0.5">{row.note}</p>}
                      </div>
                      <span
                        className={`text-xs font-extrabold tabular-nums shrink-0 ${
                          row.amount < 0 ? 'text-rose-600' : row.category === 'Closing' ? 'text-navy-950' : 'text-emerald-700'
                        }`}
                      >
                        {formatINR(row.amount, row.category === 'Trading P&L')}
                      </span>
                    </div>
                  ))}
                </div>

                <table className="hidden md:table w-full text-left text-xs border border-slate-200 rounded-xl overflow-hidden">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-3.5">Ref</th>
                      <th className="px-5 py-3.5">Financial Particular</th>
                      <th className="px-5 py-3.5">Category</th>
                      <th className="px-5 py-3.5">Notes</th>
                      <th className="px-5 py-3.5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {financialStatementRows.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-5 py-3.5 font-mono font-bold text-finblue-700">{row.id}</td>
                        <td className="px-5 py-3.5 font-bold text-navy-950">{row.particulars}</td>
                        <td className="px-5 py-3.5">
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[10px] font-bold text-slate-700">
                            {row.category}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-slate-500">{row.note}</td>
                        <td className={`px-5 py-3.5 text-right font-extrabold tabular-nums ${
                          row.amount < 0 ? 'text-rose-600' : row.category === 'Closing' ? 'text-navy-950' : 'text-emerald-700'
                        }`}>
                          {formatINR(row.amount, row.category === 'Trading P&L')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Compliance / Partner Statement Footnote */}
      <div className="p-4 rounded-2xl bg-white/85 border border-slate-200/90 flex items-start gap-2.5 text-[11px] text-slate-500 leading-relaxed">
        <Info className="w-4 h-4 text-finblue-600 shrink-0 mt-0.5" />
        <span>
          {reportData?.statementNotice ||
            'Partner Broker Statement Reference (Demo Mode). GrowSmart does not execute live trades or hold funds directly.'}
        </span>
      </div>
    </div>
  );
};
