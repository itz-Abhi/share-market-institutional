import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  CandlestickChart,
  PlusCircle,
  Activity,
  Briefcase,
  History,
  Search,
  ArrowLeft,
  X,
  Download
} from 'lucide-react';
import { ASSET_CATEGORIES } from '../../data/adminInstrumentCatalog';
import { downloadTradesPdf } from '../../utils/adminDownload';
import { AdminTradesTable } from '../../components/admin/trades/AdminTradesTable';
import { AdminTradeActionModal } from '../../components/admin/trades/AdminTradeActionModal';

const formatINR = (val, signed = false) => {
  const num = Number(val) || 0;
  const abs = Math.abs(Math.round(num * 100) / 100).toLocaleString('en-IN', {
    minimumFractionDigits: num % 1 !== 0 ? 2 : 0,
    maximumFractionDigits: 2
  });
  if (signed && num > 0) return `+₹${abs}`;
  if (num < 0) return `-₹${abs}`;
  return `₹${abs}`;
};

const ORDER_TABS = [
  { id: 'new-order', label: '1. New Order', icon: PlusCircle },
  { id: 'open-position', label: '2. Open Position', icon: Activity },
  { id: 'holding-position', label: '3. Holding Position', icon: Briefcase },
  { id: 'closed', label: 'Closed History', icon: History }
];

export const AdminTradesPage = () => {
  const { user, isBroker } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialClientId = searchParams.get('clientId') || '';
  const activeTab = searchParams.get('tab') || 'new-order';

  const [summary, setSummary] = useState(null);
  const [trades, setTrades] = useState([]);
  const [clients, setClients] = useState([]);
  const [derivatives, setDerivatives] = useState([]);
  const [catalog, setCatalog] = useState({
    defaultExpiry: '',
    indices: [],
    etfs: [],
    mutualFunds: [],
    currency: []
  });
  const [stocks, setStocks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // New Order Form State
  const [selectedClientId, setSelectedClientId] = useState(initialClientId);
  const [activeMarketClient, setActiveMarketClient] = useState(null);
  const [clientListSearch, setClientListSearch] = useState('');
  const [marketSegment, setMarketSegment] = useState('FUTURE_OPTION');
  const [assetCategory, setAssetCategory] = useState('INDICES');
  const [instrumentSearch, setInstrumentSearch] = useState('');
  const [showInstrumentDropdown, setShowInstrumentDropdown] = useState(false);
  const [selectedIndexItem, setSelectedIndexItem] = useState(null);
  const [selectedStockItem, setSelectedStockItem] = useState(null);
  const [stockExchange, setStockExchange] = useState('NSE');
  const [remoteStockResults, setRemoteStockResults] = useState([]);
  const [optionChainData, setOptionChainData] = useState(null);
  const [loadingOptionChain, setLoadingOptionChain] = useState(false);
  const [showOptionChain, setShowOptionChain] = useState(false);
  const [exchange, setExchange] = useState('NFO');
  const [instrumentType, setInstrumentType] = useState('OPTIONS');
  const [positionType, setPositionType] = useState('POSITION');
  const [leverage, setLeverage] = useState(1);
  const [symbol, setSymbol] = useState('');
  const [contractName, setContractName] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [optionType, setOptionType] = useState('CE');
  const [strikePrice, setStrikePrice] = useState('');
  const [side, setSide] = useState('BUY');
  const [orderPriceType, setOrderPriceType] = useState('MARKET');
  const [lots, setLots] = useState('1');
  const [lotSize, setLotSize] = useState('1');
  const [entryPrice, setEntryPrice] = useState('');
  const [exitPrice, setExitPrice] = useState('');
  const [charges, setCharges] = useState('0');
  const [autoCharges, setAutoCharges] = useState(true);
  const [status, setStatus] = useState('OPEN');
  const [adminNote, setAdminNote] = useState('');
  const [showAdvancedOrder, setShowAdvancedOrder] = useState(false);

  // Table Filters
  const [filterClientId, setFilterClientId] = useState(initialClientId);
  const [filterExchange, setFilterExchange] = useState('ALL');
  const [filterInstrument, setFilterInstrument] = useState('ALL');
  const [search, setSearch] = useState('');

  // Close / LTP Modal
  const [modalMode, setModalMode] = useState(null);
  const [modalTrade, setModalTrade] = useState(null);
  const [modalPrice, setModalPrice] = useState('');
  const [modalCharges, setModalCharges] = useState('');
  const [modalNote, setModalNote] = useState('');
  const [modalSubmitting, setModalSubmitting] = useState(false);

  const { addToast } = useToast();

  const switchTab = (tabId) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', tabId);
    setSearchParams(next);
  };

  const fetchTradesData = async () => {
    try {
      setLoading(true);
      const [tradesRes, stocksRes] = await Promise.all([
        api.get('/admin/trades'),
        api.get('/stocks?limit=100').catch(() => null)
      ]);
      if (tradesRes.success && tradesRes.data) {
        setSummary(tradesRes.data.summary);
        setTrades(tradesRes.data.trades || []);
        const clientList = tradesRes.data.clients || [];
        setClients(clientList);
        setDerivatives(tradesRes.data.derivatives || []);
        const nextCatalog = tradesRes.data.catalog || {
          defaultExpiry: '',
          indices: [],
          etfs: [],
          mutualFunds: [],
          currency: []
        };
        setCatalog(nextCatalog);
        if (!selectedIndexItem && nextCatalog.indices?.length > 0 && assetCategory === 'INDICES') {
          applyIndexSelection(nextCatalog.indices[0], null, nextCatalog.defaultExpiry);
        }
        if (initialClientId && clientList.length > 0) {
          const matched = clientList.find((c) => String(c.id) === String(initialClientId));
          if (matched) {
            setSelectedClientId(String(matched.id));
            setActiveMarketClient(matched);
          }
        }
      }
      if (stocksRes?.success && stocksRes.data?.stocks) {
        setStocks(stocksRes.data.stocks);
      }
    } catch (err) {
      addToast(err.message || 'Failed to load Order & Trade desk', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTradesData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (assetCategory !== 'STOCKS' && marketSegment !== 'FUTURE_OPTION') {
      setRemoteStockResults([]);
      return;
    }
    const q = instrumentSearch.trim();
    if (q.length < 2 || q.includes('—')) {
      setRemoteStockResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await api.get(`/stocks/search?q=${encodeURIComponent(q)}`);
        if (res?.success && Array.isArray(res.data?.results)) {
          setRemoteStockResults(res.data.results);
        }
      } catch {
        // ignore transient search errors
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [assetCategory, marketSegment, instrumentSearch]);

  // Auto-fetch live price when admin types a stock symbol directly in Symbol / Contract
  useEffect(() => {
    if (assetCategory !== 'STOCKS' || instrumentType !== 'EQUITY') return undefined;
    const cleanSym = String(symbol || '').trim().toUpperCase();
    if (cleanSym.length < 2 || /\s/.test(cleanSym)) return undefined;
    if (String(selectedStockItem?.symbol || '').trim().toUpperCase() === cleanSym) return undefined;

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await api.get(`/stocks/search?q=${encodeURIComponent(cleanSym)}`);
        const results = res?.data?.results;
        const liveStock = Array.isArray(results)
          ? results.find((r) => String(r.symbol || '').trim().toUpperCase() === cleanSym)
          : null;
        if (!cancelled && res?.success && liveStock?.current_price) {
          setSelectedStockItem(liveStock);
          setContractName(`${liveStock.name || cleanSym} (${stockExchange})`);
          setEntryPrice(String(liveStock.current_price));
        }
      } catch {
        // Ignore transient search errors
      }
    }, 450);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [symbol, assetCategory, instrumentType, stockExchange, selectedStockItem]);

  const loadOptionChain = async (targetSymbol, targetEx = 'NSE', fallbackSpot = 0) => {
    if (!targetSymbol) return;
    try {
      setLoadingOptionChain(true);
      setShowOptionChain(true);
      const cleanSym = String(targetSymbol).trim().toUpperCase().split(' ')[0];
      const res = await api.get(
        `/stocks/option-chain/${encodeURIComponent(cleanSym)}?exchange=${encodeURIComponent(targetEx)}&spot=${encodeURIComponent(fallbackSpot || 0)}`
      );
      if (res?.success && res.data) {
        setOptionChainData(res.data);
        if (res.data.lot_size && instrumentType === 'OPTIONS') {
          setLotSize(String(res.data.lot_size));
        }
      }
    } catch (err) {
      addToast(err.message || 'Unable to load live option chain', 'error');
    } finally {
      setLoadingOptionChain(false);
    }
  };

  const applyOptionChainPick = (row, sideType) => {
    const leg = sideType === 'CE' ? row.ce : row.pe;
    if (!leg) return;
    setInstrumentType('OPTIONS');
    setPositionType('POSITION');
    setExchange(assetCategory === 'STOCKS' ? 'NFO' : optionChainData?.exchange === 'BSE' ? 'BSE' : 'NFO');
    setOptionType(sideType);
    setStrikePrice(String(row.strike_price));
    setSymbol(leg.symbol);
    setContractName(`${optionChainData?.symbol || ''} ${row.strike_price} ${sideType}`);
    setEntryPrice(String(leg.ltp));
    setLotSize(String(optionChainData?.lot_size || lotSize || 1));
    setExpiryDate(optionChainData?.expiry_date || catalog.defaultExpiry || '');
  };

  const categoryItems = useMemo(() => {
    const q = instrumentSearch.trim().toLowerCase();
    const buildStockItems = () => {
      const merged = [...stocks];
      const seen = new Set(merged.map((s) => String(s.symbol || '').toUpperCase()));
      for (const r of remoteStockResults) {
        const sym = String(r.symbol || '').toUpperCase();
        if (sym && !seen.has(sym)) {
          seen.add(sym);
          merged.push(r);
        }
      }
      return merged.map((s) => ({
        symbol: s.symbol,
        name: s.name,
        exchange: s.exchange || 'NSE',
        instrument_type: 'EQUITY',
        lot_size: 1,
        current_price: s.current_price,
        categoryLabel: s.sector || s.category || 'Equity',
        _sourceCategory: 'STOCKS',
      }));
    };

    const buildIndexItems = () =>
      (catalog.indices || []).map((idx) => ({
        ...idx,
        current_price: idx.defaultInstrument === 'OPTIONS' ? idx.default_premium : idx.spot_price,
        categoryLabel: idx.tag,
        _sourceCategory: 'INDICES',
      }));

    let list = [];
    if (marketSegment === 'FUTURE_OPTION') {
      list =
        assetCategory === 'STOCKS'
          ? [...buildStockItems(), ...buildIndexItems()]
          : [...buildIndexItems(), ...buildStockItems()];
    } else if (assetCategory === 'INDICES') {
      list = buildIndexItems();
    } else if (assetCategory === 'STOCKS') {
      list = buildStockItems();
    } else if (assetCategory === 'ETF') {
      list = (catalog.etfs || []).map((e) => ({
        ...e,
        instrument_type: 'EQUITY',
        lot_size: 1,
        categoryLabel: e.tag
      }));
    } else if (assetCategory === 'MUTUAL_FUNDS') {
      list = (catalog.mutualFunds || []).map((m) => ({
        ...m,
        instrument_type: 'EQUITY',
        lot_size: 1,
        categoryLabel: m.tag
      }));
    } else if (assetCategory === 'CURRENCY') {
      list = (catalog.currency || []).map((c) => ({
        ...c,
        categoryLabel: c.tag
      }));
    } else {
      list = derivatives
        .filter((d) => d.exchange === 'MCX')
        .map((d) => ({
          ...d,
          categoryLabel: `${d.exchange} ${d.instrument_type}`
        }));
    }

    if (!q) return list;
    return list.filter(
      (item) =>
        item.symbol?.toLowerCase().includes(q) ||
        item.name?.toLowerCase().includes(q) ||
        item.categoryLabel?.toLowerCase().includes(q)
    );
  }, [assetCategory, marketSegment, instrumentSearch, stocks, remoteStockResults, derivatives, catalog]);

  const applyIndexSelection = (idxItem, modeOverride = null, fallbackExpiry = '') => {
    if (!idxItem) return;
    setSelectedIndexItem(idxItem);
    const mode = modeOverride || idxItem.defaultInstrument || 'OPTIONS';
    const nextEx = mode === 'EQUITY' ? (idxItem.exchange === 'BSE' ? 'BSE' : 'NSE') : 'NFO';
    const resolvedExpiry = idxItem.expiry_date || fallbackExpiry || catalog.defaultExpiry || '';
    setExchange(nextEx);
    setInstrumentType(mode);
    setPositionType(mode === 'EQUITY' ? 'HOLDING' : 'POSITION');
    setShowInstrumentDropdown(false);

    if (mode === 'OPTIONS' && idxItem.default_strike) {
      setLotSize(String(idxItem.lot_size || 1));
      setStrikePrice(String(idxItem.default_strike));
      setOptionType('CE');
      setSymbol(`${idxItem.symbol} ${idxItem.default_strike} CE`);
      setContractName(`${idxItem.name} · ${idxItem.default_strike} CE`);
      setEntryPrice(String(idxItem.default_premium ?? idxItem.spot_price ?? ''));
      setExpiryDate(resolvedExpiry);
    } else if (mode === 'FUTURES') {
      setLotSize(String(idxItem.lot_size || 1));
      setStrikePrice('');
      setSymbol(`${idxItem.symbol} FUT`);
      setContractName(`${idxItem.name} Futures`);
      setEntryPrice(String(idxItem.spot_price || ''));
      setExpiryDate(resolvedExpiry);
    } else {
      setLotSize('1');
      setStrikePrice('');
      setExpiryDate('');
      setSymbol(idxItem.symbol);
      setContractName(idxItem.name);
      setEntryPrice(String(idxItem.spot_price || ''));
    }
  };

  const applyStockMode = (stockItem, nextStockEx = stockExchange, nextMode = 'EQUITY') => {
    if (!stockItem) return;
    setSelectedStockItem(stockItem);
    setStockExchange(nextStockEx);
    setInstrumentType(nextMode);

    const cleanSym = String(stockItem.symbol || '').trim().toUpperCase();
    const matchedDeriv = derivatives.find(
      (d) =>
        String(d.underlying || '').toUpperCase() === cleanSym ||
        String(d.symbol || '').toUpperCase().startsWith(`${cleanSym} `)
    );
    const resolvedExpiry = matchedDeriv?.expiry_date || catalog.defaultExpiry || '';

    if (nextMode === 'OPTIONS') {
      setExchange('NFO');
      setPositionType('POSITION');
      setExpiryDate(resolvedExpiry);
      const spot = Number(stockItem.current_price) || 1000;
      const estStrike = Math.round(spot / 10) * 10;
      if (matchedDeriv?.lot_size) {
        setLotSize(String(matchedDeriv.lot_size));
      }
      setStrikePrice(String(estStrike));
      setOptionType('CE');
      setSymbol(`${stockItem.symbol} ${estStrike} CE`);
      setContractName(`${stockItem.name} · ${estStrike} CE`);
      setEntryPrice(String(Math.max(5, Math.round(spot * 0.02 * 100) / 100)));
      loadOptionChain(stockItem.symbol, nextStockEx, spot);
    } else if (nextMode === 'FUTURES') {
      setShowOptionChain(false);
      setExchange('NFO');
      setPositionType('POSITION');
      setExpiryDate(resolvedExpiry);
      setStrikePrice('');
      const spot = Number(stockItem.current_price) || 1000;
      const lot = matchedDeriv?.lot_size || (spot >= 4000 ? 125 : spot >= 2000 ? 250 : spot >= 1000 ? 500 : 1000);
      setLotSize(String(lot));
      setSymbol(`${stockItem.symbol} FUT`);
      setContractName(`${stockItem.name} Futures (${nextStockEx})`);
      setEntryPrice(String(matchedDeriv?.current_price || spot));
    } else {
      setShowOptionChain(false);
      setExchange(nextStockEx);
      setPositionType('HOLDING');
      setLotSize('1');
      setExpiryDate('');
      setStrikePrice('');
      setSymbol(stockItem.symbol);
      setContractName(`${stockItem.name} (${nextStockEx})`);
      setEntryPrice(String(stockItem.current_price || ''));
      api.get(`/stocks/${encodeURIComponent(cleanSym)}`)
        .then((res) => {
          const live = res?.data?.stock;
          if (res?.success && live?.current_price) {
            setSelectedStockItem(live);
            setEntryPrice(String(live.current_price));
          }
        })
        .catch(() => {});
    }
  };

  const applyCategorySelection = (item) => {
    if (!item) return;
    setShowInstrumentDropdown(false);
    setInstrumentSearch(`${item.symbol} — ${item.name}`);

    const targetCat = item._sourceCategory || assetCategory;

    if (targetCat === 'INDICES') {
      if (assetCategory !== 'INDICES') setAssetCategory('INDICES');
      setSelectedStockItem(null);
      applyIndexSelection(item);
      return;
    }

    if (targetCat === 'STOCKS') {
      if (assetCategory !== 'STOCKS') setAssetCategory('STOCKS');
      setSelectedIndexItem(null);
      const ex = item.exchange === 'BSE' ? 'BSE' : 'NSE';
      applyStockMode(item, ex, marketSegment === 'FUTURE_OPTION' ? 'OPTIONS' : 'EQUITY');
      return;
    }

    if (assetCategory === 'MCX' || assetCategory === 'CURRENCY') {
      setSelectedStockItem(null);
      setShowOptionChain(false);
      setExchange(assetCategory === 'MCX' ? 'MCX' : 'NFO');
      setInstrumentType(item.instrument_type || 'FUTURES');
      setPositionType('POSITION');
      applyPresetContract(item);
      return;
    }

    // ETF, Mutual Funds
    setSelectedStockItem(null);
    setShowOptionChain(false);
    setExchange(item.exchange === 'BSE' ? 'BSE' : 'NSE');
    setInstrumentType('EQUITY');
    setPositionType('HOLDING');
    setLotSize('1');
    setExpiryDate('');
    setStrikePrice('');
    setSymbol(item.symbol || '');
    setContractName(item.name || item.symbol || '');
    setEntryPrice(String(item.current_price || ''));
  };

  const switchAssetCategory = (catKey) => {
    setAssetCategory(catKey);
    setInstrumentSearch('');
    setShowInstrumentDropdown(false);
    setShowOptionChain(false);
    setOptionChainData(null);

    if (catKey === 'INDICES') {
      setSelectedStockItem(null);
      if (catalog.indices?.[0]) {
        applyIndexSelection(catalog.indices[0]);
      }
    } else if (catKey === 'STOCKS') {
      setSelectedIndexItem(null);
      if (stocks[0]) {
        applyStockMode(stocks[0], 'NSE', 'EQUITY');
      } else {
        setSelectedStockItem(null);
        setExchange('NSE');
        setInstrumentType('EQUITY');
        setPositionType('HOLDING');
        setLotSize('1');
        setExpiryDate('');
        setStrikePrice('');
        setSymbol('');
        setContractName('');
        setEntryPrice('');
      }
    } else if (catKey === 'ETF') {
      setSelectedIndexItem(null);
      setSelectedStockItem(null);
      const first = catalog.etfs?.[0];
      setExchange('NSE');
      setInstrumentType('EQUITY');
      setPositionType('HOLDING');
      setLotSize('1');
      setExpiryDate('');
      setStrikePrice('');
      setSymbol(first?.symbol || '');
      setContractName(first?.name || '');
      setEntryPrice(first?.current_price != null ? String(first.current_price) : '');
    } else if (catKey === 'MUTUAL_FUNDS') {
      setSelectedIndexItem(null);
      setSelectedStockItem(null);
      const first = catalog.mutualFunds?.[0];
      setExchange('NSE');
      setInstrumentType('EQUITY');
      setPositionType('HOLDING');
      setLotSize('1');
      setExpiryDate('');
      setStrikePrice('');
      setSymbol(first?.symbol || '');
      setContractName(first?.name || '');
      setEntryPrice(first?.current_price != null ? String(first.current_price) : '');
    } else if (catKey === 'CURRENCY') {
      setSelectedIndexItem(null);
      setSelectedStockItem(null);
      const firstCurr = catalog.currency?.[0];
      setExchange('NFO');
      setInstrumentType(firstCurr?.instrument_type || 'FUTURES');
      setPositionType('POSITION');
      if (firstCurr) applyPresetContract(firstCurr);
    } else if (catKey === 'MCX') {
      setSelectedIndexItem(null);
      setSelectedStockItem(null);
      setExchange('MCX');
      setInstrumentType('OPTIONS');
      setPositionType('POSITION');
      const mcxFirst = derivatives.find((d) => d.exchange === 'MCX');
      if (mcxFirst) applyPresetContract(mcxFirst);
    }
  };

  const switchMarketSegment = (segKey) => {
    setMarketSegment(segKey);
    if (segKey === 'EQUITY_CASH') {
      switchAssetCategory('STOCKS');
    } else if (segKey === 'FUTURE_OPTION') {
      switchAssetCategory('INDICES');
    } else if (segKey === 'CURRENCY') {
      switchAssetCategory('CURRENCY');
    } else if (segKey === 'COMMODITY') {
      switchAssetCategory('MCX');
    }
  };

  const openClientMarketDesk = (client) => {
    setSelectedClientId(String(client.id));
    setActiveMarketClient(client);
    switchMarketSegment('EQUITY_CASH');
  };

  const filteredClientList = useMemo(() => {
    const q = clientListSearch.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.full_name?.toLowerCase().includes(q) ||
        c.client_code?.toLowerCase().includes(q) ||
        c.mobile_number?.toLowerCase().includes(q) ||
        c.broker_id?.toLowerCase().includes(q)
    );
  }, [clients, clientListSearch]);

  const applyPresetContract = (contract) => {
    if (!contract) return;
    setSymbol(contract.symbol || '');
    setContractName(contract.name || '');
    setLotSize(String(contract.lot_size || 1));
    setExpiryDate(contract.expiry_date || '');
    setStrikePrice(contract.strike_price ? String(contract.strike_price) : '');
    if (contract.option_type) setOptionType(contract.option_type);
    setEntryPrice(String(contract.current_price || ''));
  };

  const applySegmentDefaults = (nextEx, nextInst) => {
    setExchange(nextEx);
    setInstrumentType(nextInst);
    if (nextEx === 'NSE' || nextEx === 'BSE') {
      setInstrumentType('EQUITY');
      setPositionType('HOLDING');
      setLotSize('1');
      setExpiryDate('');
      setStrikePrice('');
    } else {
      setPositionType('POSITION');
      const match = derivatives.find((d) => d.exchange === nextEx && d.instrument_type === nextInst);
      if (match) applyPresetContract(match);
    }
  };

  const totalQty = Math.max(1, parseInt(lots, 10) || 1) * Math.max(1, parseInt(lotSize, 10) || 1);
  const estValue = totalQty * (Number(entryPrice) || 0);

  useEffect(() => {
    if (!autoCharges) return;
    if (!estValue || estValue <= 0) {
      setCharges('0');
      return;
    }
    // Flat ₹10 brokerage per order (neither more nor less)
    setCharges('10');
  }, [autoCharges, estValue, instrumentType, positionType]);

  const estClosedPnl = useMemo(() => {
    if (status !== 'CLOSED' || !exitPrice || !entryPrice) return null;
    const entry = Number(entryPrice) || 0;
    const exit = Number(exitPrice) || 0;
    const fee = Number(charges || 0);
    const gross = side === 'SELL' ? (entry - exit) * totalQty : (exit - entry) * totalQty;
    return Math.round((gross - fee) * 100) / 100;
  }, [status, exitPrice, entryPrice, charges, side, totalQty]);

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    if (!selectedClientId) {
      addToast('Please select a client account.', 'warning');
      return;
    }
    if (!symbol.trim()) {
      addToast('Please enter or select a symbol / contract.', 'warning');
      return;
    }
    if (instrumentType === 'OPTIONS' && (!strikePrice || Number(strikePrice) <= 0)) {
      addToast('Please enter a valid Strike Price for Options.', 'warning');
      return;
    }
    if (status === 'CLOSED' && (!exitPrice || Number(exitPrice) <= 0)) {
      addToast('Exit Price is required when placing a Closed trade.', 'warning');
      return;
    }

    const effectiveLeverage = positionType === 'HOLDING' ? 1 : leverage;
    const requiredMargin = Math.round((estValue / effectiveLeverage) * 100) / 100;

    if (status === 'OPEN' && activeMarketClient) {
      const avail = Number(activeMarketClient.wallet_available ?? activeMarketClient.available_balance ?? 0);
      if (requiredMargin > avail + 0.01) {
        addToast(
          `Insufficient client wallet balance (${formatINR(avail)} available, ${formatINR(requiredMargin)} required margin at ${effectiveLeverage}x).`,
          'error'
        );
        return;
      }
    }

    try {
      setSubmitting(true);
      const res = await api.post('/admin/trades', {
        user_id: Number(selectedClientId),
        exchange,
        instrument_type: instrumentType,
        position_type: positionType,
        order_type: orderPriceType,
        leverage: effectiveLeverage,
        symbol: symbol.trim().toUpperCase(),
        contract_name: contractName.trim() || symbol.trim().toUpperCase(),
        expiry_date: instrumentType === 'EQUITY' ? '' : expiryDate.trim(),
        strike_price: instrumentType === 'OPTIONS' ? Number(strikePrice) : null,
        option_type: instrumentType === 'OPTIONS' ? optionType : null,
        side,
        lots: Math.max(1, parseInt(lots, 10) || 1),
        lot_size: Math.max(1, parseInt(lotSize, 10) || 1),
        entry_price: Number(entryPrice),
        exit_price: exitPrice ? Number(exitPrice) : null,
        charges: Number(charges || 0),
        status,
        admin_note: adminNote.trim()
      });
      if (res.success) {
        addToast(res.message || 'Order placed for client', 'success');
        setAdminNote('');
        if (status === 'CLOSED') setExitPrice('');
        await fetchTradesData();
        switchTab(
          status === 'CLOSED'
            ? 'closed'
            : positionType === 'HOLDING'
            ? 'holding-position'
            : 'open-position'
        );
      }
    } catch (err) {
      addToast(err.message || 'Failed to place order', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConvertPosition = async (trade, nextType) => {
    try {
      const res = await api.patch(`/admin/trades/${trade.id}/convert`, { position_type: nextType });
      addToast(res.message || 'Position updated', 'success');
      await fetchTradesData();
    } catch (err) {
      addToast(err.message || 'Failed to move position', 'error');
    }
  };

  const openTradeModal = (trade, mode) => {
    setModalTrade(trade);
    setModalMode(mode);
    setModalPrice(String(trade.exit_price || trade.entry_price || ''));
    setModalCharges(mode === 'CLOSE' ? '10' : String(trade.charges || 0));
    setModalNote('');
  };

  const handleModalSubmit = async (e) => {
    e.preventDefault();
    if (!modalTrade) return;
    const priceNum = Number(modalPrice);
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      addToast('Please enter a valid price greater than 0.', 'warning');
      return;
    }

    try {
      setModalSubmitting(true);
      if (modalMode === 'CLOSE') {
        const res = await api.patch(`/admin/trades/${modalTrade.id}/close`, {
          exit_price: priceNum,
          charges: Number(modalCharges || 0),
          admin_note: modalNote.trim()
        });
        addToast(res.message || 'Position closed & P&L settled', 'success');
      } else {
        const res = await api.patch(`/admin/trades/${modalTrade.id}/ltp`, {
          exit_price: priceNum
        });
        addToast(res.message || 'Live LTP updated', 'success');
      }
      setModalTrade(null);
      setModalMode(null);
      await fetchTradesData();
    } catch (err) {
      addToast(err.message || 'Failed to update trade', 'error');
    } finally {
      setModalSubmitting(false);
    }
  };

  const modalPreviewPnl = useMemo(() => {
    if (!modalTrade || !modalPrice) return 0;
    const exit = Number(modalPrice) || 0;
    const entry = Number(modalTrade.entry_price) || 0;
    const qty = Number(modalTrade.quantity) || 0;
    const fee = modalMode === 'CLOSE' ? Number(modalCharges || 0) : Number(modalTrade.charges || 0);
    const gross = modalTrade.side === 'SELL' ? (entry - exit) * qty : (exit - entry) * qty;
    return Math.round((gross - fee) * 100) / 100;
  }, [modalTrade, modalPrice, modalCharges, modalMode]);

  const filteredTrades = useMemo(() => {
    const q = search.trim().toLowerCase();
    return trades.filter((t) => {
      if (activeTab === 'open-position' && !(t.status === 'OPEN' && t.position_type !== 'HOLDING')) return false;
      if (activeTab === 'holding-position' && !(t.status === 'OPEN' && t.position_type === 'HOLDING')) return false;
      if (activeTab === 'closed' && t.status !== 'CLOSED') return false;
      if (filterClientId && String(t.user_id) !== String(filterClientId)) return false;
      if (filterExchange !== 'ALL' && t.exchange !== filterExchange) return false;
      if (filterInstrument !== 'ALL' && t.instrument_type !== filterInstrument) return false;
      if (!q) return true;
      return (
        t.trade_ref.toLowerCase().includes(q) ||
        t.symbol.toLowerCase().includes(q) ||
        t.contract_name.toLowerCase().includes(q) ||
        t.client_name.toLowerCase().includes(q) ||
        t.client_code.toLowerCase().includes(q)
      );
    });
  }, [trades, activeTab, filterClientId, filterExchange, filterInstrument, search]);

  const tabCount = (tabId) => {
    if (tabId === 'open-position') return summary?.open_positions_count ?? 0;
    if (tabId === 'holding-position') return summary?.holding_positions_count ?? 0;
    if (tabId === 'closed') return summary?.closed_trades ?? 0;
    return null;
  };

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      {/* Broker Compact Mobile Summary Strip (2x3 in one clean white card) */}
      {isBroker && (
        <div className="md:hidden bg-white rounded-2xl border border-slate-200/90 shadow-2xs divide-y divide-slate-100 overflow-hidden">
          <div className="grid grid-cols-3 divide-x divide-slate-100 text-center">
            <div className="py-2.5 px-2">
              <p className="text-[10px] font-semibold uppercase text-slate-400">Orders</p>
              <p className="text-base font-extrabold text-navy-950 tabular-nums mt-0.5">{summary?.total_trades || 0}</p>
            </div>
            <button
              type="button"
              onClick={() => switchTab('open-position')}
              className="py-2.5 px-2 active:bg-slate-50"
            >
              <p className="text-[10px] font-semibold uppercase text-amber-700">Open</p>
              <p className="text-base font-extrabold text-amber-600 tabular-nums mt-0.5">{summary?.open_positions_count || 0}</p>
            </button>
            <button
              type="button"
              onClick={() => switchTab('holding-position')}
              className="py-2.5 px-2 active:bg-slate-50"
            >
              <p className="text-[10px] font-semibold uppercase text-finblue-700">Holding</p>
              <p className="text-base font-extrabold text-finblue-600 tabular-nums mt-0.5">{summary?.holding_positions_count || 0}</p>
            </button>
          </div>
          <div className="grid grid-cols-3 divide-x divide-slate-100 text-center">
            <div className="py-2.5 px-2">
              <p className="text-[10px] font-semibold uppercase text-indigo-700">MCX</p>
              <p className="text-sm font-extrabold text-indigo-600 tabular-nums mt-0.5">{summary?.mcx_trades || 0}</p>
            </div>
            <div className="py-2.5 px-2">
              <p className="text-[10px] font-semibold uppercase text-slate-500">NFO F&amp;O</p>
              <p className="text-sm font-extrabold text-navy-950 tabular-nums mt-0.5">{summary?.fno_trades || 0}</p>
            </div>
            <div className="py-2.5 px-2">
              <p className="text-[10px] font-semibold uppercase text-emerald-700">Realized P&amp;L</p>
              <p
                className={`text-sm font-extrabold tabular-nums mt-0.5 ${
                  (summary?.total_realized_pnl || 0) >= 0 ? 'text-emerald-600' : 'text-rose-600'
                }`}
              >
                {formatINR(summary?.total_realized_pnl || 0, true)}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* KPI Summary Cards (Desktop for Broker, Always for Admin) */}
      <div className={`${isBroker ? 'hidden md:grid' : 'grid'} grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3`}>
        <div className="admin-card p-3.5">
          <p className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">Total Orders</p>
          <p className="text-xl font-bold text-navy-950 mt-1 tabular-nums">{summary?.total_trades || 0}</p>
        </div>
        <button
          type="button"
          onClick={() => switchTab('open-position')}
          className="text-left admin-card p-3.5 border-amber-200 hover:border-amber-400 transition-all"
        >
          <p className="text-[10.5px] font-semibold uppercase tracking-wider text-amber-700">Open Positions</p>
          <p className="text-xl font-bold text-amber-600 mt-1 tabular-nums">{summary?.open_positions_count || 0}</p>
        </button>
        <button
          type="button"
          onClick={() => switchTab('holding-position')}
          className="text-left admin-card p-3.5 border-blue-200 hover:border-finblue-400 transition-all"
        >
          <p className="text-[10.5px] font-semibold uppercase tracking-wider text-finblue-700">Holding Positions</p>
          <p className="text-xl font-bold text-finblue-600 mt-1 tabular-nums">{summary?.holding_positions_count || 0}</p>
        </button>
        <div className="admin-card p-3.5 border-indigo-200">
          <p className="text-[10.5px] font-semibold uppercase tracking-wider text-indigo-700">MCX Trades</p>
          <p className="text-xl font-bold text-indigo-600 mt-1 tabular-nums">{summary?.mcx_trades || 0}</p>
        </div>
        <div className="admin-card p-3.5">
          <p className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">NFO F&amp;O Trades</p>
          <p className="text-xl font-bold text-navy-950 mt-1 tabular-nums">{summary?.fno_trades || 0}</p>
        </div>
        <div className="admin-card p-3.5 border-emerald-200">
          <p className="text-[10.5px] font-semibold uppercase tracking-wider text-emerald-700">Realized P&amp;L</p>
          <p
            className={`text-xl font-bold mt-1 tabular-nums ${
              (summary?.total_realized_pnl || 0) >= 0 ? 'text-emerald-600' : 'text-rose-600'
            }`}
          >
            {formatINR(summary?.total_realized_pnl || 0, true)}
          </p>
        </div>
      </div>

      {/* Order & Trade Navigation Tabs: 2x2 grid on Broker mobile, wrap on Admin/Desktop */}
      <div className="admin-card p-1.5 sm:p-2 grid grid-cols-2 gap-1.5 md:flex md:flex-wrap md:items-center md:gap-2">
        {ORDER_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          const cnt = tabCount(tab.id);
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => switchTab(tab.id)}
              className={`flex items-center justify-center md:justify-start gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-2 rounded-lg text-[11.5px] sm:text-xs font-semibold whitespace-nowrap transition-all ${
                active
                  ? 'bg-navy-950 text-white shadow-xs'
                  : 'text-slate-600 hover:text-navy-950 hover:bg-slate-100'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${active ? 'text-blue-400' : 'text-finblue-600'}`} />
              <span>{tab.label}</span>
              {cnt !== null && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums ${
                    active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {cnt}
                </span>
              )}
            </button>
          );
        })}

        {isBroker && (
          <button
            type="button"
            onClick={() => {
              const reportTrades = activeTab === 'new-order' ? trades : filteredTrades;
              downloadTradesPdf({
                activeTab,
                trades: reportTrades,
                summary,
                brokerCode: user?.managed_broker_code || ''
              });
              addToast('Trade report PDF downloaded.', 'success');
            }}
            className="col-span-2 md:col-span-1 md:ml-auto flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-finblue-600 hover:bg-finblue-700 text-white text-[11.5px] sm:text-xs font-semibold whitespace-nowrap shadow-xs transition-colors"
          >
            <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span>Download PDF</span>
          </button>
        )}
      </div>

      {activeTab === 'new-order' ? (
        !activeMarketClient ? (
          /* STEP 1: Client List (Name / Client ID / Mobile Number / Broker ID / Market Data Button) */
          <div className="admin-card p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-finblue-600">
                  <CandlestickChart className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-navy-950">New Order — Select Client</h2>
                  <p className="text-xs text-slate-500">
                    Choose a client from the list and click <strong>Market Data</strong> to place an order
                  </p>
                </div>
              </div>

              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={clientListSearch}
                  onChange={(e) => setClientListSearch(e.target.value)}
                  placeholder="Search name, ID, mobile..."
                  className="admin-input w-full pl-9 pr-3 py-2 text-xs"
                />
              </div>
            </div>

            {loading ? (
              <div className="p-8 text-center text-xs text-slate-500">Loading clients...</div>
            ) : filteredClientList.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">No clients found.</div>
            ) : (
              <>
                <div className="md:hidden divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden bg-white">
                  {filteredClientList.map((c) => (
                    <div key={`mob-cli-${c.id}`} className="p-3.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-xs font-bold text-navy-950 truncate">{c.full_name}</p>
                          <span className="px-1.5 py-0.5 rounded bg-blue-50 border border-blue-200 text-finblue-700 text-[10px] font-semibold tabular-nums shrink-0">
                            {c.client_code || `#${c.id}`}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums truncate">
                          {c.mobile_number ? `+91 ${c.mobile_number}` : '—'} · Bal: {formatINR(c.available_balance)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openClientMarketDesk(c)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-navy-950 hover:bg-finblue-600 text-white text-[11px] font-semibold shrink-0 active:scale-95 transition-all"
                      >
                        <CandlestickChart className="w-3.5 h-3.5" />
                        Market Data
                      </button>
                    </div>
                  ))}
                </div>

                <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[10.5px] uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="py-3 px-4 text-left">Name</th>
                      <th className="py-3 px-4 text-left">Client ID</th>
                      <th className="py-3 px-4 text-left">Mobile Number</th>
                      <th className="py-3 px-4 text-left">Broker ID</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredClientList.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4 font-semibold text-navy-950 whitespace-nowrap">
                          {c.full_name}
                          <span className="block text-[10.5px] font-normal text-slate-400">
                            Bal: {formatINR(c.available_balance)}
                          </span>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-md bg-blue-50 border border-blue-200 text-finblue-700 font-semibold tabular-nums">
                            {c.client_code || `#${c.id}`}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-700 tabular-nums whitespace-nowrap">
                          {c.mobile_number ? `+91 ${c.mobile_number}` : '—'}
                        </td>
                        <td className="py-3 px-4 text-slate-700 font-medium tabular-nums whitespace-nowrap">
                          {c.broker_id || 'GrowSmart-BRK'}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openClientMarketDesk(c)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-navy-950 hover:bg-finblue-600 text-white text-xs font-semibold transition-colors"
                          >
                            <CandlestickChart className="w-3.5 h-3.5" />
                            Market Data
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              </>
            )}
          </div>
        ) : (
        /* STEP 2: Client Market Data Desk (Name / ID / Equity & Cash / Future & Option / Currency / Commodity) */
        <div className="admin-card p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setActiveMarketClient(null)}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-navy-950"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Clients
              </button>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-navy-950">{activeMarketClient.full_name}</h2>
                  <span className="px-2 py-0.5 rounded-md bg-blue-50 border border-blue-200 text-finblue-700 text-[11px] font-semibold tabular-nums">
                    {activeMarketClient.client_code || `#${activeMarketClient.id}`}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Mobile: {activeMarketClient.mobile_number ? `+91 ${activeMarketClient.mobile_number}` : '—'} · Broker ID: {activeMarketClient.broker_id || 'GrowSmart-BRK'} · Balance: {formatINR(activeMarketClient.available_balance)}
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-6">
            {/* Primary 4 Market Segments: Equity & Cash | Future & Option | Currency | Commodity */}
            <div className="md:col-span-2 lg:col-span-3 space-y-3 pb-4 border-b border-slate-100">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="block text-xs font-semibold text-slate-700">Market Segment *</label>
                {marketSegment === 'EQUITY_CASH' && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-slate-400 mr-1">Type:</span>
                    {['STOCKS', 'ETF', 'MUTUAL_FUNDS'].map((catKey) => {
                      const label = ASSET_CATEGORIES.find((c) => c.key === catKey)?.label || catKey;
                      return (
                        <button
                          key={catKey}
                          type="button"
                          onClick={() => switchAssetCategory(catKey)}
                          className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-all ${
                            assetCategory === catKey
                              ? 'bg-finblue-600 text-white border-finblue-600'
                              : 'bg-white text-slate-600 border-slate-200 hover:border-finblue-400'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                )}
                {marketSegment === 'FUTURE_OPTION' && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-slate-400 mr-1">Underlying:</span>
                    {['INDICES', 'STOCKS'].map((catKey) => {
                      const label = ASSET_CATEGORIES.find((c) => c.key === catKey)?.label || catKey;
                      return (
                        <button
                          key={catKey}
                          type="button"
                          onClick={() => switchAssetCategory(catKey)}
                          className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-all ${
                            assetCategory === catKey
                              ? 'bg-finblue-600 text-white border-finblue-600'
                              : 'bg-white text-slate-600 border-slate-200 hover:border-finblue-400'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-1.5 rounded-xl bg-slate-100 border border-slate-200/70">
                {[
                  { key: 'EQUITY_CASH', label: 'Equity & Cash' },
                  { key: 'FUTURE_OPTION', label: 'Future & Option' },
                  { key: 'CURRENCY', label: 'Currency' },
                  { key: 'COMMODITY', label: 'Commodity' }
                ].map((seg) => (
                  <button
                    key={seg.key}
                    type="button"
                    onClick={() => switchMarketSegment(seg.key)}
                    className={`py-2.5 px-3 rounded-lg text-xs font-semibold transition-all ${
                      marketSegment === seg.key
                        ? 'bg-navy-950 text-white shadow-xs'
                        : 'text-slate-600 hover:text-navy-950 hover:bg-white/60'
                    }`}
                  >
                    {seg.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Name / Search / Symbol Picker */}
            <div className="md:col-span-2 space-y-1.5 relative">
              <label className="block text-xs font-semibold text-slate-700">
                Name / Search / Symbol ({
                  marketSegment === 'FUTURE_OPTION'
                    ? 'Indices / Stocks'
                    : assetCategory === 'CURRENCY'
                    ? 'Currency'
                    : ASSET_CATEGORIES.find((c) => c.key === assetCategory)?.label
                }) *
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={instrumentSearch}
                  onFocus={() => setShowInstrumentDropdown(true)}
                  onChange={(e) => {
                    setInstrumentSearch(e.target.value);
                    setShowInstrumentDropdown(true);
                  }}
                  placeholder={
                    marketSegment === 'FUTURE_OPTION'
                      ? 'Search Index or Stock (e.g., NIFTY, BANKNIFTY, RELIANCE, TCS)...'
                      : assetCategory === 'INDICES'
                      ? 'Search Index (e.g., NIFTY, BANKNIFTY, FINNIFTY, SENSEX)...'
                      : assetCategory === 'STOCKS'
                      ? 'Search Stock name or symbol (e.g., RELIANCE, TCS)...'
                      : assetCategory === 'ETF'
                      ? 'Search ETF (e.g., NIFTYBEES, GOLDBEES)...'
                      : assetCategory === 'MUTUAL_FUNDS'
                      ? 'Search Mutual Fund (e.g., Parag Parikh, HDFC Mid-Cap)...'
                      : 'Search MCX contract (e.g., GOLDM, CRUDEOIL)...'
                  }
                  className="admin-input w-full pl-9 pr-8 py-2.5 text-xs font-medium text-navy-950"
                />
                {instrumentSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      setInstrumentSearch('');
                      setShowInstrumentDropdown(true);
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Quick Chips for Indices */}
              {assetCategory === 'INDICES' && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {(catalog.indices || []).slice(0, 7).map((idx) => {
                    const active = selectedIndexItem?.symbol === idx.symbol;
                    return (
                      <button
                        key={idx.symbol}
                        type="button"
                        onClick={() => {
                          setInstrumentSearch(`${idx.symbol} — ${idx.name}`);
                          applyIndexSelection(idx);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all ${
                          active
                            ? 'bg-finblue-600 text-white border-finblue-600'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-finblue-400'
                        }`}
                      >
                        {idx.name.replace(' (Bank Nifty)', '').replace(' (FinNifty)', '')}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Searchable Dropdown Results */}
              {showInstrumentDropdown && (
                <div className="absolute z-30 left-0 right-0 mt-1 max-h-60 overflow-y-auto rounded-xl bg-white border border-slate-200 shadow-xl divide-y divide-slate-100">
                  {categoryItems.length === 0 ? (
                    <div className="p-3 text-xs text-slate-500 text-center">No matching instruments found.</div>
                  ) : (
                    categoryItems.slice(0, 25).map((item) => (
                      <button
                        key={`${item.symbol}-${item.name}`}
                        type="button"
                        onClick={() => applyCategorySelection(item)}
                        className="w-full px-3.5 py-2.5 text-left hover:bg-blue-50/70 flex items-center justify-between gap-2 transition-colors"
                      >
                        <div>
                          <div className="text-xs font-semibold text-navy-950">
                            {item.symbol} <span className="font-normal text-slate-500">· {item.name}</span>
                          </div>
                          <div className="text-[10.5px] text-slate-400">
                            {item.categoryLabel} · {item.exchange || 'NSE'}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-xs font-semibold text-emerald-700 tabular-nums">
                            {formatINR(item.current_price)}
                          </div>
                          {item.lot_size > 1 && (
                            <div className="text-[10px] text-slate-400">Lot: {item.lot_size}</div>
                          )}
                        </div>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Position Bucket: Open Position vs Holding Position */}
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">Position Type *</label>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200/70">
                <button
                  type="button"
                  onClick={() => setPositionType('POSITION')}
                  className={`py-2 px-3 rounded-lg text-[11px] font-semibold transition-all ${
                    positionType === 'POSITION' ? 'bg-amber-600 text-white shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Open Position
                </button>
                <button
                  type="button"
                  onClick={() => setPositionType('HOLDING')}
                  className={`py-2 px-3 rounded-lg text-[11px] font-semibold transition-all ${
                    positionType === 'HOLDING' ? 'bg-finblue-600 text-white shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Holding Position
                </button>
              </div>
            </div>

            {/* Index Trading Mode */}
            {assetCategory === 'INDICES' && selectedIndexItem && (
              <div className="space-y-1 md:col-span-2 lg:col-span-3">
                <label className="block text-xs font-semibold text-slate-700">
                  {selectedIndexItem.symbol} Trading Mode *
                </label>
                <div className="flex flex-wrap gap-2">
                  {[
                    { mode: 'OPTIONS', label: 'Option Chain (CE/PE)' },
                    { mode: 'FUTURES', label: 'Futures' },
                    { mode: 'EQUITY', label: 'Spot / Index' }
                  ].map((opt) => (
                    <button
                      key={opt.mode}
                      type="button"
                      onClick={() => {
                        applyIndexSelection(selectedIndexItem, opt.mode);
                        if (opt.mode === 'OPTIONS') {
                          loadOptionChain(selectedIndexItem.symbol, selectedIndexItem.exchange === 'BSE' ? 'BSE' : 'NSE', selectedIndexItem.spot_price);
                        } else {
                          setShowOptionChain(false);
                        }
                      }}
                      className={`py-2 px-3.5 rounded-xl text-xs font-semibold border transition-all ${
                        instrumentType === opt.mode
                          ? 'bg-finblue-50 text-finblue-700 border-finblue-300'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Stocks: NSE / BSE Exchange + Option Chain / Future / Stocks */}
            {assetCategory === 'STOCKS' && selectedStockItem && (
              <div className="md:col-span-2 lg:col-span-3 grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700">
                    Select Exchange for {selectedStockItem.symbol} *
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {['NSE', 'BSE'].map((exOpt) => (
                      <button
                        key={exOpt}
                        type="button"
                        onClick={() => applyStockMode(selectedStockItem, exOpt, instrumentType)}
                        className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all ${
                          stockExchange === exOpt
                            ? 'bg-navy-950 text-white border-navy-950 shadow-xs'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-finblue-400'
                        }`}
                      >
                        {exOpt}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700">
                    {stockExchange} Segment Mode *
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { mode: 'OPTIONS', label: 'Option Chain' },
                      { mode: 'FUTURES', label: 'Future' },
                      { mode: 'EQUITY', label: 'Stocks' }
                    ].map((m) => (
                      <button
                        key={m.mode}
                        type="button"
                        onClick={() => applyStockMode(selectedStockItem, stockExchange, m.mode)}
                        className={`py-2 px-2.5 rounded-xl text-xs font-semibold border transition-all ${
                          instrumentType === m.mode
                            ? 'bg-finblue-600 text-white border-finblue-600 shadow-xs'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-finblue-400'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Live Option Chain Panel */}
            {showOptionChain && (
              <div className="md:col-span-2 lg:col-span-3 rounded-xl border border-slate-200 bg-white overflow-hidden">
                <div className="px-4 py-2.5 bg-navy-950 text-white flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 text-xs">
                    <span className="font-semibold">
                      Live Option Chain — {optionChainData?.symbol || symbol} ({optionChainData?.exchange || stockExchange})
                    </span>
                    {optionChainData && (
                      <>
                        <span className="px-2 py-0.5 rounded bg-white/10 font-semibold tabular-nums">
                          Spot: {formatINR(optionChainData.spot_price)}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10.5px] font-semibold tabular-nums ${
                            optionChainData.day_change_percent >= 0
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-rose-500/20 text-rose-300'
                          }`}
                        >
                          {optionChainData.day_change_percent >= 0 ? '+' : ''}
                          {optionChainData.day_change_percent}%
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                            optionChainData.data_source === 'LIVE'
                              ? 'bg-emerald-500 text-white'
                              : 'bg-amber-500 text-slate-950'
                          }`}
                        >
                          {optionChainData.data_source}
                        </span>
                      </>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        loadOptionChain(
                          optionChainData?.symbol || selectedStockItem?.symbol || selectedIndexItem?.symbol,
                          optionChainData?.exchange || stockExchange,
                          optionChainData?.spot_price || entryPrice
                        )
                      }
                      className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-[11px] font-semibold"
                    >
                      {loadingOptionChain ? 'Refreshing...' : 'Refresh Live'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowOptionChain(false)}
                      className="p-1 rounded hover:bg-white/10 text-slate-300"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {loadingOptionChain && !optionChainData ? (
                  <div className="p-6 text-center text-xs text-slate-500">Fetching live market option chain...</div>
                ) : optionChainData?.chain?.length ? (
                  <div className="overflow-x-auto max-h-64">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-[10.5px] uppercase text-slate-500">
                        <tr>
                          <th className="py-2 px-3 text-left">CALL OI</th>
                          <th className="py-2 px-3 text-right">CALL LTP (Click to Buy/Sell)</th>
                          <th className="py-2 px-3 text-center bg-slate-100">STRIKE</th>
                          <th className="py-2 px-3 text-left">PUT LTP (Click to Buy/Sell)</th>
                          <th className="py-2 px-3 text-right">PUT OI</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {optionChainData.chain.map((row) => {
                          const ceSelected = Number(strikePrice) === row.strike_price && optionType === 'CE';
                          const peSelected = Number(strikePrice) === row.strike_price && optionType === 'PE';
                          return (
                            <tr key={row.strike_price} className={row.is_atm ? 'bg-amber-50/50' : ''}>
                              <td className="py-1.5 px-3 text-slate-500 tabular-nums">
                                {Number(row.ce.oi).toLocaleString('en-IN')}
                              </td>
                              <td className="py-1.5 px-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => applyOptionChainPick(row, 'CE')}
                                  className={`px-2.5 py-1 rounded-lg font-semibold tabular-nums transition-all ${
                                    ceSelected
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                  }`}
                                >
                                  ₹{row.ce.ltp} <span className="text-[10px] opacity-80">CE</span>
                                </button>
                              </td>
                              <td className="py-1.5 px-3 text-center font-bold text-navy-950 bg-slate-50 tabular-nums">
                                {row.strike_price}
                                {row.is_atm && (
                                  <span className="ml-1 text-[9px] px-1 py-0.5 rounded bg-amber-200 text-amber-900">ATM</span>
                                )}
                              </td>
                              <td className="py-1.5 px-3 text-left">
                                <button
                                  type="button"
                                  onClick={() => applyOptionChainPick(row, 'PE')}
                                  className={`px-2.5 py-1 rounded-lg font-semibold tabular-nums transition-all ${
                                    peSelected
                                      ? 'bg-rose-600 text-white'
                                      : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                                  }`}
                                >
                                  ₹{row.pe.ltp} <span className="text-[10px] opacity-80">PE</span>
                                </button>
                              </td>
                              <td className="py-1.5 px-3 text-right text-slate-500 tabular-nums">
                                {Number(row.pe.oi).toLocaleString('en-IN')}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : null}
              </div>
            )}

            {assetCategory === 'MCX' && (
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">MCX Contract Type *</label>
                <div className="grid grid-cols-2 gap-2">
                  {['OPTIONS', 'FUTURES'].map((inst) => (
                    <button
                      key={inst}
                      type="button"
                      onClick={() => applySegmentDefaults('MCX', inst)}
                      className={`py-2.5 px-3 rounded-xl text-xs font-semibold border transition-all ${
                        instrumentType === inst
                          ? 'bg-finblue-50 text-finblue-700 border-finblue-300'
                          : 'bg-slate-50 text-slate-600 border-slate-200'
                      }`}
                    >
                      MCX {inst === 'OPTIONS' ? 'Options (CE/PE)' : 'Futures'}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Symbol & Side */}
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">
                Symbol / Contract ({exchange}) *
              </label>
              <input
                type="text"
                required
                maxLength={60}
                value={symbol}
                onChange={(e) => setSymbol(e.target.value.toUpperCase())}
                placeholder={exchange === 'MCX' ? 'GOLDM 78000 CE' : exchange === 'NFO' ? 'NIFTY 24300 CE' : 'RELIANCE'}
                className="admin-input w-full px-3.5 py-2.5 text-xs font-semibold text-navy-950"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">Order Side *</label>
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 border border-slate-200/70">
                <button
                  type="button"
                  onClick={() => setSide('BUY')}
                  className={`py-2 rounded-lg text-xs font-semibold ${
                    side === 'BUY' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600'
                  }`}
                >
                  BUY
                </button>
                <button
                  type="button"
                  onClick={() => setSide('SELL')}
                  className={`py-2 rounded-lg text-xs font-semibold ${
                    side === 'SELL' ? 'bg-rose-600 text-white shadow-xs' : 'text-slate-600'
                  }`}
                >
                  SELL
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">Order Product (Delivery / Intraday) *</label>
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 border border-slate-200/70">
                <button
                  type="button"
                  onClick={() => setPositionType('HOLDING')}
                  className={`py-2 rounded-lg text-xs font-semibold transition-all ${
                    positionType === 'HOLDING' ? 'bg-finblue-600 text-white shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Delivery
                </button>
                <button
                  type="button"
                  onClick={() => setPositionType('POSITION')}
                  className={`py-2 rounded-lg text-xs font-semibold transition-all ${
                    positionType === 'POSITION' ? 'bg-amber-600 text-white shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Intraday
                </button>
              </div>
            </div>

            {instrumentType !== 'EQUITY' && (
              <>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Expiry Date</label>
                  <input
                    type="date"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    className="admin-input w-full px-3.5 py-2.5 text-xs"
                  />
                </div>
                {instrumentType === 'OPTIONS' && (
                  <>
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-slate-700">Strike Price *</label>
                      <input
                        type="number"
                        step="any"
                        required
                        value={strikePrice}
                        onChange={(e) => setStrikePrice(e.target.value)}
                        placeholder="78000"
                        className="admin-input w-full px-3.5 py-2.5 text-xs font-semibold tabular-nums"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-slate-700">Option Type (CE / PE) *</label>
                      <select
                        value={optionType}
                        onChange={(e) => setOptionType(e.target.value)}
                        className="admin-input w-full px-3.5 py-2.5 text-xs font-semibold"
                      >
                        <option value="CE">CE (Call)</option>
                        <option value="PE">PE (Put)</option>
                      </select>
                    </div>
                  </>
                )}
              </>
            )}

            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-semibold text-slate-700">No. of Lots *</label>
                <div className="flex items-center gap-1">
                  {[1, 2, 5, 10].map((lp) => (
                    <button
                      key={lp}
                      type="button"
                      onClick={() => setLots(String(lp))}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold border transition-colors ${
                        Number(lots) === lp
                          ? 'bg-navy-950 text-white border-navy-950'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      {lp}
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="number"
                min="1"
                required
                value={lots}
                onChange={(e) => setLots(e.target.value)}
                className="admin-input w-full px-3.5 py-2.5 text-xs font-semibold text-navy-950 tabular-nums"
              />
            </div>

            {instrumentType !== 'EQUITY' && (
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">Lot Size</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={lotSize}
                  onChange={(e) => setLotSize(e.target.value)}
                  className="admin-input w-full px-3.5 py-2.5 text-xs font-semibold text-navy-950 tabular-nums"
                />
              </div>
            )}

            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Margin / Leverage
                </label>
                <span className="text-[10.5px] font-semibold text-finblue-600">
                  {positionType === 'HOLDING' ? '1x (Holding)' : `${leverage}x Buying Power`}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {[1, 2, 5, 10].map((lev) => {
                  const disabled = positionType === 'HOLDING' && lev > 1;
                  const active = (positionType === 'HOLDING' ? 1 : leverage) === lev;
                  return (
                    <button
                      key={lev}
                      type="button"
                      disabled={disabled}
                      onClick={() => setLeverage(lev)}
                      className={`py-2 rounded-lg text-xs font-bold border transition-all ${
                        active
                          ? 'bg-finblue-600 text-white border-finblue-600 shadow-xs'
                          : disabled
                          ? 'bg-slate-100 text-slate-300 border-slate-200 cursor-not-allowed'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-finblue-300'
                      }`}
                    >
                      {lev}x
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-semibold text-slate-700">
                  {orderPriceType === 'LIMIT' ? 'Limit Price (₹) *' : 'Market Price (₹) *'}
                </label>
                <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200/80">
                  <button
                    type="button"
                    onClick={() => {
                      setOrderPriceType('MARKET');
                      if (selectedStockItem?.current_price && instrumentType === 'EQUITY') {
                        setEntryPrice(String(selectedStockItem.current_price));
                      }
                    }}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors ${
                      orderPriceType === 'MARKET'
                        ? 'bg-navy-950 text-white'
                        : 'text-slate-600 hover:text-navy-950'
                    }`}
                  >
                    Market
                  </button>
                  <button
                    type="button"
                    onClick={() => setOrderPriceType('LIMIT')}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors ${
                      orderPriceType === 'LIMIT'
                        ? 'bg-finblue-600 text-white'
                        : 'text-slate-600 hover:text-navy-950'
                    }`}
                  >
                    Limit
                  </button>
                </div>
              </div>
              <input
                type="number"
                min="0.01"
                step="any"
                required
                readOnly={orderPriceType === 'MARKET'}
                value={entryPrice}
                onChange={(e) => setEntryPrice(e.target.value)}
                placeholder="0.00"
                className={`admin-input w-full px-3.5 py-2.5 text-xs font-semibold text-navy-950 tabular-nums ${
                  orderPriceType === 'MARKET' ? 'bg-slate-50 cursor-not-allowed' : ''
                }`}
              />
            </div>

            <div className="md:col-span-2 lg:col-span-3">
              <button
                type="button"
                onClick={() => setShowAdvancedOrder((v) => !v)}
                className="text-xs font-semibold text-finblue-600 hover:text-finblue-700 inline-flex items-center gap-1.5"
              >
                <span>{showAdvancedOrder ? '▾ Hide Advanced Options' : '▸ Advanced Options (Status, LTP, Charges, Note)'}</span>
                {!showAdvancedOrder && (
                  <span className="text-[11px] font-normal text-slate-400">
                    (Default: {status} · Charges ₹{charges || 0})
                  </span>
                )}
              </button>
            </div>

            {showAdvancedOrder && (
              <>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Order Execution Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="admin-input w-full px-3.5 py-2.5 text-xs font-semibold text-slate-800"
                  >
                    <option value="OPEN">OPEN (Active Position / Holding)</option>
                    <option value="CLOSED">CLOSED (Immediate Settlement)</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    {status === 'CLOSED' ? 'Exit Price (₹) *' : 'Current LTP (₹)'}
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="any"
                    required={status === 'CLOSED'}
                    value={exitPrice}
                    onChange={(e) => setExitPrice(e.target.value)}
                    placeholder="Optional"
                    className="admin-input w-full px-3.5 py-2.5 text-xs tabular-nums"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-slate-700">
                      Charges (₹) {autoCharges && <span className="text-[10px] text-emerald-600">(Auto)</span>}
                    </label>
                    {!autoCharges && (
                      <button
                        type="button"
                        onClick={() => setAutoCharges(true)}
                        className="text-[10px] font-semibold text-finblue-600 hover:underline"
                      >
                        Reset Auto
                      </button>
                    )}
                  </div>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={charges}
                    onChange={(e) => {
                      setAutoCharges(false);
                      setCharges(e.target.value);
                    }}
                    className="admin-input w-full px-3.5 py-2.5 text-xs tabular-nums"
                  />
                </div>

                <div className="md:col-span-2 lg:col-span-3 space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Admin Note</label>
                  <input
                    type="text"
                    maxLength={500}
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                    placeholder="Strategy or order execution note..."
                    className="admin-input w-full px-3.5 py-2.5 text-xs"
                  />
                </div>
              </>
            )}

            <div className="md:col-span-2 lg:col-span-3 flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-100">
              {(() => {
                const effectiveLev = positionType === 'HOLDING' ? 1 : leverage;
                const reqMargin = Math.round((estValue / effectiveLev) * 100) / 100;
                const walletAvail = activeMarketClient
                  ? Number(activeMarketClient.wallet_available ?? activeMarketClient.available_balance ?? 0)
                  : 0;
                const remainingAfter = walletAvail - reqMargin;
                return (
                  <div className="px-4 py-2 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-wrap items-center gap-3 sm:gap-4 text-xs">
                    <span className="text-slate-500">
                      Total Qty: <strong className="font-semibold text-navy-950 tabular-nums">{totalQty}</strong>
                    </span>
                    <span className="text-slate-500">
                      Order Value: <strong className="font-semibold text-finblue-700 tabular-nums">{formatINR(estValue)}</strong>
                    </span>
                    <span className="text-slate-500">
                      Req. Margin ({effectiveLev}x): <strong className="font-bold text-emerald-700 tabular-nums">{formatINR(reqMargin)}</strong>
                    </span>
                    {activeMarketClient && (
                      <>
                        <span className="text-slate-500">
                          Wallet Avail: <strong className="font-semibold text-navy-950 tabular-nums">{formatINR(walletAvail)}</strong>
                        </span>
                        <span className="text-slate-500">
                          Remaining:{' '}
                          <strong
                            className={`font-semibold tabular-nums ${
                              remainingAfter < 0 ? 'text-rose-600' : 'text-emerald-700'
                            }`}
                          >
                            {formatINR(remainingAfter)}
                          </strong>
                        </span>
                      </>
                    )}
                    {estClosedPnl !== null && (
                      <span className="text-slate-500">
                        Net P&amp;L:{' '}
                        <strong
                          className={`font-semibold tabular-nums ${
                            estClosedPnl >= 0 ? 'text-emerald-600' : 'text-rose-600'
                          }`}
                        >
                          {formatINR(estClosedPnl, true)}
                        </strong>
                      </span>
                    )}
                  </div>
                );
              })()}

              <button
                type="submit"
                disabled={submitting || clients.length === 0}
                className="w-full sm:w-auto py-2.5 px-6 rounded-xl bg-navy-950 hover:bg-finblue-600 text-white font-semibold text-xs shadow-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
              >
                <PlusCircle className="w-4 h-4" />
                <span>
                  {submitting
                    ? 'Placing Order...'
                    : `Place ${exchange} ${instrumentType} (${positionType === 'HOLDING' ? 'Holding' : 'Open Position'})`}
                </span>
              </button>
            </div>
          </form>
        </div>
        )
      ) : (
        <AdminTradesTable
          activeTab={activeTab}
          filteredTrades={filteredTrades}
          clients={clients}
          search={search}
          setSearch={setSearch}
          filterClientId={filterClientId}
          setFilterClientId={setFilterClientId}
          filterExchange={filterExchange}
          setFilterExchange={setFilterExchange}
          filterInstrument={filterInstrument}
          setFilterInstrument={setFilterInstrument}
          loading={loading}
          switchTab={switchTab}
          handleConvertPosition={handleConvertPosition}
          openTradeModal={openTradeModal}
          formatINR={formatINR}
        />
      )}

      {/* Close Trade / Update LTP Modal */}
      <AdminTradeActionModal
        modalTrade={modalTrade}
        modalMode={modalMode}
        modalPrice={modalPrice}
        setModalPrice={setModalPrice}
        modalCharges={modalCharges}
        setModalCharges={setModalCharges}
        modalNote={modalNote}
        setModalNote={setModalNote}
        modalPreviewPnl={modalPreviewPnl}
        modalSubmitting={modalSubmitting}
        onClose={() => {
          setModalTrade(null);
          setModalMode(null);
        }}
        onSubmit={handleModalSubmit}
        formatINR={formatINR}
      />
    </div>
  );
};
