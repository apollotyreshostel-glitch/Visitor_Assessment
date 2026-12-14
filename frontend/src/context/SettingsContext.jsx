import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiClient } from '../api/client';

export const HOSTEL_DEFAULT_APPEARANCE = {
  primaryColor: '#7C3AED',
  secondaryColor: '#5B21B6',
  accentColor: '#8B5CF6',
  sidebarBg: '#3B0F63',
  sidebarTextColor: '#EDE6FA',
  buttonPrimaryBg: '#7C3AED',
  buttonPrimaryText: '#FFFFFF',
  appBackground: '#FBFAFD',
  themeMode: 'light',
  logoUrl: '',
  faviconUrl: ''
};

const DEFAULT_CONTENT = {
  appTitle: 'Apollo Tyres Visitor Assessment',
  dashboardHeading: 'Visitor Safety & Assessment Overview',
  loginTitle: 'Apollo Tyres Corporate Portal',
  loginSubtitle: 'Sign in with your authorized corporate account',
  visitorRegistrationHeading: 'Apollo Tyres Visitor Registration & Safety Assessment',
  instructionMessage: 'Please complete all five steps carefully before entering the premises.',
  footerText: 'Apollo Tyres Ltd. — Visitor Safety & Compliance Portal',
  announcementBanner: '',
  buAreas: [
    'Plant Operations',
    'Manufacturing',
    'Engineering & Maintenance',
    'Quality Assurance',
    'Warehouse & Logistics',
    'Corporate & Admin'
  ],
  declarationAcknowledgementText:
    'I hereby declare that I understood and accepted the requirements of Apollo Tyres Ltd and abide by the rules and Regulations.'
};

const hex = (h) => {
  const clean = String(h || '#7C3AED').replace('#', '');
  const n = parseInt(clean.length === 6 ? clean : '7C3AED', 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const toHex = (a) =>
  '#' + a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const mix = (c, w, p) => {
  const a = hex(c);
  const b = hex(w);
  return toHex(a.map((v, i) => v + (b[i] - v) * p));
};

const SettingsContext = createContext(null);

export function applyAppearanceToDocument(appearance, appTitle) {
  const root = document.documentElement;
  const a = { ...HOSTEL_DEFAULT_APPEARANCE, ...(appearance || {}) };

  root.style.setProperty('--color-primary', a.primaryColor);
  root.style.setProperty('--color-secondary', a.secondaryColor);
  root.style.setProperty('--color-accent', a.accentColor);
  root.style.setProperty('--color-sidebar-bg', a.sidebarBg);
  root.style.setProperty('--color-sidebar-text', a.sidebarTextColor);
  root.style.setProperty('--color-btn-primary-bg', a.buttonPrimaryBg);
  root.style.setProperty('--color-btn-primary-text', a.buttonPrimaryText);
  root.style.setProperty('--color-app-bg', a.appBackground);

  // Sync Hostel Management derived palette variables
  root.style.setProperty('--purple-600', a.primaryColor);
  root.style.setProperty('--purple-700', mix(a.primaryColor, '#000000', 0.2));
  root.style.setProperty('--purple-500', mix(a.primaryColor, '#ffffff', 0.18));
  root.style.setProperty('--purple-100', mix(a.primaryColor, '#ffffff', 0.86));
  root.style.setProperty('--purple-50', mix(a.primaryColor, '#ffffff', 0.95));
  root.style.setProperty('--purple-900', a.sidebarBg);
  root.style.setProperty('--bg-soft', a.appBackground);

  if (a.themeMode === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  if (appTitle) {
    document.title = appTitle;
  }

  if (a.faviconUrl) {
    let link = document.querySelector("link[rel~='icon']");
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.href = a.faviconUrl;
  }
}

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState({
    appearance: HOSTEL_DEFAULT_APPEARANCE,
    content: DEFAULT_CONTENT,
    qrActive: true,
    validityConfigured: false,
    questionnairePublished: false
  });
  const [loading, setLoading] = useState(true);

  const refreshSettings = useCallback(async () => {
    try {
      const res = await apiClient.get('/settings/public');
      const data = res.data.data;
      setSettings(data);
      applyAppearanceToDocument(data.appearance, data.content?.appTitle);
    } catch {
      applyAppearanceToDocument(HOSTEL_DEFAULT_APPEARANCE, DEFAULT_CONTENT.appTitle);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSettings();
  }, [refreshSettings]);

  return (
    <SettingsContext.Provider value={{ settings, loading, refreshSettings }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside SettingsProvider');
  return ctx;
}
