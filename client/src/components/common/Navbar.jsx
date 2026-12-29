import React, { useState } from 'react';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { FinvexaLogo } from './FinvexaLogo';
import {
  TrendingUp, User, LogOut, LayoutDashboard, Shield,
  Menu, X, ChevronDown, Sparkles, ArrowRight, BookmarkCheck,
  FileText
} from 'lucide-react';

export const Navbar = () => {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);

  const isCalculatorActive = location.pathname === '/' && location.hash === '#calculator';
  const isPricingActive = location.pathname === '/' && location.hash === '#pricing';

  const scrollToHomeSection = (sectionId) => {
    setMobileMenuOpen(false);
    const hashUrl = `/#${sectionId}`;
    if (location.pathname === '/') {
      navigate(hashUrl, { replace: true });
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      navigate(hashUrl);
    }
  };

  const handleLogout = async () => {
    await logout();
    setUserDropdownOpen(false);
    navigate('/');
  };

  const navLinkClass = ({ isActive }) =>
    `text-xs transition-all px-3.5 lg:px-4 py-1.5 rounded-full whitespace-nowrap ${
      isActive
        ? 'bg-navy-950 text-white font-bold shadow-xs'
        : 'text-slate-600 hover:text-navy-950 hover:bg-slate-200/60 font-semibold'
    }`;

  return (
    <header className="sticky top-0 z-50 bg-[#E8EDF5]/90 backdrop-blur-xl border-b border-slate-300/80 transition-all pt-[env(safe-area-inset-top)]">
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14 sm:h-[68px]">
          
          {/* Professional GrowSmart Logo (compact on <380px mobile, standard md on sm+) */}
          <div className="sm:hidden shrink-0">
            <FinvexaLogo size="sm" />
          </div>
          <div className="hidden sm:block shrink-0">
            <FinvexaLogo size="md" />
          </div>

          {/* Desktop Navigation Links (Centered Floating Pill Dock) */}
          <nav className="hidden md:flex items-center gap-0.5 lg:gap-1 bg-white/75 backdrop-blur-md p-1 rounded-full border border-slate-300/80 shadow-2xs">
            <NavLink
              to="/"
              end
              onClick={() => {
                if (location.pathname === '/') {
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }
              }}
              className={({ isActive }) =>
                navLinkClass({ isActive: isActive && !isCalculatorActive && !isPricingActive })
              }
            >
              Home
            </NavLink>
            <NavLink to="/products" className={navLinkClass}>Products</NavLink>
            <NavLink to="/about" className={navLinkClass}>About</NavLink>
            <button
              type="button"
              onClick={() => scrollToHomeSection('calculator')}
              className={navLinkClass({ isActive: isCalculatorActive })}
            >
              Calculator
            </button>
            <button
              type="button"
              onClick={() => scrollToHomeSection('pricing')}
              className={navLinkClass({ isActive: isPricingActive })}
            >
              Pricing
            </button>
            <NavLink to="/contact" className={navLinkClass}>Contact</NavLink>
          </nav>

          {/* Desktop Navigation & Right Actions */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {user ? (
              <div className="relative">
                <button
                  onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-slate-300/80 bg-white/90 hover:bg-white transition-all shadow-xs"
                >
                  <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-navy-900 to-finblue-600 text-white flex items-center justify-center text-xs font-black shadow-2xs">
                    {user.full_name?.charAt(0).toUpperCase() || 'U'}
                  </div>
                  <span className="text-xs font-bold text-slate-800 max-w-[120px] truncate hidden sm:inline">
                    {user.full_name}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>

                {userDropdownOpen && (
                  <div
                    className="absolute right-0 mt-2 w-60 bg-white rounded-2xl shadow-xl border border-slate-200 py-2 z-50 animate-in fade-in zoom-in-95 duration-100 divide-y divide-slate-100"
                    onMouseLeave={() => setUserDropdownOpen(false)}
                  >
                    <div className="px-4 py-2.5">
                      <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Signed in as</p>
                      <p className="text-xs font-bold text-navy-950 truncate mt-0.5">{user.email}</p>
                      <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-blue-50 text-finblue-700 border border-blue-200">
                        {isAdmin ? 'Administrator' : 'Verified Investor'}
                      </span>
                    </div>

                    <div className="py-1">
                      <Link
                        to="/dashboard"
                        onClick={() => setUserDropdownOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-finblue-600 transition-colors"
                      >
                        <LayoutDashboard className="w-4 h-4 text-finblue-600" />
                        Investor Dashboard
                      </Link>

                      <Link
                        to="/dashboard/watchlist"
                        onClick={() => setUserDropdownOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-finblue-600 transition-colors"
                      >
                        <BookmarkCheck className="w-4 h-4 text-amber-500" />
                        Saved Watchlist
                      </Link>

                      <Link
                        to="/dashboard/enquiries"
                        onClick={() => setUserDropdownOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-finblue-600 transition-colors"
                      >
                        <FileText className="w-4 h-4 text-emerald-600" />
                        My Broker Enquiries
                      </Link>
                      {isAdmin && (
                        <Link
                          to="/admin"
                          onClick={() => setUserDropdownOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2 text-xs font-bold text-amber-700 hover:bg-amber-50 transition-colors"
                        >
                          <Shield className="w-4 h-4 text-amber-600" />
                          Admin Console
                        </Link>
                      )}
                    </div>

                    <div className="pt-1">
                      <button
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2.5 px-4 py-2 text-xs text-rose-600 hover:bg-rose-50 transition-colors text-left font-semibold"
                      >
                        <LogOut className="w-4 h-4" />
                        Sign Out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
                <Link
                  to="/login"
                  className="text-[11px] sm:text-xs font-bold text-slate-700 hover:text-navy-950 transition-colors px-2 sm:px-3 py-1.5 rounded-full hover:bg-slate-200/50 whitespace-nowrap"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  title="Partner-facilitated Demat enquiry & investor onboarding"
                  className="inline-flex items-center gap-1 px-2.5 sm:px-5 py-1.5 sm:py-2 rounded-full text-[11px] sm:text-xs font-bold text-white bg-finblue-600 hover:bg-finblue-700 shadow-md shadow-finblue-600/20 hover:scale-[1.02] active:scale-95 transition-all group whitespace-nowrap"
                >
                  <span>Open Demat</span>
                  <ArrowRight className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-blue-200 group-hover:translate-x-0.5 transition-transform hidden sm:inline" />
                </Link>
              </div>
            )}

            {/* Mobile menu toggle */}
            <div className="flex md:hidden items-center ml-1">
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="p-2 rounded-xl text-slate-700 hover:text-navy-950 hover:bg-white/80 border border-slate-300/80 transition-colors"
                aria-label="Toggle menu"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>

        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-300/80 bg-[#E8EDF5]/98 backdrop-blur-xl px-4 pt-3 pb-6 space-y-2 text-xs shadow-xl animate-in slide-in-from-top-2 duration-150">
          <Link to="/" onClick={() => setMobileMenuOpen(false)} className="block py-2.5 px-3 rounded-xl text-slate-700 hover:bg-white font-bold">Home</Link>
          <Link to="/products" onClick={() => setMobileMenuOpen(false)} className="block py-2.5 px-3 rounded-xl text-slate-700 hover:bg-white font-bold">Products</Link>
          <Link to="/about" onClick={() => setMobileMenuOpen(false)} className="block py-2.5 px-3 rounded-xl text-slate-700 hover:bg-white font-bold">About Us</Link>
          <button type="button" onClick={() => scrollToHomeSection('calculator')} className="w-full text-left block py-2.5 px-3 rounded-xl text-slate-700 hover:bg-white font-bold">Calculator</button>
          <button type="button" onClick={() => scrollToHomeSection('pricing')} className="w-full text-left block py-2.5 px-3 rounded-xl text-slate-700 hover:bg-white font-bold">Pricing</button>
          <Link to="/contact" onClick={() => setMobileMenuOpen(false)} className="block py-2.5 px-3 rounded-xl text-slate-700 hover:bg-white font-bold">Contact</Link>
          <Link to="/faq" onClick={() => setMobileMenuOpen(false)} className="block py-2.5 px-3 rounded-xl text-slate-700 hover:bg-white font-bold">Knowledge Base &amp; FAQ</Link>

          <div className="pt-2 border-t border-slate-300/70 flex flex-wrap gap-3 px-2 text-[11px] font-semibold text-slate-500">
            <Link to="/terms" onClick={() => setMobileMenuOpen(false)} className="hover:text-finblue-600">Terms</Link>
            <Link to="/privacy" onClick={() => setMobileMenuOpen(false)} className="hover:text-finblue-600">Privacy</Link>
            <Link to="/disclaimer" onClick={() => setMobileMenuOpen(false)} className="hover:text-finblue-600">Disclaimer</Link>
            <Link to="/risk-disclosure" onClick={() => setMobileMenuOpen(false)} className="hover:text-finblue-600">Risk Disclosure</Link>
          </div>
          
          {user && (
            <div className="pt-3 border-t border-slate-300 space-y-1.5">
              <Link to="/dashboard" onClick={() => setMobileMenuOpen(false)} className="block py-2.5 px-3 rounded-xl bg-white text-navy-950 font-bold">
                Investor Dashboard
              </Link>
              <Link to="/dashboard/watchlist" onClick={() => setMobileMenuOpen(false)} className="block py-2 px-3 rounded-xl text-slate-700 hover:bg-white font-semibold">
                Saved Watchlist
              </Link>
              <Link to="/dashboard/enquiries" onClick={() => setMobileMenuOpen(false)} className="block py-2 px-3 rounded-xl text-slate-700 hover:bg-white font-semibold">
                My Enquiries
              </Link>
              {isAdmin && (
                <Link to="/admin" onClick={() => setMobileMenuOpen(false)} className="block py-2 px-3 rounded-xl bg-amber-50 text-amber-800 font-bold">
                  Admin Console
                </Link>
              )}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleLogout();
                }}
                className="w-full text-left py-2.5 px-3 rounded-xl text-rose-600 hover:bg-rose-50 font-bold"
              >
                Sign Out
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
};
