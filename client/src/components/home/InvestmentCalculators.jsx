import React, { useState, useMemo, useId } from 'react';
import { Link } from 'react-router-dom';
import {
  Calculator, TrendingUp, PieChart, Target, Scale,
  ArrowRight, Info, Sparkles
} from 'lucide-react';

const formatINR = (num) => {
  const rounded = Math.round(Number(num) || 0);
  return '₹' + rounded.toLocaleString('en-IN');
};

/**
 * Reusable SVG Donut Ring with multi-stop gradients, subtle outer orbital ring,
 * and tinted center disc visualizing proportions cleanly in Poppins.
 */
const BreakdownDonut = ({
  primaryPercent = 50,
  primaryColor = '#2563EB',
  secondaryColor = '#10B981',
  centerLabel = 'Total Value',
  centerValue = '₹0',
}) => {
  const uid = useId().replace(/:/g, '');
  const clamped = Math.min(98, Math.max(2, Number(primaryPercent) || 50));
  const secondaryPercent = Math.max(0, 100 - Math.round(clamped));
  const primaryRounded = 100 - secondaryPercent;
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const primaryArc = (clamped / 100) * circumference;
  const secondaryArc = circumference - primaryArc;
  const isRiskMode = primaryColor.toUpperCase() === '#F43F5E';

  return (
    <div className="flex flex-col items-center justify-center gap-3 select-none">
      <div className="relative w-48 h-48 mx-auto flex items-center justify-center">
        {/* Soft multi-color ambient aura behind the circle */}
        <div
          aria-hidden="true"
          className={`absolute inset-3 rounded-full blur-xl opacity-75 pointer-events-none ${
            isRiskMode
              ? 'bg-gradient-to-tr from-rose-500/20 via-amber-400/20 to-emerald-400/25'
              : 'bg-gradient-to-tr from-finblue-500/20 via-teal-400/20 to-amber-400/20'
          }`}
        />

        <svg className="relative w-full h-full -rotate-90 drop-shadow-sm" viewBox="0 0 150 150">
          <defs>
            <linearGradient id={`primary-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={isRiskMode ? '#E11D48' : '#1D4ED8'} />
              <stop offset="55%" stopColor={primaryColor} />
              <stop offset="100%" stopColor={isRiskMode ? '#FB923C' : '#38BDF8'} />
            </linearGradient>

            <linearGradient id={`secondary-${uid}`} x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#059669" />
              <stop offset="55%" stopColor={secondaryColor} />
              <stop offset="100%" stopColor="#2DD4BF" />
            </linearGradient>

            <linearGradient id={`halo-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.45" />
              <stop offset="50%" stopColor="#10B981" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.45" />
            </linearGradient>

            <radialGradient id={`center-${uid}`} cx="35%" cy="30%" r="75%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="58%" stopColor={isRiskMode ? '#FFF7F8' : '#F0F7FF'} />
              <stop offset="100%" stopColor="#ECFDF5" />
            </radialGradient>
          </defs>

          {/* Subtle multi-color outer orbital ring */}
          <circle
            cx="75"
            cy="75"
            r="67"
            fill="none"
            stroke={`url(#halo-${uid})`}
            strokeWidth="2"
            strokeDasharray="4 5"
          />

          {/* Tinted inner circular disc */}
          <circle
            cx="75"
            cy="75"
            r="43"
            fill={`url(#center-${uid})`}
            stroke="#FFFFFF"
            strokeWidth="2"
          />

          {/* Secondary arc (Returns / Upside) */}
          <circle
            cx="75"
            cy="75"
            r={radius}
            fill="none"
            stroke={`url(#secondary-${uid})`}
            strokeWidth="15"
          />

          {/* Primary arc (Invested / Capital Risk) */}
          <circle
            cx="75"
            cy="75"
            r={radius}
            fill="none"
            stroke={`url(#primary-${uid})`}
            strokeWidth="15"
            strokeDasharray={`${primaryArc} ${secondaryArc}`}
            strokeLinecap="round"
            className="transition-all duration-300 ease-out"
          />
        </svg>

        {/* Crisp center metric */}
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            {centerLabel}
          </span>
          <span className="text-sm sm:text-base font-extrabold text-navy-950 tabular-nums mt-0.5 leading-tight">
            {centerValue}
          </span>
        </div>
      </div>

      {/* Compact color share badges beneath donut */}
      <div className="flex items-center justify-center gap-2 text-[11px] font-bold">
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border ${
            isRiskMode
              ? 'bg-rose-50 text-rose-700 border-rose-200/80'
              : 'bg-blue-50 text-finblue-700 border-blue-200/80'
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${isRiskMode ? 'bg-rose-500' : 'bg-finblue-600'}`}
          />
          {primaryRounded}%
        </span>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          {secondaryPercent}%
        </span>
      </div>
    </div>
  );
};

export const InvestmentCalculators = ({ externalTab, onTabChange }) => {
  const [internalTab, setInternalTab] = useState('sip'); // 'sip' | 'lumpsum' | 'equity' | 'goal'
  const activeTab = externalTab || internalTab;
  const setActiveTab = (tab) => {
    setInternalTab(tab);
    if (onTabChange) onTabChange(tab);
  };

  // 1. SIP State
  const [sipMonthly, setSipMonthly] = useState(10000);
  const [sipRate, setSipRate] = useState(12);
  const [sipYears, setSipYears] = useState(10);

  // 2. Lumpsum State
  const [lumpAmount, setLumpAmount] = useState(250000);
  const [lumpRate, setLumpRate] = useState(13);
  const [lumpYears, setLumpYears] = useState(10);

  // 3. Equity Position & R:R State
  const [entryPrice, setEntryPrice] = useState(672.80);
  const [shareQty, setShareQty] = useState(50);
  const [targetPrice, setTargetPrice] = useState(760);
  const [stopLoss, setStopLoss] = useState(635);

  // 4. Goal Planner State
  const [goalTarget, setGoalTarget] = useState(2500000);
  const [goalYears, setGoalYears] = useState(10);
  const [goalRate, setGoalRate] = useState(12);

  // Calculations
  const sipResult = useMemo(() => {
    const i = sipRate / 12 / 100;
    const n = sipYears * 12;
    const invested = sipMonthly * n;
    const futureValue = i > 0 ? sipMonthly * ((Math.pow(1 + i, n) - 1) / i) * (1 + i) : invested;
    const estGain = Math.max(0, futureValue - invested);
    const investedPct = futureValue > 0 ? (invested / futureValue) * 100 : 50;
    return { invested, estGain, futureValue, investedPct };
  }, [sipMonthly, sipRate, sipYears]);

  const lumpResult = useMemo(() => {
    const invested = lumpAmount;
    const futureValue = lumpAmount * Math.pow(1 + lumpRate / 100, lumpYears);
    const estGain = Math.max(0, futureValue - invested);
    const investedPct = futureValue > 0 ? (invested / futureValue) * 100 : 50;
    return { invested, estGain, futureValue, investedPct };
  }, [lumpAmount, lumpRate, lumpYears]);

  const equityResult = useMemo(() => {
    const entry = Number(entryPrice) || 0;
    const qty = Number(shareQty) || 0;
    const target = Number(targetPrice) || 0;
    const sl = Number(stopLoss) || 0;
    const capitalRequired = entry * qty;
    const potentialProfit = Math.max(0, (target - entry) * qty);
    const maxRisk = Math.max(0, (entry - sl) * qty);
    const rrRatio = maxRisk > 0 ? (potentialProfit / maxRisk).toFixed(2) : 'N/A';
    const upsidePct = entry > 0 ? (((target - entry) / entry) * 100).toFixed(1) : '0.0';
    const totalOutcome = maxRisk + potentialProfit;
    const riskPct = totalOutcome > 0 ? (maxRisk / totalOutcome) * 100 : 30;
    return { capitalRequired, potentialProfit, maxRisk, rrRatio, upsidePct, riskPct };
  }, [entryPrice, shareQty, targetPrice, stopLoss]);

  const goalResult = useMemo(() => {
    const i = goalRate / 12 / 100;
    const n = goalYears * 12;
    const factor = i > 0 ? ((Math.pow(1 + i, n) - 1) / i) * (1 + i) : n;
    const requiredSip = factor > 0 ? goalTarget / factor : 0;
    const totalInvested = requiredSip * n;
    const estGain = Math.max(0, goalTarget - totalInvested);
    const investedPct = goalTarget > 0 ? (totalInvested / goalTarget) * 100 : 50;
    return { requiredSip, totalInvested, estGain, investedPct };
  }, [goalTarget, goalYears, goalRate]);

  const tabs = [
    { id: 'sip', label: 'SIP Estimator', icon: TrendingUp },
    { id: 'lumpsum', label: 'Lumpsum Growth', icon: PieChart },
    { id: 'equity', label: 'Equity Position & R:R', icon: Scale },
    { id: 'goal', label: 'Target Goal Planner', icon: Target },
  ];

  const renderSliderRow = (label, valueDisplay, min, max, step, value, onChange, hint) => (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <div>
          <span className="text-xs font-bold text-slate-700">{label}</span>
          {hint && <span className="text-[10px] text-slate-400 block">{hint}</span>}
        </div>
        <span className="px-3 py-1 rounded-xl bg-blue-50/90 border border-blue-200/80 text-finblue-700 font-extrabold text-xs sm:text-sm tabular-nums">
          {valueDisplay}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-finblue-600"
      />
      <div className="flex justify-between text-[10px] text-slate-400 font-medium tabular-nums">
        <span>{min >= 500 ? formatINR(min) : `${min}${label.includes('%') || label.includes('Return') ? '%' : ''}`}</span>
        <span>{max >= 500 ? formatINR(max) : `${max}${label.includes('%') || label.includes('Return') ? '%' : ''}`}</span>
      </div>
    </div>
  );

  return (
    <section
      id="calculator"
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6 relative z-20 scroll-mt-20"
    >
      
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-finblue-600">
            <Calculator className="w-3.5 h-3.5" />
            Smart Planning Suite
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-navy-950 tracking-tight">
            Interactive Investment &amp; Equity Calculators
          </h2>
          <p className="text-xs sm:text-sm text-slate-600">
            Estimate SIP wealth compounding, lumpsum returns, position capital, and target goals instantly.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/90 border border-slate-200 text-[11px] font-semibold text-slate-600 shadow-2xs self-start sm:self-auto">
          <Sparkles className="w-3.5 h-3.5 text-finblue-600" />
          Illustrative Planning Tools
        </span>
      </div>

      {/* Main Calculator Card */}
      <div className="bg-white/95 backdrop-blur-xl rounded-3xl border border-slate-200/90 shadow-xl overflow-hidden">
        
        {/* Top Tab Navigation Bar (2x2 Grid on Mobile, Flex Row on Desktop) */}
        <div className="p-2.5 sm:p-4 bg-slate-50/90 border-b border-slate-200/80 grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 sm:py-2.5 rounded-xl sm:rounded-2xl text-[11px] sm:text-xs font-bold whitespace-nowrap transition-all ${
                  active
                    ? 'bg-navy-950 text-white shadow-md'
                    : 'bg-white text-slate-600 hover:text-navy-950 border border-slate-200/90 hover:border-slate-300'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${active ? 'text-blue-400' : 'text-finblue-600'}`} />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Calculator Body: Sliders Left | Live Visual Breakdown Right */}
        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200/80">
          
          {/* LEFT INPUT SLIDERS */}
          <div className="lg:col-span-7 p-6 sm:p-8 space-y-6">
            {activeTab === 'sip' && (
              <>
                {renderSliderRow(
                  'Monthly SIP Investment',
                  formatINR(sipMonthly),
                  500,
                  100000,
                  500,
                  sipMonthly,
                  setSipMonthly,
                  'Systematic monthly contribution'
                )}
                {renderSliderRow(
                  'Assumed Annual Return (%)',
                  `${sipRate}% p.a.`,
                  6,
                  24,
                  0.5,
                  sipRate,
                  setSipRate,
                  'Illustrative market compounding rate'
                )}
                {renderSliderRow(
                  'Investment Duration (Years)',
                  `${sipYears} Yrs`,
                  1,
                  30,
                  1,
                  sipYears,
                  setSipYears
                )}
              </>
            )}

            {activeTab === 'lumpsum' && (
              <>
                {renderSliderRow(
                  'One-Time Investment',
                  formatINR(lumpAmount),
                  5000,
                  2500000,
                  5000,
                  lumpAmount,
                  setLumpAmount,
                  'Single lump-sum equity capital'
                )}
                {renderSliderRow(
                  'Assumed Annual Return (%)',
                  `${lumpRate}% p.a.`,
                  6,
                  24,
                  0.5,
                  lumpRate,
                  setLumpRate,
                  'Illustrative CAGR assumption'
                )}
                {renderSliderRow(
                  'Holding Horizon (Years)',
                  `${lumpYears} Yrs`,
                  1,
                  30,
                  1,
                  lumpYears,
                  setLumpYears
                )}
              </>
            )}

            {activeTab === 'equity' && (
              <div className="space-y-5">
                {/* Quick Benchmark Stock Preset Chips */}
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-bold text-slate-500">Quick Stock Preset:</span>
                  {[
                    { label: 'TATAMOTORS', entry: 672.8, target: 760, sl: 635 },
                    { label: 'RELIANCE', entry: 2942.5, target: 3250, sl: 2820 },
                    { label: 'HDFCBANK', entry: 1684.2, target: 1850, sl: 1610 },
                    { label: 'TCS', entry: 4120.75, target: 4450, sl: 3980 },
                  ].map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => {
                        setEntryPrice(p.entry);
                        setTargetPrice(p.target);
                        setStopLoss(p.sl);
                      }}
                      className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-finblue-700 border border-slate-200 text-[10px] font-bold transition-colors"
                    >
                      {p.label} (₹{p.entry})
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">Share Price (₹)</label>
                    <input
                      type="number"
                      min="1"
                      step="0.5"
                      value={entryPrice}
                      onChange={(e) => setEntryPrice(e.target.value === '' ? '' : Number(e.target.value))}
                      onBlur={() => setEntryPrice((v) => Math.max(1, Number(v) || 1))}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 text-sm font-bold text-navy-950 focus:bg-white focus:border-finblue-500 focus:ring-4 focus:ring-finblue-500/10 focus:outline-none tabular-nums"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">Quantity (Shares)</label>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={shareQty}
                      onChange={(e) => setShareQty(e.target.value === '' ? '' : parseInt(e.target.value, 10) || 1)}
                      onBlur={() => setShareQty((v) => Math.max(1, parseInt(v, 10) || 1))}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 text-sm font-bold text-navy-950 focus:bg-white focus:border-finblue-500 focus:ring-4 focus:ring-finblue-500/10 focus:outline-none tabular-nums"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-emerald-700">Target Price (₹)</label>
                    <input
                      type="number"
                      min="1"
                      step="0.5"
                      value={targetPrice}
                      onChange={(e) => setTargetPrice(e.target.value === '' ? '' : Number(e.target.value))}
                      onBlur={() => setTargetPrice((v) => Math.max(1, Number(v) || 1))}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-emerald-200 bg-emerald-50/30 text-sm font-bold text-emerald-900 focus:bg-white focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 focus:outline-none tabular-nums"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-rose-700">Stop-Loss Reference (₹)</label>
                    <input
                      type="number"
                      min="1"
                      step="0.5"
                      value={stopLoss}
                      onChange={(e) => setStopLoss(e.target.value === '' ? '' : Number(e.target.value))}
                      onBlur={() => setStopLoss((v) => Math.max(1, Number(v) || 1))}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-rose-200 bg-rose-50/30 text-sm font-bold text-rose-900 focus:bg-white focus:border-rose-500 focus:ring-4 focus:ring-rose-500/10 focus:outline-none tabular-nums"
                    />
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'goal' && (
              <>
                {renderSliderRow(
                  'Target Wealth Goal',
                  formatINR(goalTarget),
                  500000,
                  50000000,
                  100000,
                  goalTarget,
                  setGoalTarget,
                  'Desired future corpus amount'
                )}
                {renderSliderRow(
                  'Years to Achieve Goal',
                  `${goalYears} Yrs`,
                  1,
                  30,
                  1,
                  goalYears,
                  setGoalYears
                )}
                {renderSliderRow(
                  'Assumed Annual Return (%)',
                  `${goalRate}% p.a.`,
                  6,
                  24,
                  0.5,
                  goalRate,
                  setGoalRate
                )}
              </>
            )}

            {/* Compliance Note */}
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-start gap-2 text-[11px] text-slate-500 leading-relaxed">
              <Info className="w-4 h-4 text-finblue-600 shrink-0 mt-0.5" />
              <span>
                Mathematical illustration only. Stock market &amp; mutual fund returns are subject to market risks and are <strong>not guaranteed</strong>.
              </span>
            </div>
          </div>

          {/* RIGHT LIVE OUTPUT + DONUT VISUAL */}
          <div className="lg:col-span-5 p-6 sm:p-8 bg-slate-50/60 flex flex-col justify-between space-y-6">
            
            {activeTab === 'sip' && (
              <>
                <BreakdownDonut
                  primaryPercent={sipResult.investedPct}
                  centerLabel="Est. Total Value"
                  centerValue={formatINR(sipResult.futureValue)}
                />
                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between p-3 rounded-2xl bg-white border border-slate-200/80">
                    <span className="flex items-center gap-2 font-semibold text-slate-600">
                      <span className="w-2.5 h-2.5 rounded-full bg-finblue-600" />
                      Total Invested
                    </span>
                    <strong className="text-sm font-extrabold text-navy-950 tabular-nums">{formatINR(sipResult.invested)}</strong>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-2xl bg-white border border-slate-200/80">
                    <span className="flex items-center gap-2 font-semibold text-slate-600">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                      Est. Wealth Gain
                    </span>
                    <strong className="text-sm font-extrabold text-emerald-700 tabular-nums">{formatINR(sipResult.estGain)}</strong>
                  </div>
                </div>
              </>
            )}

            {activeTab === 'lumpsum' && (
              <>
                <BreakdownDonut
                  primaryPercent={lumpResult.investedPct}
                  centerLabel="Est. Total Value"
                  centerValue={formatINR(lumpResult.futureValue)}
                />
                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between p-3 rounded-2xl bg-white border border-slate-200/80">
                    <span className="flex items-center gap-2 font-semibold text-slate-600">
                      <span className="w-2.5 h-2.5 rounded-full bg-finblue-600" />
                      Principal Invested
                    </span>
                    <strong className="text-sm font-extrabold text-navy-950 tabular-nums">{formatINR(lumpResult.invested)}</strong>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-2xl bg-white border border-slate-200/80">
                    <span className="flex items-center gap-2 font-semibold text-slate-600">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                      Compounded Gain
                    </span>
                    <strong className="text-sm font-extrabold text-emerald-700 tabular-nums">{formatINR(lumpResult.estGain)}</strong>
                  </div>
                </div>
              </>
            )}

            {activeTab === 'equity' && (
              <>
                <BreakdownDonut
                  primaryPercent={equityResult.riskPct}
                  primaryColor="#F43F5E"
                  secondaryColor="#10B981"
                  centerLabel="Capital Needed"
                  centerValue={formatINR(equityResult.capitalRequired)}
                />
                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between p-3 rounded-2xl bg-white border border-slate-200/80">
                    <span className="flex items-center gap-2 font-semibold text-slate-600">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                      Potential Upside ({equityResult.upsidePct}%)
                    </span>
                    <strong className="text-sm font-extrabold text-emerald-700 tabular-nums">+{formatINR(equityResult.potentialProfit)}</strong>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-2xl bg-white border border-slate-200/80">
                    <span className="flex items-center gap-2 font-semibold text-slate-600">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                      Defined Risk | R:R Ratio
                    </span>
                    <strong className="text-sm font-extrabold text-navy-950 tabular-nums">
                      -{formatINR(equityResult.maxRisk)} <span className="text-finblue-600 ml-1">(1 : {equityResult.rrRatio})</span>
                    </strong>
                  </div>
                </div>
              </>
            )}

            {activeTab === 'goal' && (
              <>
                <BreakdownDonut
                  primaryPercent={goalResult.investedPct}
                  centerLabel="Monthly SIP Req."
                  centerValue={formatINR(goalResult.requiredSip)}
                />
                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between p-3 rounded-2xl bg-white border border-slate-200/80">
                    <span className="flex items-center gap-2 font-semibold text-slate-600">
                      <span className="w-2.5 h-2.5 rounded-full bg-finblue-600" />
                      Total Outflow ({goalYears * 12} mos)
                    </span>
                    <strong className="text-sm font-extrabold text-navy-950 tabular-nums">{formatINR(goalResult.totalInvested)}</strong>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-2xl bg-white border border-slate-200/80">
                    <span className="flex items-center gap-2 font-semibold text-slate-600">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                      Est. Compounding Contribution
                    </span>
                    <strong className="text-sm font-extrabold text-emerald-700 tabular-nums">{formatINR(goalResult.estGain)}</strong>
                  </div>
                </div>
              </>
            )}

            {/* Action Buttons */}
            <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <Link
                to={externalTab ? '/register' : '/markets'}
                className="py-2.5 px-4 rounded-xl bg-navy-950 hover:bg-finblue-600 text-white font-bold text-xs shadow-sm transition-all flex items-center justify-center gap-1.5"
              >
                {externalTab ? 'Open Demat Account' : 'Explore Markets'} <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                to="/contact"
                className="py-2.5 px-4 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-navy-950 font-bold text-xs transition-all text-center"
              >
                Partner Demat Desk
              </Link>
            </div>

          </div>

        </div>
      </div>

    </section>
  );
};
