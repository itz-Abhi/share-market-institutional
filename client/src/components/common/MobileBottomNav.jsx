import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  BookmarkCheck,
  Home,
  LayoutDashboard,
  MessageSquare,
  ShieldCheck,
  TrendingUp,
  UserCheck
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

/**
 * Native App-Style Mobile Bottom Tab Bar (< 768px only).
 * Keeps Desktop layouts untouched while providing thumb-friendly navigation inside WebView / mobile browsers.
 */
export const MobileBottomNav = () => {
  const { user } = useAuth();

  const tabs = user
    ? [
        { to: '/', label: 'Home', icon: Home, end: true },
        { to: '/markets', label: 'Markets', icon: TrendingUp },
        { to: '/dashboard/watchlist', label: 'Watchlist', icon: BookmarkCheck },
        { to: '/dashboard/enquiries', label: 'Enquiries', icon: MessageSquare },
        { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, end: true }
      ]
    : [
        { to: '/', label: 'Home', icon: Home, end: true },
        { to: '/markets', label: 'Markets', icon: TrendingUp },
        { to: '/register', label: 'Open Demat', icon: ShieldCheck, highlight: true },
        { to: '/contact', label: 'Contact', icon: MessageSquare },
        { to: '/login', label: 'Sign In', icon: UserCheck }
      ];

  return (
    <nav
      aria-label="Mobile App Navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-50 bg-white/95 backdrop-blur-xl border-t border-slate-200/90 shadow-[0_-8px_24px_-6px_rgba(15,23,42,0.1)] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5 h-[62px] max-w-md mx-auto px-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 min-h-[44px] rounded-xl transition-all select-none ${
                  isActive
                    ? 'text-finblue-600'
                    : tab.highlight
                    ? 'text-navy-950'
                    : 'text-slate-500 hover:text-slate-900'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <div
                    className={`flex items-center justify-center w-8 h-7 rounded-full transition-all ${
                      tab.highlight
                        ? isActive
                          ? 'bg-finblue-600 text-white shadow-sm'
                          : 'bg-finblue-50 text-finblue-700 border border-finblue-200'
                        : isActive
                        ? 'bg-finblue-50 text-finblue-600'
                        : ''
                    }`}
                  >
                    <Icon className="w-[18px] h-[18px]" strokeWidth={isActive ? 2.4 : 2} />
                  </div>
                  <span
                    className={`text-[10px] leading-none tracking-tight truncate max-w-full px-0.5 ${
                      isActive ? 'font-bold text-finblue-700' : 'font-semibold'
                    }`}
                  >
                    {tab.label}
                  </span>
                </>
              )}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
};
