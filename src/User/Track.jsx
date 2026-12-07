import React, {
  useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef, useId, memo,
} from 'react';
import { Link } from 'react-router-dom';
import { useQuery, QueryClientProvider } from '@tanstack/react-query';
import { gsap } from 'gsap';
import Lenis from 'lenis';
import api from '../common/api/api';
import useAuthStore from '../common/store/Auth';
import queryClient from '../common/utils/queryClient';
import { money } from '../components/user/Device3D';
import { resolveImageSrc } from '../common/utils/productutils';
import { markImg, isImgOk, isImgBad } from '../common/utils/imageCache';
import { safeImageUrl } from '../components/user/ListingKit';
import { useAppLanguage, languageDirection } from '../common/utils/useAppLanguage';
import enTranslations from '../locales/en/translation.json';
import arTranslations from '../locales/ar/translation.json';
import frTranslations from '../locales/fr/translation.json';

const EMPTY_LIST = Object.freeze([]);
const EMPTY_MAP = Object.freeze(Object.create(null));
const ORDERS_MAX = 200;
const ITEMS_MAX = 30;
const PRODUCTS_MAX = 5000;
const TOKEN_KEY = 'authToken';
const TOKEN_RE = /^[A-Za-z0-9._~+/=-]{10,4096}$/;
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const SK_STAGES = [0, 1, 2, 3];
const SK_ROWS = [0, 1, 2, 3, 4];
const SK_ITEMS = [0, 1];
const CLEAR_PROPS = 'transform,opacity,visibility';
const FONT_URL = 'https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&family=Cairo:wght@400;600;700;800&display=swap';

const shouldRetry = (count, err) => count < 2 && ![400, 401, 403, 404].includes(err?.response?.status);

const TRACK_TRANSLATIONS = {
  en: enTranslations.track,
  ar: arTranslations.track || arTranslations.hero?.track,
  fr: frTranslations.track || frTranslations.hero?.track,
};

const EXTRA_TEXT = {
  en: {
    trackOrder: 'Track your order', arrivingBy: 'Arriving by', trackingDetails: 'Tracking details',
    shipmentItems: 'Items in this order', shipmentDetails: 'Shipment details', orderSummary: 'Order summary', quantity: 'Qty',
    cancelledNote: 'This order has been cancelled. Contact support if you have any questions.',
    toggleItems: 'Show or hide items', noItems: 'No items in this order', lineTotal: 'Subtotal',
  },
  ar: {
    trackOrder: 'تتبع طلبك', arrivingBy: 'يصل بحلول', trackingDetails: 'تفاصيل التتبع',
    shipmentItems: 'المنتجات في هذا الطلب', shipmentDetails: 'تفاصيل الشحنة', orderSummary: 'ملخص الطلب', quantity: 'الكمية',
    cancelledNote: 'تم إلغاء هذا الطلب. تواصل مع الدعم إذا كان لديك أي استفسار.',
    toggleItems: 'إظهار أو إخفاء المنتجات', noItems: 'لا توجد منتجات في هذا الطلب', lineTotal: 'الإجمالي الفرعي',
  },
  fr: {
    trackOrder: 'Suivre votre commande', arrivingBy: 'Livraison prévue le', trackingDetails: 'Détails du suivi',
    shipmentItems: 'Articles de cette commande', shipmentDetails: 'Détails de l’expédition', orderSummary: 'Récapitulatif', quantity: 'Qté',
    cancelledNote: 'Cette commande a été annulée. Contactez le support si vous avez des questions.',
    toggleItems: 'Afficher ou masquer les articles', noItems: 'Aucun article dans cette commande', lineTotal: 'Sous-total',
  },
};

const tr = (lang, key) => TRACK_TRANSLATIONS[lang]?.[key] || EXTRA_TEXT[lang]?.[key] || TRACK_TRANSLATIONS.en?.[key] || EXTRA_TEXT.en[key] || key;

const LOCALES = { en: 'en-GB', ar: 'ar-EG', fr: 'fr-FR' };

const STATUS_STEPS = [
  { key: 'PENDING', labelKey: 'orderPlaced', subKey: 'orderReceived', art: 'clock' },
  { key: 'CONFIRMED', labelKey: 'confirmed', subKey: 'orderConfirmed', art: 'check' },
  { key: 'PROCESSING', labelKey: 'processing', subKey: 'itemsPrepared', art: 'package' },
  { key: 'FINISHPROCESSING', labelKey: 'readyToShip', subKey: 'packedReady', art: 'box' },
  { key: 'SHIPPED', labelKey: 'outForDelivery', subKey: 'onTheWay', art: 'truck' },
  { key: 'DELIVERED', labelKey: 'delivered', subKey: 'packageDelivered', art: 'check' },
  { key: 'CANCELLED', labelKey: 'cancelled', subKey: 'orderCancelled', art: 'x' },
];
const STEP_INDEX = Object.fromEntries(STATUS_STEPS.map((s, i) => [s.key, i]));
const STATUS_SET = new Set(STATUS_STEPS.map((s) => s.key));
const BLOCKED_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const STAGES = [
  { key: 'placed', art: 'clock', labelKey: 'orderPlaced', statuses: ['PENDING', 'CONFIRMED'] },
  { key: 'processing', art: 'package', labelKey: 'processing', statuses: ['PROCESSING', 'FINISHPROCESSING'] },
  { key: 'shipped', art: 'truck', labelKey: 'outForDelivery', statuses: ['SHIPPED'] },
  { key: 'delivered', art: 'check', labelKey: 'delivered', statuses: ['DELIVERED'] },
];

const CSS = `
@font-face{font-family:'Poppins Fallback';src:local('Arial'),local('Helvetica');size-adjust:112.6%;ascent-override:93.4%;descent-override:35.2%;line-gap-override:7.4%}
html.lenis,html.lenis body{height:auto}
.lenis.lenis-smooth{scroll-behavior:auto!important}
.lenis.lenis-smooth [data-lenis-prevent]{overscroll-behavior:contain}
.lenis.lenis-stopped{overflow:clip}
.ct{--nb:#e5e7eb;--nbh:#d5d8de;--nba:#c4c8d0;--nbt:#052e1e;--pg:#f4f5f7;--pgtx:#052e1e;--pgmu:rgba(5,46,30,.74);--card:#ffffff;--menu:#e9ebef;--mhov:#ffffff;--txt:#052e1e;--mut:rgba(5,46,30,.74);--line:#eceef1;--bd:#e5e7eb;--ink:#052e1e;--soft:#f3f4f6;--hover:#eef0f3;--acc:#059669;--ring:#047857;--good:#047857;--warn:#b45309;--bad:#be123c;--sale:#c2410c;--bone-a:rgba(17,24,39,.06);--bone-b:rgba(17,24,39,.12);background:var(--pg);color:var(--pgtx);color-scheme:light;font-family:'Poppins','Poppins Fallback',ui-sans-serif,system-ui,-apple-system,'Segoe UI','Cairo',sans-serif;font-kerning:normal;font-synthesis:none;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;-webkit-text-size-adjust:100%;text-size-adjust:100%;text-rendering:optimizeLegibility;-webkit-tap-highlight-color:transparent}
.ct-dark{--nb:#2a3b32;--nbh:#35493e;--nba:#415a4c;--nbt:#f2fbf6;--pg:#0a120e;--pgtx:#f2fbf6;--pgmu:rgba(242,251,246,.72);--card:#111d17;--menu:#17291f;--mhov:#244034;--txt:#f2fbf6;--mut:rgba(242,251,246,.72);--line:#223229;--bd:#2c3d34;--soft:#1a2b22;--hover:#244034;--acc:#39ff88;--ring:#39ff88;--good:#39ff88;--warn:#fbbf24;--bad:#fb7185;--sale:#fdba74;--bone-a:rgba(242,251,246,.07);--bone-b:rgba(242,251,246,.16);color-scheme:dark}
.ct[lang=ar]{font-family:'Cairo','Poppins',ui-sans-serif,system-ui,sans-serif}
.ct[lang=ar] *{letter-spacing:0!important}
.ct[lang=ar] :is(h1,h2,h3){line-height:1.45}
.ct[lang=ar] :is(p,dt,dd){line-height:1.7}
.ct :is(h1,h2,h3){text-wrap:balance}
.ct :is(p,dd,summary){text-wrap:pretty}
.ct button,.ct input{font-family:inherit}
.ct-cv{content-visibility:auto;contain-intrinsic-size:auto 420px}
.ct-solid{background-color:var(--card,#fff);color:var(--txt,#052e1e)}
.ct-menu{background-color:var(--menu,#e9ebef);color:var(--txt,#052e1e);isolation:isolate}
.ct-sb{scrollbar-width:thin;scrollbar-color:var(--acc) var(--soft)}
@keyframes ctShimmer{from{background-position:160% 0}to{background-position:-60% 0}}
@keyframes ctFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
@keyframes ctTwinkle{0%,100%{opacity:1}50%{opacity:.3}}
@keyframes ctOrbit{to{stroke-dashoffset:-44}}
@keyframes ctPulse{0%{box-shadow:0 0 0 0 rgba(57,255,136,.65)}100%{box-shadow:0 0 0 9px rgba(57,255,136,0)}}
.ct-float{animation:ctFloat 3.2s ease-in-out infinite}
.ct-twinkle{animation:ctTwinkle 2s ease-in-out infinite}
.ct-orbit{animation:ctOrbit 6s linear infinite}
.ct-now{animation:ctPulse 1.8s ease-out infinite}
@media (prefers-reduced-motion:reduce){.ct-float,.ct-twinkle,.ct-orbit,.ct-now{animation:none}}
`;

let stylesInjected = false;
const addPreconnect = (href, withCors) => {
  if (document.head.querySelector(`link[rel="preconnect"][href="${href}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'preconnect';
  link.href = href;
  if (withCors) link.crossOrigin = 'anonymous';
  document.head.appendChild(link);
};
const injectStylesOnce = () => {
  if (stylesInjected || typeof document === 'undefined') return;
  if (!document.getElementById('cart-fonts')) {
    addPreconnect('https://fonts.googleapis.com', false);
    addPreconnect('https://fonts.gstatic.com', true);
    const font = document.createElement('link');
    font.id = 'cart-fonts';
    font.rel = 'stylesheet';
    font.href = FONT_URL;
    font.crossOrigin = 'anonymous';
    font.referrerPolicy = 'no-referrer';
    document.head.appendChild(font);
  }
  if (!document.querySelector('style[data-track-styles]')) {
    const tag = document.createElement('style');
    tag.setAttribute('data-track-styles', 'true');
    tag.textContent = CSS;
    document.head.appendChild(tag);
  }
  stylesInjected = true;
};
injectStylesOnce();

const DS = {
  ease: 'power3.out',
  dur: { base: 0.2, slow: 0.28 },
  stagger: 0.06,
  maxStagger: 8,
};

const T = {
  micro: 'text-[11px] leading-4 font-medium tracking-[0.01em] rtl:tracking-normal',
  caption: 'text-xs leading-[1.125rem] font-semibold',
  body: 'text-sm leading-[1.375rem] font-medium',
  strong: 'text-sm leading-5 font-semibold',
  title: 'text-base leading-6 font-bold tracking-[-0.01em] rtl:tracking-normal',
  h2: 'text-lg leading-7 font-bold tracking-[-0.01em] rtl:tracking-normal sm:text-xl sm:leading-7',
  h1: 'text-2xl leading-8 font-bold tracking-[-0.02em] rtl:tracking-normal sm:text-3xl sm:leading-9 lg:text-4xl lg:leading-[2.75rem]',
};

const FOCUS = 'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ring)]';
const CARD = 'ct-solid rounded-2xl border border-solid border-[color:var(--bd)] bg-[color:var(--card)] text-[color:var(--txt)]';
const CARD_MENU = 'ct-menu rounded-2xl border border-solid border-[color:var(--nba)]';
const HEAD = 'bg-transparent text-[color:var(--txt)]';
const PANEL = 'rounded-xl border border-solid border-[color:var(--line)] bg-[color:var(--card)]';
const SELECT_FIELD = 'rounded-xl border border-solid border-[color:var(--nba)] bg-[color:var(--menu)] text-[color:var(--txt)]';
const ASIDE_GRID = 'lg:grid-cols-[minmax(0,1fr)_22rem]';
const TEXT_LINK = `rounded underline-offset-4 transition-colors duration-150 hover:underline motion-reduce:transition-none ${FOCUS}`;
const ACTION_LINK = `inline-flex min-h-11 items-center gap-2 rounded font-bold underline decoration-2 underline-offset-4 transition-colors duration-150 hover:text-[color:var(--acc)] motion-reduce:transition-none ${FOCUS}`;
const NODE_BASE = 'flex items-center justify-center rounded-full border border-solid transition-[transform,background-color] duration-200 ease-out motion-reduce:transition-none';
const NODE_DONE = 'border-[color:var(--bd)] bg-[#39ff88] text-[color:var(--ink)]';
const NODE_NOW = 'border-[color:var(--acc)] bg-[color:var(--card)]';
const NODE_IDLE = 'border-[color:var(--line)] bg-[color:var(--card)]';
const NODE_BAD = 'border-[color:var(--bd)] bg-[#e11d48]';

const clean = (v, max = 200) => (typeof v === 'string'
  ? v.replace(/[\p{Cc}\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff<>]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, max)
  : '');

const safeText = (v, max = 200) => {
  if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  return clean(v, max);
};

const safeKey = (v) => {
  if (typeof v !== 'string' && typeof v !== 'number') return null;
  const s = String(v);
  return s && s.length <= 128 ? s : null;
};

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

const IMAGE_FIELDS = ['imageUrl', 'productImageUrl', 'productImage', 'image', 'thumbnailUrl', 'imagePath'];

const pickItemImage = (item) => {
  const nested = item?.product && typeof item.product === 'object' ? item.product : EMPTY_MAP;
  const arrays = [item?.imageUrls, nested.imageUrls].find(Array.isArray) || EMPTY_LIST;
  const candidates = [...IMAGE_FIELDS.map((k) => item?.[k]), ...IMAGE_FIELDS.map((k) => nested[k]), ...arrays.slice(0, 6)];
  for (const c of candidates) {
    const src = toSafeSrc(c);
    if (src) return src;
  }
  return null;
};

const fetchProductImages = (token) => async ({ signal }) => {
  const res = await api.get('/api/products', { headers: { Authorization: `Bearer ${token}` }, signal });
  const list = res.data?.content || res.data || EMPTY_LIST;
  const map = Object.create(null);
  if (!Array.isArray(list)) return map;
  let n = 0;
  for (const p of list) {
    if (n >= PRODUCTS_MAX) break;
    if (!p || p.id == null || !ID_RE.test(String(p.id)) || BLOCKED_KEYS.has(String(p.id))) continue;
    const src = toSafeSrc(p.imageUrl);
    if (src) { map[String(p.id)] = src; n += 1; }
  }
  return map;
};

const validToken = (v) => (typeof v === 'string' && TOKEN_RE.test(v) ? v : null);

const readLegacyToken = () => {
  try {
    const raw = typeof window !== 'undefined' ? window.localStorage.getItem(TOKEN_KEY) : null;
    return validToken(raw);
  } catch {
    return null;
  }
};

const normalizeAddress = (a) => {
  if (typeof a === 'string') return clean(a, 300) || null;
  if (!a || typeof a !== 'object' || Array.isArray(a)) return null;
  const street = clean(a.street, 160);
  const city = clean(a.city, 80);
  return street || city ? { street, city } : null;
};

const normalizeHistory = (h) => (Array.isArray(h)
  ? h.slice(0, 40).filter((x) => x && typeof x === 'object' && typeof x.status === 'string')
    .map((x) => ({ status: x.status.toUpperCase(), timestamp: typeof x.timestamp === 'string' || typeof x.timestamp === 'number' ? x.timestamp : null }))
  : EMPTY_LIST);

const normalizeOrder = (o) => {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const id = o.id != null && ID_RE.test(String(o.id)) ? String(o.id) : null;
  if (!id) return null;
  const status = typeof o.status === 'string' && STATUS_SET.has(o.status.toUpperCase()) ? o.status.toUpperCase() : '';
  const out = {};
  for (const [k, v] of Object.entries(o)) {
    if (BLOCKED_KEYS.has(k)) continue;
    if (typeof v === 'number' || typeof v === 'boolean' || v === null) out[k] = v;
    else if (typeof v === 'string') out[k] = clean(v, 300);
  }
  const rawItems = Array.isArray(o.orderItems) ? o.orderItems : Array.isArray(o.items) ? o.items : null;
  return {
    ...out,
    id,
    status,
    trackingNumber: safeText(o.trackingNumber, 64) || undefined,
    carrier: safeText(o.carrier, 60) || undefined,
    paymentMethod: safeText(o.paymentMethod ?? o.payment_method, 60) || undefined,
    shippingAddress: normalizeAddress(o.shippingAddress ?? o.address) || undefined,
    address: undefined,
    items: rawItems ? rawItems.slice(0, ITEMS_MAX) : undefined,
    orderItems: undefined,
    statusHistory: normalizeHistory(o.statusHistory),
  };
};

const hasMatchMedia = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function';
const prefersReduced = () => hasMatchMedia() && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const LENIS_KEY = '__trLenis';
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

const findNavBottom = (root) => {
  let bottom = 0;
  const nodes = document.querySelectorAll('header, nav, [role="banner"]');
  for (const el of nodes) {
    if (root && root.contains(el)) continue;
    if (window.getComputedStyle(el).position !== 'fixed') continue;
    const r = el.getBoundingClientRect();
    if (r.top <= 1 && r.height > 0 && r.height < window.innerHeight * 0.4) bottom = Math.max(bottom, Math.round(r.bottom));
  }
  return bottom;
};

const useNavOffset = (rootRef) => {
  const [offset, setOffset] = useState(0);
  useLayoutEffect(() => {
    let raf = 0;
    const run = () => {
      raf = 0;
      const next = findNavBottom(rootRef.current);
      setOffset((prev) => (prev === next ? prev : next));
    };
    const measure = () => { if (!raf) raf = window.requestAnimationFrame(run); };
    run();
    const late = window.setTimeout(measure, 300);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (ro) {
      document.querySelectorAll('header, nav, [role="banner"]').forEach((el) => {
        if (!rootRef.current?.contains(el)) ro.observe(el);
      });
    }
    window.addEventListener('resize', measure, { passive: true });
    return () => {
      clearTimeout(late);
      if (raf) window.cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [rootRef]);
  return offset;
};

const useEnter = (ref, from, to) => {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || prefersReduced()) return undefined;
    const tween = gsap.fromTo(el, from, { ...to, overwrite: 'auto', clearProps: CLEAR_PROPS });
    return () => { tween.kill(); };
  }, [ref, from, to]);
};

const useStagger = (key) => {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || prefersReduced()) return undefined;
    const items = Array.from(el.children).slice(0, DS.maxStagger);
    if (!items.length) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        items,
        { autoAlpha: 0, y: 14 },
        { autoAlpha: 1, y: 0, duration: DS.dur.slow, stagger: DS.stagger, ease: DS.ease, clearProps: CLEAR_PROPS, overwrite: 'auto' },
      );
    }, el);
    return () => ctx.revert();
  }, [key]);
  return ref;
};

const POP_FROM = { autoAlpha: 0, y: -6, scale: 0.98, transformOrigin: 'top center' };
const POP_TO = { autoAlpha: 1, y: 0, scale: 1, duration: DS.dur.base, ease: DS.ease };

const DATE_OPTS = { month: 'short', day: 'numeric', year: 'numeric' };
const DATETIME_OPTS = { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' };
const dtfCache = new Map();
const getDtf = (loc, kind, opts) => {
  const k = `${loc}|${kind}`;
  let f = dtfCache.get(k);
  if (!f) { f = new Intl.DateTimeFormat(loc, opts); dtfCache.set(k, f); }
  return f;
};
const fmtDate = (v, loc) => {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : getDtf(loc, 'date', DATE_OPTS).format(d);
};
const fmtDateTime = (v, loc) => {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : getDtf(loc, 'datetime', DATETIME_OPTS).format(d);
};
const fmtMoney = (v) => {
  if (v === undefined || v === null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? money(n) : null;
};
const round2 = (n) => Math.round(n * 100) / 100;
const addDays = (v, n) => {
  const d = v ? new Date(v) : new Date();
  if (Number.isNaN(d.getTime())) return new Date();
  d.setDate(d.getDate() + n);
  return d;
};
const shortId = (o) => String(o.id).slice(0, 8);
const orderTotal = (o) => fmtMoney(o.totalPrice ?? o.totalAmount ?? o.total ?? o.amount);

const getEta = (o, loc) => (o.status === 'DELIVERED'
  ? fmtDate(o.deliveredAt ?? o.updatedAt, loc)
  : fmtDate(o.estimatedDelivery, loc) ?? fmtDate(addDays(o.createdAt, 5), loc));

const stepTimestamp = (order, key, loc) => {
  const h = order?.statusHistory?.find((x) => x.status === key);
  if (h?.timestamp) return fmtDateTime(h.timestamp, loc);
  if (key === order?.status && key !== order?.statusHistory?.[0]?.status) return fmtDateTime(order?.updatedAt, loc);
  return null;
};

const stageTimestamp = (order, statuses, loc) => {
  for (let i = statuses.length - 1; i >= 0; i -= 1) {
    const v = stepTimestamp(order, statuses[i], loc);
    if (v) return v;
  }
  return null;
};

const buildMeta = (o, t, loc) => [
  { art: 'package', label: t('trackingId'), value: o.trackingNumber ?? String(o.id).slice(0, 12), ltr: true },
  { art: 'truck', label: t('carrier'), value: o.carrier ?? t('standardCourier') },
  { art: 'calendar', label: t('orderDate'), value: fmtDate(o.createdAt, loc) ?? '—' },
  { art: 'clock', label: t('lastUpdated'), value: fmtDateTime(o.updatedAt, loc) ?? '—' },
];

const buildDetails = (o, t, loc) => {
  const count = Array.isArray(o.items) ? o.items.length : null;
  const total = orderTotal(o);
  const payment = o.paymentMethod ? String(o.paymentMethod).replace('_', ' ') : null;
  const address = o.shippingAddress ?? null;
  const delivered = o.status === 'DELIVERED';
  const eta = getEta(o, loc);
  return [
    count !== null && { art: 'package', label: t('items'), value: `${count} ${count === 1 ? t('item') : t('items')}` },
    total && { art: 'card', label: t('orderTotal'), value: total, ltr: true },
    payment && { art: 'card', label: t('payment'), value: payment },
    address && { art: 'pin', label: t('deliveringTo'), value: typeof address === 'string' ? address : [address.street, address.city].filter(Boolean).join(', ') },
    o.status !== 'CANCELLED' && eta && { art: 'calendar', label: delivered ? t('deliveredOn') : t('estimatedDelivery'), value: eta },
  ].filter(Boolean);
};

const buildItems = (o, imageMap) => {
  const list = Array.isArray(o.items) ? o.items : EMPTY_LIST;
  const out = [];
  for (let i = 0; i < list.length && out.length < ITEMS_MAX; i += 1) {
    const it = list[i];
    if (!it || typeof it !== 'object') continue;
    const p = it.product && typeof it.product === 'object' ? it.product : EMPTY_MAP;
    const pid = safeKey(it.productId ?? p.id ?? null);
    const name = safeText(it.productName ?? it.name ?? p.name ?? '', 160);
    if (!name) continue;
    const qty = Math.min(9999, Math.max(1, Math.floor(Number(it.quantity)) || 1));
    const unit = Number(it.priceAtCheckout ?? it.price ?? it.unitPrice ?? p.price);
    const hasUnit = Number.isFinite(unit) && unit >= 0;
    const mapped = pid && !BLOCKED_KEYS.has(pid) ? imageMap[pid] : null;
    out.push({
      key: `${safeKey(it.id) ?? pid ?? 'i'}-${i}`,
      name,
      shop: safeText(it.shopName ?? p.shopName ?? '', 80),
      qty,
      unit: hasUnit ? fmtMoney(unit) : null,
      line: hasUnit ? fmtMoney(round2(unit * qty)) : null,
      img: pickItemImage(it) || (typeof mapped === 'string' ? mapped : null),
      href: pid && ID_RE.test(pid) ? `/device/${encodeURIComponent(pid)}` : null,
    });
  }
  return out;
};

const ILLO = {
  package: (
    <>
      <path d="M7 16 24 8l17 8-17 8Z" fill="var(--soft)" />
      <path d="M7 16v18l17 8V24Z" fill="var(--card)" />
      <path d="M41 16v18l-17 8V24Z" fill="#39ff88" />
      <path d="M15.5 12l17 8" />
    </>
  ),
  folder: (
    <>
      <path d="M5 13a3 3 0 0 1 3-3h10l4 5h18a3 3 0 0 1 3 3v18a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3Z" fill="#39ff88" />
      <path d="M5 21h38" />
    </>
  ),
  truck: (
    <>
      <path d="M4 12h24v22H4Z" fill="var(--card)" />
      <path d="M28 18h8l8 8v8H28Z" fill="#39ff88" />
      <path d="M9 20h14" />
      <circle cx="14" cy="36" r="4.5" fill="var(--soft)" />
      <circle cx="36" cy="36" r="4.5" fill="var(--soft)" />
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
  box: (
    <>
      <path d="M12 14l4-6h16l4 6Z" fill="var(--soft)" />
      <rect x="8" y="14" width="32" height="27" rx="4" fill="var(--card)" />
      <path d="M19 14h10v11H19Z" fill="#39ff88" />
    </>
  ),
  x: (
    <>
      <circle cx="24" cy="24" r="17" fill="#fb7185" />
      <path d="M17.5 17.5l13 13M30.5 17.5l-13 13" stroke="#fff" strokeWidth="3.2" />
    </>
  ),
  card: (
    <>
      <rect x="5" y="11" width="38" height="27" rx="5" fill="var(--card)" />
      <path d="M5 18h38v7H5Z" fill="#39ff88" />
      <path d="M11 32h10" />
    </>
  ),
  pin: (
    <>
      <path d="M24 43S9 30 9 19a15 15 0 0 1 30 0c0 11-15 24-15 24Z" fill="var(--card)" />
      <circle cx="24" cy="19" r="6" fill="#39ff88" />
    </>
  ),
  calendar: (
    <>
      <rect x="7" y="10" width="34" height="31" rx="5" fill="var(--card)" />
      <path d="M7 15a5 5 0 0 1 5-5h24a5 5 0 0 1 5 5v6H7Z" fill="#39ff88" />
      <path d="M16 6v7M32 6v7" />
      <circle cx="17" cy="31" r="1.8" fill="var(--txt)" />
      <circle cx="24" cy="31" r="1.8" fill="var(--txt)" />
      <circle cx="31" cy="31" r="1.8" fill="var(--txt)" />
    </>
  ),
  support: (
    <>
      <path d="M9 28v-4a15 15 0 0 1 30 0v4" />
      <rect x="6" y="26" width="9" height="14" rx="4" fill="#39ff88" />
      <rect x="33" y="26" width="9" height="14" rx="4" fill="#39ff88" />
      <path d="M37 40c0 3-4 4-9 4" />
    </>
  ),
  chat: (
    <>
      <path d="M8 12a4 4 0 0 1 4-4h24a4 4 0 0 1 4 4v18a4 4 0 0 1-4 4H22l-9 8v-8h-1a4 4 0 0 1-4-4Z" fill="var(--card)" />
      <circle cx="17" cy="21" r="2" fill="#39ff88" />
      <circle cx="24" cy="21" r="2" fill="#39ff88" />
      <circle cx="31" cy="21" r="2" fill="#39ff88" />
    </>
  ),
  shield: (
    <>
      <path d="M24 5l15 6v11c0 10-6 17-15 21C15 39 9 32 9 22V11Z" fill="var(--card)" />
      <path d="M24 5l15 6v11c0 10-6 17-15 21Z" fill="#39ff88" />
      <path d="M17 24l5 5 9-10" />
    </>
  ),
  lock: (
    <>
      <path d="M16 21v-6a8 8 0 0 1 16 0v6" />
      <rect x="9" y="21" width="30" height="21" rx="5" fill="#39ff88" />
      <circle cx="24" cy="31" r="3" fill="var(--txt)" />
    </>
  ),
};

const GLYPHS = {
  check: <path d="M5 12.5l4.5 4.5L19 7" />,
  right: <path d="M9 5l7 7-7 7" />,
  down: <path d="M5 9l7 7 7-7" />,
};

const Glyph = memo(({ name, className = 'h-4 w-4', strokeWidth = 2.5 }) => (
  <svg
    viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false" fill="none"
    stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round"
  >
    {GLYPHS[name]}
  </svg>
));

const Illo = memo(({ name, className = 'h-6 w-6' }) => (
  <svg
    viewBox="0 0 48 48" className={className} aria-hidden="true" focusable="false" fill="none"
    stroke="var(--txt)" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round"
  >
    <ellipse cx="24" cy="45" rx="13" ry="1.6" fill="var(--txt)" stroke="none" opacity=".1" />
    {ILLO[name] || ILLO.box}
  </svg>
));

const IconTile = memo(({ name, className = 'h-9 w-9' }) => (
  <span aria-hidden="true" className={`flex flex-shrink-0 items-center justify-center ${className}`}>
    <Illo name={name} className="h-full w-full" />
  </span>
));

const Sk = memo(({ className = '' }) => (
  <div
    aria-hidden="true"
    className={`rounded-xl bg-[color:var(--bone-a)] bg-[linear-gradient(100deg,var(--bone-a)_30%,var(--bone-b)_50%,var(--bone-a)_70%)] bg-[length:220%_100%] [animation:ctShimmer_1.1s_linear_infinite] motion-reduce:[animation:none] ${className}`}
  />
));

const SectionHead = ({ art, children, className = 'mb-5 sm:mb-6' }) => (
  <h2 className={`${HEAD} ${className} flex items-center gap-3 px-1 py-1 ${T.title}`}>
    <IconTile name={art} className="h-10 w-10" />
    <span className="min-w-0 flex-1 truncate">{children}</span>
  </h2>
);

const TrackMark = memo(() => (
  <svg viewBox="0 0 64 64" className="h-14 w-14 flex-none sm:h-16 sm:w-16" aria-hidden="true" focusable="false" fill="none">
    <ellipse cx="32" cy="58" rx="22" ry="3.5" fill="var(--txt)" opacity=".1" />
    <g stroke="var(--txt)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round">
      <path d="M6 20 H38 V44 H6 Z" fill="var(--card)" />
      <path d="M38 27 H49 L58 36 V44 H38 Z" fill="var(--soft)" />
      <path d="M8 32 H36" stroke="#39ff88" strokeWidth="5" strokeLinecap="butt" />
      <circle cx="19" cy="47" r="5" fill="var(--soft)" />
      <circle cx="47" cy="47" r="5" fill="var(--soft)" />
    </g>
    <circle cx="50" cy="12" r="9" fill="#39ff88" stroke="var(--txt)" strokeWidth="2.5" />
    <path d="M45.5 12.2 L48.8 15.4 L54.6 8.8" stroke="var(--ink)" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
));

const Sparkle = ({ x, y, s = 1, delay = 0, fill = '#39ff88' }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path
      className="ct-twinkle" style={{ animationDelay: `${delay}s` }}
      d="M0 -9 C1 -3 3 -1 9 0 C3 1 1 3 0 9 C-1 3 -3 1 -9 0 C-3 -1 -1 -3 0 -9 Z"
      fill={fill} stroke="var(--txt)" strokeWidth="1.6" strokeLinejoin="round"
    />
  </g>
);

const StateArt = memo(({ variant }) => (
  <svg viewBox="0 0 240 200" className="h-44 w-auto max-w-full sm:h-52" role="img" aria-hidden="true" focusable="false" fill="none">
    <circle cx="120" cy="96" r="80" fill="var(--soft)" />
    <circle className="ct-orbit" cx="120" cy="96" r="58" stroke="var(--acc)" strokeOpacity=".5" strokeWidth="2" strokeDasharray="4 7" />
    <ellipse cx="120" cy="178" rx="58" ry="7" fill="var(--txt)" opacity=".12" />
    <Sparkle x={44} y={62} />
    <Sparkle x={198} y={48} s={0.7} delay={0.8} fill="var(--card)" />
    <Sparkle x={204} y={134} s={0.9} delay={1.4} />
    <circle cx="38" cy="130" r="5" fill="var(--card)" stroke="var(--txt)" strokeWidth="2" />
    {variant === 'empty' && (
      <g className="ct-float" stroke="var(--txt)" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
        <path d="M72 88 L120 66 L168 88 V138 L120 160 L72 138 Z" fill="var(--card)" />
        <path d="M72 88 L120 110 L168 88" fill="var(--soft)" />
        <path d="M120 110 V160" />
        <path d="M96 77 L144 99" stroke="#39ff88" strokeWidth="8" strokeLinecap="butt" />
      </g>
    )}
    {variant === 'error' && (
      <g className="ct-float">
        <path d="M120 48 L176 146 H64 Z" fill="var(--card)" stroke="var(--txt)" strokeWidth="4" strokeLinejoin="round" />
        <path d="M120 68 L162 140 H78 Z" fill="#39ff88" opacity=".45" />
        <path d="M120 88 V114" stroke="var(--txt)" strokeWidth="7" strokeLinecap="round" />
        <circle cx="120" cy="128" r="4.5" fill="var(--txt)" />
        <path d="M48 100 a14 14 0 0 1 14 -14 M42 110 a24 24 0 0 1 20 -24" stroke="#fb7185" strokeWidth="3" strokeLinecap="round" opacity=".85" />
        <path d="M192 100 a14 14 0 0 0 -14 -14 M198 110 a24 24 0 0 0 -20 -24" stroke="#fb7185" strokeWidth="3" strokeLinecap="round" opacity=".85" />
      </g>
    )}
  </svg>
));

const ImageUnavailableArt = memo(() => (
  <svg viewBox="0 0 200 150" className="h-full w-full p-3" aria-hidden="true" focusable="false" fill="none">
    <rect x="46" y="26" width="108" height="86" rx="16" fill="var(--card)" stroke="var(--txt)" strokeWidth="3" />
    <circle cx="76" cy="52" r="9" fill="#fcd34d" stroke="var(--txt)" strokeWidth="2.5" />
    <path d="M47 98 L78 68 L98 88 L120 60 L153 98 Q153 112 137 112 H63 Q47 112 47 98 Z" fill="var(--soft)" stroke="var(--txt)" strokeWidth="3" strokeLinejoin="round" />
  </svg>
));

const ItemThumb = memo(({ src, name }) => {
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

  const onError = useCallback(() => { markImg(src, 'bad'); setFailed(true); }, [src]);
  const onLoad = useCallback(() => { markImg(src, 'ok'); setLoaded(true); }, [src]);
  const showImage = !!src && !failed;

  return (
    <div className="relative aspect-square w-full overflow-hidden bg-white [contain:layout_paint]">
      {showImage ? (
        <>
          {!loaded && <Sk className="absolute inset-0 !rounded-none" />}
          <img
            ref={imgRef} src={src} alt={name || ''} width={160} height={160}
            loading="lazy" decoding="async" fetchPriority="low" referrerPolicy="no-referrer" crossOrigin="anonymous" draggable={false}
            onLoad={onLoad} onError={onError}
            className={`absolute inset-0 h-full w-full bg-white object-contain p-1.5 transition-opacity duration-300 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none ${loaded ? 'opacity-100' : 'opacity-0'}`}
          />
        </>
      ) : (
        <div className="absolute inset-0 bg-[color:var(--soft)]">
          <ImageUnavailableArt />
        </div>
      )}
    </div>
  );
});

const PopList = ({ innerRef, children, ...rest }) => {
  const local = useRef(null);
  useEnter(local, POP_FROM, POP_TO);
  const setRef = useCallback((node) => {
    local.current = node;
    innerRef.current = node;
  }, [innerRef]);
  return <ul ref={setRef} {...rest}>{children}</ul>;
};

const SelectBox = memo(({ value, onChange, options, ariaLabel, placeholder = '', emptyText = '' }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [active, setActive] = useState(0);
  const rootRef = useRef(null);
  const btnRef = useRef(null);
  const listRef = useRef(null);
  const uid = useId();
  const listId = `${uid}-list`;
  const selectedIdx = options.findIndex((o) => o.value === value);
  const current = options[selectedIdx];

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
    const last = Math.max(0, options.length - 1);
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
    <div ref={rootRef} className={`relative ${isOpen ? 'z-[290]' : ''}`}>
      <button
        ref={btnRef} type="button" aria-label={ariaLabel} aria-haspopup="listbox" aria-expanded={isOpen} aria-controls={isOpen ? listId : undefined}
        aria-activedescendant={isOpen && options.length ? `${uid}-o${active}` : undefined}
        onClick={() => setIsOpen((o) => !o)} onKeyDown={onKeyDown}
        className={`${SELECT_FIELD} flex min-h-12 w-full cursor-pointer select-none items-center justify-between gap-2 ps-3 pe-3 text-start ${T.strong} transition-[background-color,border-color] duration-150 ease-out hover:!bg-[color:var(--mhov)] active:!bg-[color:var(--mhov)] motion-reduce:transition-none ${isOpen ? '!bg-[color:var(--mhov)]' : ''} ${FOCUS}`}
      >
        <span className="truncate">{current ? current.label : placeholder}</span>
        <Glyph name="down" className={`h-4 w-4 flex-shrink-0 transition-transform duration-150 motion-reduce:transition-none ${isOpen ? 'rotate-180' : ''}`} />
      </button>
      {isOpen && (
        <PopList
          innerRef={listRef} id={listId} role="listbox" aria-label={ariaLabel} tabIndex={-1} data-lenis-prevent=""
          className={`ct-sb absolute start-0 top-full z-[300] mt-2 max-h-64 min-w-full overflow-y-auto overscroll-contain p-1.5 ${CARD_MENU}`}
        >
          {options.length === 0 && (
            <li className={`px-4 py-6 text-center ${T.body} text-[color:var(--mut)]`}>{emptyText}</li>
          )}
          {options.map((o, i) => (
            <li
              key={o.value} id={`${uid}-o${i}`} role="option" aria-selected={o.value === value}
              onPointerEnter={() => setActive(i)} onClick={() => choose(i)}
              className={`flex min-h-11 cursor-pointer select-none items-center justify-between gap-3 rounded-lg border border-solid px-3 py-2 ${T.caption} transition-colors duration-100 ${
                o.value === value
                  ? 'border-[color:var(--bd)] bg-[#39ff88] font-extrabold text-[color:var(--ink)]'
                  : i === active
                    ? 'border-[color:var(--line)] bg-[color:var(--mhov)]'
                    : 'border-transparent'
              }`}
            >
              <span className="min-w-0 flex-1 truncate">{o.label}</span>
              {o.value === value && <Glyph name="check" className="h-3.5 w-3.5 flex-shrink-0" strokeWidth={3} />}
            </li>
          ))}
        </PopList>
      )}
    </div>
  );
});

const StatusPill = memo(({ status, text }) => {
  const art = STATUS_STEPS[STEP_INDEX[status]]?.art || 'box';
  const tone = status === 'DELIVERED'
    ? 'bg-[#39ff88] text-[#052e1e]'
    : status === 'CANCELLED'
      ? 'bg-[#e11d48] text-white'
      : 'bg-[color:var(--card)] text-[color:var(--txt)]';
  return (
    <span className={`inline-flex flex-shrink-0 items-center gap-1.5 rounded-full border border-solid border-[color:var(--bd)] py-1 pe-3 ps-1.5 ${T.micro} !font-bold ${tone}`}>
      <Illo name={art} className="h-5 w-5" />{text}
    </span>
  );
});

const TrackingTag = memo(({ value }) => (
  <p className={`inline-flex max-w-full items-center gap-2 ${T.caption}`}>
    <Illo name="truck" className="h-8 w-8 flex-shrink-0" />
    <span dir="ltr" className="min-w-0 truncate tabular-nums">{value}</span>
  </p>
));

const SummaryCard = memo(({ order, headline, stages, stageIdx, isCancelled, statusText, t }) => {
  const fillRef = useRef(null);
  const last = Math.max(1, stages.length - 1);
  const delivered = order.status === 'DELIVERED';
  const headArt = isCancelled ? 'x' : stages[stageIdx]?.art || 'box';

  useLayoutEffect(() => {
    const el = fillRef.current;
    if (!el) return undefined;
    const v = Math.max(0, stageIdx) / last;
    if (prefersReduced()) { gsap.set(el, { scaleX: v }); return undefined; }
    const tw = gsap.fromTo(el, { scaleX: 0 }, { scaleX: v, duration: 0.8, delay: 0.1, ease: DS.ease });
    return () => { tw.kill(); };
  }, [stageIdx, last, isCancelled]);

  return (
    <section aria-label={t('orderNumber')} className={`flex flex-col gap-6 p-3 sm:gap-7 sm:p-4 ${CARD}`}>
      <header className={`${HEAD} flex items-center justify-between gap-3 px-1 py-1`}>
        <div className="flex min-w-0 items-center gap-3">
          <IconTile name={headArt} className="h-12 w-12" />
          <div className="min-w-0">
            <p className={`${T.micro} text-[color:var(--mut)]`}>
              {t('orderNumber')} <span dir="ltr" className="tabular-nums">#{shortId(order)}</span>
            </p>
            <p className={`mt-0.5 line-clamp-2 ${T.title} ${isCancelled ? 'text-[color:var(--bad)]' : ''}`}>{headline}</p>
          </div>
        </div>
        <StatusPill status={order.status} text={statusText} />
      </header>

      <div className="flex flex-col gap-5 px-1 pb-1">
        {!isCancelled && order.trackingNumber && <div><TrackingTag value={order.trackingNumber} /></div>}

        {isCancelled ? (
          <p className={`flex items-start gap-3 ${PANEL} border-[color:var(--bad)] p-4 ${T.body} text-[color:var(--bad)]`}>
            <Illo name="x" className="h-6 w-6 flex-shrink-0" />{t('cancelledNote')}
          </p>
        ) : (
          <div className="relative" role="group" aria-label={t('overallProgress')}>
            <div aria-hidden="true" className="absolute inset-x-[12.5%] top-5 h-2.5 -translate-y-1/2 overflow-hidden rounded-full border border-solid border-[color:var(--line)] bg-[color:var(--soft)]">
              <div ref={fillRef} className="h-full w-full origin-left rounded-full bg-[#39ff88] will-change-transform rtl:origin-right" style={{ transform: 'scaleX(0)' }} />
            </div>
            <ol className="relative grid grid-cols-4">
              {stages.map((s, i) => {
                const done = i < stageIdx || (delivered && i === stageIdx);
                const now = i === stageIdx && !delivered;
                return (
                  <li key={s.key} aria-current={now ? 'step' : undefined} className="flex min-w-0 flex-col items-center text-center">
                    <span className={`h-10 w-10 ${NODE_BASE} ${done ? NODE_DONE : now ? NODE_NOW : NODE_IDLE} ${now ? 'ct-now' : ''}`}>
                      {done
                        ? <Glyph name="check" className="h-5 w-5" strokeWidth={3.5} />
                        : <Illo name={s.art} className={`h-6 w-6 ${now ? '' : 'opacity-50 grayscale'}`} />}
                    </span>
                    <span className={`mt-2 w-full truncate px-0.5 ${T.caption} ${now ? '!font-extrabold' : ''} ${done || now ? 'text-[color:var(--txt)]' : 'text-[color:var(--mut)]'}`}>{s.label}</span>
                    {(done || now) && s.ts && <span className={`hidden w-full truncate px-0.5 ${T.micro} text-[color:var(--mut)] sm:block`}>{s.ts}</span>}
                  </li>
                );
              })}
            </ol>
          </div>
        )}
      </div>
    </section>
  );
});

const StepRow = memo(({ step, done, current, cancelledStep, last, timestamp, t }) => {
  const circle = cancelledStep ? NODE_BAD : current ? NODE_NOW : done ? NODE_DONE : NODE_IDLE;
  const showCheck = done && !current && !cancelledStep;
  return (
    <li className={`relative flex gap-3.5 ${last ? '' : 'pb-5'}`} aria-current={current && !cancelledStep ? 'step' : undefined}>
      {!last && (
        <span aria-hidden="true" className={`absolute bottom-0 start-[17px] top-9 w-0.5 rounded-full ${done && !current ? 'bg-[#39ff88]' : 'bg-[color:var(--line)]'}`} />
      )}
      <span className={`relative z-10 h-9 w-9 flex-shrink-0 ${NODE_BASE} ${circle} ${current && !cancelledStep ? 'ct-now' : ''}`}>
        {showCheck
          ? <Glyph name="check" className="h-4 w-4" strokeWidth={3.5} />
          : <Illo name={step.art} className={`h-5 w-5 ${current || cancelledStep ? '' : 'opacity-50 grayscale'}`} />}
      </span>
      <div className="min-w-0 flex-1 pt-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <p className={`${T.strong} ${cancelledStep ? 'text-[color:var(--bad)]' : done || current ? '' : 'text-[color:var(--mut)]'}`}>{step.label}</p>
          {timestamp && (done || cancelledStep) && <span className={`${T.micro} text-[color:var(--mut)]`}>{timestamp}</span>}
        </div>
        <p className={`mt-0.5 ${T.caption} font-medium text-[color:var(--mut)]`}>{step.sub}</p>
        {current && !cancelledStep && (
          <p className={`mt-1.5 flex items-center gap-1 ${T.caption} !font-bold text-[color:var(--good)]`}>
            <Glyph name="right" className="h-3.5 w-3.5 rtl:rotate-180" />{t('currentStatus')}
          </p>
        )}
      </div>
    </li>
  );
});

const Timeline = memo(({ steps, timestamps, currentIdx, isCancelled, t }) => (
  <section aria-label={t('trackingDetails')} className={`p-3 sm:p-4 ${CARD}`}>
    <SectionHead art="truck">{t('trackingDetails')}</SectionHead>
    <ol className="px-1 pb-1">
      {steps.map((step, i) => {
        const idx = STEP_INDEX[step.key];
        return (
          <StepRow
            key={step.key} step={step} t={t}
            last={i === steps.length - 1}
            done={!isCancelled && idx <= currentIdx}
            current={idx === currentIdx}
            cancelledStep={isCancelled && step.key === 'CANCELLED'}
            timestamp={timestamps[i]}
          />
        );
      })}
    </ol>
  </section>
));

const TreeItem = memo(({ item, last, t }) => {
  const thumb = (
    <span className="block w-14 flex-shrink-0 overflow-hidden rounded-lg border border-solid border-[color:var(--line)] bg-white sm:w-16">
      <ItemThumb src={item.img} name={item.name} />
    </span>
  );
  return (
    <li className="relative ps-10">
      <span aria-hidden="true" className={`absolute start-5 top-0 w-0.5 bg-[color:var(--line)] ${last ? 'h-1/2' : 'h-full'}`} />
      <span aria-hidden="true" className="absolute start-5 top-1/2 h-0.5 w-5 -translate-y-1/2 bg-[color:var(--line)]" />
      <div className={`my-1.5 flex items-center gap-3 p-2 ${PANEL}`}>
        {item.href ? <Link to={item.href} tabIndex={-1} aria-hidden="true" className="flex-shrink-0">{thumb}</Link> : thumb}
        <div className="min-w-0 flex-1">
          <p className={`line-clamp-2 ${T.strong}`}>
            {item.href ? <Link to={item.href} className={TEXT_LINK}>{item.name}</Link> : item.name}
          </p>
          {item.shop && <p className={`truncate ${T.micro} text-[color:var(--mut)]`}>{item.shop}</p>}
          <p dir="ltr" className={`mt-0.5 ${T.caption} font-medium tabular-nums text-[color:var(--mut)] rtl:text-end`}>
            {item.qty}{item.unit ? ` × ${item.unit}` : ''}
          </p>
        </div>
        {item.line && (
          <p dir="ltr" className={`flex-shrink-0 ${T.strong} tabular-nums`} title={t('lineTotal')}>{item.line}</p>
        )}
      </div>
    </li>
  );
});

const OrderTree = memo(({ order, items, total, t }) => {
  const [open, setOpen] = useState(true);
  const uid = useId();
  const listId = `${uid}-items`;
  const listRef = useStagger(open ? order.id : 'closed');
  const count = useMemo(() => items.reduce((s, i) => s + i.qty, 0), [items]);
  const toggle = useCallback(() => setOpen((o) => !o), []);

  return (
    <section aria-label={t('shipmentItems')} className={`min-w-0 p-3 sm:p-4 ${CARD}`}>
      <button
        type="button" onClick={toggle} aria-expanded={open} aria-controls={listId} aria-label={`${t('toggleItems')}: ${t('shipmentItems')}`}
        className={`flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-xl px-1 py-1 text-start transition-colors duration-150 hover:bg-[color:var(--soft)] motion-reduce:transition-none ${FOCUS}`}
      >
        <IconTile name="folder" className="h-10 w-10" />
        <span className="min-w-0 flex-1">
          <span className={`block truncate ${T.title}`}>
            {t('shipmentItems')} <span dir="ltr" className="tabular-nums text-[color:var(--mut)]">#{shortId(order)}</span>
          </span>
          <span className={`mt-0.5 block truncate ${T.micro} text-[color:var(--mut)]`}>
            <span dir="ltr" className="tabular-nums">{count}</span> {count === 1 ? t('item') : t('items')}
            {total && <> · <span dir="ltr" className="tabular-nums">{total}</span></>}
          </span>
        </span>
        <Glyph name="down" className={`h-4 w-4 flex-shrink-0 transition-transform duration-150 motion-reduce:transition-none ${open ? '' : '-rotate-90 rtl:rotate-90'}`} />
      </button>

      {open && (
        items.length === 0 ? (
          <p className={`mt-4 px-3 py-4 sm:mt-5 ${T.body} text-[color:var(--mut)]`}>{t('noItems')}</p>
        ) : (
          <ul ref={listRef} id={listId} className="mt-4 sm:mt-5">
            {items.map((it, i) => <TreeItem key={it.key} item={it} last={i === items.length - 1} t={t} />)}
          </ul>
        )
      )}
    </section>
  );
});

const DetailCard = memo(({ title, art, rows }) => (rows.length ? (
  <section aria-label={title} className={`p-3 sm:p-4 ${CARD}`}>
    <SectionHead art={art}>{title}</SectionHead>
    <dl className="space-y-3 px-1 pb-1">
      {rows.map(({ art: rowArt, label, value, ltr }) => (
        <div key={label} className="flex items-start gap-3">
          <IconTile name={rowArt} className="h-9 w-9" />
          <div className="min-w-0 flex-1">
            <dt className={`${T.micro} text-[color:var(--mut)]`}>{label}</dt>
            <dd dir={ltr ? 'ltr' : undefined} className={`mt-0.5 ${T.strong} break-words ${ltr ? 'tabular-nums rtl:text-end' : ''}`}>{value}</dd>
          </div>
        </div>
      ))}
    </dl>
  </section>
) : null));

const HelpNote = memo(({ t }) => (
  <div className={`flex items-start gap-3 p-3 sm:p-4 ${CARD}`}>
    <IconTile name="shield" className="h-10 w-10" />
    <div className="min-w-0 flex-1">
      <p className={`${T.strong} text-[color:var(--txt)]`}>{t('trackingHelp')}</p>
      <p className={`mt-2 ${T.caption} font-medium leading-5 text-[color:var(--mut)]`}>{t('trackingHelpText')}</p>
    </div>
  </div>
));

export const CantFindCard = memo(({ t, darkMode = false }) => (
  <div dir="auto" className={`ct ${darkMode ? 'ct-dark' : ''} flex flex-col items-start gap-4 p-4 sm:flex-row sm:items-center ${CARD}`}>
    <IconTile name="support" className="h-14 w-14" />
    <div className="min-w-0 flex-1">
      <p className={T.title}>{t('cantFindTitle')}</p>
      <p className={`mt-2 ${T.body} text-[color:var(--mut)]`}>{t('cantFindText')}</p>
    </div>
    <div className="flex w-full flex-wrap gap-x-6 gap-y-1 sm:w-auto">
      <Link to="/support" className={`${ACTION_LINK} text-sm`}>
        <Illo name="support" className="h-6 w-6" />{t('support')}
      </Link>
      <Link to="/chat" className={`${ACTION_LINK} text-sm`}>
        <Illo name="chat" className="h-6 w-6" />{t('liveChat')}
      </Link>
    </div>
  </div>
));

const StateCard = ({ art, title, text, children, role }) => (
  <div role={role} className={`mx-auto flex max-w-xl flex-col items-center gap-3 px-4 py-10 text-center sm:py-12 ${CARD}`}>
    {art}
    <h2 className={T.h2}>{title}</h2>
    {text && <p className={`max-w-sm ${T.body} text-[color:var(--mut)]`}>{text}</p>}
    {children}
  </div>
);

const TrackSkeleton = memo(({ label }) => (
  <div role="status" aria-busy="true" className="space-y-6">
    <span className="sr-only">{label}</span>
    <div aria-hidden="true" className="grid items-start gap-4 sm:gap-6 lg:grid-cols-2">
      <div className={`space-y-5 p-3 sm:p-4 ${CARD}`}>
        <Sk className="h-10 w-2/3" />
        <Sk className="h-12 w-full" />
      </div>
      <div className={`space-y-5 p-3 sm:p-4 ${CARD}`}>
        <Sk className="h-10 w-2/3" />
        {SK_ITEMS.map((i) => <Sk key={i} className="h-16 w-full" />)}
      </div>
    </div>
    <div aria-hidden="true" className={`flex flex-col gap-6 p-3 sm:p-4 ${CARD}`}>
      <div className="flex items-center justify-between gap-3 px-1 py-1">
        <div className="flex items-center gap-3">
          <Sk className="h-12 w-12 !rounded-full" />
          <div className="space-y-1.5"><Sk className="h-3 w-24" /><Sk className="h-5 w-44" /></div>
        </div>
        <Sk className="h-7 w-24 !rounded-full" />
      </div>
      <div className="grid grid-cols-4 px-1 pb-1">
        {SK_STAGES.map((i) => (
          <div key={i} className="flex flex-col items-center gap-2">
            <Sk className="h-10 w-10 !rounded-full" />
            <Sk className="h-3 w-14" />
          </div>
        ))}
      </div>
    </div>
    <div aria-hidden="true" className={`grid items-start gap-6 ${ASIDE_GRID}`}>
      <div className="min-w-0 space-y-6">
        <div className={`space-y-5 p-3 sm:p-4 ${CARD}`}>
          <Sk className="h-10 w-2/3" />
          {SK_ROWS.map((i) => (
            <div key={i} className="flex items-center gap-4 px-1">
              <Sk className="h-9 w-9 flex-shrink-0 !rounded-full" />
              <div className="flex-1 space-y-2"><Sk className="h-4 w-1/2" /><Sk className="h-3 w-1/3" /></div>
            </div>
          ))}
        </div>
        <div className={`flex items-center gap-3 p-3 sm:p-4 ${CARD}`}>
          <Sk className="h-10 w-10 flex-shrink-0 !rounded-full" />
          <div className="flex-1 space-y-2"><Sk className="h-4 w-1/3" /><Sk className="h-3 w-2/3" /></div>
        </div>
      </div>
      <div className="space-y-6">
        {SK_ITEMS.map((i) => (
          <div key={i} className={`space-y-3 p-3 sm:p-4 ${CARD}`}>
            <Sk className="h-10 w-2/3" />
            <Sk className="h-10 w-full" />
            <Sk className="h-10 w-full" />
          </div>
        ))}
      </div>
    </div>
  </div>
));

const TrackContent = memo(({ darkMode }) => {
  const language = useAppLanguage();
  const dir = languageDirection(language);
  const t = useCallback((k) => tr(language, k), [language]);
  const loc = LOCALES[language] || 'en-GB';
  const storeToken = useAuthStore((s) => s.accessToken);
  const userId = useAuthStore((s) => s.userId);
  const [legacyToken] = useState(readLegacyToken);
  const token = validToken(storeToken) || legacyToken;
  const safeUserId = userId != null && ID_RE.test(String(userId)) ? String(userId) : 'me';
  const [selectedId, setSelectedId] = useState(null);
  const rootRef = useRef(null);
  const navOffset = useNavOffset(rootRef);
  useLenis();

  useEffect(() => {
    const prev = document.title;
    document.title = `${t('trackOrder')} | Tech-Restore`;
    return () => { document.title = prev; };
  }, [t]);

  const { data: orders = EMPTY_LIST, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ['track_orders', safeUserId],
    queryFn: async ({ signal }) => {
      const res = await api.get('/api/users/orders', { signal, headers: { Authorization: `Bearer ${token}` } });
      const list = res.data?.content || res.data || [];
      if (!Array.isArray(list)) return EMPTY_LIST;
      const out = [];
      const seen = new Set();
      for (const item of list) {
        if (out.length >= ORDERS_MAX) break;
        const o = normalizeOrder(item);
        if (o && !seen.has(o.id)) { seen.add(o.id); out.push(o); }
      }
      return out;
    },
    enabled: !!token,
    staleTime: 30 * 1000,
    gcTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: shouldRetry,
  });

  const order = useMemo(() => orders.find((o) => o.id === selectedId) || orders[0] || null, [orders, selectedId]);
  const isCancelled = order?.status === 'CANCELLED';
  const currentIdx = STEP_INDEX[order?.status] ?? -1;
  const stageIdx = useMemo(() => STAGES.findIndex((s) => s.statuses.includes(order?.status)), [order?.status]);

  const baseItems = useMemo(() => (order ? buildItems(order, EMPTY_MAP) : EMPTY_LIST), [order]);
  const needsImages = baseItems.some((i) => !i.img);

  const { data: imageMap = EMPTY_MAP } = useQuery({
    queryKey: ['productImages', safeUserId],
    queryFn: fetchProductImages(token),
    enabled: !!token && needsImages,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: false,
  });

  const items = useMemo(() => (order && needsImages && imageMap !== EMPTY_MAP ? buildItems(order, imageMap) : baseItems), [order, needsImages, imageMap, baseItems]);

  const statusLabel = useCallback((status) => {
    const s = STATUS_STEPS[STEP_INDEX[status]];
    return s ? t(s.labelKey) : status;
  }, [t]);

  const steps = useMemo(
    () => (order
      ? STATUS_STEPS
        .filter((s) => (isCancelled ? s.key !== 'DELIVERED' : s.key !== 'CANCELLED'))
        .map((s) => ({ ...s, label: t(s.labelKey), sub: t(s.subKey) }))
      : EMPTY_LIST),
    [order, isCancelled, t],
  );

  const stages = useMemo(
    () => (order ? STAGES.map((s) => ({ ...s, label: t(s.labelKey), ts: stageTimestamp(order, s.statuses, loc) })) : EMPTY_LIST),
    [order, t, loc],
  );

  const timestamps = useMemo(() => (order ? steps.map((s) => stepTimestamp(order, s.key, loc)) : EMPTY_LIST), [order, steps, loc]);
  const meta = useMemo(() => (order ? buildMeta(order, t, loc) : EMPTY_LIST), [order, t, loc]);
  const rows = useMemo(() => (order ? buildDetails(order, t, loc) : EMPTY_LIST), [order, t, loc]);
  const totalText = useMemo(() => (order ? orderTotal(order) : null), [order]);
  const orderOptions = useMemo(
    () => (orders.length > 1 ? orders.map((o) => ({ value: o.id, label: `${t('orderNumber')} #${shortId(o)} · ${statusLabel(o.status)}` })) : EMPTY_LIST),
    [orders, t, statusLabel],
  );

  const headline = useMemo(() => {
    if (!order) return '';
    if (isCancelled) return t('cancelled');
    const eta = getEta(order, loc);
    if (order.status === 'DELIVERED') return eta ? `${t('deliveredOn')} ${eta}` : t('delivered');
    return eta ? `${t('arrivingBy')} ${eta}` : statusLabel(order.status);
  }, [order, isCancelled, loc, t, statusLabel]);

  const subText = order ? t(STATUS_STEPS[STEP_INDEX[order.status]]?.subKey || 'orderReceived') : '';
  const bodyKind = !token ? 'login' : isLoading ? 'loading' : isError ? 'error' : !order ? 'empty' : `order-${order.id}`;
  const retry = useCallback(() => { refetch(); }, [refetch]);
  const onSelectOrder = useCallback((id) => {
    if (typeof id === 'string' && ID_RE.test(id)) setSelectedId(id);
  }, []);

  const shell = `ct ${darkMode ? 'ct-dark' : ''} min-h-screen [overflow-x:clip]`;
  const inner = 'mx-auto max-w-6xl px-4 pb-32 pt-0 sm:px-6 md:pb-16 lg:px-8';
  const headRef = useStagger('head');
  const bodyRef = useStagger(bodyKind);
  const hasSelect = orders.length > 1;

  let body;
  if (!token) {
    body = (
      <StateCard
        art={<Illo name="lock" className="h-24 w-24" />}
        title={t('loginRequired')} text={t('loginTrack')}
      >
        <Link to="/login" className={`${ACTION_LINK} mt-2 text-sm`}>{t('goToLogin')}</Link>
      </StateCard>
    );
  } else if (isLoading) {
    body = <TrackSkeleton label={t('loading')} />;
  } else if (isError) {
    body = (
      <StateCard role="alert" art={<StateArt variant="error" />} title={t('loadErrorTitle')} text={t('loadErrorText')}>
        <button
          type="button" onClick={retry} disabled={isFetching}
          className={`${ACTION_LINK} mt-2 cursor-pointer text-sm disabled:pointer-events-none disabled:opacity-50`}
        >
          {t('tryAgain')}
        </button>
      </StateCard>
    );
  } else if (!order) {
    body = (
      <StateCard art={<StateArt variant="empty" />} title={t('noOrders')} text={t('startShopping')}>
        <Link to="/devices" className={`${ACTION_LINK} mt-2 text-sm`}>{t('startShoppingButton')}</Link>
      </StateCard>
    );
  } else {
    body = (
      <>
        <div className={`relative z-30 grid items-start gap-4 sm:gap-6 ${hasSelect ? 'lg:grid-cols-2' : ''}`}>
          {hasSelect && (
            <section className={`relative z-10 min-w-0 p-3 sm:p-4 ${CARD}`}>
              <SectionHead art="package">{t('selectOrder')}</SectionHead>
              <div className="px-1 pb-1">
                <SelectBox ariaLabel={t('selectOrder')} value={order.id} onChange={onSelectOrder} options={orderOptions} />
              </div>
            </section>
          )}
          <OrderTree key={order.id} order={order} items={items} total={totalText} t={t} />
        </div>

        <SummaryCard
          order={order} headline={headline} stages={stages} stageIdx={stageIdx}
          isCancelled={isCancelled} statusText={statusLabel(order.status)} t={t}
        />

        <div className={`grid items-start gap-6 ${ASIDE_GRID}`}>
          <div className="min-w-0 space-y-6">
            <Timeline steps={steps} timestamps={timestamps} currentIdx={currentIdx} isCancelled={isCancelled} t={t} />
            <HelpNote t={t} />
          </div>

          <aside className="space-y-6 lg:sticky" style={{ top: navOffset + 16 }}>
            <DetailCard title={t('shipmentDetails')} art="box" rows={meta} />
            <DetailCard title={t('orderSummary')} art="card" rows={rows} />
          </aside>
        </div>
      </>
    );
  }

  return (
    <div ref={rootRef} dir={dir} lang={language} className={shell} aria-busy={isLoading}>
      <div className={inner} style={{ paddingTop: navOffset || undefined }}>
        <div ref={headRef} className="mb-6 pt-6 sm:mb-8">
          <header className="flex flex-col gap-5">
            <div className="min-w-0">
              <div className="flex min-w-0 items-center gap-3">
                <TrackMark />
                <h1 className={T.h1}>{t('trackOrder')}</h1>
              </div>
              {subText && !isLoading && !isError && token && (
                <p className={`mt-3 max-w-md ${T.body} text-[color:var(--pgmu)]`}>{subText}</p>
              )}
            </div>
          </header>
        </div>

        <main className="relative z-0 min-w-0">
          <div ref={bodyRef} className="space-y-6">{body}</div>
        </main>
      </div>
    </div>
  );
});

export { queryClient };
export default function Track(props) {
  return (
    <QueryClientProvider client={queryClient}>
      <TrackContent darkMode={!!props.darkMode} />
    </QueryClientProvider>
  );
}