import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { X, Smartphone } from 'lucide-react';
import { useToast } from '../../context/ToastContext';

const DISMISS_KEY = 'growsmart_install_dismissed';

export const InstallAppBanner = () => {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [isStandalone, setIsStandalone] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const { pathname } = useLocation();
  const { toast } = useToast();

  useEffect(() => {
    const standalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      window.navigator?.standalone === true;
    setIsStandalone(Boolean(standalone));

    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
      toast?.success?.('GrowSmart app installed!');
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, [toast]);

  const isPortal = pathname.startsWith('/dashboard') || pathname.startsWith('/admin');

  if (dismissed || isStandalone || isPortal) return null;

  const handleDismiss = () => {
    setDismissed(true);
    setShowGuide(false);
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      try {
        const choice = await deferredPrompt.userChoice;
        if (choice?.outcome === 'accepted') {
          setDeferredPrompt(null);
          setDismissed(true);
        }
      } catch {
        // ignore prompt errors
      }
      return;
    }
    setShowGuide((prev) => !prev);
  };

  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;

  return (
    <div
      className={`fixed left-1/2 -translate-x-1/2 z-50 w-[calc(100%-1.5rem)] max-w-[430px] ${
        isPortal ? 'bottom-20 md:bottom-5' : 'bottom-4'
      }`}
    >
      {showGuide && (
        <div className="mb-2 rounded-2xl bg-white/95 backdrop-blur-xl border border-blue-200/90 p-3 text-xs text-slate-600 shadow-xl flex items-start gap-2.5">
          <Smartphone className="w-4 h-4 text-finblue-600 shrink-0 mt-0.5" />
          <div className="flex-1 leading-relaxed">
            {isIOS ? (
              <span>
                Tap the <strong className="text-navy-950">Share</strong> icon in Safari and select{' '}
                <strong className="text-finblue-600">Add to Home Screen</strong> to install GrowSmart.
              </span>
            ) : (
              <span>
                Open your browser menu (<strong className="text-navy-950">⋮</strong>) and tap{' '}
                <strong className="text-finblue-600">Install App / Add to Home Screen</strong> to install GrowSmart.
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setShowGuide(false)}
            className="text-slate-400 hover:text-navy-950 p-0.5"
            aria-label="Close install instructions"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="rounded-2xl bg-white/95 backdrop-blur-xl border border-slate-300/90 shadow-[0_16px_38px_-8px_rgba(15,23,42,0.18)] px-3.5 py-2.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-navy-950 via-[#0B1528] to-[#122244] border border-slate-700/40 p-1.5 flex items-center justify-center shrink-0 shadow-sm">
            <img src="/favicon.svg" alt="GrowSmart" className="w-full h-full object-contain" />
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-[13px] font-extrabold text-navy-950 truncate leading-tight">
              Grow<span className="text-finblue-600">Smart</span>
            </p>
            <p className="text-[11px] font-medium text-slate-500 truncate mt-0.5">
              Add App Icon to Home Screen
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleInstallClick}
            className="px-4 py-2 rounded-xl bg-finblue-600 hover:bg-finblue-700 text-white text-[11px] font-extrabold uppercase tracking-wider shadow-md shadow-finblue-600/25 transition-all active:scale-95"
          >
            INSTALL
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            className="p-1.5 rounded-lg text-slate-400 hover:text-navy-950 hover:bg-slate-100 transition-colors"
            aria-label="Dismiss install banner"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
