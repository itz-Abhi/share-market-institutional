import React from 'react';
import { X } from 'lucide-react';

export const AdminTradeActionModal = ({
  modalTrade,
  modalMode,
  modalPrice,
  setModalPrice,
  modalCharges,
  setModalCharges,
  modalNote,
  setModalNote,
  modalPreviewPnl,
  modalSubmitting,
  onClose,
  onSubmit,
  formatINR
}) => {
  if (!modalTrade) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-blue-50 text-finblue-700 border border-blue-200 text-[10.5px] font-semibold uppercase">
              {modalMode === 'CLOSE' ? 'Close & Settle Position' : 'Update Current LTP'}
            </span>
            <h3 className="text-lg font-semibold text-navy-950 mt-2">
              {modalTrade.symbol} ({modalTrade.exchange})
            </h3>
            <p className="text-xs text-slate-500 tabular-nums">
              {modalTrade.client_name} · {modalTrade.side} {modalTrade.quantity} Qty @ {formatINR(modalTrade.entry_price)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-3">
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">
              {modalMode === 'CLOSE' ? 'Exit Price (₹) *' : 'Current LTP Price (₹) *'}
            </label>
            <input
              type="number"
              min="0.01"
              step="any"
              required
              value={modalPrice}
              onChange={(e) => setModalPrice(e.target.value)}
              className="admin-input w-full px-3.5 py-2.5 text-sm font-bold text-navy-950 tabular-nums"
            />
          </div>

          {modalMode === 'CLOSE' && (
            <>
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">Total Brokerage &amp; Charges (₹)</label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={modalCharges}
                  onChange={(e) => setModalCharges(e.target.value)}
                  className="admin-input w-full px-3.5 py-2 text-xs tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">Settlement Note</label>
                <input
                  type="text"
                  value={modalNote}
                  onChange={(e) => setModalNote(e.target.value)}
                  placeholder="Optional closing note..."
                  className="admin-input w-full px-3.5 py-2 text-xs"
                />
              </div>
            </>
          )}

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-600">
              {modalMode === 'CLOSE' ? 'Net Realized P&L' : 'Estimated MTM P&L'}
            </span>
            <span className={`font-bold tabular-nums ${modalPreviewPnl >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
              {formatINR(modalPreviewPnl, true)}
            </span>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={modalSubmitting}
              className="px-4 py-2 rounded-lg bg-navy-950 hover:bg-finblue-600 text-white text-xs font-semibold shadow-sm disabled:opacity-50"
            >
              {modalSubmitting
                ? 'Saving...'
                : modalMode === 'CLOSE'
                ? 'Close & Settle P&L'
                : 'Save LTP'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
