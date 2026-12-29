import React from 'react';
import { Printer } from 'lucide-react';

const formatINR2 = (val) => {
  const num = Number(val) || 0;
  const abs = Math.abs(num).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return num < 0 ? `-₹${abs}` : `₹${abs}`;
};

const formatDateDisplay = (val) => {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

export const computeTradePerformanceMetrics = (trade) => {
  if (!trade) return null;

  const side = String(trade.side || 'BUY').toUpperCase();
  const isBuyFirst = side === 'BUY';
  const entryPrice = Number(trade.entry_price ?? trade.avg_buy ?? trade.price ?? 0);
  const exitPrice = Number(
    trade.exit_price ?? trade.current_ltp ?? trade.avg_sell ?? entryPrice
  );

  const buyPrice = isBuyFirst ? entryPrice : exitPrice;
  const sellPrice = isBuyFirst ? exitPrice : entryPrice;
  const profitPerUnit = sellPrice - buyPrice;

  const lots = Math.max(1, Number(trade.lots || 1));
  const quantity = Math.max(1, Number(trade.quantity || 1));
  const lotSize = Number(trade.lot_size) || Math.max(1, Math.round(quantity / lots));

  const grossPnl = Number.isFinite(Number(trade.realized_pnl)) && trade.status === 'CLOSED'
    ? Number(trade.realized_pnl)
    : Number.isFinite(Number(trade.gross_pnl))
      ? Number(trade.gross_pnl)
      : profitPerUnit * quantity;

  const buyTurnover = buyPrice * quantity;
  const sellTurnover = sellPrice * quantity;
  const totalTurnover = buyTurnover + sellTurnover;

  const exchange = String(trade.exchange || 'NSE').toUpperCase();
  const instrument = String(trade.instrument_type || trade.segment || 'EQUITY').toUpperCase();
  const isOptions = instrument.includes('OPT');
  const isFutures = instrument.includes('FUT');
  const isMcx = exchange === 'MCX';

  const brokerage = 20; // ₹10 per order × buy/sell
  const exchRate = isMcx ? 0.0026 : isOptions ? 0.0325 : isFutures ? 0.00188 : 0.00322;
  const exchangeCharge = Number(((totalTurnover * exchRate) / 100).toFixed(2));
  const sttRate = isOptions ? 0.15 : isFutures ? 0.02 : 0.1;
  const stt = Number(((sellTurnover * sttRate) / 100).toFixed(2));
  const stampDuty = Number(((buyTurnover * 0.003) / 100).toFixed(2));
  const sebiFee = Number(((totalTurnover * 10) / 10000000).toFixed(2));
  const gst = Number((((brokerage + exchangeCharge + sebiFee) * 18) / 100).toFixed(2));
  const totalEstimatedCharges = Number(
    (brokerage + exchangeCharge + stt + stampDuty + sebiFee + gst).toFixed(2)
  );
  const netProfit = Number((grossPnl - totalEstimatedCharges).toFixed(2));

  return {
    buyPrice,
    sellPrice,
    profitPerUnit,
    lots,
    lotSize,
    quantity,
    grossPnl,
    buyTurnover,
    sellTurnover,
    totalTurnover,
    exchange,
    instrument,
    isOptions,
    isBuyFirst,
    brokerage,
    exchRate,
    exchangeCharge,
    sttRate,
    stt,
    stampDuty,
    sebiFee,
    gst,
    totalEstimatedCharges,
    netProfit,
  };
};

export const TradePerformanceReport = ({ trade, user, onPrint }) => {
  const m = computeTradePerformanceMetrics(trade);
  if (!trade || !m) return null;

  const contractLabel =
    trade.contract_name ||
    `${trade.symbol}${trade.strike_price ? ` ${trade.strike_price}` : ''}${trade.option_type ? ` ${trade.option_type}` : ''}`;

  const tradeDate = formatDateDisplay(trade.created_at || trade.trade_date);
  const expiryDisplay = trade.expiry_date ? formatDateDisplay(trade.expiry_date) : 'N/A (Spot / Equity)';
  const statusLabel = trade.status === 'CLOSED' ? 'Settled / Closed' : 'Estimated (Open)';

  const tradeDetailRows = [
    {
      label: m.isOptions ? 'Buy premium' : 'Buy price',
      value: formatINR2(m.buyPrice),
      note: `Entry ${m.isOptions ? 'premium' : 'price'} per unit`,
    },
    {
      label: m.isOptions ? 'Sell premium' : 'Sell price',
      value: formatINR2(m.sellPrice),
      note: `Exit ${m.isOptions ? 'premium' : 'price'} per unit`,
    },
    {
      label: 'Profit per unit',
      value: formatINR2(m.profitPerUnit),
      note: `${formatINR2(m.sellPrice)} − ${formatINR2(m.buyPrice)}`,
      tabularNote: true,
    },
    {
      label: 'Lots',
      value: String(m.lots),
      note: 'As executed in client book',
    },
    {
      label: 'Lot size',
      value: `${m.lotSize} units`,
      note: 'Confirm against broker contract note',
    },
    {
      label: 'Quantity used',
      value: `${m.quantity} units`,
      note: `${m.lots} × ${m.lotSize}`,
      tabularNote: true,
    },
  ];

  const chargeRows = [
    {
      label: 'Brokerage',
      basis: 'Assumed ₹10 per order × buy/sell (broker-specific)',
      amount: formatINR2(m.brokerage),
    },
    {
      label: `${m.exchange} transaction charge`,
      basis: `${m.exchRate}% × ${formatINR2(m.totalTurnover)} turnover`,
      amount: formatINR2(m.exchangeCharge),
    },
    {
      label: 'STT / CTT',
      basis: `${m.sttRate}% × sell turnover ${formatINR2(m.sellTurnover)}`,
      amount: formatINR2(m.stt),
    },
    {
      label: 'Stamp duty',
      basis: `0.003% × buy turnover ${formatINR2(m.buyTurnover)}`,
      amount: formatINR2(m.stampDuty),
    },
    {
      label: 'SEBI turnover fee',
      basis: `₹10/crore × ${formatINR2(m.totalTurnover)} turnover`,
      amount: formatINR2(m.sebiFee),
    },
    {
      label: 'GST',
      basis: '18% on assumed brokerage + exchange + SEBI fees',
      amount: formatINR2(m.gst),
    },
  ];

  return (
    <div id="trade-performance-printable" className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
      {/* Top Action Bar (hidden on print) */}
      {onPrint && (
        <div className="px-4 sm:px-6 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2.5 print:hidden">
          <span className="text-xs font-semibold text-slate-500">
            Trade ID: <strong className="text-navy-950 font-mono">{trade.trade_ref || trade.trade_id || `TRD-${trade.id}`}</strong>
          </span>
          <button
            type="button"
            onClick={onPrint}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-navy-950 hover:bg-finblue-600 text-white text-xs font-bold transition-colors whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print / Save PDF</span>
          </button>
        </div>
      )}

      <div className="p-4 sm:p-8 space-y-5 sm:space-y-6">
        {/* Document Header */}
        <div className="text-center space-y-1 border-b border-slate-200 pb-4">
          <h2 className="text-lg sm:text-2xl font-extrabold tracking-wide text-[#13294B] uppercase">
            TRADE PERFORMANCE REPORT
          </h2>
          <p className="text-[10.5px] sm:text-[11px] font-bold tracking-wider text-slate-500 uppercase">
            {m.exchange} {m.instrument} | CLIENT TRADE SUMMARY | ESTIMATED CHARGES
          </p>
        </div>

        {/* Client & Contract Summary Grid */}
        <div className="border border-slate-200 rounded-lg overflow-hidden text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border-b border-slate-200">
            <div className="grid grid-cols-5">
              <div className="col-span-2 bg-slate-50 px-3 sm:px-3.5 py-2.5 font-bold uppercase text-[10px] tracking-wider text-slate-500">
                CLIENT NAME
              </div>
              <div className="col-span-3 px-3 sm:px-3.5 py-2.5 font-semibold text-navy-950 break-words">
                {user?.full_name || 'Not provided'}
              </div>
            </div>
            <div className="grid grid-cols-5">
              <div className="col-span-2 bg-slate-50 px-3 sm:px-3.5 py-2.5 font-bold uppercase text-[10px] tracking-wider text-slate-500">
                CLIENT CODE
              </div>
              <div className="col-span-3 px-3 sm:px-3.5 py-2.5 font-mono font-bold text-navy-950">
                {user?.client_code || 'FNV-CLIENT'}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border-b border-slate-200">
            <div className="grid grid-cols-5">
              <div className="col-span-2 bg-slate-50 px-3 sm:px-3.5 py-2.5 font-bold uppercase text-[10px] tracking-wider text-slate-500">
                TRADE DATE
              </div>
              <div className="col-span-3 px-3 sm:px-3.5 py-2.5 font-semibold text-navy-950">
                {tradeDate}
              </div>
            </div>
            <div className="grid grid-cols-5">
              <div className="col-span-2 bg-slate-50 px-3 sm:px-3.5 py-2.5 font-bold uppercase text-[10px] tracking-wider text-slate-500">
                EXPIRY
              </div>
              <div className="col-span-3 px-3 sm:px-3.5 py-2.5 font-semibold text-navy-950">
                {expiryDisplay}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
            <div className="grid grid-cols-5">
              <div className="col-span-2 bg-slate-50 px-3 sm:px-3.5 py-2.5 font-bold uppercase text-[10px] tracking-wider text-slate-500">
                CONTRACT
              </div>
              <div className="col-span-3 px-3 sm:px-3.5 py-2.5 font-extrabold text-navy-950 break-words">
                {contractLabel}
              </div>
            </div>
            <div className="grid grid-cols-5">
              <div className="col-span-2 bg-slate-50 px-3 sm:px-3.5 py-2.5 font-bold uppercase text-[10px] tracking-wider text-slate-500">
                TRADE
              </div>
              <div className="col-span-3 px-3 sm:px-3.5 py-2.5 font-bold text-navy-950">
                {m.isBuyFirst ? 'BUY → SELL' : 'SELL → BUY'}
              </div>
            </div>
          </div>
        </div>

        {/* 01 Trade Details */}
        <div className="space-y-2">
          <h3 className="text-sm font-extrabold text-[#13294B]">01 Trade Details</h3>

          {/* Mobile Stacked Cards */}
          <div className="sm:hidden print:hidden border border-slate-200 rounded-lg overflow-hidden divide-y divide-slate-200 text-xs">
            <div className="bg-[#183C5C] text-white px-3.5 py-2 flex items-center justify-between text-[11px] font-bold">
              <span>Metric &amp; Note</span>
              <span>Value</span>
            </div>
            {tradeDetailRows.map((row) => (
              <div key={row.label} className="px-3.5 py-2.5 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-800">{row.label}</p>
                  <p className={`text-[11px] text-slate-500 mt-0.5 ${row.tabularNote ? 'tabular-nums' : ''}`}>
                    {row.note}
                  </p>
                </div>
                <span className="font-bold text-navy-950 tabular-nums shrink-0">{row.value}</span>
              </div>
            ))}
            <div
              className={`px-3.5 py-2.5 flex items-start justify-between gap-3 ${
                m.grossPnl >= 0 ? 'bg-emerald-50/70' : 'bg-rose-50/70'
              }`}
            >
              <div className="min-w-0">
                <p className="font-extrabold text-navy-950">Gross realised P&amp;L</p>
                <p className="text-[11px] text-slate-600 tabular-nums mt-0.5">
                  {formatINR2(m.profitPerUnit)} × {m.quantity}
                </p>
              </div>
              <span
                className={`font-extrabold tabular-nums shrink-0 ${
                  m.grossPnl >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {formatINR2(m.grossPnl)}
              </span>
            </div>
          </div>

          {/* Desktop & Print Table */}
          <div className="hidden sm:block print:block border border-slate-200 rounded-lg overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-[#183C5C] text-white text-[11px] font-bold">
                  <th className="px-4 py-2.5 w-1/3">Metric</th>
                  <th className="px-4 py-2.5 w-1/4">Value</th>
                  <th className="px-4 py-2.5">Calculation / Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {tradeDetailRows.map((row) => (
                  <tr key={row.label}>
                    <td className="px-4 py-2.5 font-medium text-slate-800">{row.label}</td>
                    <td className="px-4 py-2.5 font-semibold text-navy-950 tabular-nums">{row.value}</td>
                    <td className={`px-4 py-2.5 text-slate-600 ${row.tabularNote ? 'tabular-nums' : ''}`}>
                      {row.note}
                    </td>
                  </tr>
                ))}
                <tr className={m.grossPnl >= 0 ? 'bg-emerald-50/70' : 'bg-rose-50/70'}>
                  <td className="px-4 py-2.5 font-extrabold text-navy-950">Gross realised P&amp;L</td>
                  <td className={`px-4 py-2.5 font-extrabold tabular-nums ${m.grossPnl >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {formatINR2(m.grossPnl)}
                  </td>
                  <td className="px-4 py-2.5 text-slate-700 tabular-nums">
                    {formatINR2(m.profitPerUnit)} × {m.quantity}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* 02 Estimated Charges Breakdown */}
        <div className="space-y-2">
          <h3 className="text-sm font-extrabold text-[#13294B]">02 Estimated Charges Breakdown</h3>

          {/* Mobile Stacked Cards */}
          <div className="sm:hidden print:hidden border border-slate-200 rounded-lg overflow-hidden divide-y divide-slate-200 text-xs">
            <div className="bg-[#183C5C] text-white px-3.5 py-2 flex items-center justify-between text-[11px] font-bold">
              <span>Charge &amp; Basis</span>
              <span>Amount</span>
            </div>
            {chargeRows.map((row) => (
              <div key={row.label} className="px-3.5 py-2.5 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-800">{row.label}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums leading-snug">{row.basis}</p>
                </div>
                <span className="font-bold text-navy-950 tabular-nums shrink-0">{row.amount}</span>
              </div>
            ))}
            <div className="bg-amber-50/80 px-3.5 py-2.5 flex items-center justify-between gap-3">
              <span className="font-extrabold text-navy-950 uppercase text-[11px]">TOTAL ESTIMATED CHARGES</span>
              <span className="font-extrabold text-navy-950 tabular-nums shrink-0">
                {formatINR2(m.totalEstimatedCharges)}
              </span>
            </div>
          </div>

          {/* Desktop & Print Table */}
          <div className="hidden sm:block print:block border border-slate-200 rounded-lg overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-[#183C5C] text-white text-[11px] font-bold">
                  <th className="px-4 py-2.5 w-1/3">Charge</th>
                  <th className="px-4 py-2.5">Basis used</th>
                  <th className="px-4 py-2.5 w-1/5 text-right">Estimated amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {chargeRows.map((row) => (
                  <tr key={row.label}>
                    <td className="px-4 py-2.5 font-medium text-slate-800">{row.label}</td>
                    <td className="px-4 py-2.5 text-slate-600 tabular-nums">{row.basis}</td>
                    <td className="px-4 py-2.5 text-right font-semibold text-navy-950 tabular-nums">{row.amount}</td>
                  </tr>
                ))}
                <tr className="bg-amber-50/80">
                  <td className="px-4 py-2.5 font-extrabold text-navy-950 uppercase" colSpan="2">
                    TOTAL ESTIMATED CHARGES
                  </td>
                  <td className="px-4 py-2.5 text-right font-extrabold text-navy-950 tabular-nums">
                    {formatINR2(m.totalEstimatedCharges)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Estimated Net Profit Box */}
        <div
          className={`rounded-lg border p-5 text-center space-y-1.5 ${
            m.netProfit >= 0
              ? 'bg-emerald-50/70 border-emerald-200'
              : 'bg-rose-50/70 border-rose-200'
          }`}
        >
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            ESTIMATED NET PROFIT
          </p>
          <p
            className={`text-2xl sm:text-3xl font-extrabold tabular-nums ${
              m.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {formatINR2(m.netProfit)}
          </p>
          <p className="text-xs text-slate-600 tabular-nums">
            Gross P&amp;L {formatINR2(m.grossPnl)} − estimated charges {formatINR2(m.totalEstimatedCharges)}
          </p>
        </div>

        {/* 03 Important Verification Notes */}
        <div className="space-y-2 text-xs text-slate-600">
          <h3 className="text-sm font-extrabold text-[#13294B]">03 Important Verification Notes</h3>
          <ul className="list-disc pl-5 space-y-1.5 leading-relaxed">
            <li>
              <strong className="text-navy-950">Not a broker-issued contract note:</strong> this is a client-format estimate prepared from the details supplied, not proof of an exchange execution.
            </li>
            <li>
              <strong className="text-navy-950">Lot size:</strong> profit and charges use {m.lotSize} units per lot ({m.quantity} units total). Confirm the exact lot size for this contract in the broker statement.
            </li>
            <li>
              <strong className="text-navy-950">Charges are estimates:</strong> brokerage varies by broker and plan. Other broker-specific or clearing charges may apply; actual net P&amp;L must be reconciled with the contract note.
            </li>
            <li>
              <strong className="text-navy-950">Income tax:</strong> annual tax on trading/business income cannot be correctly deducted from one trade alone; it depends on the client&apos;s full-year income, tax regime and filing position. Therefore no annual income-tax provision is deducted here.
            </li>
          </ul>
        </div>

        {/* Footer Bar */}
        <div className="bg-[#183C5C] text-white px-4 py-2.5 rounded-lg flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold">
          <span>Prepared for client reference</span>
          <span>Client Code: {user?.client_code || 'FNV-CLIENT'}</span>
          <span>Status: {statusLabel}</span>
        </div>
      </div>
    </div>
  );
};
