import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { createChart, ColorType } from 'lightweight-charts';
import { ChevronRight } from 'lucide-react';

const STEPS = [
  {
    id: 'terminal',
    title: 'Track charts, positions, and trade in a customisable layout',
    ctaLabel: 'Explore Terminal',
    ctaTo: '/markets',
    glowColor: 'rgba(16, 185, 129, 0.18)',
  },
  {
    id: 'option-chain',
    title: 'Analyse Chains, view payoffs, create baskets',
    ctaLabel: 'Option Chain',
    ctaTo: '/markets?segment=F%26O',
    glowColor: 'rgba(56, 189, 248, 0.18)',
  },
  {
    id: 'commodities',
    title: 'Trade in real world assets like Crude Oil, Gold, Silver and more',
    ctaLabel: 'Explore Commodities',
    ctaTo: '/markets?segment=COMMODITIES',
    glowColor: 'rgba(245, 158, 11, 0.18)',
    ctaClass: 'bg-[#2D210B] text-amber-400 border border-amber-500/30 hover:bg-[#3B2C10]',
  },
];

function buildTerminalCandles() {
  const candles = [];
  const volumes = [];
  let price = 21950;
  const start = new Date('2026-09-10T00:00:00Z');

  for (let i = 0; i < 72; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    if (d.getDay() === 0 || d.getDay() === 6) continue;

    const wave = Math.sin(i * 0.34) * 145 + Math.cos(i * 0.18) * 90;
    const drift = 22;
    const open = Math.round(price * 100) / 100;
    const close = Math.round((open + drift + wave * 0.38) * 100) / 100;
    const high = Math.round((Math.max(open, close) + 75 + (i % 5) * 20) * 100) / 100;
    const low = Math.round((Math.min(open, close) - 65 - (i % 4) * 18) * 100) / 100;
    const time = d.toISOString().split('T')[0];

    candles.push({ time, open, high, low, close });
    volumes.push({
      time,
      value: 1200000 + ((i * 397123) % 3400000),
      color: close >= open ? 'rgba(0, 179, 134, 0.28)' : 'rgba(235, 91, 60, 0.28)',
    });
    price = close;
  }

  return { candles, volumes };
}

const MOBILE_CANDLES = [
  { o: 24, c: 34, h: 39, l: 20, up: true },
  { o: 34, c: 28, h: 38, l: 24, up: false },
  { o: 28, c: 42, h: 47, l: 26, up: true },
  { o: 42, c: 36, h: 46, l: 32, up: false },
  { o: 36, c: 52, h: 58, l: 34, up: true },
  { o: 52, c: 46, h: 56, l: 41, up: false },
  { o: 46, c: 61, h: 66, l: 44, up: true },
  { o: 61, c: 55, h: 64, l: 51, up: false },
  { o: 55, c: 76, h: 83, l: 53, up: true },
  { o: 76, c: 88, h: 94, l: 72, up: true },
  { o: 88, c: 79, h: 91, l: 74, up: false },
  { o: 79, c: 89, h: 95, l: 77, up: true },
];

const OPTION_ROWS = [
  { iv: '23.11', theta: '-32.22', callOi: '41,800', callPct: '+52.21%', callLtp: '182.38', strike: '24,000', putLtp: '41.80', putOi: '41,800', putPct: '+52.21%', delta: '0.05' },
  { iv: '23.11', theta: '-32.22', callOi: '41,800', callPct: '+52.21%', callLtp: '182.38', strike: '24,000', putLtp: '41.80', putOi: '41,800', putPct: '+52.21%', delta: '0.05' },
  { iv: '23.11', theta: '-32.22', callOi: '41,800', callPct: '+52.21%', callLtp: '182.38', strike: '24,000', putLtp: '41.80', putOi: '41,800', putPct: '+52.21%', delta: '0.05', badges: true },
  { iv: '23.11', theta: '-32.22', callOi: '41,800', callPct: '+52.21%', callLtp: '182.38', strike: '24,000', putLtp: '41.80', putOi: '41,800', putPct: '+52.21%', delta: '0.05' },
  { iv: '23.11', theta: '-32.22', callOi: '41,800', callPct: '+52.21%', callLtp: '182.38', strike: '24,000', putLtp: '41.80', putOi: '41,800', putPct: '+52.21%', delta: '0.05', spotAfter: true },
  { iv: '23.11', theta: '-32.22', callOi: '41,800', callPct: '+52.21%', callLtp: '182.38', strike: '24,000', putLtp: '41.80', putOi: '41,800', putPct: '+52.21%', delta: '0.05' },
];

function TerminalSlide() {
  const chartRef = useRef(null);

  useEffect(() => {
    const el = chartRef.current;
    if (!el) return;

    const chart = createChart(el, {
      layout: {
        background: { type: ColorType.Solid, color: '#0B0E11' },
        textColor: '#8B949E',
        fontFamily: 'Inter, system-ui, sans-serif',
        fontSize: 10,
      },
      grid: {
        vertLines: { color: 'rgba(255, 255, 255, 0.04)' },
        horzLines: { color: 'rgba(255, 255, 255, 0.04)' },
      },
      crosshair: {
        vertLine: { color: 'rgba(0, 179, 134, 0.45)', labelBackgroundColor: '#00B386' },
        horzLine: { color: 'rgba(0, 179, 134, 0.45)', labelBackgroundColor: '#00B386' },
      },
      rightPriceScale: {
        borderColor: 'rgba(255, 255, 255, 0.08)',
      },
      timeScale: {
        borderColor: 'rgba(255, 255, 255, 0.08)',
        timeVisible: false,
      },
      handleScroll: true,
      handleScale: true,
      width: el.clientWidth,
      height: el.clientHeight,
    });

    const { candles, volumes } = buildTerminalCandles();

    const candleSeries = chart.addCandlestickSeries({
      upColor: '#00B386',
      downColor: '#EB5B3C',
      borderUpColor: '#00B386',
      borderDownColor: '#EB5B3C',
      wickUpColor: '#00B386',
      wickDownColor: '#EB5B3C',
    });
    candleSeries.setData(candles);

    const volumeSeries = chart.addHistogramSeries({
      priceFormat: { type: 'volume' },
      priceScaleId: '',
    });
    volumeSeries.priceScale().applyOptions({
      scaleMargins: { top: 0.82, bottom: 0 },
    });
    volumeSeries.setData(volumes);

    chart.timeScale().fitContent();

    const ro = new ResizeObserver(() => {
      if (el.clientWidth > 0 && el.clientHeight > 0) {
        chart.applyOptions({ width: el.clientWidth, height: el.clientHeight });
      }
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      chart.remove();
    };
  }, []);

  return (
    <div className="relative w-full h-full">
      {/* Desktop Frame (z-10, desktop/laptop only) */}
      <div
        className="hidden lg:flex relative z-10 ml-auto w-[96%] -mr-16 h-[450px] rounded-2xl bg-[#0B0E11] border border-white/15 shadow-2xl overflow-hidden flex-col"
        style={{
          maskImage: 'linear-gradient(to bottom, black 78%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to bottom, black 78%, transparent 100%)',
        }}
      >
        {/* Top Multi-Index Ticker Strip */}
        <div className="px-4 py-2 border-b border-white/10 flex items-center gap-5 text-[10px] text-slate-300 bg-[#101419] whitespace-nowrap overflow-hidden">
          <span className="font-semibold text-white">NIFTY 50 <span className="text-[#00B386]">25,087.10 +500 (0.85%)</span></span>
          <span className="text-slate-400">SENSEX <span className="text-[#00B386]">82,140.25 +500 (0.85%)</span></span>
          <span className="hidden sm:inline text-slate-400">BANKNIFTY <span className="text-[#00B386]">52,410.80 +500 (0.85%)</span></span>
          <span className="hidden md:inline text-slate-400">INDIA VIX <span className="text-[#EB5B3C]">13.42 (-1.2%)</span></span>
        </div>

        {/* Sub-Toolbar */}
        <div className="px-4 py-1.5 border-b border-white/10 flex items-center justify-between text-[10px] bg-[#0D1116]">
          <div className="flex items-center gap-3 text-slate-300">
            <span className="text-slate-400">::: Charts</span>
            <span className="hidden sm:inline px-2.5 py-0.5 rounded bg-white/5 text-slate-500">Search here...</span>
          </div>
          <span className="text-[10px] text-slate-400">::: Position</span>
        </div>

        {/* Chart + Right Position Panel */}
        <div className="flex-1 grid grid-cols-12 min-h-0">
          <div className="col-span-12 sm:col-span-9 flex flex-col min-h-0 border-r border-white/10">
            <div className="px-3.5 py-1.5 border-b border-white/5 flex items-center justify-between text-[10px] text-slate-300">
              <div className="flex items-center gap-2.5">
                <span className="font-bold text-white">NIFTY 50</span>
                <span className="text-slate-500">|</span>
                <span>D</span>
                <span className="text-slate-400">fx Indicators</span>
              </div>
              <span className="text-slate-500">⚙ 📷 ⛶</span>
            </div>
            <div ref={chartRef} className="flex-1 w-full min-h-0" />
          </div>

          <div className="hidden sm:flex col-span-3 p-3 flex-col gap-2.5 bg-[#090C10]">
            <div>
              <p className="text-[9.5px] text-slate-400">Overall P&amp;L</p>
              <p className="text-base font-extrabold text-[#00B386] tabular-nums">+₹3,23,568.0</p>
              <span className="inline-block mt-1 px-2 py-0.5 rounded bg-white/10 text-[9px] text-slate-200">Analyse</span>
            </div>
            <div className="text-[9px] text-slate-400 border-t border-white/10 pt-2">Filters</div>
            <div className="space-y-1.5 text-[9.5px]">
              {[
                { name: 'NIFTY 21 Mar 21750 CE', mkt: 'Mkt ₹210.00' },
                { name: 'NIFTY 21 Mar 21750 PE', mkt: 'Mkt ₹210.00' },
                { name: 'NIFTY 21 Mar 21800 CE', mkt: 'Mkt ₹210.00' },
                { name: 'NIFTY 21 Mar 21850 PE', mkt: 'Mkt ₹210.00' },
              ].map((item, idx) => (
                <div key={idx} className="py-1 border-b border-white/5">
                  <p className="text-[8.5px] text-slate-500">Del</p>
                  <p className="text-slate-200 font-semibold truncate">{item.name}</p>
                  <p className="text-slate-500">{item.mkt}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Overlapping Mobile Frame IN FRONT (centered on mobile, overlapping left on lg+) */}
      <div
        className="relative mx-auto w-full max-w-[290px] sm:max-w-[320px] h-[340px] sm:h-[380px] lg:mx-0 lg:absolute lg:left-6 lg:bottom-0 z-20 lg:w-[225px] lg:h-[400px] rounded-[1.8rem] bg-[#12161C] border-[3px] border-slate-600/60 shadow-[0_25px_60px_rgba(0,0,0,0.95)] p-3.5 lg:p-3 flex flex-col justify-between"
        style={{
          maskImage: 'linear-gradient(to bottom, black 82%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to bottom, black 82%, transparent 100%)',
        }}
      >
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[9.5px] text-slate-300 border-b border-white/10 pb-1.5">
            <span>← 5m</span>
            <span className="text-slate-400">fx Indicators ✎ ⚙</span>
          </div>
          <div>
            <p className="text-[10px] font-bold text-white">NIFTY 50 · 5 · NSE</p>
            <p className="text-[9px] text-[#EB5B3C] tabular-nums">25087.10 -67.55 (-0.27%)</p>
            <p className="text-[8.5px] text-slate-400">Volume SMA 9</p>
          </div>
        </div>

        <div className="flex-1 flex items-stretch gap-1.5 my-2 min-h-0">
          <svg viewBox="0 0 165 110" className="flex-1 h-full">
            <line x1="0" y1="25" x2="165" y2="25" stroke="rgba(255,255,255,0.06)" />
            <line x1="0" y1="55" x2="165" y2="55" stroke="rgba(255,255,255,0.06)" />
            <line x1="0" y1="85" x2="165" y2="85" stroke="rgba(255,255,255,0.06)" />
            <line x1="0" y1="22" x2="165" y2="22" stroke="#00B386" strokeWidth="0.8" strokeDasharray="2 2" opacity="0.7" />
            {MOBILE_CANDLES.map((c, idx) => {
              const x = 10 + idx * 13;
              const top = 105 - Math.max(c.o, c.c);
              const height = Math.max(5, Math.abs(c.c - c.o));
              const fill = c.up ? '#00B386' : '#EB5B3C';
              return (
                <g key={idx}>
                  <line x1={x} y1={105 - c.h} x2={x} y2={105 - c.l} stroke={fill} strokeWidth="1.3" />
                  <rect x={x - 3.5} y={top} width="7" height={height} rx="1" fill={fill} />
                </g>
              );
            })}
          </svg>
          <div className="flex flex-col justify-between text-[8px] font-mono text-slate-400 py-1 text-right">
            <span>25140.00</span>
            <span className="px-1 py-0.5 rounded bg-[#00B386] text-white font-bold">25087.10</span>
            <span>25040.00</span>
            <span>24980.00</span>
          </div>
        </div>

        <div className="flex items-center justify-between text-[8.5px] text-slate-400 border-t border-white/10 pt-2">
          <span>Date Range</span>
          <span className="text-slate-300">18:45:55 (UTC+5:30)</span>
        </div>
      </div>
    </div>
  );
}

function OptionChainSlide() {
  return (
    <div className="relative w-full h-full">
      {/* Desktop Option Chain Frame (z-10, desktop/laptop only) */}
      <div
        className="hidden lg:flex relative z-10 ml-auto w-[96%] -mr-16 h-[450px] rounded-2xl bg-[#0B0E11] border border-white/15 shadow-2xl overflow-hidden flex-col"
        style={{
          maskImage: 'linear-gradient(to bottom, black 78%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to bottom, black 78%, transparent 100%)',
        }}
      >
        <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between text-[11px] bg-[#101419]">
          <div className="flex items-center gap-4">
            <span className="font-bold text-white">F&amp;O</span>
            <span className="text-slate-400">Explore</span>
            <span className="text-slate-400">Positions</span>
            <span className="text-slate-400">Orders</span>
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-slate-200 text-[10px] font-semibold">Terminal</span>
        </div>

        <div className="flex-1 grid grid-cols-12 min-h-0">
          {/* Option Chain Table */}
          <div className="col-span-12 sm:col-span-9 p-3.5 flex flex-col justify-between border-r border-white/10">
            <div className="grid grid-cols-7 text-[9.5px] font-semibold text-slate-400 pb-2 border-b border-white/10 text-center">
              <span className="hidden md:inline">I.V</span>
              <span className="hidden md:inline">Theta</span>
              <span>Call OI</span>
              <span>Call LTP</span>
              <span className="text-white">NIFTY 50 · 17 Aug</span>
              <span>Put LTP</span>
              <span>Put OI</span>
            </div>

            <div className="space-y-1.5 my-auto">
              {OPTION_ROWS.map((row, idx) => (
                <React.Fragment key={idx}>
                  <div className="grid grid-cols-5 md:grid-cols-7 items-center text-center text-[10px] py-1.5 px-1.5 rounded-lg bg-white/[0.02]">
                    <span className="hidden md:inline text-slate-400 tabular-nums">{row.iv}</span>
                    <span className="hidden md:inline text-slate-400 tabular-nums">{row.theta}</span>
                    <div className="tabular-nums">
                      <span className="text-slate-200 font-semibold block">{row.callOi}</span>
                      <span className="text-[8.5px] text-[#00B386]">{row.callPct}</span>
                    </div>
                    <div className="flex items-center justify-center gap-1">
                      <span className="text-white font-bold tabular-nums">{row.callLtp}</span>
                      {row.badges && (
                        <>
                          <span className="px-1 py-0.5 rounded bg-[#EB5B3C] text-white text-[8px] font-bold">S</span>
                          <span className="px-1 py-0.5 rounded bg-[#00B386] text-white text-[8px] font-bold">B</span>
                        </>
                      )}
                    </div>
                    <span className="font-extrabold text-white tabular-nums">{row.strike}</span>
                    <div className="flex items-center justify-center gap-1">
                      {row.badges && (
                        <>
                          <span className="px-1 py-0.5 rounded bg-[#00B386] text-white text-[8px] font-bold">B</span>
                          <span className="px-1 py-0.5 rounded bg-[#EB5B3C] text-white text-[8px] font-bold">S</span>
                        </>
                      )}
                      <span className="text-white font-bold tabular-nums">{row.putLtp}</span>
                    </div>
                    <div className="tabular-nums">
                      <span className="text-slate-200 font-semibold block">{row.putOi}</span>
                      <span className="text-[8.5px] text-[#00B386]">{row.putPct}</span>
                    </div>
                  </div>
                  {row.spotAfter && (
                    <div className="flex items-center justify-center my-1">
                      <span className="px-3 py-0.5 rounded-full bg-white text-navy-950 font-extrabold text-[9.5px] shadow">
                        24,067.15 &nbsp; <span className="text-[#00B386]">+123.45 (2.87%)</span>
                      </span>
                    </div>
                  )}
                </React.Fragment>
              ))}
            </div>

            <div className="flex items-center justify-center gap-6 text-[9.5px] text-slate-400 pt-1 border-t border-white/10">
              <span>Basket ●</span>
              <span>Σ Greeks ●</span>
            </div>
          </div>

          {/* Right Mini Order Panel */}
          <div className="hidden sm:flex col-span-3 p-3 flex-col justify-between bg-[#090C10]">
            <div className="space-y-2.5">
              <div>
                <p className="text-[11px] font-bold text-white">NIFTY 20 Jun</p>
                <p className="text-[9.5px] text-slate-400">₹150.20 (+1.54%)</p>
              </div>
              <div className="flex gap-1.5 text-[9.5px]">
                <span className="px-2 py-0.5 rounded-full bg-white/10 text-white font-semibold">Delivery</span>
                <span className="px-2 py-0.5 rounded-full text-slate-400">Intraday</span>
              </div>
              <div className="space-y-1.5 text-[9.5px] text-slate-400">
                <div className="flex justify-between"><span>Qty NSE</span><span className="text-white font-semibold">1 lot</span></div>
                <div className="flex justify-between"><span>Price</span><span className="text-white font-semibold">Market</span></div>
              </div>
            </div>
            <div className="text-[9px] text-slate-500">Balance: ₹60,000</div>
          </div>
        </div>
      </div>

      {/* Overlapping Mobile Frame IN FRONT (centered on mobile, overlapping left on lg+) */}
      <div
        className="relative mx-auto w-full max-w-[290px] sm:max-w-[320px] h-[340px] sm:h-[380px] lg:mx-0 lg:absolute lg:left-6 lg:bottom-0 z-20 lg:w-[225px] lg:h-[400px] rounded-[1.8rem] bg-[#12161C] border-[3px] border-slate-600/60 shadow-[0_25px_60px_rgba(0,0,0,0.95)] p-3.5 lg:p-3 flex flex-col justify-between"
        style={{
          maskImage: 'linear-gradient(to bottom, black 82%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to bottom, black 82%, transparent 100%)',
        }}
      >
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[10px] text-slate-300 border-b border-white/10 pb-1.5">
            <span className="font-bold text-white">← MIDCPNIFTY</span>
            <span className="text-sky-300 font-semibold">👁 Σ</span>
          </div>
          <div className="flex items-center justify-between text-[8.5px] text-slate-400 px-1">
            <span>Call price</span>
            <span className="text-white font-semibold">17 Apr ⌄</span>
            <span>Put price</span>
          </div>
        </div>

        <div className="space-y-1.5 my-auto">
          {[
            { strike: '29,100', badge: null },
            { strike: '28,600', badge: '+200' },
            { strike: '28,100', badge: null },
            { strike: '27,600', badge: '-200' },
            { strike: '27,100', badge: null, spotAfter: true },
            { strike: '26,600', badge: null },
          ].map((row) => (
            <React.Fragment key={row.strike}>
              <div className="flex items-center justify-between px-2 py-1.5 rounded-lg bg-white/5 text-[9.5px]">
                <span className="text-slate-300 tabular-nums">32</span>
                <span className="font-bold text-white tabular-nums">{row.strike}</span>
                <span className="text-slate-300 tabular-nums">32</span>
              </div>
              {row.spotAfter && (
                <div className="flex justify-center">
                  <span className="px-2.5 py-0.5 rounded-full bg-white text-navy-950 font-extrabold text-[8.5px] shadow">
                    28,567.15 +123.45
                  </span>
                </div>
              )}
            </React.Fragment>
          ))}
        </div>

        <div className="text-center text-[9px] text-slate-400 border-t border-white/10 pt-2">
          Max Pain: <strong className="text-white">28,100</strong>
        </div>
      </div>
    </div>
  );
}

function CommoditiesSlide() {
  const goldDesktopPath =
    'M 0 112 L 8 106 L 15 110 L 22 96 L 29 88 L 36 92 L 43 82 L 50 86 L 57 74 L 64 78 L 71 94 L 78 88 L 85 96 L 92 84 L 99 72 L 106 76 L 113 64 L 120 69 L 127 78 L 134 70 L 141 75 L 148 82 L 155 77 L 162 84 L 169 78 L 176 81 L 183 74 L 190 79 L 197 68 L 204 56 L 211 42 L 218 48 L 225 38 L 232 41 L 239 32 L 246 37 L 253 29 L 260 33 L 267 24 L 274 20';
  const goldMobilePath =
    'M 0 78 L 6 70 L 12 74 L 18 58 L 24 62 L 30 56 L 36 65 L 42 52 L 48 58 L 54 66 L 60 60 L 66 64 L 72 58 L 78 62 L 84 52 L 90 42 L 96 28 L 102 33 L 108 24 L 114 27 L 120 19 L 126 23 L 134 15';

  return (
    <div className="relative w-full h-full">
      {/* Desktop Commodities Frame (z-10, desktop/laptop only) */}
      <div
        className="hidden lg:flex relative z-10 ml-auto w-[96%] -mr-16 h-[450px] rounded-2xl bg-[#100D08] border border-amber-500/20 shadow-2xl overflow-hidden flex-col"
        style={{
          maskImage: 'linear-gradient(to bottom, black 78%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to bottom, black 78%, transparent 100%)',
        }}
      >
        <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between text-[11px] bg-[#16120B]">
          <div className="flex items-center gap-4">
            <span className="font-bold text-white">Stocks</span>
            <span className="font-bold text-amber-300">F&amp;O</span>
            <span className="text-slate-400">Mutual Funds</span>
            <span className="text-slate-400">More</span>
          </div>
          <span className="hidden md:inline px-2.5 py-1 rounded-md bg-white/5 border border-white/10 text-[10px] text-slate-400">
            Search...
          </span>
        </div>

        <div className="flex-1 grid grid-cols-12 min-h-0">
          <div className="col-span-12 sm:col-span-8 p-4 flex flex-col justify-between border-r border-white/10">
            <div className="space-y-1.5">
              <p className="text-[9.5px] text-slate-500">Home &rsaquo; Future &amp; Options &rsaquo; Crude Oil mini dec future</p>
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-bold text-white">Gold Mini 5 Dec Fut</p>
                  <div className="flex items-baseline gap-2 mt-0.5">
                    <span className="text-xl font-extrabold text-white tabular-nums">₹98,885.10</span>
                    <span className="text-[11px] font-bold text-[#00B386]">+19.67 (2.1%) 1D</span>
                  </div>
                </div>
                <div className="hidden md:flex flex-col items-end gap-1.5 text-[9.5px]">
                  <div className="flex items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded border border-white/15 text-slate-300">Create alert</span>
                    <span className="px-2 py-0.5 rounded border border-white/15 text-slate-300">Watchlist</span>
                  </div>
                  <span className="text-[#00B386] font-semibold">Option chain</span>
                </div>
              </div>
            </div>

            <svg viewBox="0 0 280 125" className="w-full h-44 sm:h-52 my-auto">
              <defs>
                <pattern id="goldDotsDesktop" width="4" height="4" patternUnits="userSpaceOnUse">
                  <circle cx="1.5" cy="1.5" r="0.7" fill="#D97706" opacity="0.32" />
                </pattern>
                <linearGradient id="goldAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d={`${goldDesktopPath} L 274 125 L 0 125 Z`} fill="url(#goldDotsDesktop)" />
              <path d={`${goldDesktopPath} L 274 125 L 0 125 Z`} fill="url(#goldAreaGrad)" />
              <path d={goldDesktopPath} fill="none" stroke="#D9A648" strokeWidth="1.4" strokeLinejoin="round" />
            </svg>

            <div className="flex items-center justify-between text-[10px] text-slate-400">
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500 mr-1">MCX</span>
                {['1D', '1W', '1M', '3M'].map((tf, i) => (
                  <span key={tf} className={`px-2 py-0.5 rounded-full ${i === 0 ? 'bg-white/10 text-white font-bold' : 'text-slate-400'}`}>
                    {tf}
                  </span>
                ))}
              </div>
              <span className="text-slate-400">Terminal</span>
            </div>
          </div>

          <div className="hidden sm:flex col-span-4 p-3.5 flex-col justify-between bg-[#0B0905]">
            <div className="space-y-3">
              <div>
                <p className="text-xs font-bold text-white">Gold 5 Dec Fut</p>
                <p className="text-[10px] text-slate-400">₹150.20 (+1.54%) · Depth</p>
              </div>
              <div className="flex gap-4 text-[10px] border-b border-white/10 pb-1.5">
                <span className="text-amber-300 font-bold border-b border-amber-400 pb-1">Buy</span>
                <span className="text-slate-400">Sell</span>
              </div>
              <div className="space-y-2 text-[10px]">
                <div className="flex gap-1.5">
                  <span className="px-2 py-0.5 rounded-full bg-white/10 text-white font-semibold">Delivery</span>
                  <span className="px-2 py-0.5 rounded-full text-slate-400">Intraday</span>
                </div>
                <div className="flex justify-between text-slate-400 pt-1">
                  <span>Qty MCX</span>
                  <span className="text-white font-semibold">1 lot x 10</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Price Limit</span>
                  <span className="text-white font-semibold">₹98,885</span>
                </div>
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between text-[9px] text-slate-500">
                <span>Balance: ₹60,000</span>
              </div>
              <div className="py-2 rounded-xl bg-gradient-to-r from-[#8D6E2E] to-[#B89242] text-navy-950 text-center text-xs font-extrabold">
                Buy
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Overlapping Mobile Frame IN FRONT (centered on mobile, overlapping left on lg+) */}
      <div
        className="relative mx-auto w-full max-w-[290px] sm:max-w-[320px] h-[340px] sm:h-[380px] lg:mx-0 lg:absolute lg:left-6 lg:bottom-0 z-20 lg:w-[225px] lg:h-[400px] rounded-[1.8rem] bg-[#141009] border-[3px] border-amber-500/35 shadow-[0_25px_60px_rgba(0,0,0,0.95)] p-3.5 lg:p-3 flex flex-col justify-between"
        style={{
          maskImage: 'linear-gradient(to bottom, black 82%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to bottom, black 82%, transparent 100%)',
        }}
      >
        <div>
          <div className="flex items-center justify-between text-[10px] text-slate-300 mb-2">
            <span>←</span>
            <span className="text-slate-400">🕒 🔖 🔍</span>
          </div>
          <div className="flex items-center justify-between text-[9px] text-slate-400">
            <span className="text-amber-300 font-bold">MCX · Gold 15 Apr Fut ⌄</span>
            <span>Lot: 10</span>
          </div>
          <p className="text-lg font-extrabold text-white tabular-nums mt-0.5">₹98,885.10</p>
          <p className="text-[10px] text-[#00B386] font-semibold">+22.98 (10.16%) 1D</p>
        </div>

        <svg viewBox="0 0 140 85" className="w-full h-28">
          <defs>
            <pattern id="goldDotsMob" width="3.5" height="3.5" patternUnits="userSpaceOnUse">
              <circle cx="1.2" cy="1.2" r="0.6" fill="#D97706" opacity="0.35" />
            </pattern>
          </defs>
          <path d={`${goldMobilePath} L 134 85 L 0 85 Z`} fill="url(#goldDotsMob)" />
          <path d={goldMobilePath} fill="none" stroke="#D9A648" strokeWidth="1.3" strokeLinejoin="round" />
        </svg>

        <div className="space-y-2">
          <div className="flex items-center justify-center gap-2 text-[8.5px] text-slate-400">
            <span className="px-1.5 py-0.5 rounded-full bg-white/15 text-white font-bold">1D</span>
            <span>1W</span>
            <span>1M</span>
            <span>3M</span>
          </div>
          <div className="flex items-center justify-around text-[9.5px] border-b border-white/10 pb-1">
            <span className="text-white font-bold border-b border-white pb-0.5">Overview</span>
            <span className="text-slate-400">News</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <div className="py-1.5 rounded-lg bg-white/10 text-white text-center text-[10px] font-bold">Sell</div>
            <div className="py-1.5 rounded-lg bg-gradient-to-r from-[#8D6E2E] to-[#B89242] text-navy-950 text-center text-[10px] font-extrabold">Buy</div>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Groww-inspired dark sticky scroll-storytelling showcase:
 * Left column scrolls through feature steps while the right desktop+mobile
 * preview stays sticky in the same place and crossfades smoothly.
 */
export const StickyTerminalShowcase = () => {
  const [activeIndex, setActiveIndex] = useState(0);
  const stepRefs = useRef([]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const idx = Number(entry.target.getAttribute('data-step-index'));
            if (!Number.isNaN(idx)) {
              setActiveIndex(idx);
            }
          }
        });
      },
      {
        rootMargin: '-40% 0px -40% 0px',
        threshold: 0.05,
      }
    );

    stepRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  const currentStep = STEPS[activeIndex] || STEPS[0];

  return (
    <section id="market-showcase" className="relative bg-[#080B0F] text-white py-8 sm:py-16 overflow-x-clip">
      {/* Subtle Centered Ambient Glow Behind Preview */}
      <div
        className="pointer-events-none absolute inset-0 transition-all duration-700"
        style={{
          background: `radial-gradient(ellipse 55% 55% at 62% 48%, ${currentStep.glowColor}, transparent 70%)`,
        }}
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Mobile/Tablet Interactive Tabbed Showcase (< lg) */}
        <div className="lg:hidden space-y-6">
          <div className="grid grid-cols-3 gap-1.5 bg-white/5 p-1 rounded-2xl border border-white/10">
            {[
              { id: 'terminal', label: 'Terminal' },
              { id: 'options', label: 'Option Chain' },
              { id: 'commodities', label: 'Commodities' },
            ].map((tab, idx) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`py-2 px-2 rounded-xl text-xs font-bold transition-all ${
                  activeIndex === idx
                    ? 'bg-finblue-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="text-center space-y-4">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight leading-snug text-white max-w-md mx-auto">
              {currentStep.title}
            </h2>
            <div>
              <Link
                to={currentStep.ctaTo}
                className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full font-bold text-sm transition-colors shadow-lg ${
                  currentStep.ctaClass || 'bg-white text-navy-950 hover:bg-slate-100'
                }`}
              >
                {currentStep.ctaLabel}
                <ChevronRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <div className="pt-1">
            {activeIndex === 0 && <TerminalSlide />}
            {activeIndex === 1 && <OptionChainSlide />}
            {activeIndex === 2 && <CommoditiesSlide />}
          </div>
        </div>

        {/* Desktop/Laptop Sticky Scroll Showcase (lg+) */}
        <div className="hidden lg:grid lg:grid-cols-12 gap-10 items-start">
          {/* Left Column: Properly Spaced & Vertically Centered Headings */}
          <div className="lg:col-span-5 py-2 sm:py-8 lg:py-14 space-y-6 sm:space-y-16 lg:space-y-20">
            {STEPS.map((step, index) => {
              const isActive = index === activeIndex;
              return (
                <div
                  key={step.id}
                  ref={(el) => {
                    stepRefs.current[index] = el;
                  }}
                  data-step-index={index}
                  onClick={() => setActiveIndex(index)}
                  className={`lg:min-h-[54vh] flex flex-col justify-center cursor-pointer transition-opacity duration-500 ${
                    isActive ? 'opacity-100' : 'opacity-100 lg:opacity-25 hover:lg:opacity-55'
                  }`}
                >
                  <h2 className="text-2xl sm:text-[38px] lg:text-[42px] font-bold tracking-tight leading-[1.16] text-white max-w-md">
                    {step.title}
                  </h2>

                  <div className="mt-4 sm:mt-7">
                    <Link
                      to={step.ctaTo}
                      className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full font-bold text-sm transition-colors shadow-lg ${
                        step.ctaClass || 'bg-white text-navy-950 hover:bg-slate-100'
                      }`}
                    >
                      {step.ctaLabel}
                      <ChevronRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right Column: Sticky Preview Stage Centered Vertically in Viewport */}
          <div className="lg:col-span-7 lg:sticky lg:top-20 lg:h-[calc(100vh-5rem)] lg:flex lg:items-center">
            <div className="relative h-[350px] sm:h-[460px] w-full">
              {[TerminalSlide, OptionChainSlide, CommoditiesSlide].map((SlideComponent, idx) => {
                const active = idx === activeIndex;
                return (
                  <div
                    key={STEPS[idx].id}
                    className={`absolute inset-0 transition-all duration-700 ease-out ${
                      active
                        ? 'opacity-100 translate-y-0 scale-100 pointer-events-auto'
                        : 'opacity-0 translate-y-4 scale-[0.98] pointer-events-none'
                    }`}
                  >
                    <SlideComponent />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
