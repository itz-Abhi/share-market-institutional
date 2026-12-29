import React from 'react';
import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { FinvexaLogo } from './FinvexaLogo';

const FOOTER_LINKS = [
  { label: 'About Us', to: '/about' },
  { label: 'Contact Us', to: '/contact' },
  { label: 'Pricing', to: '/#pricing' },
  { label: 'Privacy Policy', to: '/privacy' },
  { label: 'Risk Disclosure', to: '/risk-disclosure' },
];

export const Footer = () => {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-white border-t border-slate-200/80 text-slate-700">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-4">
        <div className="flex flex-col lg:flex-row items-center justify-between gap-4">
          {/* Left: Brand Logo + Divider + Inline Links */}
          <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center lg:justify-start gap-y-3 gap-x-3 sm:gap-x-4 w-full lg:w-auto">
            <FinvexaLogo size="sm" showTagline={false} variant="light" />

            <span className="hidden sm:inline text-slate-300 select-none">|</span>

            <nav aria-label="Footer navigation" className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 sm:gap-x-0 sm:gap-y-1.5">
              {FOOTER_LINKS.map((item, idx) => (
                <React.Fragment key={item.label}>
                  {idx > 0 && <span className="hidden sm:inline text-slate-300 mx-2.5 select-none">|</span>}
                  <Link
                    to={item.to}
                    className="text-xs sm:text-[13px] font-medium text-slate-600 hover:text-navy-950 transition-colors whitespace-nowrap"
                  >
                    {item.label}
                  </Link>
                </React.Fragment>
              ))}
            </nav>
          </div>

          {/* Right: Tagline + Copyright */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-3 w-full lg:w-auto pt-3 sm:pt-0 border-t border-slate-100 lg:border-t-0">
            <p className="inline-flex items-center gap-1.5 text-xs sm:text-[13px] font-medium text-slate-600">
              <span>Invest Today. Prosper Tomorrow.</span>
              <Heart className="w-3.5 h-3.5 text-emerald-500 fill-emerald-500 shrink-0" />
            </p>
            <span className="hidden sm:inline text-slate-300 select-none">|</span>
            <span className="text-xs text-slate-500 whitespace-nowrap">&copy; {currentYear} GrowSmart</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
