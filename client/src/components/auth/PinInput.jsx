import React, { useRef, useState } from 'react';
import { KeyRound, Eye, EyeOff } from 'lucide-react';

/**
 * Reusable 6-digit numeric Security PIN input with auto-advance,
 * backspace navigation, paste support, and show/hide toggle.
 */
export const PinInput = ({
  value = '',
  onChange,
  label = '6-Digit Security PIN',
  hint = '',
  idPrefix = 'pin',
  length = 6,
}) => {
  const [showPin, setShowPin] = useState(false);
  const inputRefs = useRef([]);

  const digits = Array.from({ length }, (_, i) => value[i] || '');

  const updatePinAt = (index, char) => {
    const clean = char.replace(/\D/g, '');
    const arr = digits.slice();
    arr[index] = clean.slice(-1);
    const nextValue = arr.join('').slice(0, length);
    onChange(nextValue);

    if (clean && index < length - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      e.preventDefault();
      const arr = digits.slice();
      arr[index - 1] = '';
      onChange(arr.join(''));
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < length - 1) {
      e.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length);
    if (!pasted) return;
    onChange(pasted);
    const targetIdx = Math.min(pasted.length, length - 1);
    inputRefs.current[targetIdx]?.focus();
  };

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={`${idPrefix}-0`}
          className="text-xs font-bold text-slate-700 tracking-wide inline-flex items-center gap-1.5"
        >
          <KeyRound className="w-3.5 h-3.5 text-finblue-600" />
          <span>{label}</span>
        </label>

        <button
          type="button"
          onClick={() => setShowPin((prev) => !prev)}
          className="text-[11px] font-semibold text-slate-500 hover:text-finblue-600 inline-flex items-center gap-1 transition-colors"
        >
          {showPin ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
          <span>{showPin ? 'Hide' : 'Show'}</span>
        </button>
      </div>

      <div
        className="grid gap-2"
        style={{ gridTemplateColumns: `repeat(${length}, minmax(0, 1fr))` }}
        onPaste={handlePaste}
      >
        {digits.map((digit, idx) => (
          <input
            key={idx}
            id={`${idPrefix}-${idx}`}
            ref={(el) => {
              inputRefs.current[idx] = el;
            }}
            type={showPin ? 'text' : 'password'}
            inputMode="numeric"
            autoComplete={idx === 0 ? 'one-time-code' : 'off'}
            maxLength={1}
            value={digit}
            onChange={(e) => updatePinAt(idx, e.target.value)}
            onKeyDown={(e) => handleKeyDown(idx, e)}
            placeholder="•"
            className="h-10 w-full text-center text-sm font-extrabold tabular-nums rounded-xl border border-slate-200 bg-slate-50/70 text-navy-950 placeholder:text-slate-300 focus:bg-white focus:border-finblue-500 focus:ring-4 focus:ring-finblue-500/10 focus:outline-none transition-all"
          />
        ))}
      </div>

      {hint && <p className="text-[10.5px] text-slate-500">{hint}</p>}
    </div>
  );
};
