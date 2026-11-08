import React, {
  useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef, useId, useDeferredValue, memo,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  FiBox, FiInfo, FiXCircle, FiSearch, FiX, FiCheck, FiTruck, FiFilter, FiChevronDown,
  FiChevronLeft, FiChevronRight, FiArrowLeft, FiRotateCcw, FiShoppingBag,
} from 'react-icons/fi';
import { gsap } from 'gsap';
import Lenis from 'lenis';
import api from '../common/api/api';
import queryClient from '../common/utils/queryClient';
import { authHeaders, useAuthGuard } from '../common/utils/auth';
import { useAppLanguage, languageDirection } from '../common/utils/useAppLanguage';
import { useResolvedImage, resolveImageSrc } from '../common/utils/productutils';
import enTranslations from '../locales/en/translation.json';
import arTranslations from '../locales/ar/translation.json';
import frTranslations from '../locales/fr/translation.json';
import { EXTRAS_CSS, Toaster, toast } from '../components/user/UiExtras';

const CSS = `
@font-face{font-family:'Poppins Fallback';src:local('Arial'),local('Helvetica');size-adjust:112.6%;ascent-override:93.4%;descent-override:35.2%;line-gap-override:7.4%}
html.lenis,html.lenis body{height:auto}
.lenis.lenis-smooth{scroll-behavior:auto!important}
.lenis.lenis-smooth [data-lenis-prevent]{overscroll-behavior:contain}
.lenis.lenis-stopped{overflow:clip}
.mo{--dx:1;--pg:#ffffff;--pgtx:#052e1e;--pgmu:rgba(5,46,30,.68);--card:#ffffff;--txt:#052e1e;--mut:rgba(5,46,30,.68);--line:#e5e7eb;--bd:#000000;--shd:#000000;--soft:#f3f4f6;--acc:#059669;--ring:#000000;--sale:#c2410c;--scrim:rgba(0,0,0,.7);background:var(--pg);color:var(--pgtx);color-scheme:light;font-family:'Poppins','Poppins Fallback',ui-sans-serif,system-ui,-apple-system,'Segoe UI','Cairo',sans-serif;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
.mo[dir=rtl]{--dx:-1}
.mo-dark{--pg:#141414;--pgtx:#ffffff;--pgmu:rgba(255,255,255,.66);--card:#1c1c1e;--txt:#ffffff;--mut:rgba(255,255,255,.66);--line:rgba(255,255,255,.16);--bd:rgba(255,255,255,.42);--shd:#0b4a35;--soft:#2a2a2e;--acc:#39ff88;--ring:#39ff88;--sale:#fdba74;color-scheme:dark}
.mo[lang=ar]{font-family:'Cairo','Poppins',ui-sans-serif,system-ui,sans-serif}
.mo[lang=ar] *{letter-spacing:0!important}
.mo button,.mo input{font-family:inherit}
.mo-row{content-visibility:auto;contain-intrinsic-size:auto 420px}
.mo-flip{display:inline-block}
[dir=rtl] .mo-flip{transform:scaleX(-1)}
.mo-solid{background-color:var(--card,#fff);color:var(--txt,#052e1e)}
.mo-scrim{background-color:rgba(0,0,0,.72)}
.mo-sb{scrollbar-width:thin;scrollbar-color:var(--acc) var(--soft)}
@keyframes moFade{from{opacity:0}to{opacity:1}}
@keyframes moPop{from{opacity:0;transform:translateY(-4px) scale(.98)}to{opacity:1;transform:none}}
@keyframes moZoom{from{opacity:0;transform:translate3d(0,12px,0) scale(.97)}to{opacity:1;transform:none}}
@keyframes moFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
@keyframes moTwinkle{0%,100%{opacity:1}50%{opacity:.3}}
.mo-fade{animation:moFade .14s ease-out both}
.mo-pop{animation:moPop .12s ease-out both;transform-origin:top}
.mo-zoom{animation:moZoom .2s cubic-bezier(.2,.8,.2,1) both}
.mo-float{animation:moFloat 3.2s ease-in-out infinite}
.mo-float-2{animation:moFloat 4s ease-in-out .6s infinite}
.mo-twinkle{animation:moTwinkle 2s ease-in-out infinite}
@media (prefers-reduced-motion:reduce){.mo-fade,.mo-pop,.mo-zoom,.mo-float,.mo-float-2,.mo-twinkle{animation:none}}
`;

let stylesInjected = false;
const injectStylesOnce = () => {
  if (stylesInjected || typeof document === 'undefined') return;
  if (!document.getElementById('poppins-orders-font')) {
    const font = document.createElement('link');
    font.id = 'poppins-orders-font';
    font.rel = 'stylesheet';
    font.href = 'https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap';
    font.crossOrigin = 'anonymous';
    font.referrerPolicy = 'no-referrer';
    document.head.appendChild(font);
  }
  if (!document.querySelector('style[data-myorders-styles]')) {
    const tag = document.createElement('style');
    tag.setAttribute('data-myorders-styles', 'true');
    tag.textContent = `${EXTRAS_CSS}${CSS}`;
    document.head.appendChild(tag);
  }
  stylesInjected = true;
};
injectStylesOnce();

const FOCUS = 'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ring)]';
const SH = (n) => `[box-shadow:calc(var(--dx)*${n}px)_${n}px_0_0_var(--shd)]`;
const BTN = `inline-flex cursor-pointer select-none items-center justify-center gap-2 rounded-xl font-bold transition-[transform,background-color,border-color,box-shadow,opacity] duration-150 motion-reduce:transition-none active:translate-y-0.5 active:[box-shadow:none] disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS}`;
const BTN_ACCENT = `${BTN} border-[3px] border-black bg-[#39ff88] text-emerald-950 ${SH(3)} hover:bg-[#7dffb0]`;
const BTN_PLAIN = `${BTN} border-2 border-[color:var(--bd)] bg-[color:var(--card)] text-[color:var(--txt)] ${SH(2)} hover:bg-[color:var(--soft)]`;
const BTN_DANGER = `${BTN} border-[3px] border-black bg-rose-400 text-black ${SH(3)} hover:bg-rose-300`;
const CARD = `mo-solid rounded-2xl border-[3px] border-solid border-[color:var(--bd)] bg-[color:var(--card)] text-[color:var(--txt)] ${SH(4)}`;
const CARD_INNER = `mo-solid rounded-2xl border-[3px] border-dotted border-[color:var(--bd)] bg-[color:var(--card)] text-[color:var(--txt)] ${SH(4)}`;
const HEAD = 'rounded-xl border-2 border-dotted border-[color:var(--bd)] bg-transparent text-[color:var(--txt)]';
const TILE = 'flex flex-shrink-0 items-center justify-center rounded-lg border-2 border-[color:var(--bd)] bg-[color:var(--card)] text-[color:var(--acc)]';
const FIELD = `rounded-xl border-2 border-dotted border-[color:var(--bd)] bg-[color:var(--card)] text-[color:var(--txt)] ${SH(2)}`;

const shouldRetry = (n, err) => n < 2 && ![400, 401, 403, 404].includes(err?.response?.status);

const POLL_MS = 20_000;
const PER_PAGE = 6;
const PREVIEW_ITEMS = 2;
const PRIORITY_ROWS = 2;
const SEARCH_MAX = 60;
const MAX_ORDERS = 1000;
const MAX_ITEMS = 200;
const MAX_PRODUCTS = 1000;
const ID_RE = /^[\w-]{1,64}$/;
const CTRL_RE = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff<>]/g;
const ACCOUNT_TR = { en: enTranslations.account, ar: arTranslations.account, fr: frTranslations.account };
const tr = (lang, key, fallback) => ACCOUNT_TR[lang]?.[key] || ACCOUNT_TR.en?.[key] || fallback || key;

const ORDER_STEPS = ['PENDING', 'CONFIRMED', 'PROCESSING', 'FINISHPROCESSING', 'SHIPPED', 'DELIVERED'];
const ORDER_STATUSES = [...ORDER_STEPS, 'CANCELLED'];
const FINAL = new Set(['DELIVERED', 'CANCELLED']);
const TONES = { DELIVERED: 'bg-[#39ff88]', CANCELLED: 'bg-rose-500' };
const PERIODS = [['all', 'All time', 0], ['3m', 'Last 3 months', 3], ['6m', 'Last 6 months', 6], ['12m', 'Last 12 months', 12]];
const SORTS = [['newest', 'Newest first'], ['oldest', 'Oldest first'], ['price_desc', 'Highest price'], ['price_asc', 'Lowest price']];
const PERIOD_OPTIONS = PERIODS.map(([value, label]) => ({ value, label }));
const SORT_OPTIONS = SORTS.map(([value, label]) => ({ value, label }));
const PERIOD_MONTHS = Object.fromEntries(PERIODS.map(([v, , m]) => [v, m]));
const MONTH_MS = 30.44 * 24 * 3600 * 1000;
const SK_ROWS = [0, 1, 2, 3];
const QUERY_OPTS = { refetchOnWindowFocus: false };

const SORTERS = {
  newest: (a, b) => b._ts - a._ts,
  oldest: (a, b) => a._ts - b._ts,
  price_desc: (a, b) => b._price - a._price,
  price_asc: (a, b) => a._price - b._price,
};

const EMPTY_MAP = Object.freeze({});
const EMPTY_LIST = Object.freeze([]);
const UNSAFE_SCHEME = /^\s*(javascript|data|blob|vbscript|file):/i;

const sanitizeText = (v, max = 200) => String(v ?? '').normalize('NFKC').replace(CTRL_RE, '').replace(/\s+/g, ' ').trim().slice(0, max);

const imageValue = (i) => {
  if (typeof i === 'string') return i;
  if (!i || typeof i !== 'object') return '';
  const v = i.url || i.imageUrl || i.path || i.src || i.location || i.fileName || i.name || '';
  return typeof v === 'string' ? v : '';
};

const cleanImage = (v) => {
  let s = imageValue(v);
  if (typeof s !== 'string') return '';
  s = s.trim().replace(/^["']+|["']+$/g, '');
  if (!s || s.length > 2048 || /[\u0000-\u001f\u007f<>`]/.test(s)) return '';
  if (/^https?%3A/i.test(s)) {
    try { s = decodeURIComponent(s); } catch { return ''; }
  }
  s = s.replace(/(https?:)\/+(?=[^/])/i, '$1//');
  const at = s.search(/https?:\/\//i);
  if (at > 0) s = s.slice(at);
  else if (s.startsWith('//')) s = `https:${s}`;
  return UNSAFE_SCHEME.test(s) ? '' : s;
};

const safeImgSrc = (value) => {
  if (typeof value !== 'string') return '';
  const s = value.trim();
  if (!s || s.startsWith('//') || s.length > 4096) return '';
  if (s.startsWith('blob:')) return s;
  if (/^data:image\/(png|jpe?g|webp);base64,/i.test(s)) return s;
  if (typeof window === 'undefined') return '';
  try {
    const u = new URL(s, window.location.origin);
    if (u.username || u.password) return '';
    if (u.protocol === 'https:') return s;
    if (u.protocol !== 'http:') return '';
    const local = u.hostname === 'localhost' || u.hostname === '127.0.0.1' || u.hostname === '[::1]';
    if (window.location.protocol === 'https:' && !local) return u.href.replace(/^http:/, 'https:');
    return s;
  } catch {
    return '';
  }
};

const COVER_KEYS = [
  'imageUrl', 'imagePath', 'image', 'imageName', 'imageFileName', 'image_url', 'imageURL',
  'mainImage', 'primaryImage', 'coverImage', 'cover', 'thumbnail', 'thumbnailUrl', 'thumb', 'photo', 'picture', 'img',
  'productImageUrl', 'productImage',
];
const LIST_KEYS = ['images', 'imageUrls', 'gallery', 'photos', 'pictures', 'imagePaths'];

const firstFromList = (list) => {
  if (!Array.isArray(list)) return '';
  const max = Math.min(list.length, 6);
  for (let i = 0; i < max; i += 1) {
    const v = cleanImage(list[i]);
    if (v) return v;
  }
  return '';
};

const pickCover = (p) => {
  if (!p || typeof p !== 'object') return '';
  for (const k of COVER_KEYS) {
    const v = cleanImage(p[k]);
    if (v) return v;
  }
  for (const k of LIST_KEYS) {
    const v = firstFromList(p[k]);
    if (v) return v;
  }
  return '';
};

const pickItemImage = (item) => pickCover(item) || pickCover(item?.product) || '';

const productIdOf = (item) => {
  const id = item?.productId ?? item?.product?.id;
  return id == null ? '' : String(id);
};

const enrichOrder = (order, imageMap) => {
  const items = Array.isArray(order.orderItems) ? order.orderItems : EMPTY_LIST;
  const orderItems = [];
  for (const it of items) {
    if (orderItems.length >= MAX_ITEMS) break;
    if (!it || typeof it !== 'object') continue;
    orderItems.push({
      ...it,
      productName: sanitizeText(it.productName, 160),
      shopName: sanitizeText(it.shopName, 80),
      quantity: Math.min(9999, Math.max(0, Math.trunc(Number(it.quantity)) || 0)),
      priceAtCheckout: Math.max(0, Number(it.priceAtCheckout) || 0),
      _img: pickItemImage(it) || imageMap[productIdOf(it)] || '',
    });
  }
  const status = ORDER_STATUSES.includes(order.status) ? order.status : 'PENDING';
  return {
    ...order,
    id: String(order.id),
    status,
    paymentMethod: sanitizeText(order.paymentMethod, 30),
    orderItems,
    _ts: Date.parse(order.createdAt) || 0,
    _price: Math.max(0, Number(order.totalPrice) || 0),
    _q: `${order.id} ${orderItems.map((i) => i.productName).join(' ')}`.toLowerCase(),
  };
};

const useEnrichedOrders = (orders, imageMap) => {
  const cache = useRef({ map: imageMap, wm: new WeakMap() });
  return useMemo(() => {
    if (cache.current.map !== imageMap) cache.current = { map: imageMap, wm: new WeakMap() };
    const { wm } = cache.current;
    return orders.map((o) => {
      let e = wm.get(o);
      if (!e) { e = enrichOrder(o, imageMap); wm.set(o, e); }
      return e;
    });
  }, [orders, imageMap]);
};

const unwrap = (res) => {
  const d = res.data?.content ?? res.data ?? [];
  if (!Array.isArray(d)) return EMPTY_LIST;
  const out = [];
  for (const o of d) {
    if (out.length >= MAX_ORDERS) break;
    if (o && typeof o === 'object' && o.id != null && ID_RE.test(String(o.id))) out.push(o);
  }
  return out;
};

const friendlyError = (err, fallback) => {
  const status = err?.response?.status;
  const raw = String(err?.response?.data?.message || '');
  if (/order not found/i.test(raw) || status === 404) return 'We could not find this order. Please refresh and try again.';
  if (status === 401) return 'Your session has expired. Please log in again.';
  if (status === 403) return 'You are not allowed to perform this action.';
  return fallback;
};

const fmtShortIntl = new Intl.DateTimeFormat('en-EG', { month: 'short', day: 'numeric', year: 'numeric' });
const fmtFullIntl = new Intl.DateTimeFormat('en-EG', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'Africa/Cairo' });
const formatWith = (fmt) => (v) => {
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? '—' : fmt.format(d);
};
const fmtShort = formatWith(fmtShortIntl);
const fmtFull = formatWith(fmtFullIntl);
const round2 = (n) => Math.round(n * 100) / 100;
const hasValue = (v) => v != null && !(typeof v === 'string' && v.trim() === '') && v !== 0;
const humanize = (s) => String(s || '').toLowerCase().replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
const progressOf = (status) => {
  if (status === 'CANCELLED') return -1;
  const i = ORDER_STEPS.indexOf(status);
  return i < 0 ? 0 : Math.round((i / (ORDER_STEPS.length - 1)) * 100);
};

const prefersReduced = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let lenisInstance = null;

const useLenis = () => {
  useEffect(() => {
    if (prefersReduced()) return undefined;
    const lenis = new Lenis({
      duration: 1.1,
      easing: (x) => Math.min(1, 1.001 - 2 ** (-10 * x)),
      smoothWheel: true,
      wheelMultiplier: 1,
      touchMultiplier: 1.4,
    });
    lenisInstance = lenis;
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

const useLenisLock = (locked) => {
  useEffect(() => {
    if (!lenisInstance) return undefined;
    if (locked) lenisInstance.stop();
    else lenisInstance.start();
    return () => { lenisInstance?.start(); };
  }, [locked]);
};

const scrollToTopSmooth = () => {
  if (lenisInstance) {
    lenisInstance.scrollTo(0, { duration: 1.1 });
    return;
  }
  window.scrollTo({ top: 0, behavior: prefersReduced() ? 'auto' : 'smooth' });
};

const useStagger = (key) => {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || prefersReduced()) return undefined;
    const items = Array.from(el.children);
    if (!items.length) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        items,
        { autoAlpha: 0, y: 24 },
        { autoAlpha: 1, y: 0, duration: 0.55, stagger: 0.07, ease: 'power3.out', clearProps: 'opacity,visibility,transform' },
      );
    }, el);
    return () => ctx.revert();
  }, [key]);
  return ref;
};

const IconTile = memo(({ Icon, className = 'h-9 w-9', iconClassName = 'h-4 w-4' }) => (
  <span aria-hidden="true" className={`${TILE} ${className}`}>
    <Icon className={iconClassName} />
  </span>
));

const Sk = ({ className = '' }) => (
  <div aria-hidden="true" className={`animate-pulse rounded-xl bg-[color:var(--soft)] motion-reduce:animate-none ${className}`} />
);

const Btn = ({ tone, className = '', children, ...rest }) => (
  <button type="button" className={`${tone === 'danger' ? BTN_DANGER : tone === 'soft' ? BTN_PLAIN : BTN_ACCENT} ${className}`} {...rest}>{children}</button>
);

const StatusLabel = memo(({ status, t }) => (
  <span className="inline-flex flex-shrink-0 items-center gap-1.5 rounded-full border-2 border-dotted border-[color:var(--bd)] bg-[color:var(--card)] px-2.5 py-1 text-[11px] font-bold text-[color:var(--txt)]">
    <span aria-hidden="true" className={`h-2 w-2 rounded-full ring-1 ring-black/40 ${TONES[status] || 'bg-amber-400'}`} />
    {t(`status_${status}`, humanize(status))}
  </span>
));

const ProgressBar = memo(({ progress, label }) => {
  const bad = progress < 0;
  const pct = bad ? 100 : progress;
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px] font-semibold">
        <span className="truncate">{label}</span>
        {!bad && <span dir="ltr" className="tabular-nums text-[color:var(--mut)]">{pct}%</span>}
      </div>
      <div className="h-3 overflow-hidden rounded-full border-2 border-dotted border-[color:var(--bd)] bg-[color:var(--soft)]">
        <div
          className={`h-full w-full origin-left rounded-full transition-transform duration-500 ease-out rtl:origin-right motion-reduce:transition-none ${bad ? 'bg-rose-500' : 'bg-[#39ff88]'}`}
          style={{ transform: `scaleX(${pct / 100})` }}
        />
      </div>
    </div>
  );
});

const Sparkle = ({ x, y, s = 1, delay = 0, fill = '#39ff88' }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path
      className="mo-twinkle" style={{ animationDelay: `${delay}s` }}
      d="M0 -9 C1 -3 3 -1 9 0 C3 1 1 3 0 9 C-1 3 -3 1 -9 0 C-3 -1 -1 -3 0 -9 Z"
      fill={fill} stroke="var(--txt)" strokeWidth="1.6" strokeLinejoin="round"
    />
  </g>
);

const ArtFrame = ({ children }) => (
  <svg viewBox="0 0 240 200" className="h-44 w-auto max-w-full sm:h-52" role="img" aria-hidden="true" focusable="false" fill="none">
    <circle cx="120" cy="96" r="80" fill="var(--soft)" />
    <circle cx="120" cy="96" r="58" stroke="var(--acc)" strokeOpacity=".5" strokeWidth="2" strokeDasharray="4 7" />
    <ellipse cx="120" cy="178" rx="58" ry="7" fill="var(--txt)" opacity=".12" />
    <Sparkle x={44} y={62} />
    <Sparkle x={198} y={48} s={0.7} delay={0.8} fill="var(--card)" />
    <Sparkle x={204} y={134} s={0.9} delay={1.4} />
    <circle cx="38" cy="130" r="5" fill="var(--card)" stroke="var(--txt)" strokeWidth="2" />
    {children}
  </svg>
);

const StateArt = memo(({ variant }) => (
  <ArtFrame>
    {variant === 'empty' && (
      <>
        <g className="mo-float">
          <g transform="rotate(-8 120 44)">
            <rect x="96" y="22" width="48" height="44" rx="8" stroke="var(--txt)" strokeWidth="3" strokeDasharray="5 5" opacity=".6" />
            <path d="M106 38 H134 M106 48 H124" stroke="var(--txt)" strokeWidth="3" strokeLinecap="round" opacity=".6" />
          </g>
        </g>
        <g className="mo-float-2" stroke="var(--txt)" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
          <path d="M64 100 L120 80 L176 100 L120 120 Z" fill="var(--soft)" />
          <path d="M64 100 L120 120 V174 L64 154 Z" fill="var(--card)" />
          <path d="M120 120 L176 100 V154 L120 174 Z" fill="var(--soft)" />
          <path d="M92 90 L148 110" stroke="#39ff88" strokeWidth="9" strokeLinecap="butt" />
        </g>
      </>
    )}
    {variant === 'search' && (
      <g className="mo-float">
        <g transform="rotate(-9 82 84)">
          <rect x="56" y="50" width="48" height="64" rx="9" fill="var(--card)" stroke="var(--txt)" strokeWidth="3" />
          <rect x="63" y="57" width="34" height="26" rx="5" fill="var(--soft)" />
          <path d="M63 92 H92 M63 101 H80" stroke="var(--txt)" strokeOpacity=".35" strokeWidth="3" strokeLinecap="round" />
        </g>
        <g transform="rotate(9 158 84)">
          <rect x="136" y="50" width="48" height="64" rx="9" fill="var(--card)" stroke="var(--txt)" strokeWidth="3" />
          <rect x="143" y="57" width="34" height="26" rx="5" fill="var(--soft)" />
          <path d="M143 92 H172 M143 101 H160" stroke="var(--txt)" strokeOpacity=".35" strokeWidth="3" strokeLinecap="round" />
        </g>
        <path d="M137 120 L162 146" stroke="var(--txt)" strokeWidth="14" strokeLinecap="round" />
        <path d="M137 120 L162 146" stroke="#39ff88" strokeWidth="6" strokeLinecap="round" />
        <circle cx="112" cy="96" r="32" fill="var(--card)" stroke="var(--txt)" strokeWidth="4" />
        <circle cx="112" cy="96" r="25" fill="var(--soft)" opacity=".7" />
        <path d="M101 85 L123 107 M123 85 L101 107" stroke="#fb7185" strokeWidth="5" strokeLinecap="round" />
      </g>
    )}
    {variant === 'error' && (
      <g className="mo-float">
        <path d="M120 48 L176 146 H64 Z" fill="var(--card)" stroke="var(--txt)" strokeWidth="4" strokeLinejoin="round" />
        <path d="M120 68 L162 140 H78 Z" fill="#39ff88" opacity=".45" />
        <path d="M120 88 V114" stroke="var(--txt)" strokeWidth="7" strokeLinecap="round" />
        <circle cx="120" cy="128" r="4.5" fill="var(--txt)" />
        <path d="M48 100 a14 14 0 0 1 14 -14 M42 110 a24 24 0 0 1 20 -24" stroke="#fb7185" strokeWidth="3" strokeLinecap="round" opacity=".85" />
        <path d="M192 100 a14 14 0 0 0 -14 -14 M198 110 a24 24 0 0 0 -20 -24" stroke="#fb7185" strokeWidth="3" strokeLinecap="round" opacity=".85" />
      </g>
    )}
  </ArtFrame>
));

const ImageUnavailableArt = memo(({ name }) => (
  <svg viewBox="0 0 200 150" className="h-full w-full p-3" role="img" aria-label={name || ''} focusable="false" fill="none">
    <rect x="46" y="26" width="108" height="86" rx="16" stroke="var(--mut)" strokeOpacity=".5" strokeWidth="2" strokeDasharray="4 6" transform="translate(7 7)" />
    <rect x="46" y="26" width="108" height="86" rx="16" fill="var(--card)" stroke="var(--txt)" strokeWidth="3" />
    <circle cx="76" cy="52" r="9" fill="#fcd34d" stroke="var(--txt)" strokeWidth="2.5" />
    <path d="M47 98 L78 68 L98 88 L120 60 L153 98 Q153 112 137 112 H63 Q47 112 47 98 Z" fill="var(--soft)" stroke="var(--txt)" strokeWidth="3" strokeLinejoin="round" />
    <path d="M110 70 L120 60 L130 72" stroke="var(--mut)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" opacity=".6" />
    <circle cx="150" cy="106" r="17" fill="var(--card)" stroke="var(--txt)" strokeWidth="3" />
    <path d="M150 98 V107" stroke="var(--txt)" strokeWidth="3.5" strokeLinecap="round" />
    <circle cx="150" cy="113" r="2.2" fill="var(--txt)" />
    <path d="M30 44 V56 M24 50 H36" stroke="var(--acc)" strokeWidth="3" strokeLinecap="round" />
    <path d="M172 34 V42 M168 38 H176" stroke="var(--acc)" strokeWidth="2.5" strokeLinecap="round" />
    <circle cx="36" cy="108" r="3.5" stroke="var(--mut)" strokeWidth="2" />
  </svg>
));

const ItemThumb = memo(({ raw, name, priority = false, ratio = 'aspect-square' }) => {
  const { src: hookSrc, failed, onError: hookError } = useResolvedImage(raw);
  const direct = useMemo(() => {
    if (!raw || typeof raw !== 'string') return '';
    const path = /^(https?:)?\/\//i.test(raw) || raw.startsWith('/') || raw.startsWith('blob:') ? raw : `/${raw}`;
    try { return String(resolveImageSrc(path) || path); } catch { return ''; }
  }, [raw]);
  const usingDirect = !hookSrc;
  const src = useMemo(() => safeImgSrc(hookSrc || direct), [hookSrc, direct]);
  const [directBad, setDirectBad] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const imgRef = useRef(null);

  useEffect(() => { setDirectBad(false); }, [raw]);
  useEffect(() => { setLoaded(false); }, [src]);

  useEffect(() => {
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) setLoaded(true);
  }, [src]);

  const onLoad = useCallback(() => setLoaded(true), []);
  const onError = useCallback((e) => {
    if (usingDirect) setDirectBad(true);
    else hookError?.(e);
  }, [usingDirect, hookError]);
  const showArt = !src || (usingDirect ? directBad : failed);

  return (
    <div className={`relative w-full overflow-hidden bg-white [contain:layout_paint] ${ratio}`}>
      {showArt ? (
        <div className="absolute inset-0 bg-[color:var(--soft)]">
          <ImageUnavailableArt name={name} />
        </div>
      ) : (
        <>
          {!loaded && <div aria-hidden="true" className="absolute inset-0 animate-pulse bg-black/5 motion-reduce:animate-none" />}
          <img
            key={src} ref={imgRef} src={src} alt={name || ''} width={480} height={384}
            loading={priority ? 'eager' : 'lazy'} decoding="async" fetchPriority={priority ? 'high' : 'low'}
            referrerPolicy="no-referrer" draggable={false} onLoad={onLoad} onError={onError}
            className={`absolute inset-0 h-full w-full bg-white object-contain p-1.5 transition-opacity duration-300 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none ${loaded ? 'opacity-100' : 'opacity-0'}`}
          />
        </>
      )}
    </div>
  );
});

const ItemThumbButton = memo(({ item, onPreview, priority = false, className = '' }) => {
  const open = useCallback(() => onPreview(item), [onPreview, item]);
  return (
    <button
      type="button" onClick={open} aria-label={`Preview image: ${item.productName || ''}`}
      className={`relative flex-shrink-0 cursor-zoom-in overflow-hidden rounded-xl border-2 border-dotted border-[color:var(--bd)] bg-white ${FOCUS} ${className}`}
    >
      <ItemThumb raw={item._img} name={item.productName} priority={priority} />
    </button>
  );
});

const ModalFrame = ({ onClose, size = 'sm:max-w-lg', label, role = 'dialog', children }) => {
  const panelRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const prevFocus = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    const onKey = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); onCloseRef.current?.(); return; }
      if (e.key !== 'Tab') return;
      const nodes = panelRef.current?.querySelectorAll('button:not([disabled]),[href],input:not([disabled]),[tabindex]:not([tabindex="-1"])');
      if (!nodes || !nodes.length) { e.preventDefault(); return; }
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    panelRef.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
      prevFocus?.focus?.({ preventScroll: true });
    };
  }, []);

  return (
    <div data-lenis-prevent className="fixed inset-0 z-[1000] flex items-end justify-center p-0 sm:items-center sm:p-4">
      <div className="mo-fade mo-scrim absolute inset-0" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef} tabIndex={-1} role={role} aria-modal="true" aria-label={label}
        className={`mo-zoom relative flex max-h-[92vh] w-full flex-col overflow-hidden !rounded-b-none p-3 outline-none sm:!rounded-2xl sm:p-4 ${CARD} ${size}`}
      >
        {children}
      </div>
    </div>
  );
};

const Sheet = ({ onClose, title, subtitle, size, footer, children }) => (
  <ModalFrame onClose={onClose} size={size} label={title}>
    <header className={`${HEAD} flex flex-shrink-0 items-center gap-3 px-3.5 py-3`}>
      <IconTile Icon={FiBox} className="h-10 w-10" iconClassName="h-5 w-5" />
      <div className="min-w-0 flex-1">
        <h2 className="truncate text-base font-extrabold">{title}</h2>
        {subtitle && <p className="mt-0.5 truncate text-[11px] font-semibold text-[color:var(--mut)]">{subtitle}</p>}
      </div>
      <button type="button" onClick={onClose} aria-label="Close" className={`${BTN_PLAIN} h-9 w-9 flex-shrink-0`}><FiX className="h-4 w-4" /></button>
    </header>
    <div data-lenis-prevent className="mo-sb min-h-0 flex-1 overflow-y-auto overscroll-contain px-1 py-4">{children}</div>
    {footer && <footer className="flex-shrink-0 border-t-2 border-dotted border-[color:var(--bd)] px-1 pt-3">{footer}</footer>}
  </ModalFrame>
);

const ConfirmDialog = memo(({ dlg, onSettle, onClose }) => (
  <ModalFrame onClose={onClose} size="sm:max-w-md" label={dlg.title} role="alertdialog">
    <div className="px-4 pb-5 pt-6 text-center">
      <span aria-hidden="true" className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border-[3px] border-black bg-rose-400 text-black">
        <FiXCircle className="h-7 w-7" />
      </span>
      <h2 className="mt-4 text-xl font-extrabold">{dlg.title}</h2>
      <p className="mx-auto mt-3 max-w-xs text-sm font-medium leading-relaxed text-[color:var(--mut)]">{dlg.text}</p>
    </div>
    <div className="grid grid-cols-2 gap-3 px-1 pb-1">
      <Btn tone="soft" onClick={onClose} className="min-h-12 py-3 text-sm">{dlg.cancelText}</Btn>
      <Btn tone="danger" onClick={() => { onSettle(true); onClose(); }} className="min-h-12 py-3 text-sm">{dlg.confirmText}</Btn>
    </div>
  </ModalFrame>
));

const useConfirmDialog = () => {
  const [dlg, setDlg] = useState(null);
  const resolver = useRef(null);
  const ask = useCallback((opts) => new Promise((resolve) => {
    resolver.current?.(false);
    resolver.current = resolve;
    setDlg(opts);
  }), []);
  const settle = useCallback((v) => { resolver.current?.(v); resolver.current = null; }, []);
  const close = useCallback(() => { settle(false); setDlg(null); }, [settle]);
  return { dlg, ask, settle, close };
};

const Pagination = memo(({ page, total, count, onChange, t }) => {
  if (total <= 1) return null;
  const nums = [...new Set([1, total, page - 1, page, page + 1])].filter((x) => x >= 1 && x <= total).sort((a, b) => a - b);
  const out = [];
  nums.forEach((x, i) => { if (i && x - nums[i - 1] > 1) out.push(`gap-${x}`); out.push(x); });
  const from = (page - 1) * PER_PAGE + 1;
  const to = Math.min(page * PER_PAGE, count);
  return (
    <nav aria-label="Pagination" className="flex flex-col items-center gap-3 pt-8">
      <div className="flex flex-wrap items-center justify-center gap-2.5">
        <button type="button" className={`${BTN_PLAIN} h-10 w-10`} disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label={t('prevPage', 'Previous page')}><FiChevronLeft className="mo-flip h-4 w-4" /></button>
        {out.map((x) => (typeof x === 'number' ? (
          <button
            key={x} type="button" onClick={() => onChange(x)} aria-label={`${t('page', 'Page')} ${x}`} aria-current={x === page ? 'page' : undefined}
            className={`${x === page ? BTN_ACCENT : BTN_PLAIN} h-10 min-w-[2.5rem] px-2 text-sm tabular-nums`}
          >{x}</button>
        ) : <span key={x} aria-hidden="true" className="px-1 font-bold text-[color:var(--pgmu)]">…</span>))}
        <button type="button" className={`${BTN_PLAIN} h-10 w-10`} disabled={page >= total} onClick={() => onChange(page + 1)} aria-label={t('nextPage', 'Next page')}><FiChevronRight className="mo-flip h-4 w-4" /></button>
      </div>
      <p dir="ltr" className="text-xs font-semibold tabular-nums text-[color:var(--pgmu)]">{from}–{to} / {count}</p>
    </nav>
  );
});

const MetaCell = ({ label, children }) => (
  <div className="min-w-0">
    <p className="text-[11px] font-semibold text-[color:var(--mut)]">{label}</p>
    <p className="mt-0.5 truncate text-sm font-bold">{children}</p>
  </div>
);

const OrderRow = memo(({ order, priority, t, onDetails, onCancel, onPreview }) => {
  const items = order.orderItems || EMPTY_LIST;
  const count = items.reduce((s, i) => s + (Number(i.quantity) || 0), 0) || items.length;
  const canCancel = !FINAL.has(order.status);
  const payment = order.paymentMethod ? order.paymentMethod.replace('_', ' ') : '—';
  const shown = items.length > PREVIEW_ITEMS ? items.slice(0, PREVIEW_ITEMS) : items;
  const extra = items.length - shown.length;
  return (
    <article className={`mo-row flex h-full min-w-0 flex-col gap-4 overflow-hidden p-3 sm:p-4 ${CARD}`}>
      <div className={`${HEAD} space-y-3 px-3.5 py-3`}>
        <div className="flex items-center justify-between gap-3">
          <p dir="ltr" className="min-w-0 truncate text-xs font-extrabold tabular-nums">ORD #{order.id.slice(0, 8).toUpperCase()}</p>
          <StatusLabel status={order.status} t={t} />
        </div>
        <div className="grid grid-cols-3 gap-x-3">
          <MetaCell label={t('orderPlaced', 'Order placed')}>{hasValue(order.createdAt) ? fmtShort(order.createdAt) : '—'}</MetaCell>
          <MetaCell label={t('total', 'Total')}><span dir="ltr">{order._price > 0 ? `EGP ${round2(order._price)}` : '—'}</span></MetaCell>
          <MetaCell label={t('paymentMethod', 'Payment method')}>{payment}</MetaCell>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-4 px-1 pb-1">
        <ul className="space-y-3">
          {shown.map((it, i) => (
            <li key={it.id ?? i} className="flex items-center gap-3">
              <ItemThumbButton item={it} onPreview={onPreview} priority={priority && i === 0} className="w-16" />
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-sm font-bold leading-snug">{it.productName || '—'}</p>
                <p className="truncate text-xs font-medium text-[color:var(--mut)]">{it.shopName || '—'}</p>
                <p dir="ltr" className="text-xs font-medium text-[color:var(--mut)] rtl:text-end">{it.quantity} × EGP {it.priceAtCheckout.toFixed(2)}</p>
              </div>
            </li>
          ))}
        </ul>
        {extra > 0 && <p dir="ltr" className="text-xs font-semibold text-[color:var(--mut)] rtl:text-end">+{extra} {t('items', 'items')}</p>}

        <ProgressBar progress={progressOf(order.status)} label={t(`status_${order.status}`, humanize(order.status))} />

        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t-2 border-dotted border-[color:var(--bd)] pt-4">
          <p className="text-xs font-medium text-[color:var(--mut)]"><span dir="ltr">{count}</span> {t('items', 'items')}</p>
          <div className="flex flex-wrap gap-2">
            <Btn tone="soft" onClick={() => onDetails(order)} className="min-h-9 px-3.5 py-2 text-xs"><FiInfo className="h-3.5 w-3.5" /> {t('details', 'Details')}</Btn>
            {canCancel && <Btn tone="danger" onClick={() => onCancel(order.id)} className="min-h-9 px-3.5 py-2 text-xs"><FiXCircle className="h-3.5 w-3.5" /> {t('cancelOrder', 'Cancel order')}</Btn>}
          </div>
        </div>
      </div>
    </article>
  );
});

const SelectBox = memo(({ value, onChange, options, ariaLabel, className = '' }) => {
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
    document.addEventListener('pointerdown', onDown);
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
    <div ref={rootRef} className={`relative ${isOpen ? 'z-[90]' : ''} ${className}`}>
      <button
        ref={btnRef} type="button" aria-label={ariaLabel} aria-haspopup="listbox" aria-expanded={isOpen} aria-controls={listId}
        aria-activedescendant={isOpen ? `${uid}-o${active}` : undefined}
        onClick={() => setIsOpen((o) => !o)} onKeyDown={onKeyDown}
        className={`${FIELD} flex h-10 w-full cursor-pointer items-center justify-between gap-2 ps-3 pe-3 text-start text-xs font-semibold ${FOCUS}`}
      >
        <span className="truncate">{current ? current.label : ''}</span>
        <FiChevronDown aria-hidden="true" className={`h-4 w-4 flex-shrink-0 transition-transform duration-150 motion-reduce:transition-none ${isOpen ? 'rotate-180' : ''}`} />
      </button>
      {isOpen && (
        <ul
          ref={listRef} id={listId} role="listbox" aria-label={ariaLabel} tabIndex={-1} data-lenis-prevent
          className={`mo-pop mo-sb absolute start-0 top-full z-[100] mt-3 max-h-64 min-w-full overflow-y-auto overscroll-contain p-1 ${CARD_INNER}`}
        >
          {options.map((o, i) => (
            <li
              key={o.value} id={`${uid}-o${i}`} role="option" aria-selected={o.value === value}
              onPointerEnter={() => setActive(i)} onClick={() => choose(i)}
              className={`flex min-h-10 cursor-pointer items-center justify-between gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold ${
                o.value === value ? 'bg-[#39ff88] font-extrabold text-emerald-950' : i === active ? 'bg-[color:var(--soft)]' : ''
              }`}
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

const FilterPanel = memo(({ filters, setFilters, counts, resultCount, active, onReset, t }) => {
  const uid = useId();
  const { search, period, statuses, sort } = filters;
  const toggle = (s) => setFilters((f) => ({ ...f, statuses: f.statuses.includes(s) ? f.statuses.filter((x) => x !== s) : [...f.statuses, s] }));
  const setField = (k) => (v) => setFilters((f) => ({ ...f, [k]: v }));
  const onSearch = (e) => {
    const v = sanitizeText(e.target.value, SEARCH_MAX).replace(/^\s+/, '');
    setFilters((f) => ({ ...f, search: v }));
  };
  const clearSearch = () => setFilters((f) => ({ ...f, search: '' }));
  const onSearchKey = (e) => { if (e.key === 'Escape' && search) { e.preventDefault(); clearSearch(); } };
  const label = 'mb-1.5 block text-xs font-bold';
  return (
    <div className={`flex flex-col gap-5 p-4 ${CARD}`}>
      <div>
        <label htmlFor={`${uid}-s`} className={label}>{t('search', 'Search')}</label>
        <div role="search" className={`${FIELD} flex h-11 items-center gap-2.5 ps-1.5 pe-3 focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-[color:var(--ring)]`}>
          <IconTile Icon={FiSearch} className="h-8 w-8" iconClassName="h-4 w-4" />
          <input
            id={`${uid}-s`} type="search" inputMode="search" enterKeyHint="search" value={search} maxLength={SEARCH_MAX} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
            onChange={onSearch} onKeyDown={onSearchKey} placeholder={t('searchProducts', 'Search products or order ID')}
            className="min-w-0 flex-1 bg-transparent text-base font-semibold outline-none placeholder:font-normal placeholder:opacity-70 sm:text-sm [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden"
          />
          {search && (
            <button type="button" onClick={clearSearch} aria-label={t('clear', 'Clear')} className={`flex h-7 w-7 flex-none cursor-pointer items-center justify-center rounded-full bg-[color:var(--soft)] ${FOCUS}`}>
              <FiX aria-hidden="true" className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
      <div>
        <p className={label}>{t('period', 'Period')}</p>
        <SelectBox value={period} onChange={setField('period')} options={PERIOD_OPTIONS} ariaLabel={t('period', 'Period')} />
      </div>
      <div>
        <p className={label}>{t('sortBy', 'Sort by')}</p>
        <SelectBox value={sort} onChange={setField('sort')} options={SORT_OPTIONS} ariaLabel={t('sortBy', 'Sort by')} />
      </div>
      <fieldset>
        <legend className={label}>{t('status', 'Status')}</legend>
        <div className="space-y-0.5">
          {ORDER_STATUSES.map((s) => (
            <label key={s} className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-xs font-semibold hover:bg-[color:var(--soft)]">
              <input type="checkbox" className="h-4 w-4 [accent-color:var(--acc)]" checked={statuses.includes(s)} onChange={() => toggle(s)} />
              <span className="flex-1 truncate">{t(`status_${s}`, humanize(s))}</span>
              <span dir="ltr" className="tabular-nums text-[color:var(--mut)]">{counts[s] || 0}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex items-center justify-between gap-3 border-t-2 border-dotted border-[color:var(--bd)] pt-3">
        <p className="text-[11px] font-semibold text-[color:var(--mut)]" aria-live="polite">{resultCount} result{resultCount === 1 ? '' : 's'}</p>
        {active && <Btn tone="soft" onClick={onReset} className="h-9 px-3 text-xs"><FiRotateCcw className="h-3.5 w-3.5" /> {t('clear', 'Clear')}</Btn>}
      </div>
    </div>
  );
});

const OrderModal = memo(({ order, onClose, onPreview, t }) => {
  const items = order.orderItems || EMPTY_LIST;
  return (
    <Sheet
      onClose={onClose} size="sm:max-w-2xl" title={`ORD #${order.id.slice(0, 8).toUpperCase()}`}
      subtitle={hasValue(order.createdAt) ? fmtFull(order.createdAt) : undefined}
      footer={<div className="flex justify-end"><Btn tone="soft" onClick={onClose} className="min-h-10 px-6 py-2 text-sm">{t('close', 'Close')}</Btn></div>}
    >
      <div className="space-y-4">
        <section className={`${HEAD} p-3.5`}>
          <h3 className="mb-3 flex items-center gap-2.5 text-xs font-bold">
            <IconTile Icon={FiTruck} className="h-7 w-7" iconClassName="h-3.5 w-3.5" />
            <span className="min-w-0 flex-1 truncate">{t('status', 'Status')}</span>
            <StatusLabel status={order.status} t={t} />
          </h3>
          <ProgressBar progress={progressOf(order.status)} label={t(`status_${order.status}`, humanize(order.status))} />
          <div className="mt-3 grid grid-cols-2 gap-2">
            {hasValue(order.createdAt) && (
              <div className="min-w-0 rounded-xl border-2 border-dotted border-[color:var(--bd)] px-2.5 py-1.5">
                <p className="text-[11px] font-semibold text-[color:var(--mut)]">{t('orderDate', 'Order date')}</p>
                <p className="truncate text-sm font-bold">{fmtFull(order.createdAt)}</p>
              </div>
            )}
            {order.paymentMethod && (
              <div className="min-w-0 rounded-xl border-2 border-dotted border-[color:var(--bd)] px-2.5 py-1.5">
                <p className="text-[11px] font-semibold text-[color:var(--mut)]">{t('paymentMethod', 'Payment method')}</p>
                <p className="truncate text-sm font-bold">{order.paymentMethod.replace('_', ' ')}</p>
              </div>
            )}
          </div>
        </section>
        <section className={`${HEAD} p-3.5`}>
          <h3 className="mb-3 flex items-center gap-2.5 text-xs font-bold">
            <IconTile Icon={FiBox} className="h-7 w-7" iconClassName="h-3.5 w-3.5" />
            <span className="min-w-0 flex-1 truncate">{t('orderItems', 'Order items')}</span>
          </h3>
          <ul className="divide-y-2 divide-dotted divide-[color:var(--bd)] overflow-hidden rounded-xl border-2 border-dotted border-[color:var(--bd)]">
            {items.length === 0 ? <li className="p-8 text-center text-sm text-[color:var(--mut)]">{t('noItems', 'No items')}</li> : items.map((it, i) => (
              <li key={it.id ?? i} className="flex items-center gap-3 p-3">
                <ItemThumbButton item={it} onPreview={onPreview} className="w-16" />
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-sm font-bold leading-snug">{it.productName || '—'}</p>
                  <p className="truncate text-xs font-medium text-[color:var(--mut)]">{it.shopName || '—'} · <span dir="ltr">{it.quantity} × EGP {it.priceAtCheckout.toFixed(2)}</span></p>
                </div>
                <b dir="ltr" className="flex-shrink-0 text-sm font-extrabold tabular-nums">EGP {round2(it.priceAtCheckout * it.quantity).toFixed(2)}</b>
              </li>
            ))}
            <li className="flex items-center justify-between p-3">
              <span className="text-xs font-bold">{t('grandTotal', 'Grand total')}</span>
              <b dir="ltr" className="text-lg font-extrabold tabular-nums">{order._price > 0 ? `EGP ${round2(order._price)}` : '—'}</b>
            </li>
          </ul>
        </section>
      </div>
    </Sheet>
  );
});

const ItemPreview = memo(({ item, onClose, t }) => (
  <Sheet
    onClose={onClose} size="sm:max-w-lg" title={item.productName || '—'} subtitle={`${item.quantity ?? 1} × EGP ${item.priceAtCheckout.toFixed(2)}`}
    footer={<div className="flex justify-end"><Btn tone="soft" onClick={onClose} className="min-h-10 px-6 py-2 text-sm">{t('close', 'Close')}</Btn></div>}
  >
    <div className="overflow-hidden rounded-2xl border-2 border-dotted border-[color:var(--bd)]">
      <ItemThumb raw={item._img} name={item.productName} priority ratio="aspect-[4/3]" />
    </div>
  </Sheet>
));

const OrderSkeleton = memo(() => (
  <div className={`flex flex-col gap-4 overflow-hidden p-3 sm:p-4 ${CARD}`}>
    <div className={`${HEAD} space-y-3 px-3.5 py-3`}>
      <div className="flex justify-between gap-4"><Sk className="h-5 w-28" /><Sk className="h-6 w-24" /></div>
      <div className="grid grid-cols-3 gap-3"><Sk className="h-8" /><Sk className="h-8" /><Sk className="h-8" /></div>
    </div>
    <div className="space-y-4 px-1 pb-1">
      {[0, 1].map((i) => (
        <div key={i} className="flex items-center gap-3">
          <Sk className="h-16 w-16 flex-none" />
          <div className="min-w-0 flex-1 space-y-2"><Sk className="h-4 w-4/5" /><Sk className="h-3 w-1/2" /><Sk className="h-3 w-1/3" /></div>
        </div>
      ))}
      <Sk className="h-6 w-full" />
      <div className="flex justify-end gap-2"><Sk className="h-9 w-24" /><Sk className="h-9 w-28" /></div>
    </div>
  </div>
));

const ListSkeleton = memo(() => (
  <div className="grid gap-6 md:grid-cols-2" aria-busy="true" role="status" aria-label="Loading">
    {SK_ROWS.map((i) => <OrderSkeleton key={i} />)}
  </div>
));

const INITIAL_FILTERS = { search: '', period: 'all', statuses: [], sort: 'newest' };

const MyOrdersContent = ({ darkMode = false }) => {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const language = useAppLanguage();
  const t = useCallback((k, fallback) => tr(language, k, fallback), [language]);
  const { dlg, ask, settle, close: closeConfirm } = useConfirmDialog();
  const token = useAuthGuard();
  useLenis();

  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [page, setPage] = useState(1);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [previewItem, setPreviewItem] = useState(null);
  const cancellingRef = useRef(new Set());
  const deferredSearch = useDeferredValue(filters.search);
  useLenisLock(!!selectedId || !!previewItem || !!dlg);

  useEffect(() => { document.title = 'My Orders | Tech-Restore'; }, []);

  const cfg = useMemo(() => ({ headers: authHeaders() }), [token]);

  const { data: orders = EMPTY_LIST, isLoading, isError, refetch } = useQuery({
    ...QUERY_OPTS,
    queryKey: ['orders'],
    queryFn: async ({ signal }) => unwrap(await api.get('/api/users/orders', { ...cfg, signal })),
    enabled: !!token,
    staleTime: 30_000,
    retry: shouldRetry,
    refetchInterval: POLL_MS,
    refetchIntervalInBackground: false,
  });

  const needsImages = useMemo(
    () => orders.some((o) => Array.isArray(o.orderItems) && o.orderItems.some((it) => it && !pickItemImage(it))),
    [orders],
  );

  const { data: imageMap = EMPTY_MAP } = useQuery({
    ...QUERY_OPTS,
    queryKey: ['productImages'],
    queryFn: async ({ signal }) => {
      const res = await api.get('/api/products', { ...cfg, signal });
      const list = res.data?.content || res.data || [];
      const map = {};
      if (!Array.isArray(list)) return map;
      let n = 0;
      for (const p of list) {
        if (n >= MAX_PRODUCTS) break;
        if (!p || p.id == null || !ID_RE.test(String(p.id))) continue;
        const src = pickCover(p);
        if (src) { map[String(p.id)] = src; n += 1; }
      }
      return map;
    },
    enabled: !!token && orders.length > 0 && needsImages,
    staleTime: 5 * 60_000,
    gcTime: 10 * 60_000,
    retry: false,
  });

  const enriched = useEnrichedOrders(orders, imageMap);

  const counts = useMemo(() => {
    const m = {};
    enriched.forEach((o) => { m[o.status] = (m[o.status] || 0) + 1; });
    return m;
  }, [enriched]);

  const filtered = useMemo(() => {
    const term = deferredSearch.trim().toLowerCase();
    const months = PERIOD_MONTHS[filters.period] || 0;
    const cutoff = months ? Date.now() - months * MONTH_MS : 0;
    const { statuses } = filters;
    const list = enriched.filter((o) => (
      (!statuses.length || statuses.includes(o.status))
      && (!cutoff || o._ts >= cutoff)
      && (!term || o._q.includes(term))
    ));
    return list.sort(SORTERS[filters.sort] || SORTERS.newest);
  }, [enriched, deferredSearch, filters.period, filters.statuses, filters.sort]);

  useEffect(() => { setPage(1); }, [deferredSearch, filters.period, filters.statuses, filters.sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const current = Math.min(page, totalPages);
  const pageItems = useMemo(() => filtered.slice((current - 1) * PER_PAGE, current * PER_PAGE), [filtered, current]);
  const active = filters.search !== '' || filters.period !== 'all' || filters.statuses.length > 0 || filters.sort !== 'newest';
  const reset = useCallback(() => setFilters(INITIAL_FILTERS), []);
  const selectedOrder = useMemo(() => (selectedId ? enriched.find((o) => o.id === selectedId) || null : null), [selectedId, enriched]);
  const loading = isLoading || !token;
  const gridRef = useStagger(`${current}:${pageItems.length}:${pageItems[0]?.id ?? ''}:${pageItems[pageItems.length - 1]?.id ?? ''}:${loading ? 1 : 0}`);

  const changePage = useCallback((p) => {
    setPage(p);
    if (typeof window !== 'undefined') scrollToTopSmooth();
  }, []);

  const cancelOrder = useCallback(async (id) => {
    const sid = String(id);
    if (!ID_RE.test(sid) || cancellingRef.current.has(sid)) return;
    cancellingRef.current.add(sid);
    try {
      const ok = await ask({
        title: t('cancelOrderTitle', 'Cancel order?'), text: 'The order will be cancelled and this cannot be undone.',
        confirmText: 'Yes, cancel order', cancelText: 'Keep order',
      });
      if (!ok) return;
      try {
        await api.delete(`/api/users/orders/${encodeURIComponent(sid)}/cancel`, cfg);
        qc.setQueryData(['orders'], (o = []) => o.map((x) => (String(x.id) === sid ? { ...x, status: 'CANCELLED' } : x)));
        toast({ icon: 'success', title: 'Order cancelled', timer: 2500 });
      } catch (err) {
        toast({ icon: 'error', title: friendlyError(err, "We couldn't cancel this order. Please try again."), timer: 3500 });
      } finally {
        qc.invalidateQueries({ queryKey: ['orders'] });
      }
    } finally { cancellingRef.current.delete(sid); }
  }, [ask, t, cfg, qc]);

  const openDetails = useCallback((o) => setSelectedId(o.id), []);
  const closeDetails = useCallback(() => setSelectedId(null), []);
  const openPreview = useCallback((item) => setPreviewItem(item), []);
  const closePreview = useCallback(() => setPreviewItem(null), []);
  const goBack = useCallback(() => navigate('/account'), [navigate]);
  const goShop = useCallback(() => navigate('/devices'), [navigate]);
  const toggleFilters = useCallback(() => setFiltersOpen((v) => !v), []);

  const filterPanel = (
    <FilterPanel filters={filters} setFilters={setFilters} counts={counts} resultCount={filtered.length} active={active} onReset={reset} t={t} />
  );

  let content;
  if (loading) content = <ListSkeleton />;
  else if (isError) {
    content = (
      <div className={`flex flex-col items-center gap-3 px-4 py-10 text-center ${CARD}`} role="alert">
        <StateArt variant="error" />
        <p className="text-lg font-extrabold">Could not load your orders</p>
        <p className="max-w-sm text-sm font-medium text-[color:var(--mut)]">Check your connection and try again.</p>
        <Btn onClick={() => refetch()} className="min-h-11 px-6 py-3 text-sm"><FiRotateCcw className="h-4 w-4" /> Try again</Btn>
      </div>
    );
  } else if (filtered.length === 0) {
    content = (
      <div className={`flex flex-col items-center gap-3 px-4 py-10 text-center ${CARD}`}>
        <StateArt variant={active ? 'search' : 'empty'} />
        <p className="text-lg font-extrabold">{active ? 'No orders match these filters' : t('noOrders', 'No orders yet')}</p>
        <p className="max-w-sm text-sm font-medium text-[color:var(--mut)]">{active ? 'Try a different period or clear the filters.' : t('ordersHint', 'Your orders will show up here once you place one.')}</p>
        {active
          ? <Btn tone="soft" onClick={reset} className="min-h-11 px-6 py-3 text-sm"><FiRotateCcw className="h-4 w-4" /> {t('clear', 'Clear')}</Btn>
          : <Btn onClick={goShop} className="min-h-11 px-6 py-3 text-sm"><FiShoppingBag className="h-4 w-4" /> {t('startShopping', 'Start shopping')}</Btn>}
      </div>
    );
  } else {
    content = (
      <>
        <div ref={gridRef} className="grid items-stretch gap-6 md:grid-cols-2">
          {pageItems.map((o, i) => <OrderRow key={o.id} order={o} priority={i < PRIORITY_ROWS} t={t} onDetails={openDetails} onCancel={cancelOrder} onPreview={openPreview} />)}
        </div>
        <Pagination page={current} total={totalPages} count={filtered.length} onChange={changePage} t={t} />
      </>
    );
  }

  return (
    <div dir={languageDirection(language)} lang={language} className={`mo ${darkMode ? 'mo-dark' : ''} min-h-screen [overflow-x:clip]`}>
      <Toaster darkMode={darkMode} />
      <div className="mx-auto max-w-[88rem] px-4 pb-28 pt-36 sm:px-6 md:pb-14 md:pt-32 lg:px-8">
        <header className="mb-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <IconTile Icon={FiBox} className="h-11 w-11 !rounded-full" iconClassName="h-5 w-5" />
              <div className="min-w-0">
                <button type="button" onClick={goBack} className={`mb-1 flex items-center gap-1.5 rounded text-xs font-semibold text-[color:var(--pgmu)] hover:underline ${FOCUS}`}>
                  <FiArrowLeft className="mo-flip h-3.5 w-3.5" /> {t('myAccount', 'My account')}
                </button>
                <h1 className="text-2xl font-extrabold leading-tight tracking-tight rtl:tracking-normal sm:text-3xl">{t('orders', 'Orders')}</h1>
              </div>
            </div>
            <div className="lg:hidden">
              <Btn tone="soft" onClick={toggleFilters} aria-expanded={filtersOpen} aria-controls="orders-filters" className="h-10 px-3 text-xs">
                <FiFilter className="h-3.5 w-3.5" /> {t('filters', 'Filters')}{active ? ' •' : ''}
              </Btn>
            </div>
          </div>
        </header>

        {filtersOpen && <div id="orders-filters" className="relative z-20 mb-6 lg:hidden">{filterPanel}</div>}

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] xl:grid-cols-[minmax(0,1fr)_20rem]">
          <main className="relative z-0 min-w-0">{content}</main>
          <aside aria-label={t('filters', 'Filters')} data-lenis-prevent className="mo-sb sticky top-32 z-20 -m-2 hidden max-h-[calc(100vh-9rem)] overflow-y-auto overscroll-contain p-2 lg:block">{filterPanel}</aside>
        </div>
      </div>

      {selectedOrder && <OrderModal order={selectedOrder} onClose={closeDetails} onPreview={openPreview} t={t} />}
      {previewItem && <ItemPreview item={previewItem} onClose={closePreview} t={t} />}
      {dlg && <ConfirmDialog dlg={dlg} onSettle={settle} onClose={closeConfirm} />}
    </div>
  );
};

MyOrdersContent.displayName = 'MyOrdersContent';

export { queryClient };
export default function MyOrders(props) {
  return (
    <QueryClientProvider client={queryClient}>
      <MyOrdersContent darkMode={!!props.darkMode} />
    </QueryClientProvider>
  );
}