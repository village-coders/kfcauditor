import React, { useState, useEffect, useRef } from 'react';
import { Download, X, Share, PlusSquare, CheckCircle2, Smartphone, MoreVertical } from 'lucide-react';
import { useToast } from '../../context/ToastContext';

const DISMISS_KEY = 'kfc_auditor_pwa_dismissed_at';
const DISMISS_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function isRunningStandalone() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  );
}

function isIosDevice() {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent || '';
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

function isRecentlyDismissed() {
  try {
    const raw = localStorage.getItem(DISMISS_KEY);
    if (!raw) return false;
    return Date.now() - Number(raw) < DISMISS_COOLDOWN_MS;
  } catch {
    return false;
  }
}

export default function PwaInstallPrompt() {
  const toast = useToast();
  const promptRef = useRef(typeof window !== 'undefined' ? window.__deferredPwaPrompt : null);
  const [hasNativePrompt, setHasNativePrompt] = useState(Boolean(promptRef.current));
  const [showPopup, setShowPopup] = useState(false);
  const [iosMode, setIosMode] = useState(false);
  const [isInstalling, setIsInstalling] = useState(false);

  useEffect(() => {
    if (isRunningStandalone()) return;

    const ios = isIosDevice();
    setIosMode(ios);

    const syncDeferredPrompt = () => {
      if (window.__deferredPwaPrompt) {
        promptRef.current = window.__deferredPwaPrompt;
        setHasNativePrompt(true);
        if (!isRecentlyDismissed()) {
          setShowPopup(true);
        }
      }
    };

    const handleBeforeInstall = (e) => {
      e.preventDefault();
      window.__deferredPwaPrompt = e;
      promptRef.current = e;
      setHasNativePrompt(true);
      if (!isRecentlyDismissed()) {
        setTimeout(() => setShowPopup(true), 800);
      }
    };

    const handleAppInstalled = () => {
      setShowPopup(false);
      promptRef.current = null;
      window.__deferredPwaPrompt = null;
      setHasNativePrompt(false);
      try {
        localStorage.removeItem(DISMISS_KEY);
      } catch {
        // ignore
      }
      toast.success('KFC Auditor has been installed on your device.', 'App Installed');
    };

    const handleManualOpen = () => {
      if (isRunningStandalone()) return;
      if (window.__deferredPwaPrompt) {
        promptRef.current = window.__deferredPwaPrompt;
        setHasNativePrompt(true);
      }
      setShowPopup(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('kfc-pwa-prompt-ready', syncDeferredPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener('kfc-open-pwa-install', handleManualOpen);

    // Check if early listener in main.jsx already captured the prompt
    syncDeferredPrompt();

    // Auto-show install guide after 1.8s if not dismissed (covers iOS Safari & browsers before native prompt)
    let fallbackTimer = null;
    if (!isRecentlyDismissed()) {
      fallbackTimer = setTimeout(() => {
        if (!isRunningStandalone()) {
          setShowPopup(true);
        }
      }, 1800);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('kfc-pwa-prompt-ready', syncDeferredPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('kfc-open-pwa-install', handleManualOpen);
      if (fallbackTimer) clearTimeout(fallbackTimer);
    };
  }, [toast]);

  const handleDismiss = () => {
    setShowPopup(false);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // ignore
    }
  };

  const handleInstallClick = async () => {
    const deferred = promptRef.current || window.__deferredPwaPrompt;
    if (!deferred) return;
    setIsInstalling(true);
    try {
      deferred.prompt();
      const { outcome } = await deferred.userChoice;
      if (outcome === 'accepted') {
        setShowPopup(false);
        promptRef.current = null;
        window.__deferredPwaPrompt = null;
        setHasNativePrompt(false);
      } else {
        handleDismiss();
      }
    } finally {
      setIsInstalling(false);
    }
  };

  if (!showPopup || isRunningStandalone()) return null;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center p-3.5 sm:p-4 bg-slate-950/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pwa-install-title"
    >
      <div className="w-full max-w-[400px] bg-white rounded-3xl shadow-2xl border border-slate-200/90 overflow-hidden">
        {/* Top Forest Emerald Header */}
        <div className="bg-gradient-to-br from-[#064e2b] via-[#085c33] to-[#0b6b3c] text-white px-5 pt-5 pb-4 relative">
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Close install popup"
            className="absolute top-3.5 right-3.5 p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-emerald-100 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-3.5 pr-7">
            <img
              src="/icons/icon-192.png"
              alt="KFC Auditor App Icon"
              className="w-16 h-16 rounded-2xl shadow-lg ring-2 ring-white/25 object-cover shrink-0 bg-[#064e2b]"
            />
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/15 text-[10px] font-bold uppercase tracking-wider text-emerald-100 mb-1">
                <Smartphone className="w-3 h-3" />
                Install App
              </span>
              <h3
                id="pwa-install-title"
                className="text-base sm:text-lg font-extrabold tracking-tight leading-tight"
              >
                KFC Auditor
              </h3>
              <p className="text-[11px] text-emerald-100/90 mt-0.5">
                Halal Food Authority Field Portal
              </p>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          <div className="space-y-2 text-xs text-slate-600">
            {[
              'One-tap launch directly from your home screen',
              'Full-screen app experience with fast on-site loading',
              'Auto-saves checklist drafts while inspecting stores'
            ].map((item) => (
              <div key={item} className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span className="leading-snug">{item}</span>
              </div>
            ))}
          </div>

          {hasNativePrompt ? (
            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleDismiss}
                className="flex-1 py-2.5 px-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold text-xs sm:text-sm cursor-pointer transition-colors"
              >
                Not Now
              </button>
              <button
                type="button"
                disabled={isInstalling}
                onClick={handleInstallClick}
                className="flex-[1.4] py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#064e2b] to-[#0b663a] hover:from-[#053e22] hover:to-[#08532f] text-white font-bold text-xs sm:text-sm shadow-md shadow-emerald-950/20 inline-flex items-center justify-center gap-2 disabled:opacity-70 cursor-pointer transition-all"
              >
                <Download className="w-4 h-4" />
                <span>{isInstalling ? 'Installing...' : 'Install App'}</span>
              </button>
            </div>
          ) : iosMode ? (
            <div className="p-3.5 rounded-2xl bg-emerald-50/80 border border-emerald-200/80 space-y-2 text-xs text-slate-700">
              <div className="font-bold text-[#064e2b]">Install on iPhone / iPad:</div>
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-[#064e2b] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                  1
                </span>
                <span>
                  Tap the <Share className="w-3.5 h-3.5 inline mx-0.5 text-sky-600" />{' '}
                  <strong>Share</strong> button in Safari.
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-[#064e2b] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                  2
                </span>
                <span>
                  Tap <PlusSquare className="w-3.5 h-3.5 inline mx-0.5 text-[#064e2b]" />{' '}
                  <strong>Add to Home Screen</strong>.
                </span>
              </div>
              <button
                type="button"
                onClick={handleDismiss}
                className="w-full mt-2 py-2.5 rounded-xl bg-[#064e2b] hover:bg-[#053e22] text-white font-bold text-xs cursor-pointer transition-colors"
              >
                Got It
              </button>
            </div>
          ) : (
            <div className="p-3.5 rounded-2xl bg-emerald-50/80 border border-emerald-200/80 space-y-2 text-xs text-slate-700">
              <div className="font-bold text-[#064e2b]">How to Install KFC Auditor:</div>
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-[#064e2b] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                  1
                </span>
                <span>
                  Click the browser menu <MoreVertical className="w-3.5 h-3.5 inline mx-0.5 text-slate-700" /> or the{' '}
                  <strong>Install</strong> icon in the address bar.
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-[#064e2b] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                  2
                </span>
                <span>
                  Select <strong>Install KFC Auditor</strong> / <strong>Add to Home screen</strong>.
                </span>
              </div>
              <button
                type="button"
                onClick={handleDismiss}
                className="w-full mt-2 py-2.5 rounded-xl bg-[#064e2b] hover:bg-[#053e22] text-white font-bold text-xs cursor-pointer transition-colors"
              >
                Got It
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
