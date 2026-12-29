import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { TrendingUp, Plus, Edit2, Trash2, X, Search, RefreshCw, ChevronLeft, ChevronRight } from 'lucide-react';

export const AdminStocksPage = () => {
  const [stocks, setStocks] = useState([]);
  const [totalStocksCount, setTotalStocksCount] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [loading, setLoading] = useState(true);
  const [syncingNse, setSyncingNse] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingStock, setEditingStock] = useState(null);
  const [search, setSearch] = useState('');

  const [formData, setFormData] = useState({
    symbol: '',
    name: '',
    category: 'Large Cap',
    sector: 'Information Technology',
    current_price: '',
    previous_close: '',
    day_high: '',
    day_low: '',
    year_high: '',
    year_low: '',
    market_cap: '1,00,000 Cr',
    pe_ratio: '25.0',
    description: '',
  });

  const { addToast } = useToast();

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchStocks(search, page, pageSize);
    }, 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, page, pageSize]);

  const fetchStocks = async (query = search, targetPage = page, targetLimit = pageSize) => {
    try {
      setLoading(true);
      const q = query.trim() ? `&search=${encodeURIComponent(query.trim())}` : '';
      const res = await api.get(`/stocks?page=${targetPage}&limit=${targetLimit}${q}`);
      if (res.success && res.data?.stocks) {
        setStocks(res.data.stocks);
        setTotalStocksCount(res.data.total ?? res.data.stocks.length);
      }
    } catch (err) {
      addToast(err.message || 'Error fetching stocks', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSyncNse = async () => {
    try {
      setSyncingNse(true);
      const res = await api.post('/admin/stocks/sync-nse');
      if (res?.success) {
        addToast(res.message || 'NSE Master Sync complete', 'success');
        setPage(1);
        await fetchStocks(search, 1, pageSize);
      }
    } catch (err) {
      addToast(err.message || 'Failed to sync NSE stocks', 'error');
    } finally {
      setSyncingNse(false);
    }
  };

  const handleOpenAdd = () => {
    setEditingStock(null);
    setFormData({
      symbol: '',
      name: '',
      category: 'Large Cap',
      sector: 'Information Technology',
      current_price: '',
      previous_close: '',
      day_high: '',
      day_low: '',
      year_high: '',
      year_low: '',
      market_cap: '1,00,000 Cr',
      pe_ratio: '25.0',
      description: '',
    });
    setModalOpen(true);
  };

  const handleOpenEdit = (stock) => {
    setEditingStock(stock);
    setFormData({
      symbol: stock.symbol,
      name: stock.name,
      category: stock.category,
      sector: stock.sector,
      current_price: stock.current_price,
      previous_close: stock.previous_close,
      day_high: stock.day_high,
      day_low: stock.day_low,
      year_high: stock.year_high,
      year_low: stock.year_low,
      market_cap: stock.market_cap,
      pe_ratio: stock.pe_ratio,
      description: stock.description || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...formData,
        current_price: parseFloat(formData.current_price),
        previous_close: parseFloat(formData.previous_close),
        day_high: parseFloat(formData.day_high),
        day_low: parseFloat(formData.day_low),
        year_high: parseFloat(formData.year_high),
        year_low: parseFloat(formData.year_low),
        pe_ratio: parseFloat(formData.pe_ratio) || 0,
      };

      if (editingStock) {
        await api.put(`/admin/stocks/${editingStock.id}`, payload);
        addToast('Stock updated successfully', 'success');
      } else {
        await api.post('/admin/stocks', payload);
        addToast('Stock created successfully', 'success');
      }
      setModalOpen(false);
      fetchStocks(search, page, pageSize);
    } catch (err) {
      addToast(err.message || 'Error saving stock', 'error');
    }
  };

  const handleDelete = async (id, symbol) => {
    if (!window.confirm(`Are you sure you want to deactivate ${symbol}?`)) return;
    try {
      await api.delete(`/admin/stocks/${id}`);
      addToast(`${symbol} deactivated`, 'info');
      fetchStocks(search, page, pageSize);
    } catch (err) {
      addToast(err.message || 'Error deactivating stock', 'error');
    }
  };

  const filtered = stocks.filter(s =>
    !search.trim() ||
    s.symbol.toLowerCase().includes(search.toLowerCase()) ||
    s.name.toLowerCase().includes(search.toLowerCase())
  );

  const totalPages = Math.max(1, Math.ceil((totalStocksCount || filtered.length) / pageSize));
  const startItem = totalStocksCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const endItem = Math.min(page * pageSize, totalStocksCount || filtered.length);

  const modalInput = 'admin-input w-full p-2.5 text-xs';

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      <div className="admin-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-base sm:text-lg font-semibold text-navy-950 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-finblue-600" />
            Security Directory Management ({totalStocksCount || filtered.length})
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Maintain active equities, benchmark prices, categories, and technical parameters.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-60">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search symbol or company..."
              className="admin-input w-full pl-9 pr-3 py-2 text-xs placeholder:text-slate-400"
            />
          </div>
          <button
            type="button"
            onClick={handleSyncNse}
            disabled={syncingNse}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-navy-950 font-semibold text-xs transition-colors shadow-xs shrink-0 disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingNse ? 'animate-spin' : ''}`} />
            {syncingNse ? 'Syncing NSE...' : 'Sync NSE 2,000+'}
          </button>
          <button
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-navy-950 hover:bg-finblue-600 text-white font-semibold text-xs transition-colors shadow-xs shrink-0"
          >
            <Plus className="w-4 h-4" /> Add Security
          </button>
        </div>
      </div>

      {loading ? (
        <div className="admin-card p-12 text-center text-slate-500 text-sm">Loading security records...</div>
      ) : (
        <div className="admin-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Symbol</th>
                  <th className="py-3 px-4">Company Name</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Sector</th>
                  <th className="py-3 px-4 text-right">Price (₹)</th>
                  <th className="py-3 px-4 text-right">Market Cap</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-semibold text-finblue-700 tabular-nums">{s.symbol}</td>
                    <td className="py-3 px-4 font-semibold text-navy-950">{s.name}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-md text-[10.5px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                        {s.category}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-500">{s.sector}</td>
                    <td className="py-3 px-4 text-right font-bold text-navy-950 tabular-nums">
                      ₹{Number(s.current_price).toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right font-medium text-slate-600 tabular-nums">{s.market_cap}</td>
                    <td className="py-3 px-4 text-center">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold border ${
                          s.is_active
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}
                      >
                        {s.is_active ? 'ACTIVE' : 'INACTIVE'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleOpenEdit(s)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-finblue-600 hover:bg-blue-50"
                          title="Edit"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(s.id, s.symbol)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                          title="Deactivate"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="text-slate-600 font-medium tabular-nums">
              Showing <span className="font-semibold text-navy-950">{startItem}–{endItem}</span> of{' '}
              <span className="font-semibold text-navy-950">{totalStocksCount}</span> securities
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 text-slate-600">
                <span>Rows:</span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                  className="admin-input py-1 px-2 text-xs"
                >
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                  <option value={200}>200</option>
                </select>
              </label>

              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-navy-950 font-semibold disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Prev
                </button>
                <span className="px-2 font-semibold text-navy-950 tabular-nums">
                  Page {page} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-navy-950 font-semibold disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                >
                  Next <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 max-w-xl w-full space-y-4 shadow-2xl my-8">
            <div className="flex justify-between items-center pb-3 border-b border-slate-100">
              <h3 className="font-semibold text-navy-950 text-base">
                {editingStock ? `Edit Security: ${editingStock.symbol}` : 'Add New Security'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-navy-950">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Symbol *</label>
                  <input
                    type="text"
                    required
                    value={formData.symbol}
                    onChange={(e) => setFormData({ ...formData, symbol: e.target.value.toUpperCase() })}
                    placeholder="e.g. RELIANCE"
                    className={`${modalInput} font-semibold`}
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Company Name *</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g. Reliance Industries Ltd."
                    className={modalInput}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Category *</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className={modalInput}
                  >
                    <option value="Large Cap">Large Cap</option>
                    <option value="Mid Cap">Mid Cap</option>
                    <option value="Small Cap">Small Cap</option>
                    <option value="Sectoral">Sectoral</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Sector *</label>
                  <input
                    type="text"
                    required
                    value={formData.sector}
                    onChange={(e) => setFormData({ ...formData, sector: e.target.value })}
                    placeholder="e.g. Energy & Conglomerate"
                    className={modalInput}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Current Price (₹) *</label>
                  <input
                    type="number"
                    step="0.05"
                    required
                    value={formData.current_price}
                    onChange={(e) => setFormData({ ...formData, current_price: e.target.value })}
                    className={`${modalInput} tabular-nums`}
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Previous Close (₹) *</label>
                  <input
                    type="number"
                    step="0.05"
                    required
                    value={formData.previous_close}
                    onChange={(e) => setFormData({ ...formData, previous_close: e.target.value })}
                    className={`${modalInput} tabular-nums`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Day High *</label>
                  <input
                    type="number"
                    step="0.05"
                    required
                    value={formData.day_high}
                    onChange={(e) => setFormData({ ...formData, day_high: e.target.value })}
                    className={`${modalInput} tabular-nums`}
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Day Low *</label>
                  <input
                    type="number"
                    step="0.05"
                    required
                    value={formData.day_low}
                    onChange={(e) => setFormData({ ...formData, day_low: e.target.value })}
                    className={`${modalInput} tabular-nums`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">52-Week High *</label>
                  <input
                    type="number"
                    step="0.05"
                    required
                    value={formData.year_high}
                    onChange={(e) => setFormData({ ...formData, year_high: e.target.value })}
                    className={`${modalInput} tabular-nums`}
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">52-Week Low *</label>
                  <input
                    type="number"
                    step="0.05"
                    required
                    value={formData.year_low}
                    onChange={(e) => setFormData({ ...formData, year_low: e.target.value })}
                    className={`${modalInput} tabular-nums`}
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Company Description</label>
                <textarea
                  rows="2"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Business overview and operations summary..."
                  className={`${modalInput} resize-none`}
                ></textarea>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg text-slate-600 hover:bg-slate-100 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-navy-950 hover:bg-finblue-600 text-white font-semibold shadow-sm transition-colors"
                >
                  {editingStock ? 'Save Changes' : 'Create Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
