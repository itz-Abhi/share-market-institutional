import React from 'react';
import { Search, CheckCircle2, Clock, ArrowRightLeft } from 'lucide-react';

export const AdminTradesTable = ({
  activeTab,
  filteredTrades,
  clients,
  search,
  setSearch,
  filterClientId,
  setFilterClientId,
  filterExchange,
  setFilterExchange,
  filterInstrument,
  setFilterInstrument,
  loading,
  switchTab,
  handleConvertPosition,
  openTradeModal,
  formatINR
}) => (
  <div className="admin-card p-4 sm:p-5 space-y-4">
    <div className="flex flex-col gap-3 pb-3 border-b border-slate-100">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-navy-950">
            {activeTab === 'open-position'
              ? `Open Positions (${filteredTrades.length})`
              : activeTab === 'holding-position'
              ? `Holding Positions (${filteredTrades.length})`
              : `Closed Trade History (${filteredTrades.length})`}
          </h2>
          <p className="text-xs text-slate-500">
            {activeTab === 'holding-position'
              ? 'Carry-forward & delivery holdings across clients with live MTM value'
              : activeTab === 'open-position'
              ? 'Active intraday, F&O (NFO), and MCX Options/Futures open positions'
              : 'Completed & squared-off client trades with settled Realized P&L'}
          </p>
        </div>
        <div className="relative w-full sm:w-60">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search trade ref, symbol, client..."
            className="admin-input w-full pl-8 pr-3 py-1.5 text-xs"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
        <select
          value={filterClientId}
          onChange={(e) => setFilterClientId(e.target.value)}
          className="admin-input col-span-2 w-full sm:w-auto px-3 py-1.5 text-xs font-semibold text-slate-700"
        >
          <option value="">All Clients</option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.client_code} · {c.full_name}
            </option>
          ))}
        </select>
        <select
          value={filterExchange}
          onChange={(e) => setFilterExchange(e.target.value)}
          className="admin-input w-full sm:w-auto px-2 sm:px-3 py-2 sm:py-1.5 text-[11px] sm:text-xs font-semibold text-slate-700 min-w-0"
        >
          <option value="ALL">All Exchanges</option>
          <option value="MCX">MCX</option>
          <option value="NFO">NFO (F&amp;O)</option>
          <option value="NSE">NSE</option>
          <option value="BSE">BSE</option>
        </select>
        <select
          value={filterInstrument}
          onChange={(e) => setFilterInstrument(e.target.value)}
          className="admin-input w-full sm:w-auto px-2 sm:px-3 py-2 sm:py-1.5 text-[11px] sm:text-xs font-semibold text-slate-700 min-w-0"
        >
          <option value="ALL">All Instruments</option>
          <option value="OPTIONS">Options (CE/PE)</option>
          <option value="FUTURES">Futures</option>
          <option value="EQUITY">Equity</option>
        </select>
      </div>
    </div>

    {loading ? (
      <div className="py-12 text-center text-slate-400 text-xs">Loading positions...</div>
    ) : filteredTrades.length === 0 ? (
      <div className="py-12 text-center text-slate-400 text-xs space-y-2.5">
        <p>No records in this view.</p>
        <button
          type="button"
          onClick={() => switchTab('new-order')}
          className="px-4 py-2 rounded-lg bg-navy-950 text-white font-semibold text-xs"
        >
          + Place New Order
        </button>
      </div>
    ) : (
      <>
        {/* Mobile Card View (< md) */}
        <div className="md:hidden space-y-2.5">
          {filteredTrades.map((t) => (
            <div key={`mob-tr-${t.id}`} className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-bold text-xs text-navy-950">{t.symbol}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                        t.side === 'BUY'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border-rose-200'
                      }`}
                    >
                      {t.side}
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                      {t.exchange} · {t.instrument_type}
                    </span>
                    {Number(t.leverage || 1) > 1 && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                        {t.leverage}x
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                    {t.client_name} · <span className="text-finblue-600 font-semibold">{t.client_code}</span>
                  </p>
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <p className={`text-xs font-extrabold ${t.display_pnl >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {formatINR(t.display_pnl, true)}
                  </p>
                  <p className="text-[10px] text-slate-400">{t.status === 'CLOSED' ? 'Realized' : 'MTM'}</p>
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-600 pt-2 border-t border-slate-100 tabular-nums">
                <span>
                  Qty: <strong className="text-navy-950">{t.quantity}</strong> · Entry: <strong className="text-navy-950">{formatINR(t.entry_price)}</strong>
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                    t.status === 'OPEN'
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }`}
                >
                  {t.status === 'OPEN'
                    ? t.position_type === 'HOLDING'
                      ? 'HOLDING'
                      : 'OPEN POS'
                    : 'CLOSED'}
                </span>
              </div>

              {t.status === 'OPEN' && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleConvertPosition(t, t.position_type === 'HOLDING' ? 'POSITION' : 'HOLDING')}
                    className="px-2.5 py-2 rounded-lg bg-blue-50 hover:bg-blue-100 text-finblue-700 border border-blue-200 text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors"
                  >
                    <ArrowRightLeft className="w-3 h-3" />
                    {t.position_type === 'HOLDING' ? 'To Open' : 'To Holding'}
                  </button>
                  <button
                    type="button"
                    onClick={() => openTradeModal(t, 'CLOSE')}
                    className="px-2.5 py-2 rounded-lg bg-navy-950 hover:bg-finblue-600 text-white text-[11px] font-semibold transition-colors"
                  >
                    Close
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Desktop Table (< md hidden) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="py-3 px-4">Client</th>
              <th className="py-3 px-4">Contract</th>
              <th className="py-3 px-4">Side &amp; Qty</th>
              <th className="py-3 px-4">Entry / LTP</th>
              <th className="py-3 px-4">P&amp;L</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredTrades.map((t) => (
              <tr key={t.id} className="hover:bg-slate-50/80 transition-colors">
                <td className="py-3 px-4">
                  <span className="font-semibold text-navy-950 block">{t.client_name}</span>
                  <span className="text-[11px] font-medium text-finblue-600 tabular-nums">{t.client_code}</span>
                </td>
                <td className="py-3 px-4">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-semibold text-navy-950">{t.symbol}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                        t.exchange === 'MCX'
                          ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                          : t.exchange === 'NFO'
                          ? 'bg-blue-50 text-finblue-700 border-blue-200'
                          : 'bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      {t.exchange} · {t.instrument_type}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-500 block mt-0.5 tabular-nums">
                    {t.trade_ref}
                    {t.expiry_date ? ` · Exp: ${t.expiry_date}` : ''}
                  </span>
                </td>
                <td className="py-3 px-4 whitespace-nowrap">
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                      t.side === 'BUY'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-rose-50 text-rose-700 border border-rose-200'
                    }`}
                  >
                    {t.side}
                  </span>
                  <span className="block text-[11px] font-semibold text-slate-700 mt-0.5 tabular-nums">
                    {t.quantity} Qty {t.lot_size > 1 ? `(${t.lots}×${t.lot_size})` : ''}
                  </span>
                </td>
                <td className="py-3 px-4 whitespace-nowrap tabular-nums">
                  <div className="font-semibold text-navy-950">{formatINR(t.entry_price)}</div>
                  <div className="text-[11px] text-slate-500">
                    {t.exit_price !== null ? `LTP/Exit: ${formatINR(t.exit_price)}` : 'No LTP yet'}
                  </div>
                  {Number(t.leverage || 1) > 1 && (
                    <div className="text-[10.5px] font-semibold text-indigo-600">
                      {t.leverage}x · Margin {formatINR(t.margin_used)}
                    </div>
                  )}
                </td>
                <td className="py-3 px-4 whitespace-nowrap tabular-nums font-bold">
                  <span className={t.display_pnl >= 0 ? 'text-emerald-600' : 'text-rose-600'}>
                    {formatINR(t.display_pnl, true)}
                  </span>
                  <span className="block text-[10.5px] font-medium text-slate-400">
                    {t.status === 'CLOSED' ? 'Realized' : 'MTM'}
                  </span>
                </td>
                <td className="py-3 px-4">
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold border ${
                      t.status === 'OPEN'
                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    }`}
                  >
                    {t.status === 'OPEN' ? <Clock className="w-3 h-3" /> : <CheckCircle2 className="w-3 h-3" />}
                    {t.status === 'OPEN'
                      ? t.position_type === 'HOLDING'
                        ? 'HOLDING'
                        : 'OPEN POS'
                      : 'CLOSED'}
                  </span>
                </td>
                <td className="py-3 px-4 text-right whitespace-nowrap">
                  {t.status === 'OPEN' ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          handleConvertPosition(t, t.position_type === 'HOLDING' ? 'POSITION' : 'HOLDING')
                        }
                        className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-finblue-700 border border-blue-200 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
                        title={t.position_type === 'HOLDING' ? 'Move to Open Position' : 'Convert to Holding'}
                      >
                        <ArrowRightLeft className="w-3 h-3" />
                        {t.position_type === 'HOLDING' ? 'To Open' : 'To Holding'}
                      </button>
                      <button
                        type="button"
                        onClick={() => openTradeModal(t, 'CLOSE')}
                        className="px-2.5 py-1 rounded-lg bg-navy-950 hover:bg-finblue-600 text-white text-[11px] font-semibold transition-colors"
                      >
                        Close
                      </button>
                    </div>
                  ) : (
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      {t.closed_at ? new Date(t.closed_at).toLocaleDateString('en-IN') : 'Settled'}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      </>
    )}
  </div>
);
