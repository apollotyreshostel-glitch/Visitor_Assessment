import React from 'react';
import { useSettings } from '../../context/SettingsContext';

export function BrandLogo({ compact = false, lightText = false }) {
  const { settings } = useSettings();
  const logoSrc = settings?.appearance?.logoUrl || '/favicon.png';
  const appTitle = settings?.content?.appTitle || 'Apollo Tyres Visitor Assessment';

  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <div className="h-9 w-9 rounded-[10px] bg-white p-[3px] flex items-center justify-center shrink-0 border border-[var(--border)] shadow-sm">
        <img
          src={logoSrc}
          alt={appTitle}
          className="h-full w-full object-contain"
        />
      </div>
      {!compact && (
        <div className="min-w-0">
          <div
            className={`font-head text-[14.5px] font-extrabold tracking-tight leading-tight truncate ${
              lightText ? 'text-white' : 'text-[var(--purple-900)] dark:text-purple-200'
            }`}
          >
            APOLLO TYRES
          </div>
          <div
            className={`text-[11px] font-medium truncate ${
              lightText ? 'text-[#C9B9E8]' : 'text-[var(--gray-500)] dark:text-slate-400'
            }`}
          >
            Visitor Assessment
          </div>
        </div>
      )}
    </div>
  );
}
