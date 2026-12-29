import React, { useEffect, useRef, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { createChart, ColorType } from 'lightweight-charts';
import api from '../../services/api';
import {
  BarChart3, LineChart, TrendingUp, TrendingDown, ArrowRight,
  ZoomIn, ZoomOut, RotateCcw, MousePointerClick, Activity
} from 'lucide-react';

/**
 * Deterministic pseudo-random OHLC + Volume generator for smooth, reproducible demo charts.
 */
function buildDeterministicSeries(seedNumber, currentPrice, isUp, days = 90) {
  const data = [];
  let seed = seedNumber * 9301 + 49297;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  let price = currentPrice * (isUp ? 0.87 : 1.07);
  const now = new Date();

  for (let i = days; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    // Skip weekends so daily chart spacing looks clean like NSE trading days
    const dayOfWeek = d.getDay();
    if (dayOfWeek === 0 || dayOfWeek === 6) continue;

    const dateStr = d.toISOString().split('T')[0];
    const drift = isUp ? 0.0014 : -0.0008;
    const wave = Math.sin(i * 0.35 + seedNumber) * 0.008;
    const noise = (rand() - 0.49) * 0.022;
    const pct = drift + wave + noise;

    const open = Math.round(price * 100) / 100;
    const close = Math.round(open * (1 + pct) * 100) / 100;
    const high = Math.round(Math.max(open, close) * (1 + rand() * 0.011) * 100) / 100;
    const low = Math.round(Math.min(open, close) * (1 - rand() * 0.011) * 100) / 100;
    const volume = Math.floor(850000 + rand() * 4800000);

    data.push({
      time: dateStr,
      open,
      high,
      low,
      close,
      volume,
      isUp: close >= open,
    });
    price = close;
  }

  if (data.length > 0) {
    const last = data[data.length - 1];
    last.close = currentPrice;
    last.high = Math.max(last.high, currentPrice);
    last.low = Math.min(last.low, currentPrice);
    last.isUp = last.close >= last.open;
  }

  return data;
}

const DEFAULT_INDICES = [
  { key: 'NIFTY50', symbol: 'NIFTY 50', name: 'NSE Benchmark Index', exchange: 'NSE', type: 'Index', current_price: 25615.25, day_change: -276.80, day_change_percent: -1.07, seed: 11, dataSource: 'DEMO' },
  { key: 'SENSEX', symbol: 'SENSEX', name: 'BSE 30 Benchmark', exchange: 'BSE', type: 'Index', current_price: 83436.29, day_change: -1047.50, day_change_percent: -1.24, seed: 22, dataSource: 'DEMO' },
  { key: 'BANKNIFTY', symbol: 'BANK NIFTY', name: 'NSE Banking Index', exchange: 'NSE', type: 'Index', current_price: 63502.00, day_change: -667.40, day_change_percent: -1.04, seed: 33, dataSource: 'DEMO' },
  { key: 'NIFTYIT', symbol: 'NIFTY IT', name: 'NSE Information Tech', exchange: 'NSE', type: 'Index', current_price: 32371.55, day_change: -922.10, day_change_percent: -2.77, seed: 44, dataSource: 'DEMO' },
];

const FALLBACK_EQUITIES = [
  { id: 1, key: 'RELIANCE', symbol: 'RELIANCE', name: 'Reliance Industries Ltd.', exchange: 'NSE', type: 'Equity', current_price: 1347.30, day_change: -21.80, day_change_percent: -1.59, seed: 55, dataSource: 'DEMO' },
  { id: 2, key: 'TCS', symbol: 'TCS', name: 'Tata Consultancy Services Ltd.', exchange: 'NSE', type: 'Equity', current_price: 2520.00, day_change: -105.00, day_change_percent: -4.00, seed: 66, dataSource: 'DEMO' },
  { id: 3, key: 'HDFCBANK', symbol: 'HDFCBANK', name: 'HDFC Bank Ltd.', exchange: 'NSE', type: 'Equity', current_price: 853.50, day_change: -14.60, day_change_percent: -1.68, seed: 77, dataSource: 'DEMO' },
  { id: 4, key: 'INFY', symbol: 'INFY', name: 'Infosys Ltd.', exchange: 'NSE', type: 'Equity', current_price: 1147.60, day_change: -27.40, day_change_percent: -2.33, seed: 88, dataSource: 'DEMO' },
  { id: 5, key: 'ICICIBANK', symbol: 'ICICIBANK', name: 'ICICI Bank Ltd.', exchange: 'NSE', type: 'Equity', current_price: 1646.40, day_change: 0.40, day_change_percent: 0.02, seed: 105, dataSource: 'DEMO' },
];

const INDEX_NAME_MAP = {
  NIFTY50: 'NSE Benchmark Index',
  SENSEX: 'BSE 30 Benchmark',
  BANKNIFTY: 'NSE Banking Index',
  NIFTYIT: 'NSE Information Tech',
};

export const MarketChartShowcase = ({ demoOnly = false }) => {
  const [indices, setIndices] = useState(DEFAULT_INDICES);
  const [equities, setEquities] = useState(FALLBACK_EQUITIES);
  const [totalStocks, setTotalStocks] = useState(2445);
  const [listFilter, setListFilter] = useState('All'); // 'All' | 'Index' | 'Equity'
  const [selectedKey, setSelectedKey] = useState('NIFTY50');
  const [chartType, setChartType] = useState('candlestick'); // 'candlestick' | 'area'
  const [timeframe, setTimeframe] = useState('3M'); // '1W' | '1M' | '3M' | '6M'
  const [wheelZoomEnabled, setWheelZoomEnabled] = useState(false);
  const [crosshairBar, setCrosshairBar] = useState(null);
  const [liveCandles, setLiveCandles] = useState([]);
  const [hasLiveCandles, setHasLiveCandles] = useState(false);
  const [loadingChart, setLoadingChart] = useState(false);

  const chartContainerRef = useRef(null);
  const chartInstanceRef = useRef(null);

  // Sync both live indices and Top 12 leading NSE stocks from API (skipped in demoOnly mode)
  useEffect(() => {
    if (demoOnly) return undefined;
    const loadInstruments = async () => {
      try {
        const [indicesRes, stocksRes] = await Promise.all([
          api.get('/stocks/indices').catch(() => null),
          api.get('/stocks?sort=market_cap&order=desc').catch(() => null),
        ]);

        if (indicesRes?.success && Array.isArray(indicesRes.data?.indices) && indicesRes.data.indices.length > 0) {
          setIndices(
            indicesRes.data.indices.map((idx, i) => ({
              key: idx.key,
              symbol: idx.name,
              name: INDEX_NAME_MAP[idx.key] || idx.name,
              exchange: idx.exchange || 'NSE',
              type: 'Index',
              current_price: Number(idx.value),
              day_change: Number(idx.change),
              day_change_percent: Number(idx.changePercent),
              seed: (i + 1) * 11,
              dataSource: idx.dataSource || 'DEMO',
            }))
          );
        }

        if (stocksRes?.success && Array.isArray(stocksRes.data?.stocks) && stocksRes.data.stocks.length > 0) {
          if (stocksRes.data.total) {
            setTotalStocks(Number(stocksRes.data.total));
          }
          setEquities(
            stocksRes.data.stocks.slice(0, 12).map((s, idx) => ({
              id: s.id,
              key: s.symbol,
              symbol: s.symbol,
              name: s.name,
              exchange: s.exchange || 'NSE',
              type: 'Equity',
              current_price: Number(s.current_price),
              day_change: Number(s.day_change),
              day_change_percent: Number(s.day_change_percent),
              seed: (s.id || idx + 1) * 17,
              dataSource: s.data_source || 'DEMO',
            }))
          );
        }
      } catch {
        // Keep clean fallback instruments if API momentarily unavailable
      }
    };

    loadInstruments();
    const timer = setInterval(() => {
      if (!document.hidden) loadInstruments();
    }, 15000);
    return () => clearInterval(timer);
  }, [demoOnly]);

  const allInstruments = useMemo(() => [...indices, ...equities], [indices, equities]);

  const filteredInstruments = useMemo(() => {
    if (listFilter === 'All') return allInstruments;
    return allInstruments.filter((item) => item.type === listFilter);
  }, [allInstruments, listFilter]);

  const activeInstrument = useMemo(() => {
    return allInstruments.find((item) => item.key === selectedKey) || indices[0];
  }, [allInstruments, indices, selectedKey]);

  // Fetch real exchange OHLCV candles when active instrument or timeframe changes (skipped in demoOnly mode)
  useEffect(() => {
    if (demoOnly) {
      setLiveCandles([]);
      setHasLiveCandles(false);
      setLoadingChart(false);
      return undefined;
    }
    let active = true;
    const loadCandles = async () => {
      try {
        setLoadingChart(true);
        const res = await api.get(`/stocks/chart/${encodeURIComponent(activeInstrument.key)}?range=${timeframe}`);
        if (!active) return;
        if (res.success && Array.isArray(res.data?.historicalData) && res.data.historicalData.length > 0) {
          setLiveCandles(
            res.data.historicalData.map((d) => ({
              time: d.time,
              open: Number(d.open),
              high: Number(d.high),
              low: Number(d.low),
              close: Number(d.close),
              volume: Number(d.volume) || 0,
              isUp: Number(d.close) >= Number(d.open),
            }))
          );
          setHasLiveCandles(true);
        } else {
          setLiveCandles([]);
          setHasLiveCandles(false);
        }
      } catch {
        if (!active) return;
        setLiveCandles([]);
        setHasLiveCandles(false);
      } finally {
        if (active) setLoadingChart(false);
      }
    };
    loadCandles();
    return () => {
      active = false;
    };
  }, [demoOnly, activeInstrument.key, timeframe]);

  const daysMap = { '1W': 14, '1M': 35, '3M': 95, '6M': 185 };

  const seriesData = useMemo(() => {
    if (hasLiveCandles && liveCandles.length > 0) {
      return liveCandles;
    }
    const days = daysMap[timeframe] || 95;
    return buildDeterministicSeries(
      activeInstrument.seed || 11,
      activeInstrument.current_price,
      activeInstrument.day_change >= 0,
      days
    );
  }, [hasLiveCandles, liveCandles, activeInstrument, timeframe]);

  const latestBar = seriesData[seriesData.length - 1] || null;
  const displayBar = crosshairBar || latestBar;

  // Initialize & update TradingView Lightweight Chart
  useEffect(() => {
    if (!chartContainerRef.current || seriesData.length === 0) return;

    if (chartInstanceRef.current) {
      chartInstanceRef.current.remove();
      chartInstanceRef.current = null;
    }

    const container = chartContainerRef.current;
    const chart = createChart(container, {
      width: container.clientWidth,
      height: 360,
      layout: {
        background: { type: ColorType.Solid, color: '#FFFFFF' },
        textColor: '#64748B',
        fontSize: 11,
        fontFamily: "'Poppins', system-ui, sans-serif",
      },
      grid: {
        vertLines: { color: '#F1F5F9' },
        horzLines: { color: '#F1F5F9' },
      },
      rightPriceScale: {
        borderColor: '#E2E8F0',
        scaleMargins: { top: 0.12, bottom: 0.24 },
      },
      timeScale: {
        borderColor: '#E2E8F0',
        timeVisible: timeframe === '1W',
        secondsVisible: false,
        rightOffset: 1,
        fixLeftEdge: true,
        fixRightEdge: true,
        lockVisibleTimeRangeOnResize: true,
      },
      crosshair: {
        vertLine: { color: '#2563EB', width: 1, style: 2, labelBackgroundColor: '#0F1D38' },
        horzLine: { color: '#2563EB', width: 1, style: 2, labelBackgroundColor: '#0F1D38' },
      },
      handleScroll: {
        mouseWheel: wheelZoomEnabled,
        pressedMouseMove: true,
        horzTouchDrag: true,
        vertTouchDrag: false,
      },
      handleScale: {
        mouseWheel: wheelZoomEnabled,
        pinch: true,
        axisPressedMouseMove: true,
      },
    });

    chartInstanceRef.current = chart;

    let mainSeries;
    if (chartType === 'candlestick') {
      mainSeries = chart.addCandlestickSeries({
        upColor: '#10B981',
        downColor: '#F43F5E',
        borderVisible: false,
        wickUpColor: '#10B981',
        wickDownColor: '#F43F5E',
      });
      mainSeries.setData(
        seriesData.map((d) => ({
          time: d.time,
          open: d.open,
          high: d.high,
          low: d.low,
          close: d.close,
        }))
      );
    } else {
      mainSeries = chart.addAreaSeries({
        topColor: 'rgba(37, 99, 235, 0.28)',
        bottomColor: 'rgba(37, 99, 235, 0.01)',
        lineColor: '#2563EB',
        lineWidth: 2.5,
      });
      mainSeries.setData(
        seriesData.map((d) => ({
          time: d.time,
          value: d.close,
        }))
      );
    }

    // Bottom Volume Histogram Series (just like TradingView / Zerodha)
    const volumeSeries = chart.addHistogramSeries({
      priceFormat: { type: 'volume' },
      priceScaleId: '',
    });
    volumeSeries.priceScale().applyOptions({
      scaleMargins: { top: 0.78, bottom: 0 },
    });
    volumeSeries.setData(
      seriesData.map((d) => ({
        time: d.time,
        value: d.volume,
        color: d.isUp ? 'rgba(16, 185, 129, 0.35)' : 'rgba(244, 63, 94, 0.35)',
      }))
    );

    // Live Crosshair OHLC inspection
    chart.subscribeCrosshairMove((param) => {
      if (!param || !param.time || !param.seriesData) {
        setCrosshairBar(null);
        return;
      }
      const match = seriesData.find((d) => d.time === param.time);
      if (match) setCrosshairBar(match);
    });

    chart.timeScale().fitContent();

    const handleResize = () => {
      if (chartContainerRef.current && chartInstanceRef.current) {
        chartInstanceRef.current.applyOptions({
          width: chartContainerRef.current.clientWidth,
        });
      }
    };

    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      if (chartInstanceRef.current) {
        chartInstanceRef.current.remove();
        chartInstanceRef.current = null;
      }
    };
  }, [seriesData, chartType, wheelZoomEnabled]);

  const handleZoom = (factor) => {
    if (!chartInstanceRef.current) return;
    const ts = chartInstanceRef.current.timeScale();
    const range = ts.getVisibleLogicalRange();
    if (!range) return;
    const span = range.to - range.from;
    const center = (range.from + range.to) / 2;
    const newHalf = Math.max(5, (span * factor) / 2);
    ts.setVisibleLogicalRange({ from: center - newHalf, to: center + newHalf });
  };

  const handleResetZoom = () => {
    chartInstanceRef.current?.timeScale().fitContent();
  };

  const isUp = activeInstrument.day_change >= 0;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 relative z-20 font-poppins">
      
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-finblue-600">
            <Activity className="w-3.5 h-3.5" />
            Interactive Market Terminal
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-navy-950 tracking-tight">
            {demoOnly ? 'TradingView Market Chart' : 'Live Market Charts & Technical Pulse'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600">
            Scroll and switch between NSE/BSE indices &amp; equities right here in place — drag chart horizontally to inspect history.
          </p>
        </div>

        <Link
          to="/markets"
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-navy-900 hover:bg-finblue-600 text-white text-xs font-bold shadow-sm transition-all whitespace-nowrap self-start sm:self-auto"
        >
          {demoOnly ? 'Open Live Markets' : 'Open Full Screener'} <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Unified Professional Chart + Scrollable Watchlist Container */}
      <div className="bg-white/95 backdrop-blur-xl rounded-3xl border border-slate-200/90 shadow-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        
        {/* RIGHT PANEL ON DESKTOP (TOP ON MOBILE): TradingView Candlestick + Volume Terminal */}
        <div className="lg:col-span-8 order-1 lg:order-2 p-5 sm:p-6 flex flex-col justify-between space-y-4">
          
          {/* Instrument Header & Live OHLC Readout */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-lg sm:text-xl font-extrabold text-navy-950 tracking-tight">
                  {activeInstrument.symbol}
                </h3>
                <span className="text-xs font-semibold text-slate-500">
                  {activeInstrument.name}
                </span>
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-600 tracking-wide">
                  {activeInstrument.exchange}
                </span>
                {!demoOnly && (
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                      activeInstrument.dataSource === 'LIVE' || hasLiveCandles
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}
                  >
                    {(activeInstrument.dataSource === 'LIVE' || hasLiveCandles) && (
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    )}
                    {activeInstrument.dataSource === 'LIVE' || hasLiveCandles ? 'LIVE MARKET' : 'Demo Feed'}
                  </span>
                )}
              </div>

              {/* Dynamic Crosshair OHLC Values */}
              {displayBar && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] tabular-nums text-slate-500">
                  <span>O: <strong className="text-slate-800">{displayBar.open.toLocaleString('en-IN')}</strong></span>
                  <span>H: <strong className="text-emerald-700">{displayBar.high.toLocaleString('en-IN')}</strong></span>
                  <span>L: <strong className="text-rose-600">{displayBar.low.toLocaleString('en-IN')}</strong></span>
                  <span>C: <strong className="text-navy-950">{displayBar.close.toLocaleString('en-IN')}</strong></span>
                  <span>Vol: <strong className="text-finblue-600">{(displayBar.volume / 1000000).toFixed(2)}M</strong></span>
                </div>
              )}
            </div>

            <div className="text-left sm:text-right shrink-0">
              <p className="text-2xl font-bold text-navy-950 tracking-tight tabular-nums">
                {activeInstrument.type === 'Equity' ? '₹' : ''}
                {Number(activeInstrument.current_price).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </p>
              <div className={`inline-flex items-center gap-1 text-xs font-bold ${isUp ? 'text-emerald-600' : 'text-rose-600'}`}>
                {isUp ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                <span>
                  {isUp ? '+' : ''}{Number(activeInstrument.day_change).toFixed(2)} ({isUp ? '+' : ''}{Number(activeInstrument.day_change_percent).toFixed(2)}%)
                </span>
              </div>
            </div>
          </div>

          {/* Chart Toolbar: Timeframes, Candles/Area, In-Chart Zoom Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            
            {/* Timeframes */}
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
              {['1W', '1M', '3M', '6M'].map((tf) => (
                <button
                  key={tf}
                  onClick={() => setTimeframe(tf)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                    timeframe === tf
                      ? 'bg-white text-navy-950 shadow-xs'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {tf}
                </button>
              ))}
            </div>

            {/* Chart Type + Zoom Tools */}
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                <button
                  onClick={() => setChartType('candlestick')}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                    chartType === 'candlestick'
                      ? 'bg-white text-navy-950 shadow-xs'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <BarChart3 className="w-3.5 h-3.5 text-finblue-600" />
                  Candles
                </button>
                <button
                  onClick={() => setChartType('area')}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                    chartType === 'area'
                      ? 'bg-white text-navy-950 shadow-xs'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <LineChart className="w-3.5 h-3.5 text-finblue-600" />
                  Area
                </button>
              </div>

              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                <button
                  onClick={() => handleZoom(0.7)}
                  title="Zoom In"
                  className="p-1 rounded-lg text-slate-600 hover:bg-white hover:text-navy-950 transition-colors"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => handleZoom(1.4)}
                  title="Zoom Out"
                  className="p-1 rounded-lg text-slate-600 hover:bg-white hover:text-navy-950 transition-colors"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={handleResetZoom}
                  title="Reset View"
                  className="p-1 rounded-lg text-slate-600 hover:bg-white hover:text-navy-950 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setWheelZoomEnabled((v) => !v)}
                  title="Toggle mouse-wheel zoom inside chart"
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition-all ${
                    wheelZoomEnabled
                      ? 'bg-finblue-600 text-white shadow-xs'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {wheelZoomEnabled ? 'Scroll Zoom: ON' : 'Scroll Zoom: OFF'}
                </button>
              </div>
            </div>

          </div>

          {/* TradingView Lightweight Chart Container */}
          <div className="relative">
            {loadingChart && (
              <div className="absolute inset-0 z-10 bg-white/60 backdrop-blur-[1px] flex items-center justify-center rounded-2xl">
                <span className="px-3 py-1 rounded-xl bg-navy-950 text-white text-xs font-semibold shadow">
                  Loading live chart...
                </span>
              </div>
            )}
            <div
              ref={chartContainerRef}
              className="w-full min-h-[360px] rounded-2xl overflow-hidden border border-slate-100"
            />
          </div>
        </div>

        {/* LEFT PANEL ON DESKTOP (BELOW CHART ON MOBILE): Internally Scrollable Watchlist */}
        <div className="lg:col-span-4 order-2 lg:order-1 border-t lg:border-t-0 lg:border-r border-slate-200/80 bg-slate-50/70 flex flex-col justify-between">
          <div>
            <div className="p-4 border-b border-slate-200/80 bg-white/80 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-navy-950">
                  Market Instruments ({filteredInstruments.length})
                </span>
                <span className="text-[10px] font-semibold text-slate-400 flex items-center gap-1">
                  <MousePointerClick className="w-3 h-3 text-finblue-600" />
                  Scroll &amp; Click
                </span>
              </div>

              {/* Filter Tabs */}
              <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl text-[11px] font-bold">
                {[
                  { id: 'All', label: 'All' },
                  { id: 'Index', label: 'Indices' },
                  { id: 'Equity', label: 'Stocks' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setListFilter(tab.id)}
                    className={`py-1 rounded-lg transition-all ${
                      listFilter === tab.id
                        ? 'bg-white text-navy-950 shadow-xs'
                        : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Scrollable Instrument List (overscroll-contain keeps user right inside panel) */}
            <div className="h-[365px] overflow-y-auto overscroll-contain divide-y divide-slate-200/60">
              {filteredInstruments.map((item) => {
                const selected = item.key === activeInstrument.key;
                const positive = item.day_change >= 0;
                return (
                  <button
                    key={item.key}
                    onClick={() => setSelectedKey(item.key)}
                    className={`w-full px-4 py-3 flex items-center justify-between text-left transition-all ${
                      selected
                        ? 'bg-blue-50/90 border-l-4 border-finblue-600'
                        : 'hover:bg-white/90 border-l-4 border-transparent'
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <div className="flex items-center gap-1.5">
                        <span className={`font-bold text-xs truncate ${selected ? 'text-finblue-700' : 'text-navy-950'}`}>
                          {item.symbol}
                        </span>
                        <span className="text-[9px] font-semibold uppercase px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-600">
                          {item.type}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">{item.name}</p>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="font-bold text-xs text-navy-950 tabular-nums">
                        {item.type === 'Equity' ? '₹' : ''}
                        {Number(item.current_price).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </p>
                      <p className={`text-[11px] font-bold ${positive ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {positive ? '+' : ''}{Number(item.day_change_percent).toFixed(2)}%
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bottom Link in Panel */}
          <div className="p-4 border-t border-slate-200/80 bg-white/90 flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500 font-medium">
              Drag chart left/right to pan history
            </span>
            <Link
              to={activeInstrument.id ? `/stocks/${activeInstrument.id}` : '/markets'}
              className="text-xs font-bold text-finblue-600 hover:text-finblue-700 inline-flex items-center gap-1 whitespace-nowrap"
            >
              {activeInstrument.id ? 'Stock Details' : `View ${totalStocks.toLocaleString('en-IN')} Stocks`} <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

      </div>
    </section>
  );
};
