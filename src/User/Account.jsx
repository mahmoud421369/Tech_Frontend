import React, {
  useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef, useId, useTransition, useDeferredValue, memo, Suspense, lazy,
} from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  FiMapPin, FiBox, FiTool, FiEdit2, FiTrash2, FiPlus, FiInfo, FiCalendar,
  FiDollarSign, FiHome, FiXCircle, FiZap, FiCheckCircle, FiCreditCard, FiTruck, FiCheck, FiShield,
  FiNavigation, FiBell, FiSearch, FiClock, FiExternalLink, FiTrendingUp,
  FiSend, FiAward, FiCompass, FiGlobe, FiX, FiShoppingBag, FiChevronDown, FiChevronLeft, FiChevronRight,
  FiChevronsLeft, FiChevronsRight,
} from 'react-icons/fi';
import { FaWhatsapp } from 'react-icons/fa';
import { jwtDecode } from 'jwt-decode';
import { gsap } from 'gsap';
import Lenis from 'lenis';
import api from '../common/api/api';
import useAuthStore from '../common/store/Auth';
import { useAppLanguage, languageDirection } from '../common/utils/useAppLanguage';
import { useRepairPayment, clearPending, loadPending } from '../common/utils/paymentStatus';
import { resolveImageSrc } from '../common/utils/productutils';
import { markImg, isImgOk, isImgBad } from '../common/utils/imageCache';
import enTranslations from '../locales/en/translation.json';
import arTranslations from '../locales/ar/translation.json';
import frTranslations from '../locales/fr/translation.json';
import { UI3D_CSS, Defs3D } from '../components/user/Ui3D';
import { LISTING_CSS, safeImageUrl } from '../components/user/ListingKit';
import {
  NOON_CSS, NOON_ICONS, NOON_LINKS, NOON_LINK_LABELS, NOON_NAV_GROUPS, NoonProfileCard, NoonArt,
} from '../components/user/AccountTheme';

const IsoIllustration = lazy(() => import('../components/user/IsoIllustrations').then((m) => ({ default: m.IsoIllustration })));
const MapPicker = lazy(() => import('./AccountMap'));
const prefetchMap = () => import('./AccountMap');

const MODAL_MS = 110;

const NB_EXTRA_CSS = `
.nb-btn-d{background:#fb7185;color:#000;border:3px solid var(--nb-bd,#d1d5db);box-shadow:var(--nb-sh4,4px 4px 0 0 #e5e7eb)}
.nb-btn-o{background:#fb923c;color:#000;border:3px solid var(--nb-bd,#d1d5db);box-shadow:var(--nb-sh4,4px 4px 0 0 #e5e7eb)}
@media (hover:hover){.nb-btn-d:hover:not(:disabled){background:#fda4af;color:#000;border-color:var(--nb-bd,#d1d5db)}.nb-btn-o:hover:not(:disabled){background:#fdba74;color:#000;border-color:var(--nb-bd,#d1d5db)}}
.nb-menu{background:var(--nb-card,#fff);color:var(--nb-ink,#052e1e);border:3px solid var(--nb-bd,#d1d5db);border-radius:16px;box-shadow:var(--nb-sh4,4px 4px 0 0 #e5e7eb)}
.nb-opt{display:flex;width:100%;align-items:center;justify-content:space-between;gap:8px;padding:9px 12px;font-size:12px;font-weight:600;text-align:start;cursor:pointer}
.nb-opt-active{background:var(--nb-band-hi,rgba(0,0,0,.06))}
.nb-opt[aria-selected=true]{background:var(--nb-gray,#f3f4f6);font-weight:800}
.nb-chip{display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;border:2px solid var(--nb-bd,#d1d5db);border-radius:8px;background:var(--nb-card,#fff);color:var(--nb-accent,#059669)}
.nb-head{background:var(--nb-band,var(--nb-gray,#f3f4f6));color:var(--nb-band-tx,var(--nb-ink,#052e1e));border:2px solid var(--nb-line,#e5e7eb);border-radius:12px}
.nb-head .nb-muted{color:var(--nb-band-mu,var(--nb-muted))}
.nb-row{content-visibility:auto;contain-intrinsic-size:auto 460px}
.nb-row-s{content-visibility:auto;contain-intrinsic-size:auto 280px}
.nb-sk{background:linear-gradient(90deg,var(--nb-gray) 25%,color-mix(in srgb,var(--nb-gray) 45%,var(--nb-card)) 50%,var(--nb-gray) 75%);background-size:220% 100%;border-radius:8px;animation:nbShimmer 1.5s linear infinite}
@keyframes nbShimmer{from{background-position:120% 0}to{background-position:-120% 0}}
@keyframes nbPop{from{opacity:0;transform:translateY(-6px) scale(.98)}to{opacity:1;transform:none}}
.nb-pop{animation:nbPop .12s ease-out both;transform-origin:top}
@keyframes nbFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}
.nb-float{animation:nbFloat 4s ease-in-out infinite}
.nb-float-2{animation:nbFloat 5s ease-in-out .6s infinite}
@keyframes nbTwinkle{0%,100%{opacity:1}50%{opacity:.3}}
.nb-twinkle{animation:nbTwinkle 2.2s ease-in-out infinite}
@keyframes nbNow{0%{box-shadow:0 0 0 0 rgba(57,255,136,.65)}100%{box-shadow:0 0 0 9px rgba(57,255,136,0)}}
.nb-now{animation:nbNow 1.8s ease-out infinite}
.nb-chips{scrollbar-width:none;-ms-overflow-style:none}
.nb-chips::-webkit-scrollbar{display:none}
.nb-swal{background:#fff!important;color:#052e1e!important;border:3px solid #d1d5db!important;border-radius:14px!important;box-shadow:4px 4px 0 0 #e5e7eb!important;font-family:'Poppins',ui-sans-serif,system-ui,sans-serif!important}
@media (prefers-reduced-motion:reduce){.nb-pop,.nb-sk,.nb-float,.nb-float-2,.nb-twinkle,.nb-now{animation:none}}
`;

const NB_CSS = `
.nb{--dx:1;--nb-bg:#f4f5f7;--nb-pgtx:#052e1e;--nb-pgmu:rgba(5,46,30,.68);--nb-card:#ffffff;--nb-ink:#052e1e;--nb-muted:rgba(5,46,30,.68);--nb-line:#e5e7eb;--nb-line2:#d1d5db;--nb-bd:#d1d5db;--nb-shd:#e5e7eb;--nb-gray:#f3f4f6;--nb-accent:#059669;--nb-btn:#39ff88;--nb-btn2:#7dffb0;--nb-btn3:#22e676;--nb-on:#052e1e;--nb-bs:#e5e7eb;--nb-bs2:#d5d8de;--nb-bs3:#c4c8d0;--nb-ring:#059669;--nb-scrim:rgba(0,0,0,.6);--nb-band:#f3f4f6;--nb-band-tx:#052e1e;--nb-band-mu:rgba(5,46,30,.68);--nb-band-hi:rgba(0,0,0,.06);--nb-pat:rgba(17,24,39,.08);
--nb-sh2:calc(var(--dx)*2px) 2px 0 0 var(--nb-shd);--nb-sh3:calc(var(--dx)*3px) 3px 0 0 var(--nb-shd);--nb-sh4:calc(var(--dx)*4px) 4px 0 0 var(--nb-shd);--nb-sh8:calc(var(--dx)*8px) 8px 0 0 var(--nb-shd);
background:var(--nb-bg);color:var(--nb-pgtx);color-scheme:light;font-family:'Poppins',ui-sans-serif,system-ui,-apple-system,'Segoe UI','Cairo',sans-serif;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
.nb[lang=ar]{font-family:'Cairo','Poppins',ui-sans-serif,system-ui,sans-serif}
.nb[dir=rtl]{--dx:-1}
.nb-dark{--nb-bg:#111113;--nb-pgtx:#f4f4f5;--nb-pgmu:rgba(244,244,245,.72);--nb-card:#1c1c1e;--nb-ink:#ffffff;--nb-muted:rgba(255,255,255,.66);--nb-line:rgba(255,255,255,.12);--nb-line2:rgba(255,255,255,.16);--nb-bd:rgba(255,255,255,.16);--nb-shd:#000000;--nb-gray:#2a2a2e;--nb-accent:#39ff88;--nb-btn:#39ff88;--nb-btn2:#7dffb0;--nb-btn3:#22e676;--nb-on:#052e1e;--nb-bs:#2a3b32;--nb-bs2:#35493e;--nb-bs3:#415a4c;--nb-ring:#39ff88;--nb-scrim:rgba(0,0,0,.72);--nb-band:#2a2a2e;--nb-band-tx:#ffffff;--nb-band-mu:rgba(255,255,255,.66);--nb-band-hi:rgba(255,255,255,.1);--nb-pat:rgba(255,255,255,.1);color-scheme:dark}
.nb[lang=ar] *{letter-spacing:0!important}
.nb button,.nb input,.nb textarea{font-family:inherit}
.nb input[type=number]{-moz-appearance:textfield;appearance:textfield}
.nb input[type=number]::-webkit-inner-spin-button,.nb input[type=number]::-webkit-outer-spin-button{-webkit-appearance:none;appearance:none;margin:0}
:where(.nb) *{scrollbar-width:thin;scrollbar-color:var(--nb-bd) transparent}
:where(.nb) ::-webkit-scrollbar{width:8px;height:8px;background:transparent}
:where(.nb) ::-webkit-scrollbar-track{background:transparent}
:where(.nb) ::-webkit-scrollbar-thumb{background:var(--nb-bd);border-radius:9999px}
:where(.nb) ::-webkit-scrollbar-thumb:hover{background:var(--nb-muted)}
.nb-gray{background:var(--nb-gray)}
.nb-muted{color:var(--nb-muted)}
.nb-pgmu{color:var(--nb-pgmu)}
.nb-ic{color:var(--nb-accent)}
.nb-line{border-color:var(--nb-line)}
.nb-bd{border-color:var(--nb-bd)}
.nb-card{background:var(--nb-card);color:var(--nb-ink);border:3px solid var(--nb-bd);border-radius:16px;box-shadow:var(--nb-sh4)}
.nb-panel{background:var(--nb-card);color:var(--nb-ink);border:3px solid var(--nb-bd);border-radius:16px;box-shadow:var(--nb-sh4)}
.nb-dot{background:var(--nb-card);color:var(--nb-ink);border:3px dashed var(--nb-line2);border-radius:16px}
.nb-big{box-shadow:var(--nb-sh8)}
.nb-band{background:var(--nb-band);color:var(--nb-band-tx);border-bottom:3px solid var(--nb-bd)}
.nb-band .nb-muted{color:var(--nb-band-mu)}
.nb-chip-bad{background:#fb7185;color:#000}
.nb-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;background:var(--nb-bs);color:var(--nb-ink);border:2px solid var(--nb-bd);border-radius:12px;box-shadow:var(--nb-sh3);font-weight:700;cursor:pointer;transition:transform .15s ease,box-shadow .15s ease,background-color .15s ease,color .15s ease}
@media (hover:hover){.nb-btn:hover:not(:disabled){background:var(--nb-bs2);color:var(--nb-ink);box-shadow:var(--nb-sh4);transform:translate3d(0,-1px,0)}}
.nb-btn:active:not(:disabled){transform:translate3d(0,2px,0);box-shadow:none}
.nb-btn:not(.nb-btn-a):not(.nb-btn-on):not(.nb-btn-d):not(.nb-btn-o):active:not(:disabled){background:var(--nb-bs3);border-color:var(--nb-bs3)}
.nb-btn-a:active:not(:disabled),.nb-btn-on:active:not(:disabled){background:var(--nb-btn3);border-color:var(--nb-btn3);color:var(--nb-on)}
.nb-btn:disabled{opacity:.45;cursor:not-allowed}
.nb-btn-a,.nb-btn-on{background:var(--nb-btn);color:var(--nb-on);border:3px solid var(--nb-btn);box-shadow:var(--nb-sh4)}
@media (hover:hover){.nb-btn-a:hover:not(:disabled),.nb-btn-on:hover:not(:disabled){background:var(--nb-btn2);border-color:var(--nb-btn2);color:var(--nb-on)}}
.nb-tab-on{background:var(--nb-card);border-color:var(--nb-bd);box-shadow:var(--nb-sh2),inset 0 -3px 0 var(--nb-accent)}
@media (hover:hover){.nb-btn.nb-tab-on:hover:not(:disabled){background:var(--nb-gray);box-shadow:var(--nb-sh3),inset 0 -3px 0 var(--nb-accent)}}
.nb-btn:focus-visible,.nb-focus:focus-visible,.nb-navitem:focus-visible{outline:3px solid var(--nb-ring);outline-offset:2px}
.nb-pgfocus:focus-visible{outline:3px solid var(--nb-pgtx);outline-offset:2px}
.nb-field{background:var(--nb-card);color:var(--nb-ink);border:2px solid var(--nb-bd);border-radius:12px;box-shadow:var(--nb-sh3);transition:box-shadow .15s ease}
@media (hover:hover){.nb-field:hover{box-shadow:var(--nb-sh4)}}
.nb-field:focus-within{outline:3px solid var(--nb-ring);outline-offset:2px}
.nb-fi::placeholder{color:transparent}
.nb-fl{position:absolute;inset-inline-start:0;top:-17px;max-width:100%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-size:10.5px;line-height:1rem;font-weight:700;color:var(--nb-muted);pointer-events:none;transition:top .14s ease,font-size .14s ease,color .14s ease}
.nb-fi:placeholder-shown:not(:focus)~.nb-fl{top:0;font-size:.9375rem;line-height:1.5rem;font-weight:500}
.nb-fi:focus~.nb-fl{color:var(--nb-accent)}
.nb-flip{display:inline-block}
.nb[dir=rtl] .nb-flip{transform:scaleX(-1)}
.nb-avatar{display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;width:3rem;height:3rem;border-radius:9999px;border:3px solid var(--nb-bd);background:var(--nb-gray);color:var(--nb-ink);font-size:15px;font-weight:800;box-shadow:var(--nb-sh3)}
.nb-navitem{position:relative;display:flex;width:100%;align-items:center;gap:12px;padding:8px 10px;border:2px solid transparent;border-radius:12px;font-size:14px;font-weight:700;text-align:start;cursor:pointer;color:var(--nb-ink);transition:background-color .15s ease,box-shadow .15s ease}
.nb-navitem:hover{background:var(--nb-gray)}
.nb-navitem[aria-current=page]{background:var(--nb-gray);border-color:var(--nb-bd);box-shadow:var(--nb-sh2);font-weight:800}
.nb-navitem[aria-current=page]::before{content:'';position:absolute;inset-block:8px;inset-inline-start:-9px;width:4px;border-radius:4px;background:var(--nb-accent)}
.nb-pat{position:relative;isolation:isolate;overflow:hidden}
.nb-pat::before{content:'';position:absolute;inset:0;z-index:-1;pointer-events:none;-webkit-mask-image:linear-gradient(135deg,transparent 20%,#000);mask-image:linear-gradient(135deg,transparent 20%,#000)}
.nb-pat-dots::before{background-image:radial-gradient(var(--nb-pat) 1.4px,transparent 1.5px);background-size:12px 12px}
.nb-pat-grid::before{background-image:linear-gradient(var(--nb-pat) 1px,transparent 1px),linear-gradient(90deg,var(--nb-pat) 1px,transparent 1px);background-size:14px 14px}
.nb-pat-diag::before{background-image:repeating-linear-gradient(45deg,var(--nb-pat) 0 2px,transparent 2px 10px)}
.nb-pat-rings::before{background-image:repeating-radial-gradient(circle at 100% 0,transparent 0 9px,var(--nb-pat) 9px 11px)}
${NB_EXTRA_CSS}
@media (prefers-reduced-motion:reduce){.nb-btn,.nb-field,.nb-navitem,.nb-fl{transition:none}.nb-btn:hover:not(:disabled){transform:none}}
`;

const MODAL_CSS = `
@keyframes nbIn{from{opacity:0;transform:translate3d(0,8px,0)}to{opacity:1;transform:none}}
.nb-in{animation:nbIn .22s cubic-bezier(.22,1,.36,1) both;animation-delay:calc(var(--i,0)*30ms)}
@keyframes mdlFadeIn{from{opacity:0}to{opacity:1}}
@keyframes mdlFadeOut{from{opacity:1}to{opacity:0}}
@keyframes mdlPopIn{from{opacity:0;transform:translate3d(0,16px,0) scale(.98)}to{opacity:1;transform:none}}
@keyframes mdlPopOut{from{opacity:1;transform:none}to{opacity:0;transform:translate3d(0,10px,0) scale(.985)}}
@keyframes mdlSheetIn{from{transform:translate3d(0,100%,0)}to{transform:none}}
@keyframes mdlSheetOut{from{transform:none}to{transform:translate3d(0,100%,0)}}
.mdl-overlay{animation:mdlFadeIn 120ms linear both;will-change:opacity}
.mdl-overlay.is-closing{animation:mdlFadeOut ${MODAL_MS}ms linear both}
.mdl-panel{animation:mdlPopIn 170ms cubic-bezier(.22,1,.36,1) both;will-change:transform,opacity;backface-visibility:hidden}
.mdl-panel.is-closing{animation:mdlPopOut ${MODAL_MS}ms cubic-bezier(.4,0,1,1) both}
@media (max-width:639px){.mdl-panel{animation:mdlSheetIn 220ms cubic-bezier(.22,1,.36,1) both}.mdl-panel.is-closing{animation:mdlSheetOut ${MODAL_MS}ms cubic-bezier(.4,0,1,1) both}}
.mdl-panel,.mdl-panel .rounded-2xl,.mdl-panel .rounded-xl,.mdl-panel .rounded-lg,.mdl-panel .nb-btn,.mdl-panel .nb-field,.mdl-panel .nb-head,.mdl-panel .nb-menu,.mdl-panel .nb-chip{border-radius:0!important}
@media (prefers-reduced-motion: reduce){.mdl-overlay,.mdl-panel,.nb-in{animation:none!important}}
`;

const GLOBAL_CSS = `
html.lenis,html.lenis body{height:auto}
.lenis.lenis-smooth{scroll-behavior:auto!important}
.lenis.lenis-smooth [data-lenis-prevent]{overscroll-behavior:contain}
.lenis.lenis-stopped{overflow:clip}
html[data-acct]{scrollbar-width:auto;scrollbar-color:#9ca3af #f3f4f6}
html[data-acct][data-acct-dark]{scrollbar-color:#52525b #111113}
html[data-acct]::-webkit-scrollbar{width:12px;height:12px;background:#f3f4f6}
html[data-acct]::-webkit-scrollbar-track{background:#f3f4f6}
html[data-acct]::-webkit-scrollbar-thumb{background:#9ca3af;border-radius:9999px;border:3px solid #f3f4f6}
html[data-acct]::-webkit-scrollbar-thumb:hover{background:#6b7280}
html[data-acct][data-acct-dark]::-webkit-scrollbar,html[data-acct][data-acct-dark]::-webkit-scrollbar-track{background:#111113}
html[data-acct][data-acct-dark]::-webkit-scrollbar-thumb{background:#52525b;border-color:#111113}
html[data-acct][data-acct-dark]::-webkit-scrollbar-thumb:hover{background:#71717a}
`;

const PAGE_CSS = `${UI3D_CSS}${LISTING_CSS}${NB_CSS}${MODAL_CSS}${NOON_CSS}`;
const SHARED_CSS = `${NB_EXTRA_CSS}${MODAL_CSS}`;

const injectedStyles = new Set();
const ensureStyle = (id, css) => {
  if (injectedStyles.has(id) || typeof document === 'undefined') return;
  injectedStyles.add(id);
  const tag = document.createElement('style');
  tag.setAttribute('data-acct-style', id);
  tag.textContent = css;
  document.head.appendChild(tag);
};

if (typeof document !== 'undefined' && !document.getElementById('poppins-orders-font')) {
  const preconnect = (href, cors) => {
    const l = document.createElement('link');
    l.rel = 'preconnect';
    l.href = href;
    if (cors) l.crossOrigin = 'anonymous';
    document.head.appendChild(l);
  };
  preconnect('https://fonts.googleapis.com');
  preconnect('https://fonts.gstatic.com', true);
  const font = document.createElement('link');
  font.id = 'poppins-orders-font';
  font.rel = 'stylesheet';
  font.href = 'https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap';
  font.crossOrigin = 'anonymous';
  font.referrerPolicy = 'no-referrer';
  document.head.appendChild(font);
}

const STAGGER = Array.from({ length: 9 }, (_, i) => ({ '--i': i }));
const EMPTY_MAP = Object.freeze({});
const EMPTY_LIST = Object.freeze([]);

const ID_RE = /^[\w-]{1,64}$/;
const enc = (v) => {
  const s = String(v ?? '');
  if (!ID_RE.test(s)) throw new Error('Invalid identifier');
  return encodeURIComponent(s);
};

const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const storageGet = (key) => {
  try { return localStorage.getItem(key); } catch { return null; }
};
const storageSet = (key, value) => {
  try { localStorage.setItem(key, value); } catch { }
};

let lenisInstance = null;
let lenisLocks = 0;

const useLenis = () => {
  useEffect(() => {
    if (reducedMotion()) return undefined;
    const lenis = new Lenis({
      duration: 1.1,
      easing: (x) => Math.min(1, 1.001 - 2 ** (-10 * x)),
      smoothWheel: true,
      wheelMultiplier: 1,
      touchMultiplier: 1.4,
    });
    lenisInstance = lenis;
    if (lenisLocks > 0) lenis.stop();
    const tick = (time) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
      lenis.destroy();
      if (lenisInstance === lenis) lenisInstance = null;
    };
  }, []);
};

const lockLenis = () => {
  lenisLocks += 1;
  lenisInstance?.stop();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    lenisLocks = Math.max(0, lenisLocks - 1);
    if (lenisLocks === 0) lenisInstance?.start();
  };
};

const scrollTopNow = (immediate = false) => {
  if (typeof window === 'undefined') return;
  if (lenisInstance) lenisInstance.scrollTo(0, immediate ? { immediate: true, force: true } : { duration: 0.7, force: true });
  else window.scrollTo({ top: 0, left: 0, behavior: immediate ? 'instant' : 'smooth' });
};

const shouldRetry = (count, err) => count < 2 && ![400, 401, 403, 404].includes(err?.response?.status);
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: false,
      refetchIntervalInBackground: false,
      retry: shouldRetry,
    },
  },
});
const LIVE_POLL_MS = 20_000;
const NOTIF_POLL_MS = 60_000;

const ORDER_LIVE_SECTIONS = new Set(['orders', 'analytics', 'addresses']);
const REPAIR_LIVE_SECTIONS = new Set(['repairs', 'analytics', 'addresses']);
const VALID_SECTIONS = new Set(['profile', 'addresses', 'orders', 'repairs', 'notifications', 'analytics', 'about']);

const SECTION_META = {
  orders: ['orders', 'Orders', 'ordersSubtitle', 'Track, review and cancel your orders'],
  repairs: ['repairs', 'Repairs', 'repairsSubtitle', 'Follow your repair requests and quotes'],
  notifications: ['notifications', 'Notifications', 'notificationsSubtitle', 'Updates about your orders and repairs'],
  analytics: ['analytics', 'Analytics', 'analyticsSubtitle', 'A summary of your activity and spending'],
  profile: ['myProfile', 'Your account', 'manageAccount', 'View and update your contact details and account information'],
  addresses: ['addresses', 'Addresses', 'addressesSubtitle', 'Manage the places you want your orders delivered to'],
  about: ['aboutTechRestore', 'About Tech-Restore', 'aboutSubtitle', 'Who we are and how to reach us'],
};
const NAV_GROUPS = NOON_NAV_GROUPS;
const NAV_ICONS = NOON_ICONS;
const AUTH_KEYS = ['authToken', 'refreshToken', 'id', 'deliveryAddressId'];

const WHATSAPP_HREF = 'https://wa.me/201228172702';
const WHATSAPP_DISPLAY = '+20 122 817 2702';

const ACCOUNT_TRANSLATIONS = Object.freeze({ en: enTranslations.account, ar: arTranslations.account, fr: frTranslations.account });
const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const tr = (lang, key, fallback) => {
  const primary = hasOwn(ACCOUNT_TRANSLATIONS, lang) ? ACCOUNT_TRANSLATIONS[lang] : null;
  const base = ACCOUNT_TRANSLATIONS.en;
  const k = String(key);
  return (primary && hasOwn(primary, k) && primary[k]) || (base && hasOwn(base, k) && base[k]) || fallback || k;
};
const LANGUAGES = [['en', 'English'], ['ar', 'العربية'], ['fr', 'Français']];
const LANG_OPTIONS = LANGUAGES.map(([value, label]) => ({ value, label }));
const LANGUAGE_NAMES = Object.freeze(Object.fromEntries(LANGUAGES));

const MAX_ITEMS = 1000;
const SEARCH_DEBOUNCE_MS = 300;
const CTRL_RE = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff<>]/g;
const BLOCK_CTRL_RE = /[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff<>]/g;
const LIVE_STRIP = /[<>\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;
const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const JWT_RE = /^[\w-]{1,4096}\.[\w-]{1,8192}\.[\w-]{0,4096}$/;

const isEmpty = (v) => v == null || (typeof v === 'string' && v.trim() === '') || v === 0;
const validPrice = (v) => Number.isFinite(Number(v)) && Number(v) > 0 && !(typeof v === 'string' && v.trim() === '');
const clampCoord = (v, max) => Math.max(-max, Math.min(max, Number(v) || 0));
const cleanText = (v, max = 80) => String(v ?? '').normalize('NFKC').replace(CTRL_RE, '').replace(/\s+/g, ' ').trim().slice(0, max);
const cleanBlock = (v, max = 1000) => String(v ?? '').normalize('NFKC').replace(/\r\n?/g, '\n').replace(BLOCK_CTRL_RE, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);
const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC_MAP[c]);
const safePaymentUrl = (u) => {
  try {
    const x = new URL(String(u));
    return x.protocol === 'https:' && !x.username && !x.password ? x.href : null;
  } catch { return null; }
};
const loadSafePending = () => {
  try {
    const p = loadPending('repair');
    return p && ID_RE.test(String(p.orderId)) ? p : null;
  } catch { return null; }
};
const tokenValid = (tk) => {
  if (typeof tk !== 'string' || !JWT_RE.test(tk)) return false;
  try {
    const d = jwtDecode(tk);
    return !!(d && d.exp && d.exp > Date.now() / 1000);
  } catch { return false; }
};

const phoneValidationError = (v) => {
  const raw = String(v ?? '').trim();
  if (!raw) return 'Phone number is required';
  const compact = raw.replace(/[\s\-()]/g, '');
  return /^\+?\d{10,15}$/.test(compact) ? '' : 'Enter a valid phone number (10–15 digits, e.g. +201001234567)';
};
const nameValidationError = (v) => (String(v ?? '').trim().length >= 2 ? '' : 'Please enter at least 2 characters');

const friendlyError = (err, fallback) => {
  const status = err?.response?.status;
  const data = err?.response?.data || {};
  const raw = String(data.message || '');
  const code = String(data.error_code || data.code || '');

  if (/amount_cents|amount must|price must/i.test(raw)) return "This repair doesn't have a valid price yet. Please wait for the shop to set one.";
  if (/repair not found/i.test(raw)) return 'We could not find this repair request. Please refresh and try again.';
  if (/order not found/i.test(raw)) return 'We could not find this order. Please refresh and try again.';
  if (/payment not found/i.test(raw)) return 'We could not find this payment. Please refresh and try again.';
  if (/not a cash payment/i.test(raw)) return 'This payment was made by card, so it cannot be confirmed as a cash payment.';
  if (/no enum constant|paymentstatus|cannot be converted|invalid status/i.test(raw)) return 'The selected payment status is not valid. Please choose a valid option and try again.';
  if (/given id must not be null/i.test(raw)) return 'Some required details are missing. Please check the form and try again.';
  if (/address/i.test(raw) && /not found|not exist|not belong|does not belong|invalid|not allowed/i.test(raw)) return 'The selected delivery address is not valid. Please choose one of your saved addresses and try again.';
  if (/cart is empty|empty cart|cart cannot be empty/i.test(raw)) return 'Your cart is empty. Add at least one product before placing an order.';
  if (/insufficient|out of stock|not enough stock|available stock|exceeds?/i.test(raw)) return 'One of the products is out of stock or the quantity is higher than what is available. Please update your cart and try again.';
  if (/uuid|invalid id|invalid format/i.test(raw)) return 'We could not find this item. Please refresh and try again.';
  if (status === 401) return 'Your session has expired. Please log in again.';
  if (status === 404) return 'We could not find this item. Please refresh and try again.';
  if (/already completed/i.test(raw)) return 'This payment could not be started. Please refresh the page and check the request status.';
  if (/duplicate|paymob|unprocessable/i.test(raw) || status === 422) return 'A payment for this repair is already in progress. Please check your requests before trying again.';
  if (status === 403) return 'You are not allowed to perform this action.';
  if (status >= 500 || /RUNTIME_ERROR|RT_001/i.test(`${raw} ${code}`) || !raw) return fallback || 'Something went wrong. Please try again.';
  return fallback || 'Something went wrong. Please try again.';
};

const unwrap = (res) => {
  const d = res.data?.content ?? res.data ?? [];
  if (!Array.isArray(d)) return EMPTY_LIST;
  const out = [];
  for (const o of d) {
    if (out.length >= MAX_ITEMS) break;
    if (o && typeof o === 'object' && o.id != null && ID_RE.test(String(o.id))) out.push(o);
  }
  return out;
};

const pickProfile = (d) => (d && typeof d === 'object' ? {
  first_name: cleanText(d.first_name, 50),
  last_name: cleanText(d.last_name, 50),
  phone: cleanText(d.phone, 20),
  email: cleanText(d.email, 120),
  activate: !!d.activate,
} : null);

const dayOf = (v) => { const d = new Date(v); return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10); };

const SHORT_FMT = new Intl.DateTimeFormat('en-EG', { month: 'short', day: 'numeric', year: 'numeric' });
const FULL_FMT = new Intl.DateTimeFormat('en-EG', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'Africa/Cairo' });
const formatWith = (fmt) => (v) => { const d = new Date(v); return Number.isNaN(d.getTime()) ? 'Invalid Date' : fmt.format(d); };
const fmtShort = formatWith(SHORT_FMT);
const fmtFull = formatWith(FULL_FMT);
const directionsUrl = (lat, lng) => `https://www.google.com/maps/dir/?api=1&destination=${clampCoord(lat, 90)},${clampCoord(lng, 180)}&travelmode=driving`;
const round2 = (n) => Math.round(n * 100) / 100;

const CACHE_PREFIX = 'acct:';
const clearCache = () => { try { Object.keys(sessionStorage).filter((k) => k.startsWith(CACHE_PREFIX)).forEach((k) => sessionStorage.removeItem(k)); } catch { } };

const useAcct = (key, path, token, { list = true, ...opts } = {}) => useQuery({
  queryKey: [key],
  queryFn: async ({ signal }) => {
    const res = await api.get(path, { headers: { Authorization: `Bearer ${token}` }, signal });
    return list ? unwrap(res) : res.data;
  },
  enabled: !!token,
  ...opts,
});

let swalPromise;
const loadSwal = () => (swalPromise ||= import('sweetalert2').then((m) => m.default));
const toast = async ({ icon = 'success', title, text, timer = 2500 }) => {
  try {
    const Swal = await loadSwal();
    Swal.fire({
      toast: true, position: 'top-end', icon, title: escapeHtml(title), text: text == null ? undefined : String(text).slice(0, 200),
      timer, timerProgressBar: true, showConfirmButton: false, customClass: { popup: 'nb-swal' },
    });
  } catch { }
};

const IMAGE_FIELDS = ['imageUrl', 'productImageUrl', 'productImage', 'image', 'thumbnailUrl', 'imagePath'];
const ABSOLUTE_HTTP = /^https?:\/\//i;
const isSafeSrc = (v) => ABSOLUTE_HTTP.test(v) || (v.startsWith('/') && !v.startsWith('//'));
const validUrl = (s) => {
  if (typeof window === 'undefined') return true;
  try {
    const u = new URL(s, window.location.origin);
    return (u.protocol === 'https:' || u.protocol === 'http:') && !u.username && !u.password;
  } catch { return false; }
};

const toSafeSrc = (value) => {
  const raw = typeof value === 'string' ? value.trim() : '';
  if (!raw || raw.length > 2048 || raw.includes('..') || raw.includes('\\') || /[\u0000-\u001f\u007f\s<>"'`]/.test(raw)) return null;
  const direct = safeImageUrl(raw);
  if (direct && isSafeSrc(String(direct)) && validUrl(String(direct))) return String(direct);
  const path = ABSOLUTE_HTTP.test(raw) || raw.startsWith('/') ? raw : `/${raw}`;
  const resolved = resolveImageSrc(path) || path;
  return isSafeSrc(String(resolved)) && validUrl(String(resolved)) ? String(resolved) : null;
};

const pickItemImage = (item) => {
  const nested = item?.product || EMPTY_MAP;
  const arrays = [item?.imageUrls, nested.imageUrls].find(Array.isArray) || EMPTY_LIST;
  const candidates = [...IMAGE_FIELDS.map((k) => item?.[k]), ...IMAGE_FIELDS.map((k) => nested[k]), ...arrays.slice(0, 6)];
  for (const c of candidates) {
    const src = toSafeSrc(c);
    if (src) return src;
  }
  return null;
};

const productIdOf = (item) => {
  const id = item?.productId ?? item?.product?.id;
  return id == null ? '' : String(id);
};

const decorate = (x, q, priceKey) => ({
  ...x,
  _ts: Date.parse(x.createdAt) || 0,
  _day: dayOf(x.createdAt),
  _price: Number(x[priceKey]) || 0,
  _q: q.toLowerCase(),
});

const buildOrder = (order, imageMap) => {
  const items = Array.isArray(order.orderItems) ? order.orderItems : EMPTY_LIST;
  const orderItems = [];
  for (const it of items) {
    if (!it || typeof it !== 'object') continue;
    orderItems.push({
      ...it,
      productName: cleanText(it.productName, 160),
      shopName: cleanText(it.shopName, 80),
      _img: pickItemImage(it) || imageMap[productIdOf(it)] || null,
    });
  }
  const names = orderItems.map((i) => i.productName).join(' ');
  return decorate({ ...order, paymentMethod: cleanText(order.paymentMethod, 30), orderItems }, `${order.id || ''} ${names}`, 'totalPrice');
};

const buildRepair = (r) => {
  const shopName = cleanText(r.shopName, 80);
  const description = cleanBlock(r.description, 1000);
  return decorate({ ...r, shopName, description }, `${shopName} ${description} ${r.id || ''}`, 'price');
};

const useDecorated = (list, dep, build) => {
  const cache = useRef({ dep, wm: new WeakMap() });
  return useMemo(() => {
    if (cache.current.dep !== dep) cache.current = { dep, wm: new WeakMap() };
    const { wm } = cache.current;
    return list.map((x) => {
      let e = wm.get(x);
      if (!e) { e = build(x, dep); wm.set(x, e); }
      return e;
    });
  }, [list, dep, build]);
};

const fetchProductImages = (token) => async ({ signal }) => {
  const res = await api.get('/api/products', { headers: { Authorization: `Bearer ${token}` }, signal });
  const list = res.data?.content || res.data || EMPTY_LIST;
  const map = {};
  if (!Array.isArray(list)) return map;
  let n = 0;
  for (const p of list) {
    if (n >= MAX_ITEMS * 5) break;
    if (!p || p.id == null || !ID_RE.test(String(p.id))) continue;
    const src = toSafeSrc(p.imageUrl);
    if (src) { map[String(p.id)] = src; n += 1; }
  }
  return map;
};

const ORDER_STEPS = ['PENDING', 'CONFIRMED', 'PROCESSING', 'FINISHPROCESSING', 'SHIPPED', 'DELIVERED'];
const REPAIR_STEPS = ['SUBMITTED', 'QUOTE_SENT', 'QUOTE_APPROVED', 'DEVICE_COLLECTED', 'REPAIRING', 'REPAIR_COMPLETED', 'DEVICE_DELIVERED'];
const ORDER_BAD = new Set(['CANCELLED']);
const REPAIR_BAD = new Set(['CANCELLED', 'FAILED', 'QUOTE_REJECTED']);
const DONE = new Set(['DELIVERED', 'DEVICE_DELIVERED', 'CANCELLED', 'FAILED', 'QUOTE_REJECTED']);
const isDone = (status) => DONE.has(String(status || '').toUpperCase());
const ORDER_STATUSES = [...ORDER_STEPS, 'CANCELLED'];
const REPAIR_STATUSES = [...REPAIR_STEPS.slice(0, 3), 'QUOTE_REJECTED', ...REPAIR_STEPS.slice(3), 'CANCELLED', 'FAILED'];

const addrKey = (v) => {
  const id = v && typeof v === 'object' ? v.id : v;
  return id == null || id === '' ? null : String(id);
};
const addressOf = (x) => addrKey(x.deliveryAddress ?? x.deliveryAddressId ?? x.addressId);

const TILE_TONES = {
  em: '', sky: '!bg-sky-300 !text-black', vi: '!bg-violet-300 !text-black', am: '!bg-amber-300 !text-black', ro: '!bg-rose-400 !text-black', te: '!bg-teal-300 !text-black',
};

const IconTile = memo(({ Icon, tone = 'em', className = 'h-9 w-9', iconClassName = 'h-4 w-4' }) => (
  <span aria-hidden="true" className={`nb-chip ${TILE_TONES[tone] || ''} ${className}`}>
    <Icon className={iconClassName} />
  </span>
));

const BTN_TONES = { soft: '', danger: 'nb-btn-d', orange: 'nb-btn-o' };
const Btn = ({ tone, className = '', children, ...rest }) => (
  <button type="button" className={`nb-btn ${tone ? BTN_TONES[tone] : 'nb-btn-a'} ${className}`} {...rest}>{children}</button>
);

const PageHead = memo(({ title, subtitle }) => (
  <header className="mb-6">
    <h1 className="text-2xl font-bold leading-[1.2] tracking-tight [text-wrap:balance] rtl:tracking-normal sm:text-3xl">{title}</h1>
    {subtitle && <p className="nb-pgmu mt-2 text-sm font-medium sm:text-base">{subtitle}</p>}
  </header>
));

const ActionBar = ({ children }) => (children ? <div className="mb-5 flex flex-wrap items-center justify-end gap-3">{children}</div> : null);

const NbDropdown = memo(({ value, onChange, options, ariaLabel, className = '', align = 'start', placeholder, placement = 'down' }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [active, setActive] = useState(0);
  const rootRef = useRef(null);
  const btnRef = useRef(null);
  const listRef = useRef(null);
  const uid = useId();
  const listId = `${uid}-list`;
  const selectedIdx = options.findIndex((o) => o.value === value);
  const current = options[selectedIdx];
  const up = placement === 'up';

  useEffect(() => {
    if (!isOpen) return undefined;
    const onDown = (e) => { if (!rootRef.current?.contains(e.target)) setIsOpen(false); };
    document.addEventListener('pointerdown', onDown, { passive: true });
    return () => document.removeEventListener('pointerdown', onDown);
  }, [isOpen]);

  useEffect(() => { if (isOpen) setActive(Math.max(0, selectedIdx)); }, [isOpen, selectedIdx]);
  useEffect(() => { if (isOpen) listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' }); }, [isOpen, active]);

  const choose = (i) => {
    const o = options[i];
    if (o) onChange(o.value);
    setIsOpen(false);
    btnRef.current?.focus();
  };

  const onKeyDown = (e) => {
    const last = options.length - 1;
    switch (e.key) {
      case 'ArrowDown': e.preventDefault(); if (!isOpen) setIsOpen(true); else setActive((i) => Math.min(i + 1, last)); break;
      case 'ArrowUp': e.preventDefault(); if (!isOpen) setIsOpen(true); else setActive((i) => Math.max(i - 1, 0)); break;
      case 'Home': if (isOpen) { e.preventDefault(); setActive(0); } break;
      case 'End': if (isOpen) { e.preventDefault(); setActive(last); } break;
      case 'Enter': case ' ': e.preventDefault(); if (isOpen) choose(active); else setIsOpen(true); break;
      case 'Escape': if (isOpen) { e.preventDefault(); e.stopPropagation(); setIsOpen(false); } break;
      case 'Tab': setIsOpen(false); break;
      default:
    }
  };

  return (
    <div ref={rootRef} className={`relative ${isOpen ? 'z-[290]' : ''} ${className}`}>
      <button
        ref={btnRef} type="button" aria-label={ariaLabel} aria-haspopup="listbox" aria-expanded={isOpen} aria-controls={listId}
        aria-activedescendant={isOpen ? `${uid}-o${active}` : undefined}
        onClick={() => setIsOpen((o) => !o)} onKeyDown={onKeyDown}
        className="nb-field flex h-10 w-full cursor-pointer items-center justify-between gap-2 ps-3 pe-3 text-start text-xs font-semibold"
      >
        <span className={`truncate ${current ? '' : 'opacity-60'}`}>{current ? current.label : placeholder}</span>
        <FiChevronDown aria-hidden="true" className={`h-4 w-4 flex-shrink-0 transition-transform duration-150 motion-reduce:transition-none ${isOpen ? 'rotate-180' : ''}`} />
      </button>
      {isOpen && (
        <ul
          ref={listRef} id={listId} role="listbox" aria-label={ariaLabel} tabIndex={-1} data-lenis-prevent
          style={up ? { transformOrigin: 'bottom' } : undefined}
          className={`nb-menu nb-pop absolute z-[300] max-h-64 min-w-full overflow-y-auto overscroll-contain py-1 ${up ? 'bottom-full mb-3' : 'top-full mt-3'} ${align === 'end' ? 'end-0' : 'start-0'}`}
        >
          {options.map((o, i) => (
            <li
              key={o.value} id={`${uid}-o${i}`} role="option" aria-selected={o.value === value}
              onPointerEnter={() => setActive(i)} onClick={() => choose(i)}
              className={`nb-opt whitespace-nowrap ${i === active ? 'nb-opt-active' : ''}`}
            >
              <span>{o.label}</span>
              {o.value === value && <FiCheck aria-hidden="true" className="h-3.5 w-3.5 flex-shrink-0" strokeWidth={3} />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
});

const TextField = memo(({ label, icon: Icon, as: Tag = 'input', className = '', ...rest }) => {
  const id = useId();
  return (
    <div className={`min-w-0 ${className}`}>
      <div className="nb-field flex items-start gap-2 px-3 pb-2.5 pt-6">
        {Icon && <Icon aria-hidden="true" className="nb-ic mt-1 h-4 w-4 flex-shrink-0" />}
        <div className="relative min-w-0 flex-1">
          <Tag id={id} placeholder=" " autoComplete="off" {...rest} className="nb-fi block w-full min-w-0 resize-none bg-transparent text-base font-semibold leading-6 outline-none sm:text-sm" />
          <label htmlFor={id} className="nb-fl">{label}{rest.required && <span className="text-rose-500"> *</span>}</label>
        </div>
      </div>
    </div>
  );
});

const ProfileField = memo(({ label, error, hint, readOnly, className = '', ...rest }) => {
  const id = useId();
  return (
    <div className={`min-w-0 ${className}`}>
      <label htmlFor={id} className="mb-2 block text-sm font-bold">{label}{rest.required && <span className="text-rose-500"> *</span>}</label>
      <div className={`nb-field flex h-12 items-center px-4 ${readOnly ? '!bg-[color:var(--nb-gray)]' : ''} ${error ? '!border-rose-500' : ''}`}>
        <input
          id={id} readOnly={readOnly} aria-invalid={!!error} aria-describedby={error || hint ? `${id}-m` : undefined} {...rest}
          className="min-w-0 flex-1 bg-transparent text-base font-semibold outline-none placeholder:font-normal placeholder:opacity-70 sm:text-sm"
        />
      </div>
      {error ? <p id={`${id}-m`} role="alert" className="mt-1.5 text-xs font-bold text-rose-500">{error}</p>
        : hint ? <p id={`${id}-m`} className="nb-muted mt-1.5 text-xs font-medium">{hint}</p> : null}
    </div>
  );
});

const DateField = memo(({ className = '', ...rest }) => (
  <label className={`nb-field flex h-10 items-center gap-2 px-3 ${className}`}>
    <FiCalendar aria-hidden="true" className="nb-ic h-4 w-4 flex-shrink-0" />
    <input type="date" {...rest} className="min-w-0 flex-1 bg-transparent text-xs font-semibold outline-none" />
  </label>
));

const Tracker = memo(({ steps, bad, status, t, labels = true }) => {
  const n = steps.length;
  const last = n - 1;
  const idx = Math.max(0, steps.indexOf(status));
  const finished = status === steps[last];
  const fillRef = useRef(null);

  useLayoutEffect(() => {
    const el = fillRef.current;
    if (!el) return undefined;
    const v = idx / last;
    if (reducedMotion()) { gsap.set(el, { scaleX: v }); return undefined; }
    const tw = gsap.fromTo(el, { scaleX: 0 }, { scaleX: v, duration: 0.7, delay: 0.1, ease: 'power3.out' });
    return () => { tw.kill(); };
  }, [idx, last]);

  if (bad.has(status)) {
    return (
      <div role="status" className="flex items-center gap-2 rounded-xl border-2 border-rose-400 bg-[color:var(--nb-card)] px-3 py-2">
        <FiXCircle aria-hidden="true" className="h-4 w-4 flex-none text-rose-500" />
        <p className="text-xs font-bold text-rose-500">{t(`status_${status}`)}</p>
      </div>
    );
  }

  return (
    <div>
      <div className="relative">
        <div aria-hidden="true" style={{ insetInline: `${50 / n}%` }} className="nb-gray nb-line absolute top-1.5 h-3 overflow-hidden rounded-full border-2">
          <div ref={fillRef} className="h-full w-full origin-left rounded-full bg-[#39ff88] rtl:origin-right" style={{ transform: 'scaleX(0)' }} />
        </div>
        <ol className="relative grid" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
          {steps.map((s, i) => {
            const done = i < idx || finished;
            const now = i === idx && !finished;
            return (
              <li key={s} aria-current={now ? 'step' : undefined} className="flex min-w-0 flex-col items-center">
                <span className={`flex h-6 w-6 items-center justify-center rounded-full border-2 ${done || now ? 'border-emerald-700 bg-[#39ff88] text-[#022c22]' : 'nb-line bg-[color:var(--nb-card)]'} ${now ? 'nb-now' : ''}`}>
                  {done ? <FiCheck aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={3.5} /> : now ? <span className="h-2 w-2 rounded-full bg-[#022c22]" /> : null}
                </span>
                {labels && (
                  <span className={`mt-2 hidden w-full truncate px-0.5 text-center text-[11px] sm:block ${now ? 'font-bold' : done ? 'font-semibold' : 'nb-muted font-medium'}`}>
                    {t(`status_${s}`)}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </div>
      <p className={`nb-muted mt-2 text-[11px] font-semibold ${labels ? 'sm:hidden' : ''}`}>
        <span dir="ltr" className="tabular-nums">{idx + 1}/{n}</span> · {t(`status_${status}`)}
      </p>
    </div>
  );
});

const Sparkle = ({ x, y, s = 1, delay = 0, fill = '#39ff88' }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path
      className="nb-twinkle" style={{ animationDelay: `${delay}s` }}
      d="M0 -9 C1 -3 3 -1 9 0 C3 1 1 3 0 9 C-1 3 -3 1 -9 0 C-3 -1 -1 -3 0 -9 Z"
      fill={fill} stroke="var(--nb-ink)" strokeWidth="1.6" strokeLinejoin="round"
    />
  </g>
);

const ArtFrame = ({ children }) => (
  <svg viewBox="0 0 240 200" className="h-40 w-auto max-w-full sm:h-48" role="img" aria-hidden="true" focusable="false" fill="none">
    <circle cx="120" cy="96" r="80" fill="var(--nb-gray)" />
    <circle cx="120" cy="96" r="58" stroke="var(--nb-accent)" strokeOpacity=".5" strokeWidth="2" strokeDasharray="4 7" />
    <ellipse cx="120" cy="178" rx="58" ry="7" fill="var(--nb-ink)" opacity=".12" />
    <Sparkle x={44} y={62} />
    <Sparkle x={198} y={48} s={0.7} delay={0.8} fill="var(--nb-card)" />
    <Sparkle x={204} y={134} s={0.9} delay={1.4} />
    <circle cx="38" cy="130" r="5" fill="var(--nb-card)" stroke="var(--nb-ink)" strokeWidth="2" />
    {children}
  </svg>
);

const StateArt = memo(({ kind }) => (
  <ArtFrame>
    {kind === 'wrench' && (
      <>
        <g className="nb-float">
          <g transform="rotate(-6 113 96)">
            <rect x="80" y="38" width="66" height="116" rx="14" fill="var(--nb-card)" stroke="var(--nb-ink)" strokeWidth="4" />
            <rect x="88" y="52" width="50" height="76" rx="6" fill="var(--nb-gray)" />
            <path d="M97 70 H129 M97 82 H119" stroke="var(--nb-ink)" strokeOpacity=".35" strokeWidth="4" strokeLinecap="round" />
            <circle cx="113" cy="142" r="4" fill="var(--nb-ink)" opacity=".5" />
          </g>
        </g>
        <g className="nb-float-2">
          <g transform="translate(152 122)">
            <circle r="25" stroke="var(--nb-ink)" strokeWidth="10" strokeDasharray="8 9.45" />
            <circle r="20" fill="var(--nb-card)" stroke="var(--nb-ink)" strokeWidth="4" />
            <circle r="7" fill="#39ff88" stroke="var(--nb-ink)" strokeWidth="3" />
          </g>
        </g>
      </>
    )}

    {kind === 'pin' && (
      <>
        <ellipse cx="120" cy="166" rx="38" ry="9" stroke="var(--nb-ink)" strokeWidth="3" strokeDasharray="5 6" opacity=".6" />
        <g className="nb-float">
          <path d="M120 38 C92 38 76 60 76 84 C76 116 120 158 120 158 C120 158 164 116 164 84 C164 60 148 38 120 38 Z" fill="var(--nb-card)" stroke="var(--nb-ink)" strokeWidth="4" strokeLinejoin="round" />
          <circle cx="120" cy="82" r="18" fill="#39ff88" stroke="var(--nb-ink)" strokeWidth="4" />
          <circle cx="120" cy="82" r="6" fill="var(--nb-ink)" />
        </g>
      </>
    )}

    {kind === 'bell' && (
      <g className="nb-float">
        <circle cx="120" cy="40" r="6" fill="var(--nb-card)" stroke="var(--nb-ink)" strokeWidth="4" />
        <path d="M120 46 C96 46 84 66 84 90 V112 L72 132 H168 L156 112 V90 C156 66 144 46 120 46 Z" fill="var(--nb-card)" stroke="var(--nb-ink)" strokeWidth="4" strokeLinejoin="round" />
        <path d="M96 76 C98 66 106 60 114 58" stroke="var(--nb-ink)" strokeOpacity=".35" strokeWidth="4" strokeLinecap="round" />
        <path d="M107 142 a13 13 0 0 0 26 0" stroke="var(--nb-ink)" strokeWidth="4" strokeLinecap="round" />
        <circle cx="154" cy="62" r="11" fill="#fb7185" stroke="var(--nb-ink)" strokeWidth="4" />
        <path d="M60 96 a22 22 0 0 1 10 -22 M52 106 a34 34 0 0 1 14 -34" stroke="var(--nb-ink)" strokeOpacity=".4" strokeWidth="3" strokeLinecap="round" />
      </g>
    )}

    {kind === 'chart' && (
      <g className="nb-float">
        <rect x="62" y="44" width="116" height="108" rx="14" fill="var(--nb-card)" stroke="var(--nb-ink)" strokeWidth="4" />
        <rect x="76" y="112" width="18" height="28" rx="4" fill="var(--nb-gray)" stroke="var(--nb-ink)" strokeWidth="3" />
        <rect x="102" y="92" width="18" height="48" rx="4" fill="var(--nb-gray)" stroke="var(--nb-ink)" strokeWidth="3" />
        <rect x="128" y="74" width="18" height="66" rx="4" fill="#39ff88" stroke="var(--nb-ink)" strokeWidth="3" />
        <path d="M72 100 L100 80 L122 90 L156 60" stroke="var(--nb-ink)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1 9" />
        <circle cx="156" cy="60" r="6" fill="var(--nb-card)" stroke="var(--nb-ink)" strokeWidth="3" />
      </g>
    )}

    {(kind === 'box' || !kind) && (
      <>
        <g className="nb-float">
          <g transform="rotate(-8 120 44)">
            <rect x="96" y="22" width="48" height="44" rx="8" stroke="var(--nb-ink)" strokeWidth="3" strokeDasharray="5 5" opacity=".6" />
            <path d="M106 38 H134 M106 48 H124" stroke="var(--nb-ink)" strokeWidth="3" strokeLinecap="round" opacity=".6" />
          </g>
        </g>
        <g className="nb-float-2" stroke="var(--nb-ink)" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
          <path d="M64 100 L120 80 L176 100 L120 120 Z" fill="var(--nb-gray)" />
          <path d="M64 100 L120 120 V174 L64 154 Z" fill="var(--nb-card)" />
          <path d="M120 120 L176 100 V154 L120 174 Z" fill="var(--nb-gray)" />
          <path d="M92 90 L148 110" stroke="#39ff88" strokeWidth="9" strokeLinecap="butt" />
        </g>
      </>
    )}
  </ArtFrame>
));

const EmptyState = memo(({ kind, title, subtitle }) => (
  <div className="nb-dot flex flex-col items-center gap-3 px-4 py-10 text-center">
    <StateArt kind={kind} />
    <p className="text-lg font-bold">{title}</p>
    {subtitle && <p className="nb-muted max-w-sm text-sm font-normal">{subtitle}</p>}
  </div>
));

const InfoGlyph = FiInfo;

const PAGE_SIZES = [6, 12, 24];
const PAGE_SIZE_OPTIONS = PAGE_SIZES.map((n) => ({ value: n, label: String(n) }));

const pageWindow = (cur, total) => {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const set = new Set([1, total, cur - 1, cur, cur + 1]);
  if (cur <= 3) [2, 3, 4].forEach((x) => set.add(x));
  if (cur >= total - 2) [total - 1, total - 2, total - 3].forEach((x) => set.add(x));
  const nums = [...set].filter((x) => x >= 1 && x <= total).sort((a, b) => a - b);
  const out = [];
  nums.forEach((x, i) => { if (i && x - nums[i - 1] > 1) out.push(`gap-${x}`); out.push(x); });
  return out;
};

const Pagination = memo(({ page, total, count, size, onChange, onSize, t }) => {
  if (count <= 0) return null;
  const from = (page - 1) * size + 1;
  const to = Math.min(page * size, count);
  return (
    <nav aria-label="Pagination" className="relative z-20 grid items-center gap-4 pt-8 sm:grid-cols-[1fr_auto_1fr]">
      <p dir="ltr" className="nb-pgmu order-2 text-center text-xs font-semibold tabular-nums sm:order-1 sm:text-start rtl:sm:text-end">{from}–{to} / {count}</p>
      <div className="order-1 flex flex-wrap items-center justify-center gap-2 sm:order-2">
        <button type="button" className="nb-btn hidden h-10 w-10 sm:inline-flex" disabled={page <= 1} onClick={() => onChange(1)} aria-label={t('firstPage', 'First page')}>
          <FiChevronsLeft className="nb-flip h-4 w-4" />
        </button>
        <button type="button" className="nb-btn h-10 w-10" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label={t('prevPage', 'Previous page')}>
          <FiChevronLeft className="nb-flip h-4 w-4" />
        </button>
        {pageWindow(page, total).map((x) => (typeof x === 'number' ? (
          <button key={x} type="button" onClick={() => onChange(x)} aria-label={`${t('page', 'Page')} ${x}`} aria-current={x === page ? 'page' : undefined}
            className={`nb-btn h-10 min-w-[2.5rem] px-2 text-sm tabular-nums ${x === page ? 'nb-btn-a' : ''}`}>{x}</button>
        ) : <span key={x} aria-hidden="true" className="nb-pgmu px-1 font-bold">…</span>))}
        <button type="button" className="nb-btn h-10 w-10" disabled={page >= total} onClick={() => onChange(page + 1)} aria-label={t('nextPage', 'Next page')}>
          <FiChevronRight className="nb-flip h-4 w-4" />
        </button>
        <button type="button" className="nb-btn hidden h-10 w-10 sm:inline-flex" disabled={page >= total} onClick={() => onChange(total)} aria-label={t('lastPage', 'Last page')}>
          <FiChevronsRight className="nb-flip h-4 w-4" />
        </button>
      </div>
      <div className="order-3 flex items-center justify-center gap-2.5 sm:justify-end">
        <span className="nb-pgmu text-xs font-semibold">{t('perPage', 'Per page')}</span>
        <NbDropdown value={size} onChange={onSize} options={PAGE_SIZE_OPTIONS} ariaLabel={t('perPage', 'Per page')} className="w-24" placement="up" />
      </div>
    </nav>
  );
});

const DOT_TONES = {
  good: 'bg-emerald-500', bad: 'bg-rose-500', info: 'bg-sky-500', warn: 'bg-amber-400', violet: 'bg-violet-500', teal: 'bg-teal-500',
};
const TONES = {
  order: { DELIVERED: 'good', CANCELLED: 'bad', CONFIRMED: 'info', SHIPPED: 'violet', PROCESSING: 'teal', FINISHPROCESSING: 'teal' },
  repair: { DEVICE_DELIVERED: 'good', CANCELLED: 'bad', FAILED: 'bad', QUOTE_REJECTED: 'bad', QUOTE_APPROVED: 'good', QUOTE_SENT: 'violet', REPAIRING: 'teal', REPAIR_COMPLETED: 'teal', DEVICE_COLLECTED: 'info' },
};
const toneDot = (type, status) => {
  const map = TONES[type] || TONES.order;
  const tone = hasOwn(map, status) ? map[status] : 'warn';
  return DOT_TONES[tone] || DOT_TONES.warn;
};
const StatusLabel = memo(({ status, type = 'order', t }) => (
  <span className="inline-flex flex-shrink-0 items-center gap-1.5 rounded-full border-2 border-[color:var(--nb-bd)] bg-[color:var(--nb-card)] px-2.5 py-1 text-[11px] font-bold text-[color:var(--nb-ink)]">
    <span aria-hidden="true" className={`h-2 w-2 rounded-full ring-1 ring-black/40 ${toneDot(type, status)}`} />
    {t(`status_${status}`)}
  </span>
));

const SKELETON_ROWS = [0, 1, 2, 3];
const SkeletonList = () => (
  <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3" aria-busy="true" role="status" aria-label="Loading">
    {SKELETON_ROWS.map((i) => <div key={i} className="nb-sk nb-card h-64 !rounded-2xl" />)}
  </div>
);

const CardShell = ({ index, children }) => (
  <article style={STAGGER[Math.min(index, 8)]} className="nb-in nb-card nb-row-s flex h-full min-w-0 flex-col gap-3 p-3.5 sm:p-4">
    {children}
  </article>
);

const Stat = memo(({ label, value, surface }) => (
  <div className={`nb-line min-w-0 rounded-xl border-2 px-2.5 py-1.5 ${surface === 'plain' ? 'bg-[color:var(--nb-card)]' : 'nb-gray'}`}>
    <p className="nb-muted text-[10px] font-bold uppercase tracking-wide rtl:tracking-normal">{label}</p>
    <p className="truncate text-sm font-bold">{value}</p>
  </div>
));

const Price = memo(({ value }) => (
  <p className="text-xl font-bold tabular-nums">{value} <span className="nb-muted text-xs font-semibold">EGP</span></p>
));

const ItemThumb = memo(({ src, name, ratio = 'aspect-square' }) => {
  const imgRef = useRef(null);
  const [failed, setFailed] = useState(() => isImgBad(src));
  const [loaded, setLoaded] = useState(() => isImgOk(src));

  useEffect(() => {
    setFailed(isImgBad(src));
    setLoaded(isImgOk(src));
  }, [src]);

  useEffect(() => {
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      markImg(src, 'ok');
      setLoaded(true);
    }
  }, [src, failed]);

  const handleError = useCallback(() => { markImg(src, 'bad'); setFailed(true); }, [src]);
  const handleLoad = useCallback(() => { markImg(src, 'ok'); setLoaded(true); }, [src]);
  const showImage = !!src && !failed;

  return (
    <div className={`relative w-full overflow-hidden bg-white [contain:layout_paint] ${ratio}`}>
      {showImage ? (
        <>
          {!loaded && <div aria-hidden="true" className="nb-sk absolute inset-0 !rounded-none" />}
          <img
            ref={imgRef} src={src} alt={name || ''} width={400} height={300}
            loading="lazy" decoding="async" fetchPriority="low" referrerPolicy="no-referrer" crossOrigin="anonymous" draggable={false}
            onLoad={handleLoad} onError={handleError}
            className={`absolute inset-0 h-full w-full bg-white object-contain p-1.5 transition-opacity duration-300 motion-reduce:transition-none ${loaded ? 'opacity-100' : 'opacity-0'}`}
          />
        </>
      ) : (
        <div aria-hidden="true" className="nb-gray nb-ic absolute inset-0 flex items-center justify-center">
          <FiBox className="h-1/3 w-1/3" />
        </div>
      )}
    </div>
  );
});

const ItemThumbButton = memo(({ item, onPreview, className = '', children }) => {
  const open = useCallback(() => onPreview(item), [onPreview, item]);
  return (
    <button
      type="button" onClick={open} aria-label={`Preview image: ${item.productName || ''}`}
      className={`nb-focus nb-line relative flex-shrink-0 cursor-zoom-in overflow-hidden rounded-xl border-2 bg-white ${className}`}
    >
      <ItemThumb src={item._img} name={item.productName} />
      {children}
    </button>
  );
});

const CARDS_GRID_CLS = 'grid grid-cols-1 items-stretch gap-6 md:grid-cols-2 xl:grid-cols-3';
const PREVIEW_ITEMS = 2;

const SORTERS = {
  newest: (a, b) => b._ts - a._ts,
  oldest: (a, b) => a._ts - b._ts,
  price_desc: (a, b) => b._price - a._price,
  price_asc: (a, b) => a._price - b._price,
};

const useListView = (items) => {
  const [status, setStatus] = useState('');
  const [date, setDate] = useState('');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const [size, setSizeState] = useState(PAGE_SIZES[0]);
  const term = useDeferredValue(search).trim().toLowerCase();

  const filtered = useMemo(() => {
    const list = items.filter((x) => (!status || x.status === status) && (!date || x._day === date) && (!term || x._q.includes(term)));
    return list.sort(hasOwn(SORTERS, sort) ? SORTERS[sort] : SORTERS.newest);
  }, [items, status, date, term, sort]);

  useEffect(() => { setPage(1); }, [status, date, term, sort, size]);
  const total = Math.max(1, Math.ceil(filtered.length / size));
  const current = Math.min(page, total);
  const pageItems = useMemo(() => filtered.slice((current - 1) * size, current * size), [filtered, current, size]);
  const active = !!(status || date || search || sort !== 'newest');
  const reset = useCallback(() => { setStatus(''); setDate(''); setSearch(''); setSort('newest'); }, []);
  const changePage = useCallback((p) => {
    setPage(p);
    scrollTopNow(false);
  }, []);
  return { status, setStatus, date, setDate, search, setSearch, sort, setSort, page: current, setPage: changePage, size, setSize: setSizeState, total, filtered, pageItems, active, reset };
};

const FilterBar = memo(({ view, statuses, t }) => {
  const { status, setStatus, date, setDate, search, setSearch, sort, setSort, active, reset, filtered } = view;
  const statusOptions = useMemo(() => [{ value: '', label: t('allStatuses') }, ...statuses.map((s) => ({ value: s, label: t(`status_${s}`) }))], [statuses, t]);
  const sortOptions = useMemo(() => [
    { value: 'newest', label: t('newestFirst') }, { value: 'oldest', label: t('oldestFirst') },
    { value: 'price_desc', label: t('highestPrice') }, { value: 'price_asc', label: t('lowestPrice') },
  ], [t]);

  const [text, setText] = useState(search);
  const committed = useRef(search);
  useEffect(() => {
    if (search !== committed.current) { committed.current = search; setText(search); }
  }, [search]);
  useEffect(() => {
    if (text === committed.current) return undefined;
    const id = setTimeout(() => {
      committed.current = text;
      setSearch(text);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(id);
  }, [text, setSearch]);
  const onSearch = (e) => setText(e.target.value.replace(LIVE_STRIP, '').replace(/^\s+/, ''));
  const clearSearch = () => { committed.current = ''; setText(''); setSearch(''); };

  return (
    <div className="nb-card relative z-10 mb-6 flex flex-col gap-3 p-3 sm:p-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="nb-field flex h-10 min-w-[150px] flex-1 items-center gap-2 px-3">
          <FiSearch aria-hidden="true" className="nb-ic h-4 w-4 flex-shrink-0" />
          <input type="search" value={text} maxLength={60} autoComplete="off" spellCheck={false} onChange={onSearch} placeholder={t('search')} aria-label={t('search')}
            className="min-w-0 flex-1 bg-transparent text-base font-semibold outline-none placeholder:font-normal placeholder:opacity-70 sm:text-sm [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden" />
          {text && (
            <button type="button" onClick={clearSearch} aria-label={t('clear')} className="nb-focus nb-gray flex h-6 w-6 flex-none cursor-pointer items-center justify-center rounded-full">
              <FiX aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <NbDropdown value={status} onChange={setStatus} options={statusOptions} ariaLabel={t('allStatuses')} className="w-full sm:w-48" />
        <NbDropdown value={sort} onChange={setSort} options={sortOptions} ariaLabel={t('sortBy')} className="w-full sm:w-48" />
        <DateField value={date} onChange={(e) => setDate(e.target.value)} aria-label="Date" className="w-full sm:w-44" />
        {active && <Btn tone="soft" onClick={reset} className="h-10 px-3 text-xs"><FiX className="h-3.5 w-3.5" /> {t('clear')}</Btn>}
      </div>
      <p className="nb-muted text-[11px] font-semibold" aria-live="polite">{filtered.length} result{filtered.length === 1 ? '' : 's'}</p>
    </div>
  );
});

const MetaCell = memo(({ label, children }) => (
  <div className="min-w-0">
    <p className="nb-muted text-[11px] font-semibold">{label}</p>
    <p className="mt-0.5 truncate text-sm font-bold">{children}</p>
  </div>
));

const OrderCard = memo(({ order, t, index, onDetails, onCancel, onPreview }) => {
  const items = order.orderItems || EMPTY_LIST;
  const count = items.reduce((s, i) => s + (Number(i.quantity) || 0), 0) || items.length;
  const canCancel = !isDone(order.status);
  const payment = isEmpty(order.paymentMethod) ? '—' : String(order.paymentMethod).replace('_', ' ');
  const shown = items.length > PREVIEW_ITEMS ? items.slice(0, PREVIEW_ITEMS) : items;
  const extra = items.length - shown.length;
  return (
    <article style={STAGGER[Math.min(index, 8)]} className="nb-in nb-card nb-row flex h-full min-w-0 flex-col gap-4 overflow-hidden p-3 sm:p-4">
      <div className="nb-head space-y-3 px-3.5 py-3">
        <div className="flex items-center justify-between gap-3">
          <p dir="ltr" className="min-w-0 truncate text-xs font-bold tabular-nums">ORD #{String(order.id).slice(0, 8).toUpperCase()}</p>
          <StatusLabel status={order.status} t={t} />
        </div>
        <div className="grid grid-cols-3 gap-x-3">
          <MetaCell label={t('orderPlaced', 'Order placed')}>{isEmpty(order.createdAt) ? '—' : fmtShort(order.createdAt)}</MetaCell>
          <MetaCell label={t('total', 'Total')}><span dir="ltr">{isEmpty(order.totalPrice) ? '—' : `EGP ${order.totalPrice}`}</span></MetaCell>
          <MetaCell label={t('paymentMethod', 'Payment method')}>{payment}</MetaCell>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-4 px-1 pb-1">
        <Tracker steps={ORDER_STEPS} bad={ORDER_BAD} status={order.status} t={t} labels={false} />

        {shown.length === 0 ? (
          <div className="nb-line flex items-center gap-3 border-t-2 pt-4">
            <IconTile Icon={FiBox} tone="am" className="h-16 w-16 !rounded-xl" iconClassName="h-7 w-7" />
            <p className="nb-muted text-sm font-semibold">{t('noItems', 'No items')}</p>
          </div>
        ) : (
          <ul className="nb-line divide-y-2 divide-[color:var(--nb-line)] border-t-2">
            {shown.map((it, i) => (
              <li key={it.id ?? i} className="flex items-center gap-3 py-3">
                <ItemThumbButton item={it} onPreview={onPreview} className="w-20" />
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-sm font-bold leading-snug">{it.productName || '—'}</p>
                  <p className="nb-muted truncate text-xs font-medium">{it.shopName || '—'}</p>
                  <p dir="ltr" className="nb-muted mt-0.5 text-xs font-medium rtl:text-end">{it.quantity} × EGP {Number(it.priceAtCheckout || 0).toFixed(2)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
        {extra > 0 && <p dir="ltr" className="nb-muted -mt-2 text-xs font-semibold rtl:text-end">+{extra} {t('items', 'items')}</p>}

        <div className="nb-line mt-auto flex flex-wrap items-center justify-between gap-3 border-t-2 pt-4">
          <p className="nb-muted text-xs font-medium"><span dir="ltr">{count}</span> {t('items', 'items')}</p>
          <div className="flex flex-wrap gap-2">
            <Btn tone="soft" onClick={() => onDetails(order)} className="min-h-9 px-3.5 py-2 text-xs"><FiInfo className="h-3.5 w-3.5" /> {t('details')}</Btn>
            {canCancel && <Btn tone="danger" onClick={() => onCancel(order.id)} className="min-h-9 px-3.5 py-2 text-xs"><FiXCircle className="h-3.5 w-3.5" /> {t('cancelOrder')}</Btn>}
          </div>
        </div>
      </div>
    </article>
  );
});

const RepairCard = memo(({ req, t, index, awaitingPayment, onDetails, onEdit, onAccept, onConfirm, onCancel, onPay }) => {
  const hasPrice = !isEmpty(req.price);
  const canAccept = validPrice(req.price);
  const canCancel = ['SUBMITTED', 'QUOTE_SENT', 'QUOTE_APPROVED'].includes(req.status);
  const needsConfirm = req.status === 'QUOTE_APPROVED' && !awaitingPayment;
  return (
    <CardShell index={index}>
      <div className="nb-head flex items-center gap-2.5 px-3 py-2.5">
        <IconTile Icon={FiTool} tone="vi" className="h-10 w-10" iconClassName="h-5 w-5" />
        <div className="min-w-0 flex-1">
          <p dir="ltr" className="truncate font-mono text-[11px] font-bold tracking-wide rtl:text-end">REQ #{String(req.id).slice(0, 6)}</p>
          <p className="truncate text-sm font-bold">{req.shopName}</p>
        </div>
        <StatusLabel status={req.status} type="repair" t={t} />
      </div>
      <Tracker steps={REPAIR_STEPS} bad={REPAIR_BAD} status={req.status} t={t} labels={false} />
      {awaitingPayment && <p className="flex items-center gap-1.5 text-xs font-bold text-amber-600"><FiClock className="h-3.5 w-3.5" /> Awaiting payment</p>}
      {!isEmpty(req.description) && <p className="line-clamp-2 break-words text-xs leading-relaxed opacity-90">{req.description}</p>}
      {hasPrice && <Price value={req.price} />}
      <div className="nb-line mt-auto grid grid-cols-2 gap-2 border-t-2 pt-3">
        <Btn tone="soft" onClick={() => onDetails(req.id)} className="py-2 text-xs"><FiInfo className="h-3.5 w-3.5" /> {t('details')}</Btn>
        <Btn tone="soft" onClick={() => onEdit(req)} className="py-2 text-xs"><FiEdit2 className="h-3.5 w-3.5" /> {t('edit')}</Btn>
        {awaitingPayment && <Btn onClick={onPay} className="col-span-2 py-2 text-xs"><FiCreditCard className="h-3.5 w-3.5" /> Complete payment</Btn>}
        {req.status === 'QUOTE_SENT' && canAccept && <Btn onClick={() => onAccept(req)} className="col-span-2 py-2 text-xs"><FiCheckCircle className="h-3.5 w-3.5" /> {t('acceptQuote')}</Btn>}
        {needsConfirm && <Btn tone="orange" onClick={() => onConfirm(req)} className="col-span-2 py-2 text-xs"><FiCheckCircle className="h-3.5 w-3.5" /> Confirm repair</Btn>}
        {canCancel && <Btn tone="danger" onClick={() => onCancel(req.id)} className="col-span-2 py-2 text-xs"><FiXCircle className="h-3.5 w-3.5" /> {t('cancelRequest')}</Btn>}
      </div>
    </CardShell>
  );
});

const OrdersTab = memo(({ orders, onDetails, onCancel, onPreview, t }) => {
  const view = useListView(orders);
  return (
    <>
      <FilterBar view={view} statuses={ORDER_STATUSES} t={t} />
      {view.filtered.length === 0 ? (
        <EmptyState kind="box" title={t('noOrders')} subtitle={t('ordersHint')} />
      ) : (
        <>
          <div className={CARDS_GRID_CLS}>
            {view.pageItems.map((o, i) => <OrderCard key={o.id} order={o} index={i} t={t} onDetails={onDetails} onCancel={onCancel} onPreview={onPreview} />)}
          </div>
          <Pagination page={view.page} total={view.total} count={view.filtered.length} size={view.size} onChange={view.setPage} onSize={view.setSize} t={t} />
        </>
      )}
    </>
  );
});

const RepairsTab = memo(({ repairs, payingId, onDetails, onEdit, onAccept, onConfirm, onCancel, onPay, t }) => {
  const view = useListView(repairs);
  return (
    <>
      <FilterBar view={view} statuses={REPAIR_STATUSES} t={t} />
      {view.filtered.length === 0 ? (
        <EmptyState kind="wrench" title={t('noRepairs')} subtitle={t('repairsHint')} />
      ) : (
        <>
          <div className={CARDS_GRID_CLS}>
            {view.pageItems.map((r, i) => (
              <RepairCard key={r.id} req={r} index={i} t={t} awaitingPayment={payingId === r.id}
                onDetails={onDetails} onEdit={onEdit} onAccept={onAccept} onConfirm={onConfirm} onCancel={onCancel} onPay={onPay} />
            ))}
          </div>
          <Pagination page={view.page} total={view.total} count={view.filtered.length} size={view.size} onChange={view.setPage} onSize={view.setSize} t={t} />
        </>
      )}
    </>
  );
});

const ModalFrame = ({ onClose, size = 'sm:max-w-lg', label, role = 'dialog', backdropClose = true, closeRef, children }) => {
  const [closing, setClosing] = useState(false);
  const closingRef = useRef(false);
  const timer = useRef(null);
  const panelRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const close = useCallback((after) => {
    if (closingRef.current) return;
    closingRef.current = true;
    setClosing(true);
    const done = typeof after === 'function' ? after : () => onCloseRef.current?.();
    timer.current = setTimeout(done, reducedMotion() ? 0 : MODAL_MS);
  }, []);

  useEffect(() => { if (closeRef) closeRef.current = close; }, [closeRef, close]);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    const prevFocus = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    const unlock = lockLenis();
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    panelRef.current?.focus({ preventScroll: true });
    return () => {
      unlock();
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
      prevFocus?.focus?.({ preventScroll: true });
    };
  }, [close]);

  return (
    <div data-lenis-prevent className="fixed inset-0 z-[1000] flex items-end justify-center p-0 sm:items-center sm:p-4">
      <div className={`mdl-overlay ${closing ? 'is-closing' : ''} absolute inset-0 bg-[color:var(--nb-scrim)]`} onClick={backdropClose ? close : undefined} aria-hidden="true" />
      <div ref={panelRef} tabIndex={-1} role={role} aria-modal="true" aria-label={label}
        className={`nb-card nb-big mdl-panel ${closing ? 'is-closing' : ''} relative flex max-h-[92vh] w-full flex-col overflow-hidden !rounded-none outline-none ${size}`}>
        {typeof children === 'function' ? children(close) : children}
      </div>
    </div>
  );
};

const Sheet = ({ onClose, icon: Icon, art, title, subtitle, size, footer, backdropClose, closeRef, children }) => (
  <ModalFrame onClose={onClose} size={size} label={title} backdropClose={backdropClose} closeRef={closeRef}>
    {(close) => (
      <>
        <header className="nb-band flex flex-shrink-0 items-center gap-3 px-4 py-3.5 sm:px-5">
          {art ? <NoonArt name={art} className="h-11 w-11 flex-shrink-0" /> : <IconTile Icon={Icon} className="h-10 w-10 !rounded-xl" iconClassName="h-5 w-5" />}
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-base font-bold">{title}</h2>
            {subtitle && <p className="nb-muted mt-0.5 truncate text-[11px] font-semibold">{subtitle}</p>}
          </div>
          <button type="button" onClick={close} aria-label="Close" className="nb-btn h-9 w-9 flex-shrink-0"><FiX className="h-4 w-4" /></button>
        </header>
        <div data-lenis-prevent className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
          {typeof children === 'function' ? children(close) : children}
        </div>
        {footer && (
          <footer className="nb-line flex-shrink-0 border-t-2 px-4 py-3.5 sm:px-5">
            {typeof footer === 'function' ? footer(close) : footer}
          </footer>
        )}
      </>
    )}
  </ModalFrame>
);

const Section = memo(({ icon, art, tone, title, right, children }) => (
  <section className="nb-gray nb-line rounded-2xl border-2 p-3.5">
    <h3 className="mb-3 flex items-center gap-2.5 text-xs font-bold">
      {art ? <NoonArt name={art} className="h-8 w-8 flex-shrink-0" /> : <IconTile Icon={icon} tone={tone} className="h-7 w-7" iconClassName="h-3.5 w-3.5" />}
      <span className="min-w-0 flex-1 truncate">{title}</span>
      {right}
    </h3>
    {children}
  </section>
));

const OptionTabs = memo(({ options, value, onChange, label, cols, disabled }) => (
  <div role="radiogroup" aria-label={label} className={`grid gap-2.5 ${cols}`}>
    {options.map((o) => {
      const on = value === o.value;
      const Icon = o.icon;
      return (
        <button key={o.value} type="button" role="radio" aria-checked={on} disabled={disabled} onClick={() => onChange(o.value)}
          className={`nb-btn flex-col gap-1 px-2 py-2.5 text-xs ${on ? 'nb-tab-on' : ''}`}>
          <Icon className="h-4 w-4" /> {o.label}
        </button>
      );
    })}
  </div>
));

const CONFIRM_TONES = {
  success: { icon: FiCheckCircle, tile: 'em', btn: undefined },
  danger: { icon: FiTrash2, tile: 'ro', btn: 'danger' },
  warn: { icon: InfoGlyph, tile: 'am', btn: undefined },
};

const ConfirmDialog = memo(({ dlg, onSettle, onClose }) => {
  const m = CONFIRM_TONES[dlg.tone] || CONFIRM_TONES.warn;
  const Icon = dlg.icon || m.icon;
  return (
    <ModalFrame onClose={onClose} size="sm:max-w-md" label={dlg.title} role="alertdialog">
      {(close) => (
        <>
          <div className="px-6 pb-6 pt-8 text-center">
            <IconTile Icon={Icon} tone={m.tile} className="mx-auto h-16 w-16 !rounded-full" iconClassName="h-7 w-7" />
            <h2 className="mt-4 text-xl font-bold">{dlg.title}</h2>
            {dlg.text && <p className="nb-muted mx-auto mt-3 max-w-xs text-sm font-normal leading-relaxed">{dlg.text}</p>}
          </div>
          <div className="nb-gray nb-line grid grid-cols-2 gap-3 border-t-2 px-5 py-4">
            <Btn tone="soft" onClick={close} className="py-3 text-sm">{dlg.cancelText || 'Cancel'}</Btn>
            <Btn tone={m.btn} onClick={() => { onSettle(true); close(); }} className="py-3 text-sm">{dlg.confirmText || 'Confirm'}</Btn>
          </div>
        </>
      )}
    </ModalFrame>
  );
});

const FORM_FIELDS = ['first_name', 'last_name', 'phone'];
const FIELD_MAX = { first_name: 50, last_name: 50, phone: 20 };
const VALIDATORS = { first_name: nameValidationError, last_name: nameValidationError, phone: phoneValidationError };

const ProfileTab = memo(({ profile, form, setForm, active, onSave, onDelete, language, onChangeLanguage, t }) => {
  const [errors, setErrors] = useState({ first_name: '', last_name: '', phone: '' });
  const [saving, setSaving] = useState(false);
  const dirty = FORM_FIELDS.some((k) => String(form[k] ?? '').trim() !== String(profile?.[k] ?? '').trim());

  const upd = (k) => (e) => {
    let v = e.target.value.replace(LIVE_STRIP, '');
    if (k === 'phone') v = v.replace(/[^\d+\s\-()]/g, '');
    v = v.slice(0, FIELD_MAX[k]);
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((er) => (er[k] ? { ...er, [k]: VALIDATORS[k](v) } : er));
  };

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    const next = {};
    FORM_FIELDS.forEach((k) => { next[k] = VALIDATORS[k](form[k]); });
    setErrors(next);
    if (FORM_FIELDS.some((k) => next[k])) return;
    setSaving(true);
    try { await onSave(); } finally { setSaving(false); }
  };

  return (
    <div className="space-y-4">
      <form onSubmit={submit} noValidate>
        <section className="nb-panel p-4 sm:p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold">{t('personalInfo', 'Personal information')}</h2>
            <span className={`nb-gray nb-bd inline-flex items-center gap-1.5 rounded-full border-2 px-3 py-1 text-xs font-bold ${active ? 'text-emerald-600' : 'text-rose-500'}`}>
              {active ? <FiCheckCircle aria-hidden="true" className="h-3.5 w-3.5" /> : <FiXCircle aria-hidden="true" className="h-3.5 w-3.5" />}
              {active ? t('active') : t('inactive')}
            </span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <ProfileField label={t('firstName')} autoComplete="given-name" required value={form.first_name} onChange={upd('first_name')} error={errors.first_name} maxLength={FIELD_MAX.first_name} />
            <ProfileField label={t('lastName')} autoComplete="family-name" required value={form.last_name} onChange={upd('last_name')} error={errors.last_name} maxLength={FIELD_MAX.last_name} />
            <ProfileField label={t('email', 'Email')} type="email" value={profile?.email || ''} readOnly autoComplete="email" dir="ltr" />
            <ProfileField label={t('phoneNumber')} type="tel" inputMode="tel" autoComplete="tel" dir="ltr" required value={form.phone} onChange={upd('phone')}
              error={errors.phone} hint={t('phoneHint', 'Used for delivery and repair updates')} placeholder="+201001234567" maxLength={FIELD_MAX.phone} />
          </div>
          <div className="mt-6 flex justify-end">
            <Btn type="submit" disabled={!dirty || saving} aria-busy={saving} className="min-h-11 w-full px-8 py-2.5 text-sm sm:w-auto">
              {saving ? t('saving', 'Saving…') : <><FiCheck className="h-4 w-4" /> {t('saveChanges')}</>}
            </Btn>
          </div>
        </section>
      </form>

      <section className="nb-panel flex flex-col gap-3 p-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:p-6">
        <p className="flex items-center gap-2 text-sm font-bold"><FiGlobe aria-hidden="true" className="nb-ic h-4 w-4" /> {t('language')}</p>
        <NbDropdown value={language} onChange={onChangeLanguage} options={LANG_OPTIONS} ariaLabel={t('selectLanguage')} align="end" className="w-full sm:w-52" />
      </section>

      <section className="nb-panel !border-rose-500 p-4 sm:p-6">
        <h3 className="flex items-center gap-2 text-sm font-bold text-rose-500"><FiTrash2 aria-hidden="true" className="h-4 w-4" /> {t('dangerZone')}</h3>
        <p className="nb-muted mb-3 mt-1 text-xs font-medium">{t('dangerZoneHint')}</p>
        <Btn tone="danger" onClick={onDelete} className="min-h-11 w-full px-4 py-2 text-xs sm:min-h-0 sm:w-auto"><FiTrash2 className="h-3.5 w-3.5" /> {t('deleteAccount')}</Btn>
      </section>
    </div>
  );
});

const EMPTY_ADDR = { state: '', city: '', street: '', building: '', notes: '', isDefault: false, latitude: 0, longitude: 0 };
const REQUIRED_ADDR = ['state', 'city', 'street', 'building'];
const COORD_FIELDS = [['latitude', 'Latitude', 90], ['longitude', 'Longitude', 180]];
const MAP_FALLBACK_CLS = 'nb-sk nb-card h-[320px] !rounded-2xl sm:h-[380px]';

const AddressesTab = memo(({ addresses, inUseIds, onCreate, onUpdate, onDelete, darkMode, t }) => {
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_ADDR);
  const formOpen = editingId !== null;
  const isValid = REQUIRED_ADDR.every((k) => cleanText(form[k]).length > 0);
  const close = () => { setEditingId(null); setForm(EMPTY_ADDR); };
  const upd = (k) => (e) => {
    const v = e.target.value.replace(LIVE_STRIP, '');
    setForm((f) => ({ ...f, [k]: v }));
  };
  const onMap = useCallback((lat, lng) => setForm((f) => ({ ...f, latitude: clampCoord(lat, 90), longitude: clampCoord(lng, 180) })), []);
  const onMapAddress = useCallback((d) => setForm((f) => ({
    ...f,
    state: cleanText(d?.state) || f.state,
    city: cleanText(d?.city) || f.city,
    street: cleanText(d?.street) || f.street,
    building: cleanText(d?.building) || f.building,
  })), []);
  const submit = (e) => {
    e.preventDefault();
    if (!isValid) return;
    const payload = {
      state: cleanText(form.state), city: cleanText(form.city), street: cleanText(form.street), building: cleanText(form.building), notes: cleanText(form.notes, 300),
      isDefault: !!form.isDefault,
      latitude: clampCoord(form.latitude, 90), longitude: clampCoord(form.longitude, 180),
    };
    if (editingId === 'new') onCreate(payload); else onUpdate(editingId, payload);
    close();
  };
  const startEdit = (a) => {
    setForm({ state: cleanText(a.state), city: cleanText(a.city), street: cleanText(a.street), building: cleanText(a.building), notes: cleanText(a.notes, 300), isDefault: !!a.isDefault, latitude: a.latitude || 0, longitude: a.longitude || 0 });
    setEditingId(a.id);
  };

  if (formOpen) {
    const fields = [['state', t('stateGovernorate'), FiGlobe], ['city', t('city'), FiNavigation], ['street', t('street'), FiMapPin], ['building', t('buildingApartment'), FiHome]];
    const addressFields = (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          {fields.map(([k, label, Icon]) => <TextField key={k} label={label} icon={Icon} value={form[k]} onChange={upd(k)} maxLength={80} required />)}
        </div>
        <TextField as="textarea" rows={3} label={t('additionalNotes')} value={form.notes} onChange={upd('notes')} maxLength={300} />
      </div>
    );
    return (
      <form onSubmit={submit} className="nb-panel space-y-5 p-5 sm:p-8">
        <h2 className="text-lg font-bold sm:text-xl">{editingId === 'new' ? t('addAddress') : t('editAddress')}</h2>
        <Suspense fallback={<div className={MAP_FALLBACK_CLS} />}>
          <MapPicker latitude={form.latitude} longitude={form.longitude} onChange={onMap} onAddress={onMapAddress} darkMode={darkMode} />
        </Suspense>
        <div className="grid grid-cols-2 gap-4">
          {COORD_FIELDS.map(([k, label, max]) => (
            <TextField key={k} label={label} icon={FiCompass} type="number" step="any" min={-max} max={max} value={form[k] || ''}
              onChange={(e) => setForm((f) => ({ ...f, [k]: clampCoord(parseFloat(e.target.value), max) }))} />
          ))}
        </div>
        <p className="nb-gray nb-line flex items-start gap-2 rounded-xl border-2 border-dotted p-3 text-xs font-semibold"><FiInfo className="nb-ic mt-0.5 h-3.5 w-3.5 flex-shrink-0" />{t('manualAddressHint')}</p>
        {addressFields}

        <label className="flex cursor-pointer items-center gap-2.5">
          <input type="checkbox" className="h-4 w-4 accent-emerald-600" checked={form.isDefault} onChange={(e) => setForm((f) => ({ ...f, isDefault: e.target.checked }))} />
          <span className="text-sm font-bold">{t('setDefaultAddress')}</span>
        </label>
        {!isValid && (
          <p role="status" className="flex items-center gap-1.5 text-xs font-bold text-amber-600">
            <FiInfo aria-hidden="true" className="h-3.5 w-3.5 flex-shrink-0" /> {t('fillRequiredFields', 'Fill in all required fields (*) to save')}
          </p>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Btn tone="soft" onClick={close} className="py-2.5 text-sm">{t('cancel')}</Btn>
          <Btn type="submit" disabled={!isValid} className="py-2.5 text-sm"><FiCheck className="h-4 w-4" /> {editingId === 'new' ? t('save') : t('update')}</Btn>
        </div>
      </form>
    );
  }

  return (
    <>
      <ActionBar><Btn onClick={() => setEditingId('new')} className="px-3 py-2 text-xs"><FiPlus className="h-3.5 w-3.5" /> {t('addAddress')}</Btn></ActionBar>
      {addresses.length === 0 ? (
        <EmptyState kind="pin" title={t('noAddresses')} subtitle={t('addressHint')} />
      ) : (
        <div className={CARDS_GRID_CLS}>
          {addresses.map((a, i) => {
            const inUse = inUseIds.has(String(a.id));
            const hasCoords = !!a.latitude && !!a.longitude;
            return (
              <CardShell key={a.id} index={i}>
                <div className="nb-head flex items-start gap-2.5 px-3 py-2.5">
                  <IconTile Icon={FiMapPin} tone="sky" className="h-10 w-10 !rounded-full" iconClassName="h-5 w-5" />
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-sm font-bold">{cleanText(a.street)}, {cleanText(a.building)}</h3>
                    <p className="nb-muted truncate text-xs font-semibold">{cleanText(a.city)}, {cleanText(a.state)}</p>
                    {a.isDefault && <p className="nb-ic mt-1 flex items-center gap-1 text-[11px] font-bold"><FiCheckCircle className="h-3 w-3" /> {t('default')}</p>}
                  </div>
                </div>
                {!isEmpty(a.notes) && <p className="nb-gray line-clamp-2 break-words rounded-lg px-2.5 py-1.5 text-xs italic">“{cleanText(a.notes, 300)}”</p>}
                {hasCoords && (
                  <a href={directionsUrl(a.latitude, a.longitude)} target="_blank" rel="noopener noreferrer nofollow" referrerPolicy="no-referrer" className="flex items-center gap-1.5 text-[11px] font-bold underline underline-offset-4">
                    <FiExternalLink className="nb-ic h-3 w-3" /> {t('getDirections')}
                    <span dir="ltr" className="nb-muted ms-auto font-mono font-normal normal-case">{Number(a.latitude).toFixed(4)}, {Number(a.longitude).toFixed(4)}</span>
                  </a>
                )}
                <div className="nb-line mt-auto border-t-2 pt-3">
                  <div className="grid grid-cols-2 gap-2">
                    <Btn tone="soft" disabled={inUse} onClick={() => startEdit(a)} className="py-2 text-xs"><FiEdit2 className="h-3.5 w-3.5" /> {inUse ? t('inUse') : t('edit')}</Btn>
                    <Btn tone="danger" disabled={inUse} onClick={() => onDelete(a.id)} className="py-2 text-xs" aria-label={t('delete')}><FiTrash2 className="h-3.5 w-3.5" /> {t('delete')}</Btn>
                  </div>
                  {inUse && <p className="mt-2 flex items-center gap-1 text-[11px] font-bold text-amber-600"><FiInfo className="h-3 w-3" /> {t('usedInActiveOrderRepair')}</p>}
                </div>
              </CardShell>
            );
          })}
        </div>
      )}
    </>
  );
});

const NotificationsTab = memo(({ items, onDelete, t }) => {
  const [page, setPage] = useState(1);
  const [size, setSizeState] = useState(PAGE_SIZES[0]);
  const total = Math.max(1, Math.ceil(items.length / size));
  const current = Math.min(page, total);
  const pageItems = useMemo(() => items.slice((current - 1) * size, current * size).map((n) => ({
    id: n.id,
    read: !!n.read,
    createdAt: n.createdAt,
    title: cleanText(n.title || n.subject, 120) || 'Notification',
    body: cleanBlock(n.message || n.body, 500),
  })), [items, current, size]);
  const changePage = useCallback((p) => {
    setPage(p);
    scrollTopNow(false);
  }, []);
  const changeSize = useCallback((v) => { setSizeState(v); setPage(1); }, []);

  return (
    <>
      {items.length === 0 ? <EmptyState kind="bell" title={t('noNotifications')} subtitle={t('notificationHint')} /> : (
        <>
          <ul className="space-y-4">
            {pageItems.map((n, i) => (
              <li key={n.id} style={STAGGER[Math.min(i, 8)]} className="nb-in nb-card nb-row-s flex items-start gap-3 p-3.5">
                <IconTile Icon={FiBell} tone="ro" className="h-9 w-9 !rounded-full" iconClassName="h-4 w-4" />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 text-sm font-bold">
                    <span className="truncate">{n.title}</span>
                    {!n.read && <span className="h-2.5 w-2.5 flex-shrink-0 rounded-full border-2 border-emerald-700 bg-[#39ff88]" aria-label="Unread" />}
                  </p>
                  {!isEmpty(n.body) && <p className="mt-1 whitespace-pre-line break-words text-xs leading-relaxed opacity-90">{n.body}</p>}
                  {!isEmpty(n.createdAt) && <p className="nb-muted mt-1.5 flex items-center gap-1 text-[10px] font-semibold"><FiClock className="h-3 w-3" />{fmtFull(n.createdAt)}</p>}
                </div>
                <button type="button" onClick={() => onDelete(n.id)} aria-label={t('delete')} className="nb-btn h-8 w-8 flex-shrink-0"><FiTrash2 className="h-4 w-4 text-rose-500" /></button>
              </li>
            ))}
          </ul>
          <Pagination page={current} total={total} count={items.length} size={size} onChange={changePage} onSize={changeSize} t={t} />
        </>
      )}
    </>
  );
});

const STATUS_COLORS = {
  PENDING: '#f59e0b', CONFIRMED: '#0ea5e9', PROCESSING: '#8b5cf6', FINISHPROCESSING: '#6366f1', SHIPPED: '#ec4899', DELIVERED: '#10b981', CANCELLED: '#f43f5e',
  SUBMITTED: '#f59e0b', QUOTE_SENT: '#a855f7', QUOTE_APPROVED: '#14b8a6', QUOTE_REJECTED: '#ef4444', DEVICE_COLLECTED: '#0ea5e9', REPAIRING: '#6366f1',
  REPAIR_COMPLETED: '#06b6d4', DEVICE_DELIVERED: '#10b981', FAILED: '#e11d48',
};
const FALLBACK_COLORS = ['#6366f1', '#ec4899', '#f59e0b', '#10b981', '#0ea5e9', '#8b5cf6', '#f43f5e', '#14b8a6'];

const Donut = memo(({ data, darkMode, size = 144, thickness = 22 }) => {
  const total = data.reduce((s, d) => s + d.value, 0);
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const gap = data.length > 1 ? 3 : 0;
  let acc = 0;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${total} total`}>
      <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
        {total === 0 ? <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={darkMode ? '#2a2a2e' : '#e5e7eb'} strokeWidth={thickness} />
          : data.map((d) => {
            const frac = d.value / total;
            const len = Math.max(0, frac * c - gap);
            const el = <circle key={d.label} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={d.color} strokeWidth={thickness} strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-acc * c} />;
            acc += frac;
            return el;
          })}
      </g>
      <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central" fill={darkMode ? '#ffffff' : '#052e1e'} style={{ fontSize: 24, fontWeight: 700 }}>{total}</text>
    </svg>
  );
});

const Legend = memo(({ data }) => {
  const total = data.reduce((s, d) => s + d.value, 0) || 1;
  return (
    <ul className="min-w-[150px] flex-1 space-y-1.5">
      {data.map((d) => (
        <li key={d.label} className="flex items-center gap-2 text-xs">
          <span className="h-3 w-3 flex-shrink-0 rounded-full border border-black/40" style={{ backgroundColor: d.color }} />
          <span className="flex-1 truncate font-semibold">{d.label}</span>
          <b>{d.value}</b>
          <span className="nb-muted w-9 text-end font-semibold">{Math.round((d.value / total) * 100)}%</span>
        </li>
      ))}
    </ul>
  );
});

const countBy = (list, label) => {
  const m = new Map();
  list.forEach((x) => { m.set(x.status, (m.get(x.status) || 0) + 1); });
  return Array.from(m, ([k, value], i) => ({ label: label(k), value, color: (hasOwn(STATUS_COLORS, k) && STATUS_COLORS[k]) || FALLBACK_COLORS[i % FALLBACK_COLORS.length] }));
};

const STAT_PATTERNS = ['nb-pat-dots', 'nb-pat-grid', 'nb-pat-diag', 'nb-pat-rings'];

const AnalyticsTab = memo(({ orders, repairs, addresses, darkMode, t }) => {
  const spent = useMemo(() => orders.reduce((s, o) => s + (Number(o.totalPrice) || 0), 0) + repairs.reduce((s, r) => s + (Number(r.price) || 0), 0), [orders, repairs]);
  const orderData = useMemo(() => countBy(orders, (k) => t(`status_${k}`)), [orders, t]);
  const repairData = useMemo(() => countBy(repairs, (k) => t(`status_${k}`)), [repairs, t]);
  const n = useMemo(() => ({
    delivered: orders.filter((o) => o.status === 'DELIVERED').length,
    cancelled: orders.filter((o) => o.status === 'CANCELLED').length,
    done: repairs.filter((r) => r.status === 'DEVICE_DELIVERED').length,
    failed: repairs.filter((r) => REPAIR_BAD.has(r.status)).length,
  }), [orders, repairs]);

  const stats = [
    { icon: FiBox, tone: 'sky', value: orders.length, label: t('totalOrders') },
    { icon: FiTool, tone: 'vi', value: repairs.length, label: t('totalRepairs') },
    { icon: FiDollarSign, tone: 'am', value: `${spent.toFixed(0)} EGP`, label: t('totalSpent') },
    { icon: FiMapPin, tone: 'ro', value: addresses.length, label: t('savedAddresses') },
  ];
  const bars = [
    [t('ordersDelivered'), n.delivered, orders.length, 'bg-[#39ff88]'],
    [t('ordersCancelled'), n.cancelled, orders.length, 'bg-rose-400'],
    [t('repairsCompleted'), n.done, repairs.length, 'bg-sky-400'],
    [t('repairsCancelledFailed'), n.failed, repairs.length, 'bg-amber-400'],
  ];
  const panel = 'nb-card p-4 sm:p-5';
  const h = 'nb-head mb-4 flex items-center gap-2 px-3 py-2 text-sm font-bold';

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map(({ icon, tone, value, label }, i) => (
          <div key={label} style={STAGGER[i]} className={`nb-in nb-card nb-pat ${STAT_PATTERNS[i]} p-3.5`}>
            <IconTile Icon={icon} tone={tone} className="mb-2 h-9 w-9" iconClassName="h-4 w-4" />
            <p className="text-xl font-bold tabular-nums">{value}</p>
            <p className="nb-muted text-[11px] font-semibold">{label}</p>
          </div>
        ))}
      </div>

      {orders.length === 0 && repairs.length === 0 ? (
        <EmptyState kind="chart" title={t('notEnoughActivity')} subtitle={t('analyticsHint')} />
      ) : (
        <>
          <div className="grid gap-6 lg:grid-cols-2">
            {[[FiBox, t('ordersByStatus'), orderData, orders.length, t('noOrdersYet')], [FiTool, t('repairsByStatus'), repairData, repairs.length, t('noRepairs')]].map(([Icon, title, data, count, none]) => (
              <section key={title} className={panel}>
                <h3 className={h}><Icon className="nb-ic h-4 w-4" /> {title}</h3>
                {count === 0 ? <p className="nb-muted py-6 text-center text-xs font-semibold">{none}</p>
                  : <div className="flex flex-wrap items-center gap-4"><Donut data={data} darkMode={darkMode} /><Legend data={data} /></div>}
              </section>
            ))}
          </div>
          <section className={panel}>
            <h3 className={h}><FiTrendingUp className="nb-ic h-4 w-4" /> {t('performanceOverview')}</h3>
            <div className="space-y-4">
              {bars.map(([label, value, total, color]) => {
                const pct = total ? Math.round((value / total) * 100) : 0;
                return (
                  <div key={label}>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="font-bold">{label}</span>
                      <span dir="ltr" className="nb-muted font-semibold">{value}/{total} · {pct}%</span>
                    </div>
                    <div className="nb-gray nb-line h-3 overflow-hidden rounded-full border-2">
                      <div className={`h-full w-full origin-left rounded-full transition-transform duration-500 rtl:origin-right motion-reduce:transition-none ${color}`} style={{ transform: `scaleX(${pct / 100})` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
});

const AboutTab = memo(({ darkMode, t }) => {
  const values = [
    { icon: FiShield, tone: 'em', title: t('verifiedShops'), text: t('verifiedShopsText') },
    { icon: FiZap, tone: 'am', title: t('fastTurnaround'), text: t('fastTurnaroundText') },
    { icon: FiCreditCard, tone: 'vi', title: t('securePayments'), text: t('securePaymentsText') },
    { icon: FiTruck, tone: 'sky', title: t('doorstepDelivery'), text: t('doorstepDeliveryText') },
  ];
  return (
    <div className="space-y-6">
      <section className="nb-panel flex flex-col items-center gap-4 p-5 sm:flex-row sm:p-6">
        <div className="nb-gray nb-line h-32 w-32 flex-shrink-0 rounded-2xl border-2 p-2">
          <Suspense fallback={<div className="nb-sk h-full w-full !rounded-xl" />}>
            <IsoIllustration type="shop_store" tone="emerald" darkMode={darkMode} onGreen={false} className="h-28 w-28" />
          </Suspense>
        </div>
        <p className="text-sm font-medium leading-relaxed opacity-90">{t('aboutDescription')}</p>
      </section>
      <section className="nb-panel p-5 sm:p-6">
        <h3 className="nb-head mb-4 flex items-center gap-2 px-3 py-2 text-sm font-bold"><FiAward className="nb-ic h-4 w-4" /> <span>{t('whyChooseUs')}</span></h3>
        <div className="grid gap-4 sm:grid-cols-2">
          {values.map(({ icon, tone, title, text }) => (
            <div key={title} className="nb-gray nb-line flex gap-3 rounded-2xl border-2 p-3">
              <IconTile Icon={icon} tone={tone} className="h-10 w-10" iconClassName="h-5 w-5" />
              <div className="min-w-0"><p className="text-sm font-bold">{title}</p><p className="nb-muted mt-0.5 text-xs font-medium">{text}</p></div>
            </div>
          ))}
        </div>
      </section>
      <section className="nb-panel p-5 sm:p-6">
        <h3 className="nb-head mb-4 flex items-center gap-2 px-3 py-2 text-sm font-bold"><FiSend className="nb-ic h-4 w-4" /> <span>{t('getInTouch')}</span></h3>
        <a
          href={WHATSAPP_HREF} target="_blank" rel="noopener noreferrer nofollow" referrerPolicy="no-referrer"
          aria-label={`WhatsApp ${WHATSAPP_DISPLAY}`}
          className="nb-gray nb-line nb-focus flex items-center gap-3 rounded-2xl border-2 p-3.5 transition-colors duration-150 hover:bg-[color:var(--nb-band-hi)] motion-reduce:transition-none"
        >
          <IconTile Icon={FaWhatsapp} tone="em" className="h-10 w-10" iconClassName="h-5 w-5" />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold">{t('whatsapp', 'WhatsApp')}</span>
            <span dir="ltr" className="nb-muted block text-xs font-semibold tabular-nums rtl:text-end">{WHATSAPP_DISPLAY}</span>
          </span>
          <FiExternalLink aria-hidden="true" className="nb-ic h-4 w-4 flex-shrink-0" />
        </a>
      </section>
    </div>
  );
});

const ItemPreview = memo(({ item, onClose, t }) => (
  <Sheet onClose={onClose} icon={FiBox} art="items" size="sm:max-w-lg" title={item.productName || '—'}
    subtitle={`${item.quantity ?? 1} × EGP ${Number(item.priceAtCheckout || 0).toFixed(2)}`}
    footer={(close) => <div className="flex justify-end"><Btn tone="soft" onClick={close} className="px-6 py-2 text-sm">{t('close')}</Btn></div>}>
    <div className="nb-line overflow-hidden rounded-2xl border-2">
      <ItemThumb src={item._img} name={item.productName} ratio="aspect-[4/3]" />
    </div>
  </Sheet>
));

const OrderModal = memo(({ order, onClose, onPreview, t }) => {
  const items = order.orderItems || EMPTY_LIST;
  return (
    <Sheet onClose={onClose} icon={FiBox} art="orders" size="sm:max-w-2xl"
      title={`ORD #${String(order.id).slice(0, 8).toUpperCase()}`}
      subtitle={!isEmpty(order.createdAt) ? fmtFull(order.createdAt) : undefined}
      footer={(close) => <div className="flex justify-end"><Btn tone="soft" onClick={close} className="px-6 py-2 text-sm">{t('close')}</Btn></div>}>
      <div className="space-y-4">
        <Section icon={FiTruck} art="status" tone="sky" title={t('status')} right={<StatusLabel status={order.status} t={t} />}>
          <Tracker steps={ORDER_STEPS} bad={ORDER_BAD} status={order.status} t={t} />
        </Section>

        <Section icon={FiInfo} art="info" tone="vi" title="Order info">
          <div className="grid grid-cols-2 gap-2">
            {!isEmpty(order.createdAt) && <Stat surface="plain" label={t('orderDate')} value={fmtFull(order.createdAt)} />}
            {!isEmpty(order.paymentMethod) && <Stat surface="plain" label={t('paymentMethod')} value={String(order.paymentMethod).replace('_', ' ')} />}
          </div>
        </Section>

        <Section icon={FiBox} art="items" tone="am" title={t('orderItems')}>
          <ul className="nb-line divide-y-2 divide-[color:var(--nb-line)] overflow-hidden rounded-xl border-2 bg-[color:var(--nb-card)]">
            {items.length === 0 ? <li className="nb-muted p-8 text-center text-sm">{t('noItems')}</li> : items.map((it, i) => (
              <li key={it.id ?? i} className="flex items-center gap-3 p-3">
                <ItemThumbButton item={it} onPreview={onPreview} className="w-16" />
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-sm font-bold leading-snug">{it.productName || '—'}</p>
                  <p className="nb-muted truncate text-xs font-medium">{it.shopName || '—'} · <span dir="ltr">{it.quantity} × EGP {Number(it.priceAtCheckout || 0).toFixed(2)}</span></p>
                </div>
                <b dir="ltr" className="flex-shrink-0 text-sm font-bold tabular-nums">EGP {round2((Number(it.priceAtCheckout) || 0) * (Number(it.quantity) || 0)).toFixed(2)}</b>
              </li>
            ))}
            <li className="nb-gray flex items-center justify-between p-3">
              <span className="text-xs font-bold">{t('grandTotal')}</span>
              <b dir="ltr" className="text-lg font-bold tabular-nums">EGP {order.totalPrice ?? '—'}</b>
            </li>
          </ul>
        </Section>
      </div>
    </Sheet>
  );
});

const RepairModal = memo(({ repair, onClose, t }) => (
  <Sheet onClose={onClose} icon={FiTool} art="repairs" title={`REQ #${String(repair.id).slice(0, 8).toUpperCase()}`} subtitle={repair.shopName || undefined}
    footer={(close) => <div className="flex justify-end"><Btn tone="soft" onClick={close} className="px-6 py-2 text-sm">{t('close')}</Btn></div>}>
    <div className="space-y-4">
      <Section icon={FiTruck} art="status" tone="sky" title={t('status')} right={<StatusLabel status={repair.status} type="repair" t={t} />}>
        <Tracker steps={REPAIR_STEPS} bad={REPAIR_BAD} status={repair.status} t={t} />
      </Section>
      <Section icon={FiShoppingBag} art="shop" tone="em" title={t('shop')}>
        <Stat surface="plain" label={t('shop')} value={repair.shopName || '—'} />
      </Section>
      {!isEmpty(repair.description) && (
        <Section icon={FiEdit2} art="problem" tone="am" title="Reported problem">
          <p className="whitespace-pre-line break-words text-sm leading-relaxed">{repair.description}</p>
        </Section>
      )}
      {!isEmpty(repair.price) && (
        <Section icon={FiDollarSign} art="price" tone="vi" title={t('price', 'Price')}>
          <Price value={repair.price} />
        </Section>
      )}
    </div>
  </Sheet>
));

const EditRepairModal = memo(({ repair, categories, onClose, onSubmit }) => {
  const [desc, setDesc] = useState(repair.description || '');
  const [cat, setCat] = useState(repair.deviceCategory?.id || repair.deviceCategory || '');
  const [errors, setErrors] = useState({ desc: '', cat: '' });
  const closeRef = useRef(null);
  const catOptions = useMemo(() => categories.map((c) => ({ value: c.id, label: cleanText(c.name, 60) })), [categories]);
  const submit = (e) => {
    e?.preventDefault?.();
    const text = cleanBlock(desc, 1000);
    const catValid = !!cat && (catOptions.length === 0 || catOptions.some((o) => String(o.value) === String(cat)));
    const next = {
      desc: text ? '' : "Description can't be blank. Please describe what's wrong with your device.",
      cat: catValid ? '' : 'Please select a device category.',
    };
    if (next.desc || next.cat) { setErrors(next); return; }
    onSubmit(repair, text, cat);
    closeRef.current?.();
  };
  return (
    <Sheet onClose={onClose} closeRef={closeRef} icon={FiEdit2} title="Edit repair" subtitle={`REQ #${String(repair.id).slice(0, 8).toUpperCase()}`} size="sm:max-w-md"
      footer={(close) => (
        <div className="grid grid-cols-2 gap-3">
          <Btn tone="soft" onClick={close} className="py-2.5 text-sm">Cancel</Btn>
          <Btn onClick={submit} className="py-2.5 text-sm"><FiCheck className="h-4 w-4" /> Save</Btn>
        </div>
      )}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <Section icon={FiTool} tone="vi" title="Device category">
          <NbDropdown placeholder="Select category" ariaLabel="Device category" value={cat} onChange={(v) => { setCat(v); setErrors((er) => ({ ...er, cat: '' })); }} options={catOptions} className="w-full" />
          {errors.cat && <p role="alert" className="mt-2 text-xs font-bold text-rose-500">{errors.cat}</p>}
        </Section>
        <Section icon={FiEdit2} tone="am" title="Description">
          <TextField as="textarea" rows={5} label="Description" required maxLength={1000} aria-invalid={!!errors.desc} value={desc} onChange={(e) => { setDesc(e.target.value.replace(LIVE_STRIP, '')); setErrors((er) => ({ ...er, desc: '' })); }} />
          {errors.desc && <p role="alert" className="mt-2 text-xs font-bold text-rose-500">{errors.desc}</p>}
        </Section>
      </form>
    </Sheet>
  );
});

const DELIVERY_OPTIONS = [
  { value: 'HOME_DELIVERY', label: 'Home', icon: FiHome },
  { value: 'SHOP_VISIT', label: 'Visit shop', icon: FiShoppingBag },
  { value: 'PICKUP', label: 'Courier', icon: FiTruck },
];
const DELIVERY_VALUES = new Set(DELIVERY_OPTIONS.map((o) => o.value));

const ConfirmRepairModal = memo(({ req, addresses, token, onClose, onSuccess }) => {
  const [addrId, setAddrId] = useState(() => (addresses.find((a) => a.isDefault) || addresses[0])?.id || '');
  const [delivery, setDelivery] = useState('HOME_DELIVERY');
  const [busy, setBusy] = useState(false);
  const submittingRef = useRef(false);
  const closeRef = useRef(null);
  const priceOk = validPrice(req.price);
  const addrOptions = useMemo(() => addresses.map((a) => ({ value: a.id, label: `${cleanText(a.street)}, ${cleanText(a.building)} — ${cleanText(a.city)}${a.isDefault ? ' (Default)' : ''}` })), [addresses]);

  const submit = async (e) => {
    e?.preventDefault?.();
    if (!addrId || !priceOk || submittingRef.current) return;
    if (!addresses.some((a) => String(a.id) === String(addrId)) || !DELIVERY_VALUES.has(delivery)) return;
    submittingRef.current = true;
    setBusy(true);
    try {
      await api.post(`/api/users/repair-request/repairs/${enc(req.id)}/confirm`, { deliveryAddress: addrId, deliveryMethod: delivery, paymentMethod: 'CASH' }, { headers: { Authorization: `Bearer ${token}` } });
      closeRef.current?.();
      toast({ icon: 'success', title: 'Repair confirmed', text: 'Your repair order has been placed.', timer: 3500 });
      onSuccess();
    } catch (err) { toast({ icon: 'error', title: 'Failed to confirm repair', text: friendlyError(err, 'Something went wrong. Please try again.'), timer: 3500 }); }
    finally { submittingRef.current = false; setBusy(false); }
  };

  return (
    <Sheet onClose={onClose} closeRef={closeRef} icon={FiCheckCircle} title="Confirm repair order" subtitle={`REQ #${String(req.id).slice(0, 8).toUpperCase()}`} size="sm:max-w-lg" backdropClose={false}
      footer={(close) => (
        <div className="grid grid-cols-2 gap-3">
          <Btn tone="soft" onClick={close} disabled={busy} className="py-2.5 text-sm">Cancel</Btn>
          <Btn onClick={submit} disabled={busy || addresses.length === 0 || !priceOk} className="py-2.5 text-sm">{busy ? 'Processing…' : <><FiCheckCircle className="h-4 w-4" /> Confirm</>}</Btn>
        </div>
      )}>
      <form onSubmit={submit} className="space-y-4">
        <Section icon={FiShoppingBag} tone="em" title="Shop & quoted price">
          <div className="nb-line flex items-center justify-between gap-3 rounded-xl border-2 bg-[color:var(--nb-card)] p-3">
            <div className="min-w-0">
              <p className="nb-muted text-[10px] font-bold uppercase tracking-wide rtl:tracking-normal">Shop</p>
              <p className="truncate text-sm font-bold">{req.shopName || '—'}</p>
            </div>
            <div className="flex-shrink-0 text-end">
              <p className="nb-muted text-[10px] font-bold uppercase tracking-wide rtl:tracking-normal">Price quoted</p>
              <p className="text-2xl font-bold tabular-nums">{isEmpty(req.price) ? '—' : req.price} <span className="nb-muted text-xs font-semibold">EGP</span></p>
            </div>
          </div>
          {!priceOk && <p role="alert" className="mt-2 text-xs font-bold text-rose-500">This quote doesn&apos;t have a valid price yet. Please wait for the shop to set one.</p>}
        </Section>

        <Section icon={FiMapPin} tone="sky" title="Delivery address">
          {addresses.length === 0
            ? <p className="text-sm font-bold text-rose-500">No addresses found. Please add one first.</p>
            : <NbDropdown ariaLabel="Delivery address" value={addrId} onChange={setAddrId} options={addrOptions} className="w-full" />}
        </Section>

        <Section icon={FiTruck} tone="am" title="Delivery method">
          <OptionTabs options={DELIVERY_OPTIONS} value={delivery} onChange={setDelivery} label="Delivery method" cols="grid-cols-3" disabled={busy} />
        </Section>
      </form>
    </Sheet>
  );
});

const RepairPaymentModal = memo(({ pay, repair, checking, onClose, onOpenPayment, onCheck, onRetry, onDismiss }) => {
  const closeRef = useRef(null);
  const failed = !!pay.failed;
  const closeThen = (fn) => () => (closeRef.current ? closeRef.current(fn) : fn());
  return (
    <Sheet onClose={onClose} closeRef={closeRef} icon={failed ? FiXCircle : FiClock} title={failed ? 'Payment failed' : 'Complete your payment'} size="sm:max-w-md">
      <div className="space-y-4 text-center" role="status" aria-live="polite">
        <p className="nb-muted text-sm font-medium leading-relaxed">
          {failed
            ? 'Your card was not charged and the repair order is not confirmed. You can try the payment again.'
            : 'Your repair order is confirmed only after the payment succeeds. If you closed the payment page, open it again.'}
        </p>
        <p className={`text-xs font-bold tracking-wide ${failed ? 'text-rose-500' : 'nb-ic'}`} dir="ltr">
          REQ #{String(pay.orderId).slice(0, 8)}{repair?.shopName ? ` · ${repair.shopName}` : ''}
        </p>
        {failed ? (
          <div className="grid grid-cols-2 gap-3">
            <Btn tone="soft" onClick={closeThen(onDismiss)} className="py-2.5 text-sm">Close</Btn>
            <Btn onClick={closeThen(onRetry)} className="py-2.5 text-sm"><FiCreditCard className="h-4 w-4" /> Try again</Btn>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <Btn onClick={onOpenPayment} disabled={!safePaymentUrl(pay.url)} className="w-full py-3 text-sm"><FiCreditCard className="h-4 w-4" /> Open payment page</Btn>
            <Btn tone="soft" onClick={onCheck} disabled={checking} aria-busy={checking} className="w-full py-3 text-sm">
              {checking
                ? <><span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" /> Checking payment…</>
                : <><FiCheck className="h-4 w-4" /> I&apos;ve paid, check status</>}
            </Btn>
            <button type="button" onClick={closeThen(onDismiss)} className="nb-muted text-sm font-bold underline underline-offset-4">Pay later</button>
          </div>
        )}
      </div>
    </Sheet>
  );
});

const NavItem = memo(({ tab, active, onSelect, onWarm }) => {
  const warm = tab.id === 'addresses' ? onWarm : undefined;
  const select = useCallback(() => onSelect(tab.id), [onSelect, tab.id]);
  return (
    <button type="button" onClick={select} onPointerEnter={warm} onFocus={warm} aria-current={active ? 'page' : undefined} className="nb-navitem">
      <NoonArt name={tab.id} className="h-8 w-8 flex-shrink-0" />
      <span className="min-w-0 flex-1 truncate">{tab.label}</span>
      {!!tab.badge && <span dir="ltr" className="rounded-full border-2 border-[color:var(--nb-bd)] bg-[color:var(--nb-card)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[color:var(--nb-ink)]">{tab.badge}</span>}
    </button>
  );
});

const PillTab = memo(({ tab, active, onSelect, onWarm }) => {
  const warm = tab.id === 'addresses' ? onWarm : undefined;
  const select = useCallback(() => onSelect(tab.id), [onSelect, tab.id]);
  return (
    <button type="button" onClick={select} onPointerEnter={warm} onFocus={warm} aria-current={active ? 'page' : undefined}
      className={`nb-btn flex-shrink-0 whitespace-nowrap !rounded-full px-3.5 py-2 text-xs ${active ? 'nb-btn-a' : ''}`}>
      <tab.icon aria-hidden="true" className="h-4 w-4 flex-shrink-0" />
      <span>{tab.label}</span>
      {!!tab.badge && <span dir="ltr" className="text-[11px] font-bold tabular-nums opacity-80">{tab.badge}</span>}
    </button>
  );
});

const useMutate = () => {
  const qc = useQueryClient();
  return useCallback(async (key, apply, request, { ok, fail, failText, wait = false }) => {
    const prev = qc.getQueryData(key);
    const syncable = key[0] === 'orders' || key[0] === 'repairs';
    if (!wait) qc.setQueryData(key, apply);
    try {
      const res = await request();
      if (wait) qc.setQueryData(key, apply);
      if (syncable) qc.invalidateQueries({ queryKey: key });
      toast({ icon: 'success', ...(typeof ok === 'string' ? { title: ok } : ok) });
      return res;
    } catch (err) {
      if (!wait) qc.setQueryData(key, prev);
      if (syncable) qc.invalidateQueries({ queryKey: key });
      toast({ icon: 'error', title: fail, text: friendlyError(err, failText || 'Something went wrong. Please try again.') });
      return null;
    }
  }, [qc]);
};

const useConfirmDialog = () => {
  const [dlg, setDlg] = useState(null);
  const resolver = useRef(null);
  const ask = useCallback((opts) => new Promise((resolve) => {
    resolver.current?.(false);
    resolver.current = resolve;
    setDlg(opts);
  }), []);
  const settle = useCallback((value) => {
    resolver.current?.(value);
    resolver.current = null;
  }, []);
  const close = useCallback(() => { settle(false); setDlg(null); }, [settle]);
  return { dlg, ask, settle, close };
};

const useRepairActions = ({ cfg, ask, mutate }) => {
  const [selectedRepair, setSelectedRepair] = useState(null);
  const [editingRepair, setEditingRepair] = useState(null);
  const [confirmReq, setConfirmReq] = useState(null);

  const viewRepair = useCallback(async (id) => {
    if (!ID_RE.test(String(id))) return;
    try {
      const d = (await api.get(`/api/users/repair-request/${enc(id)}`, cfg)).data;
      if (!d || typeof d !== 'object' || !ID_RE.test(String(d.id))) throw new Error('invalid');
      setSelectedRepair({ ...d, id: String(d.id), shopName: cleanText(d.shopName, 80), description: cleanBlock(d.description, 1000) });
    } catch { toast({ icon: 'error', title: 'Failed to load repair' }); }
  }, [cfg]);

  const submitRepairEdit = useCallback((repair, description, deviceCategory) => {
    mutate(['repairs'], (o = []) => o.map((r) => (r.id === repair.id ? { ...r, description, deviceCategory } : r)),
      () => api.put(`/api/users/repair-request/${enc(repair.shopId)}/${enc(repair.id)}`, { description, deviceCategory }, cfg), { ok: { title: 'Repair updated', text: 'The shop will see your changes.' }, fail: 'Failed to update repair' });
  }, [mutate, cfg]);

  const acceptQuote = useCallback(async (req) => {
    if (!validPrice(req.price)) { toast({ icon: 'warning', title: 'No valid price yet', text: 'The shop must set a valid price before you can accept the quote.' }); return; }
    const ok = await ask({ tone: 'success', icon: FiCheckCircle, title: 'Accept quote?', text: `Accept ${req.price} EGP from ${req.shopName}?`, confirmText: 'Yes, accept', cancelText: 'Not now' });
    if (!ok) return;
    const res = await mutate(['repairs'], (o = []) => o.map((r) => (r.id === req.id ? { ...r, status: 'QUOTE_APPROVED' } : r)),
      () => api.put(`/api/users/repair-request/${enc(req.id)}/status`, { status: 'QUOTE_APPROVED' }, cfg), { ok: { title: 'Quote accepted', text: 'Choose delivery to finish.' }, fail: 'Failed to accept quote', wait: true });
    if (res) setConfirmReq(req);
  }, [ask, mutate, cfg]);

  const openConfirm = useCallback((req) => setConfirmReq(req), []);

  const cancelRepair = useCallback(async (id) => {
    const ok = await ask({ tone: 'danger', icon: FiXCircle, title: 'Cancel request?', text: 'The repair request will be cancelled.', confirmText: 'Yes, cancel', cancelText: 'Keep request' });
    if (ok) mutate(['repairs'], (o = []) => o.map((r) => (r.id === id ? { ...r, status: 'CANCELLED' } : r)), () => api.delete(`/api/users/repair-request/${enc(id)}/cancel`, cfg),
      { ok: { title: 'Request cancelled' }, fail: 'Failed to cancel request', failText: "We couldn't cancel this request right now. Its status has not changed. Please try again.", wait: true });
  }, [ask, mutate, cfg]);

  const closeRepair = useCallback(() => setSelectedRepair(null), []);
  const closeEdit = useCallback(() => setEditingRepair(null), []);
  const closeConfirmReq = useCallback(() => setConfirmReq(null), []);

  return {
    selectedRepair, editingRepair, confirmReq, setEditingRepair, setConfirmReq,
    viewRepair, submitRepairEdit, acceptQuote, openConfirm, cancelRepair, closeRepair, closeEdit, closeConfirmReq,
  };
};

const RepairOverlays = memo(({ actions, token, cfg, addresses, onConfirmed, t }) => {
  const { selectedRepair, editingRepair, confirmReq, closeRepair, closeEdit, closeConfirmReq, submitRepairEdit } = actions;
  const { data: categories = EMPTY_LIST } = useQuery({
    queryKey: ['categories'],
    queryFn: async ({ signal }) => unwrap(await api.get('/api/categories', { ...cfg, signal })),
    enabled: !!token && !!editingRepair,
    staleTime: 5 * 60_000,
  });
  return (
    <>
      {selectedRepair && <RepairModal repair={selectedRepair} onClose={closeRepair} t={t} />}
      {editingRepair && <EditRepairModal key={editingRepair.id} repair={editingRepair} categories={categories} onClose={closeEdit} onSubmit={submitRepairEdit} />}
      {confirmReq && <ConfirmRepairModal key={confirmReq.id} req={confirmReq} addresses={addresses} token={token} onClose={closeConfirmReq} onSuccess={onConfirmed} />}
    </>
  );
});

const LATEST_LIMIT = 3;
const byNewest = (a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0);

const LatestRepairs = memo(({ token, limit = LATEST_LIMIT }) => {
  ensureStyle('acct-shared', SHARED_CSS);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const language = useAppLanguage();
  const t = useCallback((k, fallback) => tr(language, k, fallback), [language]);
  const cfg = useMemo(() => ({ headers: { Authorization: `Bearer ${token}` } }), [token]);
  const mutate = useMutate();
  const { dlg, ask, settle, close } = useConfirmDialog();
  const actions = useRepairActions({ cfg, ask, mutate });

  const { data: repairs = EMPTY_LIST, isLoading } = useAcct('repairs', '/api/users/repair-request', token, { refetchOnMount: 'always' });
  const { data: addresses = EMPTY_LIST } = useAcct('addresses', '/api/users/addresses', token, { enabled: !!token && !!actions.confirmReq });

  const awaitingId = useMemo(() => {
    const p = loadSafePending();
    return p && !p.failed ? p.orderId : null;
  }, []);
  const latest = useMemo(() => [...repairs].sort(byNewest).slice(0, limit), [repairs, limit]);

  const goAccount = useCallback(() => navigate('/account', { state: { section: 'repairs' } }), [navigate]);
  const refresh = useCallback(() => qc.invalidateQueries({ queryKey: ['repairs'] }), [qc]);

  if (!token || (!isLoading && latest.length === 0)) return null;

  return (
    <section aria-label={t('latestRepairs', 'Latest repairs')}>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-2xl font-bold leading-tight sm:text-3xl">{t('latestRepairs', 'Latest repairs')}</h2>
        </div>
        <Btn tone="soft" onClick={goAccount} className="px-3 py-2 text-xs">
          {t('viewAll', 'View all')} <FiChevronRight className="nb-flip h-3.5 w-3.5" />
        </Btn>
      </header>

      {isLoading && latest.length === 0 ? <SkeletonList /> : (
        <div className={`${CARDS_GRID_CLS} pe-2 pb-2`}>
          {latest.map((r, i) => (
            <RepairCard key={r.id} req={r} index={i} t={t} awaitingPayment={awaitingId === r.id}
              onDetails={actions.viewRepair} onEdit={actions.setEditingRepair} onAccept={actions.acceptQuote}
              onConfirm={actions.openConfirm} onCancel={actions.cancelRepair} onPay={goAccount} />
          ))}
        </div>
      )}

      <RepairOverlays actions={actions} token={token} cfg={cfg} addresses={addresses} onConfirmed={refresh} t={t} />
      {dlg && <ConfirmDialog dlg={dlg} onSettle={settle} onClose={close} />}
    </section>
  );
});

const AccountContent = ({ darkMode = false }) => {
  ensureStyle('acct-page', PAGE_CSS);
  ensureStyle('acct-global', GLOBAL_CSS);
  const navigate = useNavigate();
  const location = useLocation();
  const qc = useQueryClient();
  const language = useAppLanguage();
  const t = useCallback((k, fallback) => tr(language, k, fallback), [language]);
  const [, startTransition] = useTransition();
  useLenis();

  const storeToken = useAuthStore((s) => s.accessToken);
  const clearAuth = useAuthStore((s) => s.clearAuth);

  const [token, setToken] = useState(() => {
    const tk = storeToken || storageGet('authToken');
    return tokenValid(tk) ? tk : null;
  });
  const [section, setSection] = useState(() => (VALID_SECTIONS.has(location.state?.section) ? location.state.section : 'profile'));
  const [switching, setSwitching] = useState(false);
  const switchTimer = useRef(null);
  const cancellingRef = useRef(new Set());
  const asideRef = useRef(null);
  const contentRef = useRef(null);
  const [profileForm, setProfileForm] = useState({ first_name: '', last_name: '', phone: '' });
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [previewItem, setPreviewItem] = useState(null);
  const [pendingPay, setPendingPay] = useState(() => loadSafePending());
  const [payModalOpen, setPayModalOpen] = useState(() => !!pendingPay);
  const [payChecking, setPayChecking] = useState(false);

  const mutate = useMutate();
  const { dlg: confirmDlg, ask, settle: settleConfirm, close: closeConfirm } = useConfirmDialog();

  const endSession = useCallback(() => {
    try { clearAuth?.(); } catch { }
    try { AUTH_KEYS.forEach((k) => localStorage.removeItem(k)); } catch { }
    clearCache();
    qc.clear();
    setToken(null);
  }, [clearAuth, qc]);

  useEffect(() => { document.title = 'My Account | Tech-Restore'; clearCache(); }, []);
  useEffect(() => () => clearTimeout(switchTimer.current), []);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-acct', '');
    return () => { root.removeAttribute('data-acct'); root.removeAttribute('data-acct-dark'); };
  }, []);
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.setAttribute('data-acct-dark', '');
    else root.removeAttribute('data-acct-dark');
  }, [darkMode]);

  useLayoutEffect(() => {
    const el = asideRef.current;
    if (!el || reducedMotion()) return undefined;
    const items = Array.from(el.children);
    if (!items.length) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo(items, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.5, stagger: 0.08, ease: 'power3.out', clearProps: 'opacity,visibility,transform' });
    }, el);
    return () => ctx.revert();
  }, []);

  useLayoutEffect(() => {
    const el = contentRef.current;
    if (!el || reducedMotion()) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo(el, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.35, ease: 'power3.out', clearProps: 'opacity,visibility,transform' });
    }, el);
    return () => ctx.revert();
  }, [section]);

  useEffect(() => { scrollTopNow(true); }, [section]);

  useEffect(() => {
    const target = location.state?.section;
    if (VALID_SECTIONS.has(target)) setSection(target);
  }, [location.key, location.state]);

  useEffect(() => {
    const tk = storeToken || storageGet('authToken');
    if (!tokenValid(tk)) { endSession(); navigate('/login', { replace: true }); }
    else setToken(tk);
  }, [location.pathname, storeToken, navigate, endSession]);

  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === 'authToken' && !e.newValue) {
        endSession();
        navigate('/login', { replace: true });
      }
    };
    window.addEventListener('storage', onStorage, { passive: true });
    return () => window.removeEventListener('storage', onStorage);
  }, [endSession, navigate]);

  const cfg = useMemo(() => ({ headers: { Authorization: `Bearer ${token}` } }), [token]);
  const repairActions = useRepairActions({ cfg, ask, mutate });

  const pollOrders = ORDER_LIVE_SECTIONS.has(section) ? LIVE_POLL_MS : false;
  const pollRepairs = REPAIR_LIVE_SECTIONS.has(section) ? LIVE_POLL_MS : false;

  const { data: profile, isLoading: profileLoading } = useAcct('profile', '/api/users/profile', token, { list: false, select: pickProfile });
  const { data: addresses = EMPTY_LIST, isLoading: addressesLoading } = useAcct('addresses', '/api/users/addresses', token);
  const { data: orders = EMPTY_LIST, isLoading: ordersLoading } = useAcct('orders', '/api/users/orders', token, { refetchInterval: pollOrders });
  const { data: repairs = EMPTY_LIST, isLoading: repairsLoading } = useAcct('repairs', '/api/users/repair-request', token, { refetchInterval: pollRepairs, refetchOnMount: 'always' });
  const { data: notifications = EMPTY_LIST, isLoading: notificationsLoading } = useAcct('notifications', '/api/notifications/users', token, { refetchInterval: NOTIF_POLL_MS });

  const wantImages = (section === 'orders' || !!selectedOrder) && orders.length > 0;
  const { data: imageMap = EMPTY_MAP } = useQuery({
    queryKey: ['productImages'],
    queryFn: fetchProductImages(token),
    enabled: !!token && wantImages,
    staleTime: 5 * 60_000,
    retry: false,
  });
  const ordersView = useDecorated(orders, imageMap, buildOrder);
  const repairsView = useDecorated(repairs, null, buildRepair);
  const orderModalData = useMemo(
    () => (selectedOrder ? ordersView.find((o) => o.id === selectedOrder.id) || selectedOrder : null),
    [selectedOrder, ordersView],
  );

  const { data: payState, refetch: refetchPay } = useRepairPayment(pendingPay?.orderId, token, !!pendingPay && !pendingPay.failed);

  useEffect(() => {
    if (section !== 'addresses' || !token) return;
    qc.invalidateQueries({ queryKey: ['orders'] });
    qc.invalidateQueries({ queryKey: ['repairs'] });
  }, [section, token, qc]);

  useEffect(() => {
    if (!pendingPay || pendingPay.failed) return;
    if (payState === 'paid') {
      clearPending('repair');
      setPendingPay(null);
      setPayModalOpen(false);
      toast({ icon: 'success', title: 'Payment successful', text: 'Your repair order is confirmed.', timer: 3500 });
      qc.invalidateQueries({ queryKey: ['repairs'] });
    } else if (payState === 'failed') {
      clearPending('repair');
      setPendingPay((p) => (p ? { ...p, failed: true } : p));
      setPayModalOpen(true);
      qc.invalidateQueries({ queryKey: ['repairs'] });
    }
  }, [payState, pendingPay, qc]);

  useEffect(() => {
    if (profile) setProfileForm({ first_name: profile.first_name || '', last_name: profile.last_name || '', phone: profile.phone || '' });
  }, [profile]);

  const unread = useMemo(() => notifications.reduce((s, n) => s + (n.read ? 0 : 1), 0), [notifications]);

  const inUseIds = useMemo(() => {
    const s = new Set();
    const add = (list) => list.forEach((x) => {
      if (isDone(x.status)) return;
      const id = addressOf(x);
      if (id) s.add(id);
    });
    add(orders);
    add(repairs);
    return s;
  }, [orders, repairs]);

  const payingRepair = useMemo(() => (pendingPay ? repairs.find((r) => r.id === pendingPay.orderId) : undefined), [repairs, pendingPay]);

  const saveProfile = useCallback(async () => {
    const payload = {
      first_name: cleanText(profileForm.first_name, 50),
      last_name: cleanText(profileForm.last_name, 50),
      phone: profileForm.phone.replace(/[\s\-()]/g, ''),
    };
    const phoneErr = phoneValidationError(payload.phone);
    if (phoneErr) { toast({ icon: 'warning', title: 'Invalid phone number', text: phoneErr }); return false; }
    if (nameValidationError(payload.first_name) || nameValidationError(payload.last_name)) { toast({ icon: 'warning', title: 'Invalid name', text: 'Please enter at least 2 characters' }); return false; }
    const res = await mutate(['profile'], (o) => ({ ...o, ...payload }), () => api.put('/api/users/profile', payload, cfg),
      { ok: { title: 'Profile updated', text: 'Your changes have been saved.' }, fail: 'Update failed' });
    return !!res;
  }, [mutate, profileForm, cfg]);

  const deleteAccount = useCallback(async () => {
    const ok = await ask({ tone: 'danger', icon: FiTrash2, title: 'Delete account?', text: 'This action is irreversible. All your data will be permanently deleted.', confirmText: 'Yes, delete my account', cancelText: 'Keep my account' });
    if (!ok) return;
    try { await api.delete('/api/users/profile', cfg); endSession(); navigate('/', { replace: true }); }
    catch { toast({ icon: 'error', title: 'Failed to delete account' }); }
  }, [ask, cfg, navigate, endSession]);

  const logout = useCallback(async () => {
    const refreshToken = storageGet('refreshToken');
    const currentToken = token || storageGet('authToken');
    try {
      if (currentToken) await api.post('/api/auth/logout', refreshToken ? { refreshToken } : {}, { headers: { Authorization: `Bearer ${currentToken}` } });
    } catch { }
    endSession();
    navigate('/login', { replace: true });
  }, [token, navigate, endSession]);

  const changeLanguage = useCallback((lang) => {
    if (!lang || lang === language || !hasOwn(LANGUAGE_NAMES, lang)) return;
    setSwitching(true);
    clearTimeout(switchTimer.current);
    switchTimer.current = setTimeout(() => {
      storageSet('appLanguage', lang);
      document.documentElement.lang = lang;
      document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
      window.dispatchEvent(new Event('appLanguageChanged'));
      requestAnimationFrame(() => requestAnimationFrame(() => {
        setSwitching(false);
        toast({ icon: 'success', title: tr(lang, 'languageChanged', 'Language updated'), text: LANGUAGE_NAMES[lang] });
      }));
    }, 180);
  }, [language]);

  const createAddress = useCallback(async (form) => {
    const tempId = `temp-${Date.now()}`;
    const res = await mutate(['addresses'], (o = []) => [...o, { id: tempId, ...form }], () => api.post('/api/users/addresses', form, cfg),
      { ok: { title: 'Address added', text: 'You can now use it for orders and repairs.' }, fail: 'Failed to add address' });
    if (res?.data?.id) qc.setQueryData(['addresses'], (o = []) => o.map((a) => (a.id === tempId ? res.data : a)));
  }, [mutate, cfg, qc]);
  const updateAddress = useCallback((id, form) => mutate(['addresses'], (o = []) => o.map((a) => (a.id === id ? { ...a, ...form, id } : a)), () => api.put(`/api/users/addresses/${enc(id)}`, { ...form, id }, cfg),
    { ok: { title: 'Address updated' }, fail: 'Failed to update address' }), [mutate, cfg]);
  const deleteAddress = useCallback(async (id) => {
    const ok = await ask({ tone: 'danger', icon: FiTrash2, title: 'Delete address?', text: 'This saved address will be removed from your account.', confirmText: 'Yes, delete', cancelText: 'Keep it' });
    if (ok) mutate(['addresses'], (o = []) => o.filter((a) => a.id !== id), () => api.delete(`/api/users/addresses/${enc(id)}`, cfg), { ok: { title: 'Address deleted' }, fail: 'Failed to delete address' });
  }, [ask, mutate, cfg]);

  const cancelOrder = useCallback(async (id) => {
    if (cancellingRef.current.has(id)) return;
    cancellingRef.current.add(id);
    try {
      const ok = await ask({ tone: 'danger', icon: FiXCircle, title: 'Cancel order?', text: 'The order will be cancelled and this cannot be undone.', confirmText: 'Yes, cancel order', cancelText: 'Keep order' });
      if (ok) await mutate(['orders'], (o = []) => o.map((x) => (x.id === id ? { ...x, status: 'CANCELLED' } : x)), () => api.delete(`/api/users/orders/${enc(id)}/cancel`, cfg),
        { ok: { title: 'Order cancelled' }, fail: 'Failed to cancel order', failText: "We couldn't cancel this order right now. Its status has not changed. Please try again.", wait: true });
    } finally { cancellingRef.current.delete(id); }
  }, [ask, mutate, cfg]);

  const deleteNotification = useCallback((id) => mutate(['notifications'], (o = []) => o.filter((n) => n.id !== id),
    () => api.delete(`/api/notifications/users/${enc(id)}`, cfg), { ok: { title: 'Notification deleted' }, fail: 'Failed to delete notification' }), [mutate, cfg]);

  const openPayModal = useCallback(() => setPayModalOpen(true), []);
  const hidePayModal = useCallback(() => setPayModalOpen(false), []);

  const dismissPayment = useCallback(() => {
    clearPending('repair');
    setPendingPay(null);
    setPayModalOpen(false);
  }, []);

  const openPaymentPage = useCallback(() => {
    const url = safePaymentUrl(pendingPay?.url);
    if (url) window.location.assign(url);
    else toast({ icon: 'warning', title: 'Payment page unavailable', text: 'Please try again or pay later from your repair requests.' });
  }, [pendingPay]);

  const { setConfirmReq } = repairActions;
  const retryPayment = useCallback(() => {
    const repair = repairs.find((r) => r.id === pendingPay?.orderId);
    dismissPayment();
    if (repair) setConfirmReq(repair);
  }, [repairs, pendingPay, dismissPayment, setConfirmReq]);

  const checkPayment = useCallback(async () => {
    if (payChecking) return;
    setPayChecking(true);
    try {
      const r = await refetchPay();
      if (r.data === 'pending') toast({ icon: 'info', title: 'Payment not received yet', text: 'If you closed the payment page, open it again.', timer: 4000 });
    } finally { setPayChecking(false); }
  }, [payChecking, refetchPay]);

  const closeOrder = useCallback(() => setSelectedOrder(null), []);
  const openPreview = useCallback((item) => setPreviewItem(item), []);
  const closePreview = useCallback(() => setPreviewItem(null), []);
  const refreshRepairs = useCallback(() => qc.invalidateQueries({ queryKey: ['repairs'] }), [qc]);

  const badges = useMemo(() => ({ addresses: addresses.length, orders: orders.length, repairs: repairs.length, notifications: unread }), [addresses.length, orders.length, repairs.length, unread]);
  const tabsById = useMemo(() => {
    const out = {};
    Object.keys(SECTION_META).forEach((id) => {
      out[id] = { id, icon: NAV_ICONS[id], label: t(SECTION_META[id][0], SECTION_META[id][1]), badge: badges[id] };
    });
    Object.keys(NOON_LINKS).forEach((id) => {
      out[id] = { id, icon: NOON_ICONS[id], label: t(`nav_${id}`, NOON_LINK_LABELS[id]) };
    });
    return out;
  }, [t, badges]);
  const groups = useMemo(() => NAV_GROUPS.map((g) => ({ id: g.id, tabs: g.ids.map((id) => tabsById[id]) })), [tabsById]);
  const allTabs = useMemo(() => groups.flatMap((g) => g.tabs), [groups]);

  const loading = {
    profile: profileLoading, addresses: addressesLoading, orders: ordersLoading, repairs: repairsLoading,
    notifications: notificationsLoading, analytics: ordersLoading || repairsLoading,
  }[section];
  const go = useCallback((id) => {
    if (hasOwn(NOON_LINKS, id)) { navigate(NOON_LINKS[id]); return; }
    startTransition(() => setSection(id));
  }, [navigate]);
  const payingId = pendingPay && !pendingPay.failed ? pendingPay.orderId : null;
  const meta = SECTION_META[section];

  let content;
  if (loading) content = <SkeletonList />;
  else if (section === 'profile') content = <ProfileTab profile={profile} form={profileForm} setForm={setProfileForm} active={!!profile?.activate} onSave={saveProfile} onDelete={deleteAccount} language={language} onChangeLanguage={changeLanguage} t={t} />;
  else if (section === 'addresses') content = <AddressesTab addresses={addresses} inUseIds={inUseIds} onCreate={createAddress} onUpdate={updateAddress} onDelete={deleteAddress} darkMode={darkMode} t={t} />;
  else if (section === 'orders') content = <OrdersTab orders={ordersView} onDetails={setSelectedOrder} onCancel={cancelOrder} onPreview={openPreview} t={t} />;
  else if (section === 'repairs') content = <RepairsTab repairs={repairsView} payingId={payingId} onDetails={repairActions.viewRepair} onEdit={repairActions.setEditingRepair} onAccept={repairActions.acceptQuote} onConfirm={repairActions.openConfirm} onCancel={repairActions.cancelRepair} onPay={openPayModal} t={t} />;
  else if (section === 'notifications') content = <NotificationsTab items={notifications} onDelete={deleteNotification} t={t} />;
  else if (section === 'analytics') content = <AnalyticsTab orders={orders} repairs={repairs} addresses={addresses} darkMode={darkMode} t={t} />;
  else content = <AboutTab darkMode={darkMode} t={t} />;

  return (
    <div dir={languageDirection(language)} lang={language} className={`nb ${darkMode ? 'nb-dark' : ''} min-h-screen overflow-x-clip`}>
      <Defs3D />

      <div className={`w-full max-w-none px-4 pb-28 pt-4 transition-[opacity,transform] duration-200 ease-out motion-reduce:transition-none sm:px-6 sm:pt-5 md:pb-14 lg:px-8 lg:pt-6 ${switching ? 'translate-y-1 opacity-0' : ''}`}>
        <div className="flex items-start gap-6 lg:gap-8">

          <aside
            ref={asideRef}
            className="nb-aside hidden w-[18rem] min-w-0 flex-shrink-0 space-y-5 self-start pb-3 ps-1.5 pe-4 pt-1.5 lg:block xl:w-[20rem]"
          >
            <NoonProfileCard firstName={profile?.first_name} lastName={profile?.last_name} email={profile?.email} t={t} />
            {groups.map((g) => {
              const title = g.id === 'activity' ? t('activity', 'Activity') : t('yourAccount', 'Your account');
              return (
                <nav key={g.id} className="nb-panel p-2.5" aria-label={title}>
                  <p className="nb-muted px-2.5 pb-2 pt-1 text-xs font-bold">{title}</p>
                  <div className="space-y-1">
                    {g.tabs.map((tab) => <NavItem key={tab.id} tab={tab} active={section === tab.id} onSelect={go} onWarm={prefetchMap} />)}
                  </div>
                  {g.id === 'account' && (
                    <div className="nb-line mt-2 border-t-2 pt-2">
                      <button type="button" onClick={logout} className="nb-navitem !text-rose-500">
                        <NoonArt name="logout" className="h-8 w-8 flex-shrink-0" />
                        <span className="min-w-0 flex-1 truncate">{t('logout')}</span>
                      </button>
                    </div>
                  )}
                </nav>
              );
            })}
          </aside>

          <main className="min-w-0 flex-1">
            <PageHead title={t(meta[0], meta[1])} subtitle={t(meta[2], meta[3])} />

            <nav className="nb-chips -mx-1 mb-6 flex gap-3 overflow-x-auto px-1 pb-4 pe-3 pt-1 lg:hidden" aria-label="Account sections">
              {allTabs.map((tab) => <PillTab key={tab.id} tab={tab} active={section === tab.id} onSelect={go} onWarm={prefetchMap} />)}
            </nav>

            <div key={section} ref={contentRef}>{content}</div>
          </main>
        </div>
      </div>

      {orderModalData && <OrderModal order={orderModalData} onClose={closeOrder} onPreview={openPreview} t={t} />}
      {previewItem && <ItemPreview item={previewItem} onClose={closePreview} t={t} />}
      <RepairOverlays actions={repairActions} token={token} cfg={cfg} addresses={addresses} onConfirmed={refreshRepairs} t={t} />
      {payModalOpen && pendingPay && (
        <RepairPaymentModal pay={pendingPay} repair={payingRepair} checking={payChecking}
          onClose={pendingPay.failed ? dismissPayment : hidePayModal} onOpenPayment={openPaymentPage} onCheck={checkPayment}
          onRetry={retryPayment} onDismiss={dismissPayment} />
      )}
      {confirmDlg && <ConfirmDialog dlg={confirmDlg} onSettle={settleConfirm} onClose={closeConfirm} />}
    </div>
  );
};

AccountContent.displayName = 'AccountContent';
export { queryClient, LatestRepairs };
export default function Account(props) {
  return (
    <QueryClientProvider client={queryClient}>
      <AccountContent {...props} />
    </QueryClientProvider>
  );
}