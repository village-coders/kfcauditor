import React from 'react';

export default function MobileContainer({ children }) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-[#f4f7f5] via-[#eef5f0] to-[#e6f0ea] flex flex-col justify-between">
      {/* Top Bar */}
      <div className="bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 py-2.5 flex items-center justify-between text-xs text-slate-600 shadow-2xs">
        <div className="flex items-center gap-2">
          <span className="font-bold text-[#064e2b] tracking-tight">KFC AUDITOR</span>
          <span className="text-slate-300">|</span>
          <span className="hidden sm:inline text-slate-500">Halal Food Authority (HFA) Portal</span>
        </div>
      </div>

      {/* Main Centered Area */}
      <div className="flex-1 flex items-center justify-center p-3 sm:p-6 md:p-8">
        <div className="w-full flex justify-center items-center">
          {children}
        </div>
      </div>

      {/* Footer */}
      <footer className="text-center py-3 text-[11px] text-gray-400">
        Halal Food Authority (HFA) &bull; KFC Auditing &amp; Compliance System
      </footer>
    </div>
  );
}
