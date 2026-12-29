import React, { useId } from 'react';
import { Link } from 'react-router-dom';

export const FinvexaLogo = ({
  size = 'md',
  showTagline = false, // Tagline intentionally omitted per user preference
  showWordmark = true,
  variant = 'light',
  className = '',
  linkTo = '/',
}) => {
  const uid = useId().replace(/:/g, '');
  const isDark = variant === 'dark';

  const dimensions = {
    sm: { text: 'text-[19px]', arrowW: 'w-[54px]', arrowH: 'h-[15px]', arrowTop: '-top-[13px]', arrowLeft: 'left-[10px]', pt: 'pt-[11px]', iconBox: 28 },
    md: { text: 'text-[23px]', arrowW: 'w-[66px]', arrowH: 'h-[18px]', arrowTop: '-top-[16px]', arrowLeft: 'left-[12px]', pt: 'pt-[13px]', iconBox: 34 },
    lg: { text: 'text-[29px]', arrowW: 'w-[82px]', arrowH: 'h-[22px]', arrowTop: '-top-[20px]', arrowLeft: 'left-[15px]', pt: 'pt-[16px]', iconBox: 44 },
  }[size] || { text: 'text-[23px]', arrowW: 'w-[66px]', arrowH: 'h-[18px]', arrowTop: '-top-[16px]', arrowLeft: 'left-[12px]', pt: 'pt-[13px]', iconBox: 34 };

  void showTagline;

  const content = showWordmark ? (
    <div className={`inline-flex items-center group select-none ${dimensions.pt} ${className}`}>
      <div className="relative inline-flex items-baseline leading-none">
        {/* Original GrowSmart Curved Upward Swoosh Arrow, cleanly above "Grow" in GrowSmart theme colors */}
        <svg
          viewBox="0 0 110 34"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={`absolute ${dimensions.arrowTop} ${dimensions.arrowLeft} ${dimensions.arrowW} ${dimensions.arrowH} pointer-events-none transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5`}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`gsSwoosh-${uid}`} x1="0%" y1="90%" x2="95%" y2="10%">
              <stop offset="0%" stopColor={isDark ? '#93C5FD' : '#070D1B'} />
              <stop offset="50%" stopColor={isDark ? '#60A5FA' : '#1D4ED8'} />
              <stop offset="100%" stopColor={isDark ? '#3B82F6' : '#2563EB'} />
            </linearGradient>
            <linearGradient id={`gsHead-${uid}`} x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={isDark ? '#3B82F6' : '#1D4ED8'} />
              <stop offset="75%" stopColor={isDark ? '#60A5FA' : '#2563EB'} />
              <stop offset="100%" stopColor="#10B981" />
            </linearGradient>
          </defs>

          {/* Upper tapered growth arc */}
          <path
            d="M 2 32 C 22 19, 48 13, 72 12 L 70 16.5 C 47 17.5, 24 22.5, 2 32 Z"
            fill={`url(#gsSwoosh-${uid})`}
          />

          {/* Lower secondary dynamic swoosh + arrowhead */}
          <path
            d="M 38 32 C 54 25, 67 18, 78 10.5 L 70 7 L 99 2 L 91 25 L 85 18 C 72 24.5, 57 29.5, 38 32 Z"
            fill={`url(#gsHead-${uid})`}
          />
        </svg>

        {/* GrowSmart Wordmark (No tagline below) */}
        <span
          className={`${dimensions.text} font-extrabold tracking-[-0.03em] leading-none ${
            isDark ? 'text-white' : 'text-navy-950'
          }`}
        >
          Grow
        </span>
        <span
          className={`${dimensions.text} font-extrabold tracking-[-0.03em] leading-none ${
            isDark ? 'text-blue-400' : 'text-finblue-600'
          }`}
        >
          Smart
        </span>
      </div>
    </div>
  ) : (
    <div
      style={{ width: dimensions.iconBox, height: dimensions.iconBox }}
      className={`shrink-0 rounded-xl bg-gradient-to-br from-navy-950 via-[#0B1528] to-[#122244] p-1.5 shadow-md shadow-navy-950/20 group-hover:scale-105 transition-transform duration-200 flex items-center justify-center border relative overflow-hidden ${
        isDark ? 'border-blue-400/30' : 'border-slate-700/40'
      } ${className}`}
    >
      <svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
        <defs>
          <linearGradient id={`gsIcon-${uid}`} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#2563EB" />
            <stop offset="60%" stopColor="#3B82F6" />
            <stop offset="100%" stopColor="#10B981" />
          </linearGradient>
        </defs>
        <path
          d="M 4 23.5 C 9.5 17, 16 14, 22.5 13 L 21.5 16 C 15.5 17, 10 19.5, 4 23.5 Z"
          fill="#60A5FA"
        />
        <path
          d="M 10 25.5 C 15.5 22.5, 20 18.5, 24 12 L 19.5 10 L 28 6.5 L 26.5 15.5 L 24 12.5 C 20 18.5, 15.5 22.5, 10 25.5 Z"
          fill={`url(#gsIcon-${uid})`}
        />
      </svg>
    </div>
  );

  if (linkTo) {
    return (
      <Link to={linkTo} aria-label="GrowSmart Homepage" className="inline-flex items-center">
        {content}
      </Link>
    );
  }

  return content;
};
