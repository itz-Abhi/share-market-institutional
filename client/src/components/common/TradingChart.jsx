import React, { useEffect, useRef, useState } from 'react';
import { createChart, ColorType } from 'lightweight-charts';
import { BarChart3, LineChart, RotateCcw, MousePointerClick } from 'lucide-react';

const TIMEFRAMES = [
  { key: '1W', label: '1W', sub: 'Hourly' },
  { key: '1M', label: '1M', sub: 'Daily' },
  { key: '3M', label: '3M', sub: 'Daily' },
  { key: '6M', label: '6M', sub: 'Daily' },
  { key: '1Y', label: '1Y', sub: 'Daily' },
];

const formatBarDate = (timeVal) => {
  if (typeof timeVal === 'number') {
    return new Date(timeVal * 1000).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  return String(timeVal || '');
};

const formatCompactVolume = (vol) => {
  const num = Number(vol) || 0;
  if (num >= 10000000) return `${(num / 10000000).toFixed(2)} Cr`;
  if (num >= 100000) return `${(num / 100000).toFixed(2)} L`;
  if (num >= 1000) return `${(num / 1000).toFixed(1)} K`;
  return num.toLocaleString('en-IN');
};

export const TradingChart = ({
  data = [],
  stockSymbol = 'SECURITY',
  timeframe = '3M',
  onTimeframeChange,
  loadingRange = false,
}) => {
  const chartContainerRef = useRef(null);
  const chartInstanceRef = useRef(null);
  const [chartType, setChartType] = useState('candlestick');
  const [wheelZoomEnabled, setWheelZoomEnabled] = useState(false);
  const [hoverBar, setHoverBar] = useState(null);

  const latestBar = data.length > 0 ? data[data.length - 1] : null;
  const activeBar = hoverBar || latestBar;

  useEffect(() => {
    setHoverBar(null);
  }, [data]);

  useEffect(() => {
    if (!chartContainerRef.current || !data || data.length === 0) return;

    if (chartInstanceRef.current) {
      chartInstanceRef.current.remove();
      chartInstanceRef.current = null;
    }

    const container = chartContainerRef.current;

    const chart = createChart(container, {
      width: container.clientWidth,
      height: 400,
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
        scaleMargins: {
          top: 0.08,
          bottom: 0.24,
        },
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
        vertLine: { color: '#94A3B8', style: 2, labelBackgroundColor: '#0B1528' },
        horzLine: { color: '#94A3B8', style: 2, labelBackgroundColor: '#0B1528' },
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

    let mainSeries = null;
    if (chartType === 'candlestick') {
      mainSeries = chart.addCandlestickSeries({
        upColor: '#10B981',
        downColor: '#F43F5E',
        borderVisible: false,
        wickUpColor: '#10B981',
        wickDownColor: '#F43F5E',
      });
      mainSeries.setData(
        data.map((d) => ({
          time: d.time,
          open: d.open,
          high: d.high,
          low: d.low,
          close: d.close,
        }))
      );
    } else {
      mainSeries = chart.addAreaSeries({
        topColor: 'rgba(37, 99, 235, 0.25)',
        bottomColor: 'rgba(37, 99, 235, 0.01)',
        lineColor: '#2563EB',
        lineWidth: 2,
      });
      mainSeries.setData(
        data.map((d) => ({
          time: d.time,
          value: d.close || d.value,
        }))
      );
    }

    // Subtle bottom Volume Histogram bars
    const volumeSeries = chart.addHistogramSeries({
      priceFormat: { type: 'volume' },
      priceScaleId: '',
    });
    volumeSeries.priceScale().applyOptions({
      scaleMargins: {
        top: 0.80,
        bottom: 0,
      },
    });
    volumeSeries.setData(
      data.map((d) => ({
        time: d.time,
        value: Number(d.volume) || 0,
        color: Number(d.close) >= Number(d.open) ? 'rgba(16, 185, 129, 0.28)' : 'rgba(244, 63, 94, 0.28)',
      }))
    );

    const byTimeMap = new Map(data.map((d) => [d.time, d]));
    chart.subscribeCrosshairMove((param) => {
      if (!param || !param.time) {
        setHoverBar(null);
        return;
      }
      const matched = byTimeMap.get(param.time);
      if (matched) setHoverBar(matched);
    });

    chart.timeScale().fitContent();

    const resizeObserver = new ResizeObserver((entries) => {
      if (!entries.length || !chartInstanceRef.current) return;
      const newWidth = entries[0].contentRect.width;
      if (newWidth > 0) {
        chartInstanceRef.current.applyOptions({ width: newWidth });
        chartInstanceRef.current.timeScale().fitContent();
      }
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      if (chartInstanceRef.current) {
        chartInstanceRef.current.remove();
        chartInstanceRef.current = null;
      }
    };
  }, [data, chartType, timeframe, wheelZoomEnabled]);

  const handleResetView = () => {
    if (chartInstanceRef.current) {
      chartInstanceRef.current.timeScale().fitContent();
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200/90 p-5 shadow-card space-y-3">
      {/* Top Controls Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100">
        {/* Timeframe Selector */}
        <div className="flex flex-wrap items-center gap-1.5">
          {TIMEFRAMES.map((tf) => (
            <button
              key={tf.key}
              type="button"
              disabled={loadingRange}
              onClick={() => onTimeframeChange?.(tf.key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                timeframe === tf.key
                  ? 'bg-navy-950 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-navy-950'
              } disabled:opacity-60`}
            >
              {tf.label}
            </button>
          ))}
          <span className="ml-1.5 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200/80 text-[11px] font-medium text-slate-500">
            {timeframe === '1W' ? '1H Candles' : 'Daily Candles'} • {stockSymbol}
          </span>
        </div>

        {/* Chart Type, Scroll Zoom & Reset Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setWheelZoomEnabled((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold transition-colors ${
              wheelZoomEnabled
                ? 'bg-blue-50 border-blue-200 text-finblue-600'
                : 'bg-slate-50 border-slate-200 text-slate-500 hover:text-navy-950'
            }`}
            title="Toggle mouse wheel chart zooming (disabled by default to keep page scroll smooth)"
          >
            <MousePointerClick className="w-3.5 h-3.5" />
            <span>Scroll Zoom: {wheelZoomEnabled ? 'On' : 'Off'}</span>
          </button>

          <button
            type="button"
            onClick={handleResetView}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-600 transition-colors"
            title="Fit all bars into view"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Fit</span>
          </button>

          <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-xl border border-slate-200/70">
            <button
              type="button"
              onClick={() => setChartType('candlestick')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                chartType === 'candlestick'
                  ? 'bg-white text-navy-950 shadow-sm'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5 text-finblue-600" />
              Candles
            </button>
            <button
              type="button"
              onClick={() => setChartType('area')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                chartType === 'area'
                  ? 'bg-white text-navy-950 shadow-sm'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <LineChart className="w-3.5 h-3.5 text-finblue-600" />
              Area
            </button>
          </div>
        </div>
      </div>

      {/* Live OHLCV Hover Readout Strip */}
      {activeBar && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-2 py-1 rounded-xl bg-slate-50/80 border border-slate-100 text-[11px] tabular-nums">
          <span className="font-semibold text-slate-600">
            {formatBarDate(activeBar.time)}
          </span>
          <div className="flex flex-wrap items-center gap-3 text-slate-600">
            <span>
              O: <strong className="text-navy-950">₹{Number(activeBar.open).toFixed(2)}</strong>
            </span>
            <span>
              H: <strong className="text-emerald-600">₹{Number(activeBar.high).toFixed(2)}</strong>
            </span>
            <span>
              L: <strong className="text-rose-600">₹{Number(activeBar.low).toFixed(2)}</strong>
            </span>
            <span>
              C:{' '}
              <strong
                className={
                  Number(activeBar.close) >= Number(activeBar.open)
                    ? 'text-emerald-600'
                    : 'text-rose-600'
                }
              >
                ₹{Number(activeBar.close).toFixed(2)}
              </strong>
            </span>
            {Number(activeBar.volume) > 0 && (
              <span>
                Vol: <strong className="text-navy-950">{formatCompactVolume(activeBar.volume)}</strong>
              </span>
            )}
          </div>
        </div>
      )}

      {/* Chart Canvas */}
      <div className="relative">
        {loadingRange && (
          <div className="absolute inset-0 z-10 bg-white/60 backdrop-blur-[1px] flex items-center justify-center rounded-2xl">
            <span className="px-3 py-1.5 rounded-xl bg-navy-950 text-white text-xs font-semibold shadow">
              Loading {timeframe} chart...
            </span>
          </div>
        )}
        <div ref={chartContainerRef} className="w-full relative min-h-[400px]" />
      </div>
    </div>
  );
};
