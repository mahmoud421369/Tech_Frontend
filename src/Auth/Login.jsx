import React, { useState, useCallback, useMemo, useEffect, useRef, memo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FiMail, FiLock, FiEye, FiEyeOff, FiArrowLeft, FiRefreshCw, FiDollarSign,
  FiCheckCircle, FiAlertTriangle, FiShield, FiMinus, FiPlus, FiX, FiClock,
  FiTool, FiShoppingBag, FiPackage, FiSmartphone, FiMonitor, FiCpu, FiHardDrive,
  FiTruck, FiShoppingCart, FiSettings, FiBattery, FiHeadphones, FiWatch, FiCamera,
  FiPrinter, FiCreditCard, FiClipboard, FiZap, FiBox, FiTag, FiPercent, FiStar,
  FiTablet, FiWifi, FiMapPin, FiHome, FiGift, FiLayers, FiSearch, FiCheckSquare,
  FiDisc, FiServer, FiPhone, FiSpeaker, FiTv, FiBarChart2,
} from 'react-icons/fi';
import { gsap } from 'gsap';
import Lenis from 'lenis';
import api from '../common/api/api';
import queryClient from '../common/utils/queryClient';
import logo from '../common/images/tech-restore-logo.webp';
import useAuthStore from '../common/store/Auth';
import { redirectFor, canAccessArea, SHOP_ROLES } from '../common/utils/authSession';
import {
  markGoogleSignIn, recoverGoogleSession, hasGoogleMark, clearGoogleMark, applySession,
} from '../common/utils/googleSession';
import { useModalLock } from '../components/user/ListingKit';
import { EXTRAS_CSS, Toaster, toast } from '../components/user/UiExtras';
import enTranslations from '../locales/en/translation.json';
import arTranslations from '../locales/ar/translation.json';
import frTranslations from '../locales/fr/translation.json';
import { useAppLanguage, languageDirection } from '../common/utils/useAppLanguage';
import AuthToggles, { useAuthTheme } from '../components/auth/AuthToggles';

const LENIS_KEY = '__trLenis';
const FONT_URL = 'https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&family=Cairo:wght@400;600;700;800&display=swap';
const REDUCED_Q = '(prefers-reduced-motion: reduce)';

const AUTH_CSS = `
@font-face{font-family:'Poppins Fallback';src:local('Arial'),local('Helvetica');size-adjust:112.6%;ascent-override:93.4%;descent-override:35.2%;line-gap-override:7.4%}
html.lenis,html.lenis body{height:auto}
.lenis.lenis-smooth{scroll-behavior:auto!important}
.lenis.lenis-smooth [data-lenis-prevent]{overscroll-behavior:contain}
.lenis.lenis-stopped{overflow:clip}
.lg{--pg:#f4f5f7;--sf:#ffffff;--sf2:#f3f4f6;--tx:#052e1e;--mu:rgba(5,46,30,.74);--ln:#e5e7eb;--bd:#e5e7eb;--acc:#059669;--ring:#047857;--good:#047857;--hi:rgba(255,255,255,.8);--scrim:rgba(0,0,0,.55);--err:#be123c;--card:var(--sf);--soft:var(--sf2);--txt:var(--tx);--mut:var(--mu);--line:var(--ln);background:var(--pg);color:var(--tx);color-scheme:light;font-family:'Poppins','Poppins Fallback',ui-sans-serif,system-ui,-apple-system,'Segoe UI','Cairo',sans-serif;font-kerning:normal;font-synthesis:none;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;-webkit-text-size-adjust:100%;text-size-adjust:100%;text-rendering:optimizeLegibility;-webkit-tap-highlight-color:transparent}
.lg-dark{--pg:#0a120e;--sf:#111d17;--sf2:#1a2b22;--tx:#f2fbf6;--mu:rgba(242,251,246,.72);--ln:#26372e;--bd:#33463b;--acc:#39ff88;--ring:#39ff88;--good:#39ff88;--hi:rgba(255,255,255,.08);--scrim:rgba(0,0,0,.72);--err:#fb7185;color-scheme:dark}
.lg-solid{background-color:var(--sf,#ffffff)!important;opacity:1}
.lg[lang=ar]{font-family:'Cairo','Poppins',ui-sans-serif,system-ui,sans-serif}
.lg[lang=ar] *{letter-spacing:0!important}
.lg[lang=ar] :is(h1,h2,h3){line-height:1.45}
.lg :is(h1,h2,h3){text-wrap:balance}
.lg :is(p,dd){text-wrap:pretty}
.lg a,.lg button{text-decoration:none}
.lg button,.lg input{font-family:inherit}
.lg input:-webkit-autofill{-webkit-text-fill-color:var(--tx);box-shadow:0 0 0 1000px var(--sf2) inset;caret-color:var(--tx)}
.lg select option{background:var(--sf);color:var(--tx)}
@keyframes lgShimmer{from{transform:translateX(-100%)}to{transform:translateX(100%)}}
.lg-sk{overflow:hidden;border-radius:8px;background:var(--sf2)}
.lg-sk:not(.absolute){position:relative}
.lg-sk::after{content:"";position:absolute;inset:0;transform:translateX(-100%);background:linear-gradient(90deg,transparent,var(--hi),transparent);animation:lgShimmer 1.3s ease-in-out infinite}
.lg[dir=rtl] .lg-sk::after{animation-direction:reverse}
@keyframes lgPop{from{opacity:0;transform:translateY(-6px) scale(.98)}to{opacity:1;transform:none}}
.lg-pop{animation:lgPop .16s cubic-bezier(.2,.8,.2,1) both;transform-origin:top}
@keyframes lgShake{0%,100%{transform:none}25%{transform:translateX(-5px)}50%{transform:translateX(4px)}75%{transform:translateX(-2px)}}
.lg-shake{animation:lgShake .28s ease-in-out}
@keyframes lgErr{0%{opacity:0;transform:translateX(-6px)}30%{opacity:1;transform:translateX(5px)}55%{transform:translateX(-3px)}80%{transform:translateX(2px)}100%{opacity:1;transform:none}}
.lg-err{animation:lgErr .3s ease-out both}
.lg-scroll{scrollbar-width:thin;scrollbar-color:var(--acc) var(--sf2);overscroll-behavior:contain}
.lg-bg{will-change:transform,opacity}
.lg-fade{background:linear-gradient(to bottom,var(--pg) 0%,transparent 22%,transparent 70%,var(--pg) 100%)}
.lg-vig{background:radial-gradient(ellipse at 70% 55%,transparent 40%,var(--pg) 130%);opacity:.55}
.lg-dim{background:radial-gradient(ellipse at 50% 55%,rgba(244,245,247,.82) 0%,rgba(244,245,247,.35) 70%);background:radial-gradient(ellipse at 50% 55%,color-mix(in srgb,var(--pg) 84%,transparent) 0%,color-mix(in srgb,var(--pg) 34%,transparent) 72%)}
.lg-glass{background-color:#ffffff}
.lg-dark .lg-glass{background-color:var(--sf);background-color:color-mix(in srgb,var(--sf) 86%,transparent);-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px)}
.lg-tile{background:var(--sf2);border:1px solid var(--ln);color:var(--acc);contain:layout paint}
.lg-tile-a{background:var(--sf);background:color-mix(in srgb,var(--acc) 16%,var(--sf));border-color:var(--ln);border-color:color-mix(in srgb,var(--acc) 35%,var(--ln))}
.lg-tile-b{background:var(--acc);border-color:var(--acc);color:#052e1e}
.lg-row{will-change:transform;backface-visibility:hidden}
@media (prefers-reduced-motion:reduce){.lg-sk::after,.lg-pop,.lg-shake,.lg-err{animation:none!important}}
`;

if (typeof document !== 'undefined') {
  if (!document.querySelector('style[data-auth-styles]')) {
    const tag = document.createElement('style');
    tag.setAttribute('data-auth-styles', '');
    tag.textContent = `${EXTRAS_CSS}\n${AUTH_CSS}`;
    document.head.appendChild(tag);
  }
  if (!document.querySelector('link[data-auth-font]')) {
    const pre1 = document.createElement('link');
    pre1.rel = 'preconnect';
    pre1.href = 'https://fonts.googleapis.com';
    const pre2 = document.createElement('link');
    pre2.rel = 'preconnect';
    pre2.href = 'https://fonts.gstatic.com';
    pre2.crossOrigin = 'anonymous';
    const font = document.createElement('link');
    font.rel = 'stylesheet';
    font.href = FONT_URL;
    font.media = 'print';
    font.referrerPolicy = 'no-referrer';
    font.setAttribute('data-auth-font', '');
    font.onload = () => { font.media = 'all'; font.onload = null; };
    document.head.append(pre1, pre2, font);
  }
}

const HOVER_OK = '[@media(hover:hover)]';
const FOCUS = 'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ring)]';
const PRESS = 'transition-[transform,background-color,color,border-color] duration-150 active:scale-[0.98] motion-reduce:transition-none';
const CARD = 'rounded-2xl border border-solid border-[color:var(--ln)] bg-[color:var(--sf)] text-[color:var(--tx)]';
const BTN = `inline-flex min-h-11 cursor-pointer select-none items-center gap-2 rounded-xl border border-solid font-bold no-underline ${PRESS} ${FOCUS} disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50`;
const PRIMARY = `${BTN} border-[#39ff88] bg-[#39ff88] text-[#052e1e] ${HOVER_OK}:hover:border-[#7dffb0] ${HOVER_OK}:hover:bg-[#7dffb0]`;
const PRIMARY_PILL = PRIMARY.replace('rounded-xl', 'rounded-full');
const SECONDARY = `${BTN} border-[color:var(--bd)] bg-[color:var(--sf)] text-[color:var(--tx)] ${HOVER_OK}:hover:bg-[color:var(--sf2)]`;
const ICON_BTN = `inline-flex h-10 w-10 flex-shrink-0 cursor-pointer items-center justify-center rounded-xl border border-solid border-[color:var(--bd)] bg-[color:var(--sf)] text-[color:var(--tx)] ${PRESS} ${FOCUS} ${HOVER_OK}:hover:bg-[color:var(--sf2)]`;
const FIELD = 'flex h-12 items-center gap-2 rounded-xl border border-solid text-[color:var(--tx)] ps-3 bg-[color:var(--sf2)] transition-[border-color,opacity] duration-150 motion-reduce:transition-none focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-[color:var(--ring)]';
const OTP_BOX = `h-11 min-w-0 max-w-[2.75rem] flex-1 rounded-xl border border-solid border-[color:var(--bd)] bg-[color:var(--sf2)] px-0 text-center text-lg font-bold text-[color:var(--tx)] outline-none transition-colors duration-150 motion-reduce:transition-none sm:h-12 ${FOCUS}`;
const LINK = `inline-flex min-h-9 cursor-pointer items-center gap-1 rounded font-bold text-[color:var(--tx)] no-underline transition-colors duration-150 disabled:opacity-50 motion-reduce:transition-none ${HOVER_OK}:hover:text-[color:var(--acc)] ${FOCUS}`;
const PANEL = 'rounded-xl border border-solid border-[color:var(--ln)] bg-[color:var(--sf2)]';

const prefersReduced = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(REDUCED_Q).matches;
const getLenis = () => (typeof window === 'undefined' ? null : window[LENIS_KEY] || null);

const useLenis = () => {
  useEffect(() => {
    if (prefersReduced() || getLenis()) return undefined;
    let lenis;
    try {
      lenis = new Lenis({ lerp: 0.1, smoothWheel: true, wheelMultiplier: 1, autoRaf: false });
    } catch {
      return undefined;
    }
    window[LENIS_KEY] = lenis;
    const tick = (time) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
      lenis.destroy();
      if (window[LENIS_KEY] === lenis) delete window[LENIS_KEY];
    };
  }, []);
};

const useLenisPause = (active) => {
  useEffect(() => {
    if (!active) return undefined;
    getLenis()?.stop();
    return () => getLenis()?.start();
  }, [active]);
};

const NS = { en: enTranslations.login, ar: arTranslations.login, fr: frTranslations.login };
const NS_SIGNUP = { en: enTranslations.signup, ar: arTranslations.signup, fr: frTranslations.signup };
const EXTRA_LOGIN = {
  en: { errInvalidChars: 'Remove unsupported characters and try again' },
  ar: { errInvalidChars: 'أزل الأحرف غير المدعومة وحاول مرة أخرى' },
  fr: { errInvalidChars: 'Supprimez les caractères non pris en charge et réessayez' },
};
const makeT = (ns) => {
  const cache = {};
  return (language) => (cache[language] ||= (key, vars) => {
    let s = ns[language]?.[key] || ns.en?.[key] || EXTRA_LOGIN[language]?.[key] || EXTRA_LOGIN.en[key] || key;
    if (vars) for (const k in vars) s = s.split(`{{${k}}}`).join(String(vars[k]));
    return s;
  });
};
const getT = makeT(NS);
const getSignupT = makeT(NS_SIGNUP);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CONTROL_CHARS = /[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;
const PASSWORD_BAD = /[\u0000-\u001F\u007F]/;
const MIN_FILL_MS = 800;
const stripControl = (s) => String(s ?? '').replace(CONTROL_CHARS, '');
const liveEmail = (v) => stripControl(v).replace(/[<>\s"'`\\]/g, '').slice(0, 254);
const isValidEmail = (v) => EMAIL_REGEX.test(v) && !v.includes('..') && v.split('@')[0].length <= 64 && !/[<>"'`\\]/.test(v);
const MIN_RESET_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_BYTES = 72;
const MAX_PASSWORD_CHARS = 128;
const MAX_SERVER_MSG = 200;
const MAX_EMAIL_LENGTH = 254;
const REQUEST_TIMEOUT_MS = 30_000;
const encoder = new TextEncoder();
const byteLength = (s) => encoder.encode(s || '').length;
const PRICE_PER_MONTH = 1000;
const MIN_MONTHS = 1;
const MAX_MONTHS = 12;
const API_BASE = process.env.REACT_APP_API_URL || 'https://api.tech-restore.tech';
const GOOGLE_AUTH_URL = `${API_BASE}/oauth2/authorization/google`;
const SUCCESS_DELAY_MS = 800;

const isCanceled = (err) => err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError' || err?.name === 'AbortError';
const normalizeEmail = (v) => liveEmail(String(v || '').normalize('NFKC')).toLowerCase();
const clampMonths = (m) => Math.min(MAX_MONTHS, Math.max(MIN_MONTHS, Math.trunc(Number(m)) || MIN_MONTHS));

const safeNext = () => {
  if (typeof window === 'undefined') return '';
  const raw = new URLSearchParams(window.location.search).get('next') || '';
  if (!raw || raw.length > 200 || !raw.startsWith('/') || raw.startsWith('//')) return '';
  let decoded;
  try { decoded = decodeURIComponent(raw); } catch { return ''; }
  const bad = /[\\\u0000-\u001f\u007f-\u009f]/;
  if (bad.test(raw) || bad.test(decoded) || decoded.startsWith('//') || /^\/\s*[/\\]/.test(decoded)) return '';
  if (/^\/(login|signup)(\/|\?|$)/.test(raw)) return '';
  try {
    const u = new URL(raw, window.location.origin);
    if (u.origin !== window.location.origin) return '';
    return `${u.pathname}${u.search}${u.hash}`;
  } catch { return ''; }
};

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_STEPS = [30, 60, 120, 300, 900];
const LEVEL_RESET_MS = 15 * 60 * 1000;
const THROTTLE_KEY = 'loginThrottle';
const BURST_KEY = 'loginBurst';
const FP_SEND_KEY = 'fpSendHits';
const FP_RESET_KEY = 'fpResetHits';
const EMPTY_THROTTLE = { count: 0, until: 0, level: 0, total: LOCK_STEPS[0], last: 0 };

const readThrottle = () => {
  try {
    const v = JSON.parse(localStorage.getItem(THROTTLE_KEY));
    if (v && typeof v === 'object') {
      return {
        count: Number(v.count) || 0,
        until: Number(v.until) || 0,
        level: Number(v.level) || 0,
        total: Number(v.total) || LOCK_STEPS[0],
        last: Number(v.last) || 0,
      };
    }
  } catch { }
  return { ...EMPTY_THROTTLE };
};
const writeThrottle = (v) => { try { localStorage.setItem(THROTTLE_KEY, JSON.stringify(v)); } catch { } };
const clearThrottle = () => { try { localStorage.removeItem(THROTTLE_KEY); } catch { } };
const releaseLock = () => writeThrottle({ ...readThrottle(), until: 0, count: 0 });

const rateHit = (key, max, windowMs) => {
  const now = Date.now();
  let list = [];
  try {
    const raw = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(raw)) list = raw.map(Number).filter((n) => n > now - windowMs && n <= now);
  } catch { }
  if (list.length >= max) return Math.max(1, Math.ceil((list[0] + windowMs - now) / 1000));
  list.push(now);
  try { localStorage.setItem(key, JSON.stringify(list)); } catch { }
  return 0;
};

const sanitize = (s) => stripControl(s).replace(/[<>"'`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, MAX_SERVER_MSG);

const FRIENDLY_ENTRIES = [
  ['bad credentials', 'errBadCredentials'],
  ['user not found', 'errBadCredentials'],
  ['account is disabled', 'errAccountDisabled'],
  ['account is locked', 'errAccountLocked'],
  ['too many requests', 'errTooManyRequests'],
  ['invalid token', 'errInvalidToken'],
  ['email not verified', 'errEmailNotVerified'],
  ['missing access token', 'errMissingToken'],
  ['network error', 'errNetwork'],
];
const WRONG_CREDS_KEYS = new Set(['errBadCredentials']);
const EXPIRED_KEYS = ['subscription is expired', 'subscription expired', 'subscription has expired', 'your subscription'];

function parseError(raw, t) {
  const lower = String(raw || '').toLowerCase().trim();
  if (EXPIRED_KEYS.some((k) => lower.includes(k))) {
    return { key: 'errSubscriptionExpired', message: t('errSubscriptionExpired'), isExpired: true };
  }
  for (const [frag, key] of FRIENDLY_ENTRIES) {
    if (lower.includes(frag)) return { key, message: t(key), isExpired: false };
  }
  const cleaned = sanitize(raw);
  return { key: '', message: cleaned ? cleaned.charAt(0).toUpperCase() + cleaned.slice(1) : t('errGeneric'), isExpired: false };
}

const limitedMessage = (t, s) => `${t('errTooManyRequests')} ${t('tryAgainIn', { s })}`;

const renewalError = (err, fallback, t) => {
  const status = err?.response?.status;
  const data = err?.response?.data || {};
  const raw = String(data.message || '');
  const code = String(data.error_code || data.code || '');
  if (/amount_cents|amount must|price must/i.test(raw)) return t('rnAmountInvalid');
  if (/not found/i.test(raw) || status === 404) return t('rnNotFound');
  if (/already completed/i.test(raw)) return t('rnPaymentNotStarted');
  if (/duplicate|unprocessable/i.test(raw) || status === 422) return t('rnInProgress');
  if (status === 401) return t('errInvalidToken');
  if (status === 403) return t('rnForbidden');
  if (status >= 500 || /RUNTIME_ERROR|RT_001/i.test(`${raw} ${code}`) || !raw) return fallback;
  return sanitize(raw) || fallback;
};

const resetPasswordError = (v, st, t) => {
  if (PASSWORD_BAD.test(v)) return t('errInvalidChars');
  if (v.length < MIN_RESET_PASSWORD_LENGTH) return st('errPasswordMin', { min: MIN_RESET_PASSWORD_LENGTH });
  if (byteLength(v) > MAX_PASSWORD_BYTES) return st('errPasswordMax', { max: MAX_PASSWORD_BYTES });
  if (/\s/.test(v)) return st('errNoSpaces');
  if (!/[a-z]/.test(v)) return st('errLower');
  if (!/[A-Z]/.test(v)) return st('errUpper');
  if (!/\d/.test(v)) return st('errNumber');
  if (!/[^A-Za-z0-9]/.test(v)) return st('errSymbol');
  return '';
};

const PAID = new Set(['PAID', 'ACTIVE', 'SETTLED', 'COMPLETED', 'SUCCESS', 'APPROVED', 'CONFIRMED', 'SUCCESSFUL']);

function checkLatestSubscription(subs) {
  if (!Array.isArray(subs) || subs.length === 0) return { expired: true, isPending: false };
  const now = Date.now();
  const status = (s) => String(s.status || '').toUpperCase();
  const pay = (s) => String(s.paymentStatus || s.payment_status || '').toUpperCase();

  const active = subs.some((s) => {
    const rawEnd = s.endDate || s.end_date || s.expiryDate;
    const end = rawEnd ? new Date(rawEnd) : null;
    return end && end.getTime() > now - 86400000 && (PAID.has(status(s)) || PAID.has(pay(s)));
  });
  if (active) return { expired: false, isPending: false };

  const pending = subs.some((s) => {
    const method = String(s.paymentMethod || s.payment_method || s.payment?.method || '').toUpperCase();
    return (status(s) === 'PENDING' || pay(s) === 'PENDING') && method === 'CASH';
  });
  return { expired: !pending, isPending: pending };
}

const readGoogleError = () => {
  if (typeof window === 'undefined') return '';
  const p = new URLSearchParams(window.location.search);
  return sanitize(p.get('error_description') || p.get('error') || '');
};

const ILLO = {
  lock: (
    <>
      <path d="M16 21v-6a8 8 0 0 1 16 0v6" />
      <rect x="9" y="21" width="30" height="21" rx="5" fill="#39ff88" />
      <circle cx="24" cy="31" r="3" fill="var(--txt)" />
    </>
  ),
  shield: (
    <>
      <path d="M24 5l15 6v11c0 10-6 17-15 21C15 39 9 32 9 22V11Z" fill="var(--card)" />
      <path d="M24 5l15 6v11c0 10-6 17-15 21Z" fill="#39ff88" />
      <path d="M17 24l5 5 9-10" />
    </>
  ),
  clock: (
    <>
      <circle cx="24" cy="24" r="17" fill="var(--card)" />
      <path d="M24 7a17 17 0 0 1 17 17H24Z" fill="#39ff88" stroke="none" />
      <circle cx="24" cy="24" r="17" />
      <path d="M24 14v10l7 4" />
    </>
  ),
  check: (
    <>
      <circle cx="24" cy="24" r="17" fill="#39ff88" />
      <path d="M16 24.5l6 6 11-12.5" strokeWidth="3.2" />
    </>
  ),
  card: (
    <>
      <rect x="5" y="11" width="38" height="27" rx="5" fill="var(--card)" />
      <path d="M5 18h38v7H5Z" fill="#39ff88" />
      <path d="M11 32h10" />
    </>
  ),
  mail: (
    <>
      <rect x="5" y="10" width="38" height="28" rx="5" fill="var(--card)" />
      <path d="M7 14l17 13 17-13" fill="#39ff88" />
    </>
  ),
};

const Illo = memo(({ name, className = 'h-6 w-6' }) => (
  <svg
    viewBox="0 0 48 48" className={className} aria-hidden="true" focusable="false" fill="none"
    stroke="var(--txt)" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round"
  >
    {ILLO[name] || ILLO.lock}
  </svg>
));

const IconTile = memo(({ name, className = 'h-10 w-10' }) => (
  <span aria-hidden="true" className={`flex flex-shrink-0 items-center justify-center ${className}`}>
    <Illo name={name} className="h-full w-full" />
  </span>
));

const Sk = ({ className = '' }) => <div aria-hidden="true" className={`lg-sk ${className}`} />;

const LoginSkeleton = memo(({ label }) => (
  <div role="status" aria-busy="true" aria-label={label} className="space-y-4">
    <div className="space-y-2"><Sk className="h-3 w-16" /><Sk className="h-12 w-full" /></div>
    <div className="space-y-2"><Sk className="h-3 w-20" /><Sk className="h-12 w-full" /></div>
    <div className="flex justify-end"><Sk className="h-4 w-28" /></div>
    <Sk className="h-12 w-full" />
    <Sk className="h-12 w-full" />
  </div>
));

const Spinner = () => <span aria-hidden="true" className="inline-block h-4 w-4 flex-shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" />;

const GoogleIcon = memo(() => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true" focusable="false" className="flex-shrink-0">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
));

const InlineError = memo(({ message, hint }) => (
  <div role="alert" className="lg-err flex items-start gap-2 text-[color:var(--err)]">
    <FiAlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 flex-shrink-0" />
    <div className="min-w-0">
      <p className="break-words text-sm font-bold leading-snug">{message}</p>
      {hint && <p className="mt-0.5 break-words text-xs font-medium leading-snug text-[color:var(--mu)]">{hint}</p>}
    </div>
  </div>
));

const LockMeter = memo(({ seconds, total, text }) => (
  <div role="status" aria-live="polite" className="lg-pop space-y-2">
    <p className="flex items-center gap-2 text-sm font-bold text-[color:var(--err)]">
      <FiClock aria-hidden="true" className="h-4 w-4 flex-shrink-0" />
      <span className="min-w-0">{text}</span>
    </p>
    <div aria-hidden="true" className="h-2.5 w-full overflow-hidden rounded-full border border-solid border-[color:var(--ln)] bg-[color:var(--sf2)]">
      <div
        className="h-full origin-left rounded-full bg-[color:var(--err)] transition-transform duration-1000 ease-linear rtl:origin-right motion-reduce:transition-none"
        style={{ transform: `scaleX(${Math.min(1, seconds / Math.max(1, total))})` }}
      />
    </div>
  </div>
));

const AuthInput = memo(({ id, label, icon: Icon, error, trailing, tall = false, flush = false, ...rest }) => (
  <div className="space-y-1.5">
    {label && <label htmlFor={id} className={`block font-bold ${tall ? 'text-sm text-[color:var(--tx)]' : 'text-xs text-[color:var(--mu)]'}`}>{label}</label>}
    <div
      className={`${tall ? FIELD.replace('h-12', 'h-14').replace('rounded-xl', 'rounded-2xl') : FIELD} ${flush ? 'pe-0 overflow-hidden' : trailing ? 'pe-2' : 'pe-3'} ${rest.disabled ? 'opacity-60' : ''} ${
        error ? 'lg-shake border-[color:var(--err)]' : 'border-[color:var(--bd)]'
      }`}
    >
      {Icon && <Icon aria-hidden="true" className="h-4 w-4 flex-shrink-0 text-[color:var(--acc)]" />}
      <input
        id={id} aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined}
        className="min-w-0 flex-1 bg-transparent text-base font-bold outline-none placeholder:font-medium placeholder:text-[color:var(--mu)] sm:text-sm"
        {...rest}
      />
      {trailing}
    </div>
    {error && (
      <p id={`${id}-err`} className="lg-err flex items-center gap-1 text-xs font-bold text-[color:var(--err)]">
        <FiAlertTriangle aria-hidden="true" className="h-3 w-3 flex-shrink-0" /><span className="min-w-0 break-words">{error}</span>
      </p>
    )}
  </div>
));

const EyeToggle = memo(({ shown, onToggle, t }) => (
  <button type="button" onClick={onToggle} aria-label={shown ? t('hidePassword') : t('showPassword')} aria-pressed={shown}
    className={`flex h-9 w-9 flex-shrink-0 cursor-pointer items-center justify-center rounded-lg text-[color:var(--acc)] transition-transform duration-150 active:scale-90 motion-reduce:transition-none ${FOCUS}`}>
    {shown ? <FiEyeOff aria-hidden="true" className="h-4 w-4" /> : <FiEye aria-hidden="true" className="h-4 w-4" />}
  </button>
));

const ShowToggle = memo(({ shown, onToggle, t }) => (
  <button type="button" onClick={onToggle} aria-label={shown ? t('hidePassword') : t('showPassword')} aria-pressed={shown}
    className={`flex h-full w-14 flex-shrink-0 cursor-pointer items-center justify-center border-s border-solid border-[color:var(--bd)] text-[color:var(--acc)] transition-colors duration-150 motion-reduce:transition-none ${HOVER_OK}:hover:bg-[color:var(--sf)] ${FOCUS}`}>
    {shown ? <FiEyeOff aria-hidden="true" className="h-5 w-5" /> : <FiEye aria-hidden="true" className="h-5 w-5" />}
  </button>
));

const Pane = memo(({ className = '', children }) => {
  const ref = useRef(null);
  useEffect(() => {
    if (prefersReduced() || !ref.current) return undefined;
    const tween = gsap.fromTo(
      ref.current,
      { opacity: 0, y: 10 },
      { opacity: 1, y: 0, duration: 0.26, ease: 'power2.out', clearProps: 'opacity,transform' },
    );
    return () => tween.kill();
  }, []);
  return <div ref={ref} className={className}>{children}</div>;
});

const NbModal = memo(({ onClose, art, title, size = 'sm:max-w-md', closeLabel, children }) => {
  const overlayRef = useRef(null);
  const sheetRef = useRef(null);
  const closingRef = useRef(false);

  const requestClose = useCallback(() => {
    if (closingRef.current) return;
    if (prefersReduced() || !sheetRef.current || !overlayRef.current) { onClose(); return; }
    closingRef.current = true;
    gsap.timeline({ onComplete: onClose })
      .to(sheetRef.current, { opacity: 0, y: 16, scale: 0.98, duration: 0.18, ease: 'power2.in' })
      .to(overlayRef.current, { opacity: 0, duration: 0.18, ease: 'none' }, 0);
  }, [onClose]);

  useModalLock(true, requestClose);
  useLenisPause(true);

  useEffect(() => {
    if (prefersReduced() || !sheetRef.current || !overlayRef.current) return undefined;
    const tl = gsap.timeline();
    tl.fromTo(overlayRef.current, { opacity: 0 }, { opacity: 1, duration: 0.2, ease: 'none', clearProps: 'opacity' })
      .fromTo(
        sheetRef.current,
        { opacity: 0, y: 24, scale: 0.98 },
        { opacity: 1, y: 0, scale: 1, duration: 0.32, ease: 'power3.out', clearProps: 'opacity,transform' },
        0,
      );
    return () => tl.kill();
  }, []);

  return (
    <div className="fixed inset-0 z-[1100] flex items-end justify-center p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div ref={overlayRef} className="absolute inset-0 bg-[color:var(--scrim)]" onClick={requestClose} aria-hidden="true" />
      <div
        ref={sheetRef}
        data-lenis-prevent
        className={`lg-scroll lg-solid relative max-h-[92vh] max-h-[92dvh] w-full overflow-y-auto rounded-b-none pb-[env(safe-area-inset-bottom)] sm:rounded-b-2xl sm:pb-0 ${CARD} ${size}`}
      >
        <div className="lg-solid sticky top-0 z-10 flex items-center gap-3 border-b border-solid border-[color:var(--ln)] p-3 sm:p-4">
          <IconTile name={art} className="h-10 w-10" />
          <h2 className="min-w-0 flex-1 truncate text-base font-bold">{title}</h2>
          <button type="button" onClick={requestClose} aria-label={closeLabel} className={ICON_BTN}><FiX aria-hidden="true" className="h-4 w-4" /></button>
        </div>
        <div className="p-4 sm:p-5">{typeof children === 'function' ? children(requestClose) : children}</div>
      </div>
    </div>
  );
});

const OTP_LEN = 6;
const EMPTY_OTP = Array(OTP_LEN).fill('');
const FP_MAX_HITS = 5;
const FP_WINDOW_MS = 10 * 60 * 1000;

const ForgotPasswordModal = memo(({ onClose, t, st }) => {
  const [step, setStep] = useState('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState(EMPTY_OTP);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [countdown, setCountdown] = useState(0);
  const inputsRef = useRef([]);
  const busyRef = useRef(false);
  const abortRef = useRef(null);

  const otpCode = otp.join('');

  useEffect(() => () => abortRef.current?.abort(), []);

  useEffect(() => {
    if (countdown <= 0) return undefined;
    const id = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [countdown]);

  const nextConfig = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = new AbortController();
    return { signal: abortRef.current.signal, timeout: REQUEST_TIMEOUT_MS };
  }, []);

  const fail = useCallback((err) => {
    if (isCanceled(err)) return;
    if (err.response?.status === 429) { setError(t('errTooManyRequests')); return; }
    setError(parseError(err.response?.data?.message || err.message, t).message);
  }, [t]);

  const sendCode = useCallback(async () => {
    if (busyRef.current) return;
    const clean = normalizeEmail(email);
    if (!isValidEmail(clean)) { setError(t('errEmailInvalid')); return; }
    const wait = rateHit(FP_SEND_KEY, FP_MAX_HITS, FP_WINDOW_MS);
    if (wait > 0) { setError(limitedMessage(t, wait)); return; }
    busyRef.current = true;
    setLoading(true); setError('');
    try {
      await api.post('/api/auth/forgot-password', { email: clean }, nextConfig());
      setEmail(clean); setStep('otp'); setCountdown(60);
    } catch (err) { fail(err); } finally { busyRef.current = false; setLoading(false); }
  }, [email, fail, nextConfig, t]);

  const changeOtp = useCallback((i, v) => {
    if (!/^\d*$/.test(v)) return;
    setOtp((prev) => { const n = [...prev]; n[i] = v.slice(-1); return n; });
    setError('');
    if (v && i < OTP_LEN - 1) inputsRef.current[i + 1]?.focus();
  }, []);

  const otpKeyDown = useCallback((i, e) => {
    if (e.key === 'Backspace' && !e.currentTarget.value && i > 0) inputsRef.current[i - 1]?.focus();
  }, []);

  const otpPaste = useCallback((e) => {
    const digits = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, OTP_LEN);
    if (!digits) return;
    e.preventDefault();
    const n = [...EMPTY_OTP]; digits.split('').forEach((c, i) => { n[i] = c; });
    setOtp(n); setError('');
    inputsRef.current[Math.min(digits.length, OTP_LEN - 1)]?.focus();
  }, []);

  const nextFromOtp = useCallback(() => {
    if (!/^\d{6}$/.test(otpCode)) { setError(t('errOtpIncomplete')); return; }
    setError(''); setStep('reset');
  }, [otpCode, t]);

  const resend = useCallback(async () => {
    if (countdown > 0 || busyRef.current) return;
    const wait = rateHit(FP_SEND_KEY, FP_MAX_HITS, FP_WINDOW_MS);
    if (wait > 0) { setError(limitedMessage(t, wait)); return; }
    busyRef.current = true;
    setLoading(true);
    try {
      await api.get('/api/auth/get-code', { params: { email }, ...nextConfig() });
      setCountdown(60); setOtp(EMPTY_OTP); setError('');
      inputsRef.current[0]?.focus();
    } catch (err) { fail(err); } finally { busyRef.current = false; setLoading(false); }
  }, [email, countdown, fail, nextConfig, t]);

  const resetPassword = useCallback(async () => {
    if (busyRef.current) return;
    const pwErr = resetPasswordError(newPassword, st, t);
    if (pwErr) { setError(pwErr); return; }
    if (newPassword !== confirmPw) { setError(t('errPasswordMismatch')); return; }
    const wait = rateHit(FP_RESET_KEY, FP_MAX_HITS, FP_WINDOW_MS);
    if (wait > 0) { setError(limitedMessage(t, wait)); return; }
    busyRef.current = true;
    setLoading(true); setError('');
    try {
      await api.post('/api/auth/reset-password', { email, otp: otpCode, newPassword, confirmPassword: confirmPw }, nextConfig());
      setNewPassword(''); setConfirmPw(''); setOtp(EMPTY_OTP);
      setStep('done');
    } catch (err) { fail(err); } finally { busyRef.current = false; setLoading(false); }
  }, [email, otpCode, newPassword, confirmPw, fail, nextConfig, t, st]);

  const onEmailChange = useCallback((e) => { setEmail(liveEmail(e.target.value)); setError(''); }, []);
  const onEmailKeyDown = useCallback((e) => { if (e.key === 'Enter') sendCode(); }, [sendCode]);
  const onNewPwChange = useCallback((e) => { setNewPassword(e.target.value); setError(''); }, []);
  const onConfirmChange = useCallback((e) => { setConfirmPw(e.target.value); setError(''); }, []);
  const togglePw = useCallback(() => setShowPw((p) => !p), []);
  const pwToggle = useMemo(() => <EyeToggle shown={showPw} onToggle={togglePw} t={t} />, [showPw, togglePw, t]);
  const back = useCallback(() => { setError(''); setStep((s) => (s === 'reset' ? 'otp' : 'email')); }, []);

  const titles = { email: t('fpTitleEmail'), otp: t('fpTitleOtp'), reset: t('fpTitleReset'), done: t('fpTitleDone') };
  const arts = { email: 'mail', otp: 'shield', reset: 'lock', done: 'check' };

  return (
    <NbModal onClose={onClose} art={arts[step]} title={titles[step]} size="sm:max-w-sm" closeLabel={t('back')}>
      {(close) => (
        <Pane key={step} className="space-y-4">
          {step !== 'email' && step !== 'done' && (
            <button type="button" onClick={back} className={`${LINK} text-xs`}><FiArrowLeft aria-hidden="true" className="h-3.5 w-3.5 rtl:rotate-180" /> {t('back')}</button>
          )}
          {error && <InlineError message={error} />}

          {step === 'email' && (
            <>
              <p className="text-sm font-medium text-[color:var(--mu)]">{t('fpEmailHelp')}</p>
              <AuthInput id="fp-email" type="email" icon={FiMail} value={email} placeholder="you@example.com" autoComplete="email"
                autoCapitalize="none" spellCheck={false} maxLength={MAX_EMAIL_LENGTH} dir="ltr" onChange={onEmailChange} onKeyDown={onEmailKeyDown} />
              <button type="button" onClick={sendCode} disabled={loading} className={`${PRIMARY} w-full justify-center px-4 py-3 text-sm`}>
                {loading ? <><Spinner /> {t('sending')}</> : t('sendCode')}
              </button>
            </>
          )}

          {step === 'otp' && (
            <>
              <p className="text-center text-sm font-medium text-[color:var(--mu)]">{t('codeSentTo')} <b className="break-all text-[color:var(--acc)]" dir="ltr">{email}</b></p>
              <div className="flex w-full justify-center gap-1.5 sm:gap-2" dir="ltr" onPaste={otpPaste}>
                {otp.map((d, i) => (
                  <input key={i} ref={(el) => { inputsRef.current[i] = el; }} type="text" inputMode="numeric" pattern="[0-9]*" autoComplete="one-time-code" maxLength={1} value={d}
                    aria-label={t('digit', { n: i + 1 })} autoFocus={i === 0}
                    onChange={(e) => changeOtp(i, e.target.value)} onKeyDown={(e) => otpKeyDown(i, e)}
                    className={OTP_BOX} />
                ))}
              </div>
              <button type="button" onClick={nextFromOtp} disabled={otpCode.length !== OTP_LEN} className={`${PRIMARY} w-full justify-center px-4 py-3 text-sm`}>{t('next')}</button>
              <button type="button" onClick={resend} disabled={countdown > 0 || loading} className={`${LINK} w-full justify-center text-sm`}>
                <FiRefreshCw aria-hidden="true" className={`h-3.5 w-3.5 ${loading ? 'animate-spin motion-reduce:animate-none' : ''}`} />
                {countdown > 0 ? t('resendIn', { s: countdown }) : t('resendCode')}
              </button>
            </>
          )}

          {step === 'reset' && (
            <>
              <p className="text-sm font-medium text-[color:var(--mu)]">{t('fpNewHelp')}</p>
              <AuthInput id="fp-new" type={showPw ? 'text' : 'password'} icon={FiLock} value={newPassword} placeholder={t('newPasswordPlaceholder')} autoComplete="new-password"
                maxLength={MAX_PASSWORD_CHARS} onChange={onNewPwChange} trailing={pwToggle} />
              <AuthInput id="fp-confirm" type={showPw ? 'text' : 'password'} icon={FiLock} value={confirmPw} placeholder={t('confirmPasswordPlaceholder')} autoComplete="new-password"
                maxLength={MAX_PASSWORD_CHARS} onChange={onConfirmChange} />
              <button type="button" onClick={resetPassword} disabled={loading} className={`${PRIMARY} w-full justify-center px-4 py-3 text-sm`}>
                {loading ? <><Spinner /> {t('resetting')}</> : t('resetPassword')}
              </button>
            </>
          )}

          {step === 'done' && (
            <div className="space-y-4 py-2 text-center">
              <IconTile name="check" className="mx-auto h-20 w-20" />
              <div>
                <p className="text-lg font-bold">{t('fpDoneTitle')}</p>
                <p className="mt-1 text-sm font-medium text-[color:var(--mu)]">{t('fpDoneText')}</p>
              </div>
              <button type="button" onClick={close} className={`${PRIMARY} w-full justify-center px-4 py-3 text-sm`}>{t('backToSignIn')}</button>
            </div>
          )}
        </Pane>
      )}
    </NbModal>
  );
});

const RenewalModal = memo(({ shopEmail, isPending, onClose, t }) => {
  const navigate = useNavigate();
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const [view, setView] = useState(isPending ? 'pending' : 'form');
  const [loading, setLoading] = useState(false);
  const [months, setMonths] = useState(MIN_MONTHS);
  const [error, setError] = useState('');
  const submittingRef = useRef(false);
  const abortRef = useRef(null);
  const total = months * PRICE_PER_MONTH;

  useEffect(() => () => abortRef.current?.abort(), []);

  const leave = useCallback(() => { clearAuth(); onClose(); navigate('/login'); }, [clearAuth, onClose, navigate]);

  const renewCash = useCallback(async () => {
    if (submittingRef.current) return;
    if (!shopEmail) { setError(t('rnUnidentified')); return; }
    const wait = rateHit('renewHits', 3, 5 * 60 * 1000);
    if (wait > 0) { setError(limitedMessage(t, wait)); return; }
    submittingRef.current = true;
    setLoading(true); setError('');
    try {
      abortRef.current?.abort();
      abortRef.current = new AbortController();
      await api.post(
        `/api/subscriptions/renew/cash/${encodeURIComponent(shopEmail)}`,
        { months: clampMonths(months), type: 'COMMISSION' },
        { signal: abortRef.current.signal, timeout: REQUEST_TIMEOUT_MS },
      );
      setView('pending');
    } catch (err) { if (!isCanceled(err)) setError(renewalError(err, t('rnCashFailed'), t)); }
    finally { submittingRef.current = false; setLoading(false); }
  }, [shopEmail, months, t]);

  const decMonths = useCallback(() => setMonths((m) => Math.max(MIN_MONTHS, m - 1)), []);
  const incMonths = useCallback(() => setMonths((m) => Math.min(MAX_MONTHS, m + 1)), []);

  const titles = { form: t('rnTitleForm'), pending: t('rnTitlePending') };

  return (
    <NbModal onClose={leave} art={view === 'pending' ? 'clock' : 'card'} title={titles[view]} closeLabel={t('backToLogin')}>
      {(close) => (
        <Pane key={view}>
          {view === 'pending' && (
            <div className="space-y-4 text-center">
              <IconTile name="clock" className="mx-auto h-20 w-20" />
              <div>
                <h3 className="text-lg font-bold">{t('rnRequestReceived')}</h3>
                <p className="mt-1 text-sm font-medium text-[color:var(--mu)]">{t('rnPendingText')}</p>
              </div>
              <ul className={`${PANEL} space-y-1.5 p-3.5 text-start text-xs font-semibold`}>
                <li className="flex items-start gap-2"><FiCheckCircle aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-[color:var(--acc)]" /> <span className="min-w-0">{t('rnPendingNote1')}</span></li>
                <li className="flex items-start gap-2"><FiCheckCircle aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-[color:var(--acc)]" /> <span className="min-w-0">{t('rnPendingNote2')}</span></li>
              </ul>
              <button type="button" onClick={close} className={`${PRIMARY} w-full justify-center px-4 py-3 text-sm`}>{t('backToLogin')}</button>
            </div>
          )}

          {view === 'form' && (
            <div className="space-y-4">
              {error && <InlineError message={error} />}

              <div className={`${PANEL} p-3.5 sm:p-4`}>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[color:var(--mu)]">{t('rnFee')}</span>
                  <FiShield aria-hidden="true" className="h-4 w-4 text-[color:var(--acc)]" />
                </div>
                <div className="flex flex-col items-stretch gap-3 min-[400px]:flex-row min-[400px]:items-end min-[400px]:justify-between">
                  <p className="min-w-0 text-3xl font-bold tabular-nums tracking-tight"><span dir="ltr">{total.toLocaleString()}</span> <span className="text-sm font-semibold text-[color:var(--mu)]">{t('currency')}</span></p>
                  <div className="inline-flex items-center self-start rounded-xl border border-solid border-[color:var(--bd)] bg-[color:var(--sf)] text-[color:var(--tx)] min-[400px]:self-auto">
                    <button type="button" aria-label={t('rnFewer')} onClick={decMonths} disabled={months <= MIN_MONTHS} className={`flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg transition-transform duration-150 active:scale-90 disabled:opacity-40 motion-reduce:transition-none sm:h-10 sm:w-10 ${FOCUS}`}><FiMinus aria-hidden="true" className="h-4 w-4" /></button>
                    <div className="min-w-[2.5rem] px-1 text-center" aria-live="polite">
                      <p className="text-sm font-bold leading-none">{months}</p>
                      <p className="text-[9px] font-bold text-[color:var(--mu)]">{t('rnMonthShort')}</p>
                    </div>
                    <button type="button" aria-label={t('rnMore')} onClick={incMonths} disabled={months >= MAX_MONTHS} className={`flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg transition-transform duration-150 active:scale-90 disabled:opacity-40 motion-reduce:transition-none sm:h-10 sm:w-10 ${FOCUS}`}><FiPlus aria-hidden="true" className="h-4 w-4" /></button>
                  </div>
                </div>
              </div>

              <div className={`${PANEL} flex items-center gap-3 p-3`}>
                <IconTile name="card" className="h-10 w-10" />
                <span className="flex min-w-0 items-center gap-1.5 text-sm font-bold"><FiDollarSign aria-hidden="true" className="h-4 w-4 flex-shrink-0 text-[color:var(--acc)]" />{t('payCash')}</span>
              </div>

              <button type="button" onClick={renewCash} disabled={loading} className={`${PRIMARY} w-full justify-center px-4 py-3 text-sm`}>
                {loading ? <Spinner /> : t('rnSendCash')}
              </button>
            </div>
          )}
        </Pane>
      )}
    </NbModal>
  );
});

const validateEmail = (v, t) => (!v.trim() ? t('errEmailRequired') : !isValidEmail(v.trim()) ? t('errEmailInvalid') : '');
const validatePassword = (v, t) => (!v ? t('errPasswordRequired') : PASSWORD_BAD.test(v) ? t('errInvalidChars') : '');
const VALIDATORS = { email: validateEmail, password: validatePassword };
const NO_ERRORS = { email: '', password: '', general: '', generalKey: '' };

const TILE_ICONS = [
  FiTool, FiShoppingBag, FiPackage, FiSmartphone, FiMonitor, FiCpu, FiHardDrive, FiTruck,
  FiShoppingCart, FiSettings, FiBattery, FiHeadphones, FiWatch, FiCamera, FiPrinter, FiCreditCard,
  FiClipboard, FiZap, FiBox, FiTag, FiPercent, FiStar, FiTablet, FiWifi, FiMapPin, FiHome,
  FiGift, FiLayers, FiSearch, FiCheckSquare, FiDisc, FiServer, FiPhone, FiSpeaker, FiTv, FiBarChart2,
];
const TILE_TONES = ['lg-tile', 'lg-tile lg-tile-a', 'lg-tile lg-tile-b', 'lg-tile lg-tile-a'];
const BG_ROWS_COUNT = 6;
const BG_PER_ROW = 18;
const BG_MOBILE_PER_ROW = 12;

const BG_ROWS = Array.from({ length: BG_ROWS_COUNT }, (_, r) => Array.from({ length: BG_PER_ROW }, (_, i) => ({
  key: `${r}-${i}`,
  Icon: TILE_ICONS[(r * 7 + i * 5 + (i % 3)) % TILE_ICONS.length],
  tone: TILE_TONES[(r * 2 + i) % TILE_TONES.length],
  extra: i >= BG_MOBILE_PER_ROW,
})));

const Tile = memo(({ Icon, tone, extra }) => (
  <span className={`${tone} ${extra ? 'hidden sm:flex' : 'flex'} mr-3 h-36 w-24 flex-shrink-0 flex-col rounded-2xl p-3 sm:mr-4 sm:h-48 sm:w-32 lg:w-36`}>
    <span className="flex flex-1 items-center justify-center">
      <Icon aria-hidden="true" className="h-11 w-11 sm:h-14 sm:w-14" strokeWidth={1.75} />
    </span>
    <span className="h-1.5 w-full rounded-full bg-current opacity-30" />
    <span className="mt-1.5 h-1.5 w-2/3 rounded-full bg-current opacity-20" />
  </span>
));

const BgRow = memo(({ items }) => (
  <div data-row className="lg-row flex w-max flex-shrink-0">
    {items.map((it) => <Tile key={`a-${it.key}`} Icon={it.Icon} tone={it.tone} extra={it.extra} />)}
    {items.map((it) => <Tile key={`b-${it.key}`} Icon={it.Icon} tone={it.tone} extra={it.extra} />)}
  </div>
));

const Backdrop = memo(() => {
  const ref = useRef(null);

  useEffect(() => {
    const root = ref.current;
    if (!root || prefersReduced()) return undefined;
    const ctx = gsap.context(() => {
      const rows = gsap.utils.toArray('[data-row]');
      rows.forEach((row, i) => {
        const forward = i % 2 === 0;
        gsap.fromTo(
          row,
          { xPercent: forward ? 0 : -50 },
          { xPercent: forward ? -50 : 0, duration: 90 + i * 12, ease: 'none', repeat: -1, force3D: true },
        );
      });
      gsap.from(rows, { opacity: 0, duration: 1.2, ease: 'power2.out', stagger: 0.1, clearProps: 'opacity' });
    }, root);
    const onVisibility = () => { gsap.globalTimeline.paused(document.hidden); };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      ctx.revert();
    };
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[color:var(--pg)]">
      <div data-bg className="lg-bg absolute inset-0">
        <div
          ref={ref} dir="ltr"
          className="absolute -left-[15%] top-1/2 flex w-max -translate-y-1/2 -rotate-[14deg] origin-left flex-col gap-3 opacity-60 sm:gap-4"
        >
          {BG_ROWS.map((items, i) => <BgRow key={i} items={items} />)}
        </div>
      </div>
      <div className="lg-fade absolute inset-0" />
      <div className="lg-vig absolute inset-0" />
      <div className="lg-dim absolute inset-0" />
    </div>
  );
});

function Login({ darkMode: darkProp = false, toggleDarkMode }) {
  const language = useAppLanguage();
  const { darkMode, toggle: handleTheme } = useAuthTheme(darkProp, toggleDarkMode);
  const t = getT(language);
  const st = getSignupT(language);
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState(NO_ERRORS);
  const [touched, setTouched] = useState({ email: false, password: false });
  const [loading, setLoading] = useState(false);
  const [showForgot, setShowForgot] = useState(false);
  const [renewalData, setRenewalData] = useState(null);
  const [lockedUntil, setLockedUntil] = useState(() => readThrottle().until);
  const [lockTotal, setLockTotal] = useState(() => readThrottle().total);
  const [secondsLeft, setSecondsLeft] = useState(() => Math.max(0, Math.ceil((readThrottle().until - Date.now()) / 1000)));
  const [googleError] = useState(readGoogleError);
  const [recovering, setRecovering] = useState(() => !readGoogleError() && hasGoogleMark());
  const googleErrorShown = useRef(false);
  const submittingRef = useRef(false);
  const abortRef = useRef(null);
  const rootRef = useRef(null);
  const honeyRef = useRef(null);
  const mountedAt = useRef(Date.now());

  const navigate = useNavigate();
  useLenis();

  useEffect(() => { document.title = t('pageTitle'); }, [t]);
  useEffect(() => () => abortRef.current?.abort(), []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || prefersReduced()) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo('[data-bg]', { opacity: 0, scale: 1.06 }, { opacity: 1, scale: 1, duration: 1.4, ease: 'power2.out', clearProps: 'opacity,transform' });
      gsap.from('[data-hero]', { opacity: 0, y: 16, duration: 0.45, ease: 'power3.out', stagger: 0.08, delay: 0.1, clearProps: 'opacity,transform' });
    }, root);
    return () => ctx.revert();
  }, []);

  useEffect(() => {
    if (lockedUntil <= Date.now()) { setSecondsLeft(0); return undefined; }
    let id;
    const tick = () => {
      const s = Math.max(0, Math.ceil((lockedUntil - Date.now()) / 1000));
      setSecondsLeft(s);
      if (s === 0) { clearInterval(id); releaseLock(); }
    };
    id = setInterval(tick, 1000);
    tick();
    return () => clearInterval(id);
  }, [lockedUntil]);

  useEffect(() => {
    const onStorage = (e) => {
      if (e.key !== THROTTLE_KEY && e.key !== null) return;
      const v = readThrottle();
      setLockedUntil(v.until);
      setLockTotal(v.total);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const handleChange = useCallback((e) => {
    const { name, value } = e.target;
    if (!VALIDATORS[name]) return;
    const next = name === 'email' ? liveEmail(value) : stripControl(value).slice(0, MAX_PASSWORD_CHARS);
    setFormData((p) => ({ ...p, [name]: next }));
    setErrors((p) => ({ ...p, [name]: VALIDATORS[name](next, t), general: '', generalKey: '' }));
  }, [t]);

  const handleBlur = useCallback((e) => {
    const { name, value } = e.target;
    if (!VALIDATORS[name]) return;
    setTouched((p) => ({ ...p, [name]: true }));
    setErrors((p) => ({ ...p, [name]: VALIDATORS[name](value, t) }));
  }, [t]);

  const checkSubscription = useCallback(async (email, signal) => {
    try {
      const { data } = await api.get(`/api/subscriptions/renew/status/${encodeURIComponent(email)}`, { signal, timeout: REQUEST_TIMEOUT_MS });
      return checkLatestSubscription(data ? [data] : []);
    } catch {
      return { expired: true, isPending: false };
    }
  }, []);

  const registerFailedAttempt = useCallback((forcedSeconds = 0) => {
    const now = Date.now();
    const cur = readThrottle();
    const level = now - cur.last > LEVEL_RESET_MS ? 0 : cur.level;
    const count = cur.count + 1;
    if (forcedSeconds > 0 || count >= MAX_FAILED_ATTEMPTS) {
      const total = forcedSeconds > 0 ? forcedSeconds : LOCK_STEPS[Math.min(level, LOCK_STEPS.length - 1)];
      const until = now + total * 1000;
      writeThrottle({ count: 0, until, level: level + 1, total, last: now });
      setLockTotal(total);
      setLockedUntil(until);
    } else {
      writeThrottle({ count, until: 0, level, total: cur.total, last: now });
    }
  }, []);

  const clearPassword = useCallback(() => setFormData((p) => (p.password ? { ...p, password: '' } : p)), []);

  const exitPage = useCallback(() => {
    const root = rootRef.current;
    if (!root || prefersReduced()) return Promise.resolve();
    return new Promise((resolve) => {
      gsap.to(root, { opacity: 0, duration: 0.3, ease: 'power2.in', onComplete: resolve });
    });
  }, []);

  const afterLogin = useCallback(async (session, signal) => {
    const next = safeNext();
    const redirectPath = canAccessArea(session.roles, 'admin') ? '/admin/dashboard' : next || redirectFor(session.roles, '/dashboard');

    if (session.email && session.roles.some((r) => SHOP_ROLES.has(r))) {
      const sub = await checkSubscription(session.email, signal);
      if (signal.aborted) return;
      if (sub.expired || sub.isPending) {
        setRenewalData({ shopEmail: session.email, isPending: sub.isPending });
        return;
      }
    }

    toast({ icon: 'success', title: t('welcomeBack'), timer: 2000 });
    await new Promise((resolve) => setTimeout(resolve, SUCCESS_DELAY_MS));
    if (signal.aborted) return;
    await exitPage();
    if (signal.aborted) return;
    navigate(redirectPath, { replace: true });
  }, [navigate, checkSubscription, exitPage, t]);

  const showGeneralError = useCallback((raw) => {
    const { key, message } = parseError(raw, t);
    setErrors((p) => ({ ...p, general: message, generalKey: key }));
    toast({ icon: 'error', title: t('signInFailed'), text: message, timer: 3000 });
  }, [t]);

  useEffect(() => {
    if (!googleError || googleErrorShown.current) return;
    googleErrorShown.current = true;
    clearGoogleMark();
    try { window.history.replaceState(null, '', window.location.pathname); } catch { }
    showGeneralError(googleError);
  }, [googleError, showGeneralError]);

  useEffect(() => {
    if (googleError || !hasGoogleMark()) { setRecovering(false); return undefined; }
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    recoverGoogleSession()
      .then((session) => (session && !controller.signal.aborted ? afterLogin(session, controller.signal) : undefined))
      .catch(() => { })
      .finally(() => {
        if (!controller.signal.aborted) { setLoading(false); setRecovering(false); }
      });
    return () => controller.abort();
  }, [googleError, afterLogin]);

  const handleSubmit = useCallback(async (e) => {
    e.preventDefault();
    if (submittingRef.current) return;
    if (readThrottle().until > Date.now()) return;
    setTouched({ email: true, password: true });
    const ee = validateEmail(formData.email, t);
    const pe = validatePassword(formData.password, t);
    if (ee || pe) { setErrors({ ...NO_ERRORS, email: ee, password: pe }); return; }
    if (honeyRef.current?.value || Date.now() - mountedAt.current < MIN_FILL_MS) {
      setErrors({ ...NO_ERRORS, general: t('errGeneric') });
      return;
    }

    const burstWait = rateHit(BURST_KEY, 8, 60_000);
    if (burstWait > 0) {
      setErrors({ ...NO_ERRORS, general: limitedMessage(t, burstWait), generalKey: 'errTooManyRequests' });
      return;
    }

    const email = normalizeEmail(formData.email);

    submittingRef.current = true;
    abortRef.current?.abort();
    abortRef.current = new AbortController();
    const { signal } = abortRef.current;
    setLoading(true);
    setErrors(NO_ERRORS);

    try {
      const res = await api.post('/api/auth/login', { email, password: formData.password }, { signal, timeout: REQUEST_TIMEOUT_MS });
      if (!res.data?.access_token) throw new Error('Missing access token');

      const session = applySession({ ...res.data, email: res.data.email ?? email });
      if (!session) throw new Error('Invalid token');

      clearThrottle();
      clearPassword();
      await afterLogin(session, signal);
    } catch (err) {
      if (isCanceled(err)) return;
      const raw = err.response?.data?.message || err.message || '';
      const { key, message, isExpired } = parseError(raw, t);

      if (isExpired) {
        const isPending = email ? (await checkSubscription(email, signal)).isPending : false;
        clearPassword();
        setRenewalData({ shopEmail: email, isPending });
        return;
      }

      if (err.response) {
        const retryAfter = Number(err.response.headers?.['retry-after']);
        const forced = err.response.status === 429
          ? Math.min(900, Math.max(5, Number.isFinite(retryAfter) && retryAfter > 0 ? Math.ceil(retryAfter) : LOCK_STEPS[0]))
          : 0;
        registerFailedAttempt(forced);
      }

      setErrors((p) => ({ ...p, general: message, generalKey: key }));
      toast({ icon: 'error', title: t('signInFailed'), text: message, timer: 3000 });
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  }, [formData, afterLogin, checkSubscription, registerFailedAttempt, clearPassword, t]);

  const closeForgot = useCallback(() => setShowForgot(false), []);
  const openForgot = useCallback(() => setShowForgot(true), []);
  const closeRenewal = useCallback(() => setRenewalData(null), []);
  const togglePassword = useCallback(() => setShowPassword((p) => !p), []);

  const handleGoogle = useCallback((e) => {
    if (submittingRef.current || loading) { e.preventDefault(); return; }
    markGoogleSignIn();
  }, [loading]);

  const passwordToggle = useMemo(() => <ShowToggle shown={showPassword} onToggle={togglePassword} t={t} />, [showPassword, togglePassword, t]);

  const wrongCreds = WRONG_CREDS_KEYS.has(errors.generalKey);
  const locked = secondsLeft > 0;

  return (
    <div
      ref={rootRef}
      dir={languageDirection(language)} lang={language}
      className={`lg ${darkMode ? 'lg-dark' : ''} relative min-h-screen min-h-[100dvh] [overflow-x:clip]`}
    >
      <Toaster darkMode={darkMode} />
      <Backdrop />

      <header className="absolute inset-x-0 top-0 z-40 pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:h-20 sm:px-6 lg:px-8">
          <Link to="/" aria-label="Tech Restore" className={`flex-shrink-0 rounded-md ${FOCUS}`}>
            <img src={logo} alt="Tech Restore" className="h-8 w-auto sm:h-10" width={120} height={36} decoding="async" />
          </Link>
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <AuthToggles language={language} darkMode={darkMode} onToggleTheme={handleTheme} />
            <span className="hidden truncate text-sm font-semibold text-[color:var(--mu)] md:block">{t('noAccount')}</span>
            <Link to="/signup" className={`${PRIMARY_PILL} flex-shrink-0 justify-center px-5 py-2 text-xs sm:px-6 sm:text-sm`}>{t('signUp')}</Link>
          </div>
        </div>
      </header>

      <main
        aria-busy={loading || recovering}
        className="relative z-10 mx-auto flex min-h-screen min-h-[100dvh] w-full max-w-7xl items-center justify-center px-4 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-[calc(6rem+env(safe-area-inset-top))] sm:px-6 lg:px-10"
      >
        <div data-hero className="lg-glass w-full max-w-[34rem] rounded-[2rem] border border-solid border-[color:var(--ln)] p-6 sm:p-10">
          <h1 className="break-words text-3xl font-extrabold leading-tight tracking-[-0.02em] rtl:tracking-normal sm:text-4xl">
            {t('titleBefore')}{' '}<span className="text-[color:var(--acc)]">{t('titleAccent')}</span>
          </h1>
          <p className="mt-3 text-base font-medium leading-relaxed text-[color:var(--mu)] sm:text-lg">{t('subtitle')}</p>

          {recovering ? <div className="mt-7"><LoginSkeleton label={t('signingIn')} /></div> : (
            <div className="mt-7 space-y-5">
              <a href={GOOGLE_AUTH_URL} onClick={handleGoogle} rel="noopener noreferrer" referrerPolicy="no-referrer" aria-disabled={loading}
                className={`${BTN.replace('rounded-xl', 'rounded-2xl')} min-h-14 w-full justify-center border-[color:var(--bd)] bg-white px-4 text-base text-[#1f1f1f] ${HOVER_OK}:hover:bg-[#f1f3f4]`}>
                <GoogleIcon />
                {t('google')}
              </a>

              <div className="flex items-center gap-3" aria-hidden="true">
                <span className="h-0 flex-1 border-t border-solid border-[color:var(--ln)]" />
                <span className="text-sm font-medium text-[color:var(--mu)]">{t('or')}</span>
                <span className="h-0 flex-1 border-t border-solid border-[color:var(--ln)]" />
              </div>

              <form onSubmit={handleSubmit} className="relative space-y-4" noValidate aria-busy={loading}>
                <AuthInput id="login-email" label={t('emailLabel')} type="email" name="email" tall
                  autoComplete="email" autoCapitalize="none" spellCheck={false} required placeholder="name@example.com" disabled={loading} dir="ltr"
                  maxLength={MAX_EMAIL_LENGTH} value={formData.email} onChange={handleChange} onBlur={handleBlur}
                  error={touched.email ? errors.email : ''} />

                <AuthInput id="login-password" label={t('passwordLabel')} type={showPassword ? 'text' : 'password'} name="password" tall flush
                  autoComplete="current-password" required placeholder={t('passwordPlaceholder')} disabled={loading}
                  maxLength={MAX_PASSWORD_CHARS} value={formData.password} onChange={handleChange} onBlur={handleBlur}
                  error={touched.password ? errors.password : ''} trailing={passwordToggle} />

                <div aria-hidden="true" className="pointer-events-none absolute h-0 w-0 overflow-hidden opacity-0" style={{ insetInlineStart: '-9999px' }}>
                  <label>
                    Website
                    <input ref={honeyRef} type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
                  </label>
                </div>

                <div className="text-end">
                  <button type="button" onClick={openForgot} className={`${LINK} text-sm`}>{t('forgotLink')}</button>
                </div>

                {errors.general && !locked && <InlineError message={errors.general} hint={wrongCreds ? t('wrongCredsHint') : undefined} />}

                <button type="submit" disabled={loading || locked} className={`${PRIMARY.replace('rounded-xl', 'rounded-2xl')} min-h-14 w-full justify-center px-4 py-3 text-base`}>
                  {loading ? <><Spinner /> {t('signingIn')}</> : locked ? t('tryAgainIn', { s: secondsLeft }) : t('logIn')}
                </button>

                {locked && <LockMeter seconds={secondsLeft} total={lockTotal} text={t('lockedBanner', { s: secondsLeft })} />}
              </form>

              <p className="text-center text-sm font-semibold text-[color:var(--mu)]">
                {t('newHere')} <Link to="/signup" className={`${LINK} text-[color:var(--acc)]`}>{t('createAccount')}</Link>
              </p>
            </div>
          )}
        </div>
      </main>

      {showForgot && <ForgotPasswordModal onClose={closeForgot} t={t} st={st} />}
      {renewalData && <RenewalModal shopEmail={renewalData.shopEmail} isPending={renewalData.isPending} onClose={closeRenewal} t={t} />}
    </div>
  );
}

export { queryClient };
export default memo(Login);