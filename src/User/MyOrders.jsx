import React, {
  useState, useEffect, useCallback, useMemo, useRef, useId, memo,
} from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  FiSearch, FiChevronDown, FiChevronLeft, FiChevronRight, FiX, FiCheck,
} from 'react-icons/fi';
import gsap from 'gsap';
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
.mo{--pg:#f9fafb;--card:#ffffff;--menu:#ffffff;--txt:#052e1e;--mut:rgba(5,46,30,.72);--line:#eceff1;--bd:#e5e7eb;--soft:#f3f4f6;--hover:#e5e7eb;--nb:#e5e7eb;--acc:#059669;--ring:#047857;--good:#047857;--bad:#be123c;--bone-a:rgba(17,24,39,.06);--bone-b:rgba(17,24,39,.12);background:var(--pg);color:var(--txt);color-scheme:light;font-family:'Poppins','Poppins Fallback',ui-sans-serif,system-ui,-apple-system,'Segoe UI','Cairo',sans-serif;-webkit-font-smoothing:antialiased;-webkit-tap-highlight-color:transparent}
.mo-dark{--pg:#0a120e;--card:#111d17;--menu:#17291f;--txt:#f2fbf6;--mut:rgba(242,251,246,.72);--line:#22322a;--bd:#2f3d35;--soft:#1a2b22;--hover:#244034;--nb:#2a3b32;--acc:#39ff88;--ring:#39ff88;--good:#39ff88;--bad:#fb7185;--bone-a:rgba(242,251,246,.07);--bone-b:rgba(242,251,246,.16);color-scheme:dark}
.mo[lang=ar]{font-family:'Cairo','Poppins',ui-sans-serif,system-ui,sans-serif}
.mo[lang=ar] *{letter-spacing:0!important}
.mo button,.mo input{font-family:inherit}
.mo input[type=search]{-webkit-appearance:none;appearance:none}
.mo input[type=search]::-webkit-search-cancel-button,.mo input[type=search]::-webkit-search-decoration{-webkit-appearance:none;appearance:none}
.mo-menu{isolation:isolate;box-shadow:0 14px 34px -14px rgba(5,46,30,.35)}
.mo-sb{scrollbar-width:thin;scrollbar-color:var(--acc) var(--soft);overscroll-behavior:contain}
.mo-row{content-visibility:auto;contain-intrinsic-size:auto 310px}
.mo-dots{background-image:radial-gradient(var(--bd) 1px,transparent 1px);background-size:14px 14px}
.mo-done{--txt:#ffffff;--mut:rgba(255,255,255,.84);--line:rgba(255,255,255,.24);--bd:#059669;--card:#047857;--soft:rgba(255,255,255,.16);--hover:rgba(255,255,255,.22);--good:#ffffff}
@keyframes moShimmer{from{background-position:160% 0}to{background-position:-60% 0}}
@keyframes moFloat{0%,100%{transform:translate3d(0,0,0)}50%{transform:translate3d(0,-6px,0)}}
@keyframes moTwinkle{0%,100%{opacity:1}50%{opacity:.3}}
@keyframes moOrbit{to{stroke-dashoffset:-44}}
@keyframes moRoll{from{transform:translate3d(-3px,0,0)}to{transform:translate3d(3px,0,0)}}
@keyframes moPop{from{opacity:0;transform:translateY(-8px) scale(.97)}to{opacity:1;transform:none}}
.mo-float{animation:moFloat 3.2s ease-in-out infinite}
.mo-twinkle{animation:moTwinkle 2s ease-in-out infinite}
.mo-orbit{animation:moOrbit 6s linear infinite}
.mo-roll{animation:moRoll 1.4s ease-in-out infinite alternate}
.mo-pop{animation:moPop .2s cubic-bezier(.22,1,.36,1) both;transform-origin:top center}
@media (prefers-reduced-motion:reduce){.mo-float,.mo-twinkle,.mo-orbit,.mo-roll,.mo-pop{animation:none}}
`;

if (typeof document !== 'undefined') {
  if (!document.getElementById('poppins-orders-font')) {
    [['https://fonts.googleapis.com', ''], ['https://fonts.gstatic.com', 'anonymous']].forEach(([href, cors]) => {
      const pre = document.createElement('link');
      pre.rel = 'preconnect';
      pre.href = href;
      if (cors) pre.crossOrigin = cors;
      document.head.appendChild(pre);
    });
    const font = document.createElement('link');
    font.id = 'poppins-orders-font';
    font.rel = 'stylesheet';
    font.href = 'https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&family=Cairo:wght@400;600;700;800&display=swap';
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
}

const FOCUS = 'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ring)]';
const MOTION_SAFE = 'motion-reduce:transition-none motion-reduce:active:scale-100';
const CARD = 'rounded-2xl border border-solid border-[color:var(--bd)] bg-[color:var(--card)] text-[color:var(--txt)] shadow-[0_1px_2px_rgba(16,24,40,.06)]';
const FIELD = `flex h-11 w-full items-center rounded-xl border border-solid border-[color:var(--bd)] bg-[color:var(--card)] text-[color:var(--txt)] ${FOCUS}`;
const BTN = `inline-flex min-h-10 cursor-pointer select-none items-center justify-center gap-2 rounded-xl border border-solid border-[#39ff88] bg-[#39ff88] px-4 text-sm font-bold text-[#052e1e] transition-[transform,background-color] duration-150 hover:bg-[#7dffb0] active:scale-95 active:bg-[#22e676] disabled:opacity-50 ${MOTION_SAFE} ${FOCUS}`;
const BTN_NEUTRAL = `inline-flex min-h-10 cursor-pointer select-none items-center justify-center gap-2 rounded-xl border border-solid border-[color:var(--bd)] bg-[color:var(--soft)] px-4 text-sm font-bold text-[color:var(--txt)] transition-[transform,background-color] duration-150 hover:bg-[color:var(--hover)] active:scale-95 ${MOTION_SAFE} ${FOCUS}`;
const BTN_BAD = `inline-flex min-h-9 cursor-pointer select-none items-center gap-1.5 rounded-lg px-2 text-xs font-bold text-[color:var(--bad)] transition-[background-color,transform] duration-150 hover:bg-[color:var(--soft)] active:scale-95 ${MOTION_SAFE} ${FOCUS}`;
const POPUP = 'mo-menu mo-pop z-50 overflow-hidden rounded-2xl border border-solid border-[color:var(--bd)] bg-[color:var(--menu)] text-[color:var(--txt)]';
const POPUP_ROW = `flex w-full cursor-pointer select-none items-center text-start transition-colors duration-150 ${MOTION_SAFE}`;
const SELECTED = 'bg-[#39ff88] text-[#052e1e] !font-bold';

const shouldRetry = (n, err) => n < 2 && ![400, 401, 403, 404].includes(err?.response?.status);

const POLL_MS = 20_000;
const SEARCH_DEBOUNCE_MS = 300;
const PAGE_SIZES = Object.freeze([9, 18, 27]);
const PAGE_SIZE = PAGE_SIZES[0];
const PREVIEW_ITEMS = 2;
const SEARCH_MAX = 60;
const MAX_ORDERS = 1000;
const MAX_ITEMS = 200;
const MAX_PRODUCTS = 1000;
const ID_RE = /^[\w-]{1,64}$/;
const CTRL_RE = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff<>]/g;
const SEARCH_BAD_RE = /[^\p{L}\p{N}\p{M}\s._#-]/gu;
const ACCOUNT_TR = { en: enTranslations.account, ar: arTranslations.account, fr: frTranslations.account };
const tr = (lang, key, fallback) => ACCOUNT_TR[lang]?.[key] || ACCOUNT_TR.en?.[key] || fallback || key;

const ORDER_STATUSES = ['PENDING', 'CONFIRMED', 'PROCESSING', 'FINISHPROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'];
const FINAL = new Set(['DELIVERED', 'CANCELLED']);
const DOT = { DELIVERED: 'bg-[#39ff88]', CANCELLED: 'bg-rose-500', SHIPPED: 'bg-sky-400' };
const STATUS_MSG = {
  PENDING: ['statusMsg_PENDING', 'Waiting for confirmation'],
  CONFIRMED: ['statusMsg_CONFIRMED', 'Order confirmed'],
  PROCESSING: ['statusMsg_PROCESSING', 'Being prepared'],
  FINISHPROCESSING: ['statusMsg_FINISHPROCESSING', 'Ready to ship'],
  SHIPPED: ['statusMsg_SHIPPED', 'On the way to you'],
  DELIVERED: ['statusMsg_DELIVERED', 'Delivered successfully'],
  CANCELLED: ['statusMsg_CANCELLED', 'Order cancelled'],
};
const PERIODS = [['3m', 'Last 3 months', 3], ['6m', 'Last 6 months', 6], ['12m', 'Last 12 months', 12], ['all', 'All time', 0]];
const PERIOD_MONTHS = Object.fromEntries(PERIODS.map(([v, , m]) => [v, m]));
const MONTH_MS = 30.44 * 24 * 3600 * 1000;
const QUERY_OPTS = { refetchOnWindowFocus: false };
const EMPTY_MAP = Object.freeze({});
const EMPTY_LIST = Object.freeze([]);
const SK_ROWS = [0, 1, 2, 3, 4, 5];
const UNSAFE_SCHEME = /^\s*(javascript|data|blob|vbscript|file):/i;

const prefersReducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const sanitizeText = (v, max = 200) => String(v ?? '').normalize('NFKC').replace(CTRL_RE, '').replace(/\s+/g, ' ').trim().slice(0, max);

const sanitizeSearch = (v) => String(v ?? '')
  .normalize('NFKC')
  .replace(CTRL_RE, '')
  .replace(SEARCH_BAD_RE, '')
  .replace(/\s+/g, ' ')
  .replace(/^\s+/, '')
  .slice(0, SEARCH_MAX);

const useDebounced = (value, ms) => {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return debounced;
};

const parsePositiveInt = (v, fallback, max) => {
  if (typeof v !== 'string' || !/^\d{1,6}$/.test(v)) return fallback;
  const n = Number(v);
  return n >= 1 && n <= max ? n : fallback;
};

const getPageWindow = (page, total, siblings = 1) => {
  const span = siblings * 2 + 1;
  if (total <= span + 4) return Array.from({ length: total }, (_, i) => i + 1);
  const start = Math.min(Math.max(page - siblings, 2), total - span);
  const end = start + span - 1;
  const out = [1];
  if (start > 3) out.push('l');
  else if (start === 3) out.push(2);
  for (let i = start; i <= end; i += 1) out.push(i);
  if (end < total - 2) out.push('r');
  else if (end === total - 2) out.push(total - 1);
  out.push(total);
  return out;
};

const imageValue = (i) => {
  if (typeof i === 'string') return i;
  if (!i || typeof i !== 'object') return '';
  const v = i.url || i.imageUrl || i.path || i.src || i.location || i.fileName || i.name || '';
  return typeof v === 'string' ? v : '';
};

const cleanImage = (v) => {
  let s = imageValue(v).trim().replace(/^["']+|["']+$/g, '');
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
  if (!s || s.startsWith('//') || s.length > 4096 || typeof window === 'undefined') return '';
  try {
    const u = new URL(s, window.location.origin);
    if (u.username || u.password) return '';
    if (u.protocol === 'https:') return u.href;
    if (u.protocol !== 'http:') return '';
    const local = u.hostname === 'localhost' || u.hostname === '127.0.0.1' || u.hostname === '[::1]';
    if (window.location.protocol === 'https:' && !local) return u.href.replace(/^http:/, 'https:');
    return u.href;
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

const pickCover = (p) => {
  if (!p || typeof p !== 'object') return '';
  for (const k of COVER_KEYS) {
    const v = cleanImage(p[k]);
    if (v) return v;
  }
  for (const k of LIST_KEYS) {
    const list = p[k];
    if (!Array.isArray(list)) continue;
    const max = Math.min(list.length, 6);
    for (let i = 0; i < max; i += 1) {
      const v = cleanImage(list[i]);
      if (v) return v;
    }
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
    const price = Number(it.priceAtCheckout);
    orderItems.push({
      ...it,
      productName: sanitizeText(it.productName, 160),
      shopName: sanitizeText(it.shopName, 80),
      quantity: Math.min(9999, Math.max(0, Math.trunc(Number(it.quantity)) || 0)),
      priceAtCheckout: Number.isFinite(price) ? Math.max(0, price) : 0,
      _img: pickItemImage(it) || imageMap[productIdOf(it)] || '',
    });
  }
  const total = Number(order.totalPrice);
  return {
    ...order,
    id: String(order.id),
    status: ORDER_STATUSES.includes(order.status) ? order.status : 'PENDING',
    paymentMethod: sanitizeText(order.paymentMethod, 30),
    orderItems,
    _ts: Date.parse(order.createdAt) || 0,
    _price: Number.isFinite(total) ? Math.max(0, total) : 0,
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
  if (status === 404) return 'We could not find this order. Please refresh and try again.';
  if (status === 401) return 'Your session has expired. Please log in again.';
  if (status === 403) return 'You are not allowed to perform this action.';
  return fallback;
};

const fmtDate = new Intl.DateTimeFormat('en-EG', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'Africa/Cairo' });
const formatDate = (v) => {
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? '—' : fmtDate.format(d);
};
const money = (n) => `EGP ${(Math.round(n * 100) / 100).toFixed(2)}`;
const humanize = (s) => String(s || '').toLowerCase().replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
const shortIdOf = (id) => String(id).slice(0, 8).toUpperCase();

const Illo = memo(({ className = 'h-6 w-6' }) => (
  <svg
    viewBox="0 0 48 48" className={className} aria-hidden="true" focusable="false" fill="none"
    stroke="var(--txt)" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round"
  >
    <path d="M12 14l4-6h16l4 6Z" fill="var(--soft)" />
    <rect x="8" y="14" width="32" height="27" rx="4" fill="var(--card)" />
    <path d="M19 14h10v11H19Z" fill="#39ff88" />
  </svg>
));

const Sparkle = ({ x, y, s = 1, delay = 0, fill = '#39ff88' }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path
      className="mo-twinkle" style={{ animationDelay: `${delay}s` }}
      d="M0 -9 C1 -3 3 -1 9 0 C3 1 1 3 0 9 C-1 3 -3 1 -9 0 C-3 -1 -1 -3 0 -9 Z"
      fill={fill} stroke="var(--txt)" strokeWidth="1.5" strokeLinejoin="round"
    />
  </g>
);

const HeroArt = memo(() => (
  <svg viewBox="0 0 320 170" className="h-28 w-auto max-w-full sm:h-36" aria-hidden="true" focusable="false" fill="none">
    <ellipse cx="160" cy="154" rx="128" ry="7" fill="var(--txt)" opacity=".1" />
    <g stroke="var(--acc)" strokeWidth="3" strokeLinecap="round" opacity=".6" className="mo-roll">
      <path d="M16 92h34" />
      <path d="M6 110h42" />
      <path d="M22 128h28" />
    </g>
    <g className="mo-roll" stroke="var(--txt)" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
      <rect x="58" y="50" width="122" height="86" rx="8" fill="var(--card)" />
      <rect x="58" y="100" width="122" height="14" fill="#39ff88" />
      <path d="M98 60l20-8 20 8v16l-20 8-20-8z" fill="var(--soft)" />
      <path d="M98 60l20 8 20-8M118 68v16" />
      <path d="M180 70h30l24 28v38h-54z" fill="var(--acc)" />
      <path d="M190 78h16l16 20h-32z" fill="var(--soft)" />
      <circle cx="92" cy="138" r="14" fill="var(--txt)" />
      <circle cx="92" cy="138" r="5" fill="var(--card)" />
      <circle cx="204" cy="138" r="14" fill="var(--txt)" />
      <circle cx="204" cy="138" r="5" fill="var(--card)" />
    </g>
    <g className="mo-float" stroke="var(--txt)" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
      <path d="M262 30c-12 0-20 9-20 20 0 15 20 34 20 34s20-19 20-34c0-11-8-20-20-20z" fill="#39ff88" />
      <circle cx="262" cy="50" r="7" fill="var(--card)" />
    </g>
    <Sparkle x={36} y={50} />
    <Sparkle x={150} y={26} s={0.7} delay={0.7} fill="var(--card)" />
    <Sparkle x={300} y={112} s={0.8} delay={1.3} />
  </svg>
));

const StatusArt = memo(({ status, className = 'h-16 w-auto' }) => {
  const moving = status === 'SHIPPED';
  const final = FINAL.has(status);
  return (
    <svg viewBox="0 0 120 72" className={className} aria-hidden="true" focusable="false" fill="none">
      <ellipse cx="60" cy="68" rx="40" ry="3.5" fill="var(--txt)" opacity=".12" />
      <g stroke="var(--txt)" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round">
        {moving ? (
          <g className="mo-roll">
            <g stroke="var(--acc)" strokeWidth="3" opacity=".6">
              <path d="M4 34h12" />
              <path d="M2 44h14" />
            </g>
            <g transform="translate(-13 -11) scale(.5)" strokeWidth="4.4">
              <rect x="58" y="50" width="122" height="86" rx="8" fill="var(--card)" />
              <rect x="58" y="100" width="122" height="14" fill="#39ff88" />
              <path d="M180 70h30l24 28v38h-54z" fill="var(--acc)" />
              <path d="M190 78h16l16 20h-32z" fill="var(--soft)" />
              <circle cx="92" cy="138" r="14" fill="var(--txt)" />
              <circle cx="92" cy="138" r="5" fill="var(--card)" />
              <circle cx="204" cy="138" r="14" fill="var(--txt)" />
              <circle cx="204" cy="138" r="5" fill="var(--card)" />
            </g>
          </g>
        ) : (
          <g className={final ? undefined : 'mo-float'}>
            <path d="M34 30L60 18l26 12-26 12Z" fill="var(--soft)" />
            <path d="M34 30v24l26 12V42Z" fill="var(--card)" />
            <path d="M86 30v24L60 66V42Z" fill="var(--soft)" />
            <path d="M47 24l26 12" stroke="#39ff88" strokeWidth="6" strokeLinecap="butt" />
          </g>
        )}
        {status === 'PENDING' && (
          <g>
            <circle cx="94" cy="20" r="12" fill="var(--card)" />
            <path d="M94 13v7l5 3" />
          </g>
        )}
        {status === 'CONFIRMED' && (
          <g>
            <circle cx="94" cy="22" r="11" fill="#39ff88" />
            <path d="M88 22l4 4 8-8" />
          </g>
        )}
        {status === 'PROCESSING' && (
          <g>
            <circle className="mo-orbit" cx="94" cy="22" r="15" stroke="var(--acc)" strokeDasharray="3 4" strokeWidth="2" />
            <circle cx="94" cy="22" r="10" fill="var(--card)" />
            <circle cx="94" cy="22" r="3.5" fill="#39ff88" />
          </g>
        )}
        {status === 'FINISHPROCESSING' && (
          <g>
            <path d="M94 42V12" />
            <path d="M94 12h16l-5 7 5 7H94z" fill="#39ff88" />
          </g>
        )}
        {status === 'DELIVERED' && (
          <g>
            <circle cx="94" cy="22" r="13" fill="#39ff88" />
            <path d="M87 22l5 5 9-10" strokeWidth="3" />
          </g>
        )}
        {status === 'CANCELLED' && (
          <g>
            <circle cx="94" cy="22" r="12" fill="#fb7185" />
            <path d="M88 16l12 12M100 16l-12 12" strokeWidth="3" />
          </g>
        )}
      </g>
      <Sparkle x={14} y={20} s={0.6} />
      <Sparkle x={108} y={60} s={0.55} delay={0.9} fill="var(--card)" />
    </svg>
  );
});

const EmptyArt = memo(({ error = false }) => (
  <svg viewBox="0 0 240 200" className="h-32 w-auto max-w-full sm:h-40" aria-hidden="true" focusable="false" fill="none">
    <circle cx="120" cy="96" r="80" fill="var(--soft)" />
    <circle className="mo-orbit" cx="120" cy="96" r="58" stroke="var(--acc)" strokeOpacity=".5" strokeWidth="2" strokeDasharray="4 7" />
    <ellipse cx="120" cy="178" rx="52" ry="6" fill="var(--txt)" opacity=".12" />
    <Sparkle x={44} y={62} />
    <Sparkle x={198} y={48} s={0.7} delay={0.8} fill="var(--card)" />
    <Sparkle x={204} y={134} s={0.9} delay={1.4} />
    <circle cx="38" cy="130" r="5" fill="var(--card)" stroke="var(--txt)" strokeWidth="2" />
    <g className="mo-float" stroke="var(--txt)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
      <path d="M72 78L120 56l48 22-48 22Z" fill="var(--soft)" />
      <path d="M72 78v52l48 24v-54Z" fill="var(--card)" />
      <path d="M168 78v52l-48 24v-54Z" fill="var(--soft)" />
      <path d="M96 67l48 22" stroke="#39ff88" strokeWidth="8" strokeLinecap="butt" />
    </g>
    {error ? (
      <g transform="translate(172 124)" stroke="var(--txt)" strokeLinejoin="round" strokeLinecap="round">
        <path d="M0 -22L22 16H-22Z" fill="#fbbf24" strokeWidth="3" />
        <path d="M0 -8v12" strokeWidth="3.5" />
        <circle cy="10" r="2.2" fill="var(--txt)" strokeWidth="0" />
      </g>
    ) : (
      <g stroke="var(--txt)" strokeWidth="3.5" strokeLinecap="round">
        <circle cx="172" cy="128" r="19" fill="var(--card)" fillOpacity=".9" />
        <path d="M186 142l15 15" />
      </g>
    )}
  </svg>
));

const Sk = ({ className = '' }) => (
  <div
    aria-hidden="true"
    className={`rounded-xl bg-[color:var(--bone-a)] bg-[linear-gradient(100deg,var(--bone-a)_30%,var(--bone-b)_50%,var(--bone-a)_70%)] bg-[length:220%_100%] [animation:moShimmer_1.1s_linear_infinite] motion-reduce:[animation:none] ${className}`}
  />
);

const ItemThumb = memo(({ raw, name, priority }) => {
  const { src: hookSrc, failed, onError: hookError } = useResolvedImage(raw);
  const direct = useMemo(() => {
    if (!raw || typeof raw !== 'string') return '';
    const path = /^(https?:)?\/\//i.test(raw) || raw.startsWith('/') ? raw : `/${raw}`;
    try { return String(resolveImageSrc(path) || path); } catch { return ''; }
  }, [raw]);
  const usingDirect = !hookSrc;
  const src = useMemo(() => safeImgSrc(hookSrc || direct), [hookSrc, direct]);
  const [directBad, setDirectBad] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const imgRef = useRef(null);

  useEffect(() => { setDirectBad(false); }, [raw]);
  useEffect(() => {
    const el = imgRef.current;
    setLoaded(!!(el && el.complete && el.naturalWidth > 0));
  }, [src]);

  const onError = useCallback((e) => {
    if (usingDirect) setDirectBad(true);
    else hookError?.(e);
  }, [usingDirect, hookError]);
  const showArt = !src || (usingDirect ? directBad : failed);

  return (
    <div className="relative h-14 w-14 flex-none overflow-hidden rounded-xl border border-solid border-[color:var(--bd)] bg-white sm:h-16 sm:w-16">
      {showArt ? (
        <div className="absolute inset-0 flex items-center justify-center bg-[color:var(--soft)]"><Illo className="h-8 w-8" /></div>
      ) : (
        <>
          {!loaded && <Sk className="absolute inset-0 !rounded-none" />}
          <img
            key={src} ref={imgRef} src={src} alt={name || ''} width={64} height={64}
            loading={priority ? 'eager' : 'lazy'} decoding="async" fetchpriority={priority ? 'high' : 'low'}
            referrerPolicy="no-referrer" crossOrigin="anonymous" draggable={false}
            onLoad={() => setLoaded(true)} onError={onError}
            className={`absolute inset-0 h-full w-full object-contain p-1 transition-opacity duration-300 motion-reduce:transition-none ${loaded ? 'opacity-100' : 'opacity-0'}`}
          />
        </>
      )}
    </div>
  );
});

const OrderCard = memo(({ order, priority, t, onCancel }) => {
  const [expanded, setExpanded] = useState(false);
  const items = order.orderItems;
  const shown = expanded || items.length <= PREVIEW_ITEMS ? items : items.slice(0, PREVIEW_ITEMS);
  const extra = items.length - PREVIEW_ITEMS;
  const canCancel = !FINAL.has(order.status);
  const delivered = order.status === 'DELIVERED';
  const payment = order.paymentMethod.replace(/_/g, ' ');
  const cancel = useCallback(() => onCancel(order.id), [onCancel, order.id]);
  const toggle = useCallback(() => setExpanded((v) => !v), []);
  return (
    <article data-card="" aria-label={`${t('order', 'Order')} ${shortIdOf(order.id)}`} className={`mo-row flex flex-col ${CARD} ${delivered ? 'mo-done' : ''}`}>
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-solid border-[color:var(--line)] px-3 py-2.5 sm:px-4">
        <b dir="ltr" className="text-sm font-bold tabular-nums text-[color:var(--good)]">#{shortIdOf(order.id)}</b>
        <span className="text-xs font-medium text-[color:var(--mut)]">{order._ts ? formatDate(order._ts) : '—'}</span>
        {payment && <span className="min-w-0 truncate text-xs font-medium text-[color:var(--mut)]">{payment}</span>}
        <span className="ms-auto inline-flex items-center gap-1.5 rounded-full border border-solid border-[color:var(--line)] px-2.5 py-0.5 text-[11px] font-bold leading-4">
          <span aria-hidden="true" className={`h-2 w-2 rounded-full ${DOT[order.status] || 'bg-amber-400'}`} />
          {t(`status_${order.status}`, humanize(order.status))}
        </span>
      </header>

      <div className="mo-dots flex items-center justify-between gap-3 overflow-hidden border-b border-solid border-[color:var(--line)] bg-[color:var(--soft)] px-3 sm:px-4">
        <p className="min-w-0 text-sm font-bold leading-5">{t(STATUS_MSG[order.status][0], STATUS_MSG[order.status][1])}</p>
        <StatusArt status={order.status} className="h-[72px] w-auto flex-none" />
      </div>

      <ul className="divide-y divide-solid divide-[color:var(--line)] px-3 sm:px-4">
        {shown.length === 0 && <li className="py-4 text-center text-sm font-semibold text-[color:var(--mut)]">{t('noItems', 'No items')}</li>}
        {shown.map((it, i) => (
          <li key={it.id ?? i} className="flex items-center gap-3 py-2.5">
            <ItemThumb raw={it._img} name={it.productName} priority={priority && i === 0} />
            <div className="min-w-0 flex-1">
              <p className="line-clamp-1 text-sm font-semibold leading-5">{it.productName || '—'}</p>
              <p className="truncate text-xs text-[color:var(--mut)]">{it.shopName || '—'}</p>
              <p dir="ltr" className="text-xs text-[color:var(--mut)] rtl:text-end">{it.quantity} × {money(it.priceAtCheckout)}</p>
            </div>
            <b dir="ltr" className="flex-none text-sm font-bold tabular-nums">{money(it.priceAtCheckout * it.quantity)}</b>
          </li>
        ))}
      </ul>

      <footer className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-solid border-[color:var(--line)] px-3 py-1.5 sm:px-4">
        <div className="flex items-center gap-1">
          {canCancel && (
            <button type="button" onClick={cancel} className={BTN_BAD}>
              <FiX aria-hidden="true" size={14} strokeWidth={3} /> {t('cancelOrder', 'Cancel order')}
            </button>
          )}
          {extra > 0 && (
            <button type="button" onClick={toggle} aria-expanded={expanded} className={`${BTN_BAD} !text-[color:var(--txt)]`}>
              {expanded ? t('showLess', 'Show less') : `+${extra} ${t('items', 'items')}`}
              <FiChevronDown aria-hidden="true" size={14} className={`transition-transform duration-150 motion-reduce:transition-none ${expanded ? 'rotate-180' : ''}`} />
            </button>
          )}
        </div>
        <p className="flex items-baseline gap-2">
          <span className="text-xs text-[color:var(--mut)]">{t('total', 'Total')}</span>
          <b dir="ltr" className="text-base font-extrabold tabular-nums">{order._price > 0 ? money(order._price) : '—'}</b>
        </p>
      </footer>
    </article>
  );
});

const PeriodSelect = memo(({ value, onChange, options, label, className = '', up = false }) => {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const rootRef = useRef(null);
  const btnRef = useRef(null);
  const listRef = useRef(null);
  const uid = useId();
  const selectedIdx = options.findIndex((o) => o.value === value);
  const current = options[selectedIdx];

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (!rootRef.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', onDown, { passive: true });
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  useEffect(() => { if (open) setActive(Math.max(0, selectedIdx)); }, [open, selectedIdx]);
  useEffect(() => { if (open) listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' }); }, [open, active]);

  const choose = (i) => {
    const o = options[i];
    if (o) onChange(o.value);
    setOpen(false);
    btnRef.current?.focus();
  };

  const onKeyDown = (e) => {
    const last = options.length - 1;
    switch (e.key) {
      case 'ArrowDown': e.preventDefault(); if (!open) setOpen(true); else setActive((i) => Math.min(i + 1, last)); break;
      case 'ArrowUp': e.preventDefault(); if (!open) setOpen(true); else setActive((i) => Math.max(i - 1, 0)); break;
      case 'Home': if (open) { e.preventDefault(); setActive(0); } break;
      case 'End': if (open) { e.preventDefault(); setActive(last); } break;
      case 'Enter': case ' ': e.preventDefault(); if (open) choose(active); else setOpen(true); break;
      case 'Escape': if (open) { e.preventDefault(); setOpen(false); } break;
      case 'Tab': setOpen(false); break;
      default:
    }
  };

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        ref={btnRef} type="button" aria-label={label} aria-haspopup="listbox" aria-expanded={open}
        aria-controls={open ? `${uid}-list` : undefined} aria-activedescendant={open ? `${uid}-o${active}` : undefined}
        onClick={() => setOpen((v) => !v)} onKeyDown={onKeyDown}
        className={`${FIELD} cursor-pointer select-none justify-between gap-2 px-3 text-start text-sm font-semibold transition-[background-color,transform] duration-150 hover:bg-[color:var(--soft)] active:scale-[.98] ${MOTION_SAFE} ${open ? '!bg-[color:var(--soft)]' : ''}`}
      >
        <span className="truncate">{current?.label}</span>
        <FiChevronDown aria-hidden="true" size={16} className={`flex-none transition-transform duration-150 motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <ul
          ref={listRef} id={`${uid}-list`} role="listbox" aria-label={label} tabIndex={-1} data-lenis-prevent=""
          className={`${POPUP} mo-sb absolute end-0 ${up ? 'bottom-full mb-2' : 'top-full mt-2'} max-h-64 min-w-full overflow-y-auto p-1.5`}
        >
          {options.map((o, i) => (
            <li
              key={o.value} id={`${uid}-o${i}`} role="option" aria-selected={o.value === value}
              onPointerEnter={() => setActive(i)} onClick={() => choose(i)}
              className={`${POPUP_ROW} min-h-10 justify-between gap-3 whitespace-nowrap rounded-lg px-3 text-sm font-semibold ${o.value === value ? SELECTED : i === active ? 'bg-[color:var(--hover)]' : ''}`}
            >
              <span>{o.label}</span>
              {o.value === value && <FiCheck aria-hidden="true" size={15} strokeWidth={3} className="flex-none" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
});

const ConfirmDialog = memo(({ dlg, onAnswer }) => {
  const ref = useRef(null);
  useEffect(() => {
    const prevFocus = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.focus({ preventScroll: true });
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); onAnswer(false); return; }
      if (e.key !== 'Tab') return;
      const nodes = ref.current?.querySelectorAll('button:not([disabled])');
      if (!nodes?.length) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
      prevFocus?.focus?.({ preventScroll: true });
    };
  }, [onAnswer]);
  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-[rgba(2,12,8,.72)]" onClick={() => onAnswer(false)} aria-hidden="true" />
      <div ref={ref} tabIndex={-1} role="alertdialog" aria-modal="true" aria-label={dlg.title} className={`mo-pop relative w-full max-w-sm p-5 text-center outline-none ${CARD}`}>
        <Illo className="mx-auto h-14 w-14" />
        <h2 className="mt-2 text-lg font-extrabold">{dlg.title}</h2>
        <p className="mx-auto mt-1.5 max-w-xs text-sm font-medium text-[color:var(--mut)]">{dlg.text}</p>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <button type="button" onClick={() => onAnswer(false)} className={BTN_NEUTRAL}>{dlg.cancelText}</button>
          <button type="button" onClick={() => onAnswer(true)} className="inline-flex min-h-10 cursor-pointer items-center justify-center rounded-xl border border-solid border-[color:var(--bad)] bg-[color:var(--bad)] px-4 text-sm font-bold text-white transition-transform duration-150 active:scale-95 motion-reduce:transition-none focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ring)]">{dlg.confirmText}</button>
        </div>
      </div>
    </div>
  );
});

const useConfirm = () => {
  const [dlg, setDlg] = useState(null);
  const resolver = useRef(null);
  const ask = useCallback((opts) => new Promise((resolve) => {
    resolver.current?.(false);
    resolver.current = resolve;
    setDlg(opts);
  }), []);
  const answer = useCallback((v) => {
    resolver.current?.(v);
    resolver.current = null;
    setDlg(null);
  }, []);
  return { dlg, ask, answer };
};

const Pagination = memo(({ page, total, count, pageSize, onChange, onSize, t }) => {
  const pages = useMemo(() => getPageWindow(page, total), [page, total]);
  const sizeOptions = useMemo(
    () => PAGE_SIZES.map((n) => ({ value: n, label: `${n} ${t('rows', 'rows')}` })),
    [t],
  );
  if (count === 0) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, count);
  const base = `inline-flex h-9 min-w-9 cursor-pointer items-center justify-center rounded-lg border border-solid px-2 text-sm font-bold tabular-nums transition-[transform,background-color] duration-150 active:scale-90 disabled:pointer-events-none disabled:opacity-40 ${MOTION_SAFE} ${FOCUS}`;
  const idle = `${base} border-[color:var(--bd)] bg-[color:var(--card)] hover:bg-[color:var(--soft)]`;
  const on = `${base} border-[#39ff88] bg-[#39ff88] text-[#052e1e]`;

  return (
    <nav aria-label={t('pagination', 'Pagination')} className="flex flex-col items-center justify-center gap-3 pt-6">
      {total > 1 && (
        <ul className="flex flex-wrap items-center justify-center gap-1.5">
          <li>
            <button type="button" className={idle} disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label={t('prevPage', 'Previous page')}>
              <FiChevronLeft aria-hidden="true" size={18} className="rtl:rotate-180" />
            </button>
          </li>
          {pages.map((p) => (
            <li key={p} className={typeof p === 'number' && Math.abs(p - page) > 1 && p !== 1 && p !== total ? 'hidden sm:block' : undefined}>
              {typeof p === 'number' ? (
                <button
                  type="button" onClick={() => p !== page && onChange(p)}
                  aria-current={p === page ? 'page' : undefined}
                  aria-label={`${t('page', 'Page')} ${p}`}
                  className={p === page ? on : idle}
                >{p}</button>
              ) : (
                <span aria-hidden="true" className="inline-flex h-9 w-6 items-center justify-center text-[color:var(--mut)]">…</span>
              )}
            </li>
          ))}
          <li>
            <button type="button" className={idle} disabled={page >= total} onClick={() => onChange(page + 1)} aria-label={t('nextPage', 'Next page')}>
              <FiChevronRight aria-hidden="true" size={18} className="rtl:rotate-180" />
            </button>
          </li>
        </ul>
      )}
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-[color:var(--mut)]">{t('rowsPerPage', 'Rows per page')}</span>
          <PeriodSelect value={pageSize} onChange={onSize} options={sizeOptions} label={t('rowsPerPage', 'Rows per page')} className="w-28" up />
        </div>
        <p dir="ltr" className="text-xs font-semibold tabular-nums text-[color:var(--mut)]">{from}–{to} / {count}</p>
      </div>
    </nav>
  );
});

const OrderSkeleton = () => (
  <div aria-hidden="true" className={`flex flex-col gap-3 p-3 ${CARD}`}>
    <div className="flex items-center gap-4"><Sk className="h-4 w-20" /><Sk className="h-4 w-24" /><Sk className="ms-auto h-5 w-20 !rounded-full" /></div>
    <div className="flex items-center gap-3">
      <Sk className="h-14 w-14 flex-none" />
      <div className="min-w-0 flex-1 space-y-2"><Sk className="h-4 w-4/5" /><Sk className="h-3 w-1/3" /></div>
    </div>
    <Sk className="ms-auto h-5 w-28" />
  </div>
);

const MyOrdersContent = ({ darkMode = false }) => {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const language = useAppLanguage();
  const t = useCallback((k, fallback) => tr(language, k, fallback), [language]);
  const { dlg, ask, answer } = useConfirm();
  const token = useAuthGuard();

  const [text, setText] = useState('');
  const [period, setPeriod] = useState('3m');
  const [params, setParams] = useSearchParams();
  const rawSize = Number(params.get('size'));
  const pageSize = PAGE_SIZES.includes(rawSize) ? rawSize : PAGE_SIZE;
  const page = parsePositiveInt(params.get('page'), 1, MAX_ORDERS);
  const rootRef = useRef(null);
  const headingRef = useRef(null);
  const lenisRef = useRef(null);
  const cancellingRef = useRef(new Set());
  const debouncedSearch = useDebounced(text, SEARCH_DEBOUNCE_MS);

  const setQuery = useCallback((next) => {
    setParams((prev) => {
      const p = new URLSearchParams(prev);
      for (const [k, v] of Object.entries(next)) {
        if (v == null || (k === 'page' && v === 1) || (k === 'size' && v === PAGE_SIZE)) p.delete(k);
        else p.set(k, String(v));
      }
      return p;
    }, { replace: true });
  }, [setParams]);

  useEffect(() => { document.title = 'Orders | Tech-Restore'; }, []);

  useEffect(() => {
    if (prefersReducedMotion()) return undefined;
    const lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
    lenisRef.current = lenis;
    const tick = (time) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  useEffect(() => {
    const lenis = lenisRef.current;
    if (!lenis) return;
    if (dlg) lenis.stop();
    else lenis.start();
  }, [dlg]);

  useEffect(() => {
    if (prefersReducedMotion() || !rootRef.current) return undefined;
    const ctx = gsap.context(() => {
      gsap.from('[data-hero]', { autoAlpha: 0, y: 14, duration: 0.45, ease: 'power2.out', stagger: 0.08, clearProps: 'opacity,visibility,transform' });
    }, rootRef);
    return () => ctx.revert();
  }, []);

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
  const periodOptions = useMemo(() => PERIODS.map(([value, label]) => ({ value, label: t(`period_${value}`, label) })), [t]);

  const filtered = useMemo(() => {
    const term = debouncedSearch.trim().toLowerCase();
    const months = PERIOD_MONTHS[period] || 0;
    const cutoff = months ? Date.now() - months * MONTH_MS : 0;
    return enriched
      .filter((o) => (!cutoff || o._ts >= cutoff) && (!term || o._q.includes(term)))
      .sort((a, b) => b._ts - a._ts);
  }, [enriched, debouncedSearch, period]);

  const filterKey = `${debouncedSearch}|${period}`;
  const prevKey = useRef(filterKey);
  useEffect(() => {
    if (prevKey.current === filterKey) return;
    prevKey.current = filterKey;
    setQuery({ page: 1 });
  }, [filterKey, setQuery]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const current = Math.min(page, totalPages);
  const pageItems = useMemo(
    () => filtered.slice((current - 1) * pageSize, current * pageSize),
    [filtered, current, pageSize],
  );
  const loading = isLoading || !token;

  useEffect(() => {
    if (!loading && !isError && page !== current) setQuery({ page: current });
  }, [loading, isError, page, current, setQuery]);

  const animKey = useMemo(() => pageItems.map((o) => o.id).join('|'), [pageItems]);
  useEffect(() => {
    if (loading || isError || !animKey || prefersReducedMotion() || !rootRef.current) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        '[data-card]',
        { autoAlpha: 0, y: 16 },
        { autoAlpha: 1, y: 0, duration: 0.38, ease: 'power2.out', stagger: 0.045, clearProps: 'opacity,visibility,transform' },
      );
    }, rootRef);
    return () => ctx.revert();
  }, [animKey, loading, isError]);

  const changePage = useCallback((p) => {
    setQuery({ page: p });
    if (lenisRef.current) lenisRef.current.scrollTo(0, { duration: 0.8 });
    else window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    headingRef.current?.focus({ preventScroll: true });
  }, [setQuery]);

  const changeSize = useCallback((n) => setQuery({ size: n, page: 1 }), [setQuery]);

  const cancelOrder = useCallback(async (id) => {
    const sid = String(id);
    if (!ID_RE.test(sid) || cancellingRef.current.has(sid)) return;
    cancellingRef.current.add(sid);
    try {
      const ok = await ask({
        title: t('cancelOrderTitle', 'Cancel order?'),
        text: 'The order will be cancelled and this cannot be undone.',
        confirmText: 'Yes, cancel order',
        cancelText: 'Keep order',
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

  const goShop = useCallback(() => navigate('/devices'), [navigate]);
  const onSearch = useCallback((e) => setText(sanitizeSearch(e.target.value)), []);
  const onSearchKey = useCallback((e) => { if (e.key === 'Escape') setText(''); }, []);
  const clearSearch = useCallback(() => setText(''), []);

  let content;
  if (loading) {
    content = (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3" aria-busy="true" role="status">
        <span className="sr-only">{t('loading', 'Loading…')}</span>
        {SK_ROWS.map((i) => <OrderSkeleton key={i} />)}
      </div>
    );
  } else if (isError) {
    content = (
      <div className="flex flex-col items-center gap-1.5 px-4 py-8 text-center" role="alert">
        <EmptyArt error />
        <h2 className="text-lg font-extrabold">Could not load your orders</h2>
        <p className="text-sm font-medium text-[color:var(--mut)]">Check your connection and try again.</p>
        <button type="button" onClick={() => refetch()} className={`${BTN} mt-2`}>Try again</button>
      </div>
    );
  } else if (filtered.length === 0) {
    content = (
      <div className="flex flex-col items-center gap-1.5 px-4 py-8 text-center">
        <EmptyArt />
        <h2 className="text-lg font-extrabold">{t('noItemsFound', 'No items found')}</h2>
        <p className="max-w-md text-sm font-medium text-[color:var(--mut)]">
          {t('noItemsFoundHint', "We couldn't find any items that matched your search in the given time period")}
        </p>
        {enriched.length === 0 && <button type="button" onClick={goShop} className={`${BTN} mt-2`}>{t('startShopping', 'Start shopping')}</button>}
      </div>
    );
  } else {
    content = (
      <>
        <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-2 lg:grid-cols-3">
          {pageItems.map((o, i) => <OrderCard key={o.id} order={o} priority={i < 3} t={t} onCancel={cancelOrder} />)}
        </div>
        <Pagination page={current} total={totalPages} count={filtered.length} pageSize={pageSize} onChange={changePage} onSize={changeSize} t={t} />
      </>
    );
  }

  return (
    <div ref={rootRef} dir={languageDirection(language)} lang={language} className={`mo ${darkMode ? 'mo-dark' : ''} min-h-screen [overflow-x:clip]`}>
      <Toaster darkMode={darkMode} />
      <main className="mx-auto w-full max-w-7xl min-w-0 px-4 pb-32 pt-5 sm:px-6 md:pb-12">
        <section data-hero="" className={`mo-dots flex flex-col-reverse items-center justify-between gap-2 overflow-hidden px-5 py-4 sm:flex-row sm:px-8 ${CARD}`}>
          <div className="min-w-0 text-center sm:text-start">
            <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-extrabold leading-8 outline-none sm:text-3xl sm:leading-9">{t('orders', 'Orders')}</h1>
            <p className="mt-1 max-w-md text-sm font-medium text-[color:var(--mut)]">{t('ordersSubtitle', 'Track, review and manage everything you have ordered in one place.')}</p>
          </div>
          <HeroArt />
        </section>

        <div data-hero="" className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <label className={`${FIELD} gap-2 ps-3 pe-2 focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-[color:var(--ring)] sm:w-80`}>
            <FiSearch aria-hidden="true" size={18} className="flex-none" />
            <span className="sr-only">{t('search', 'Search')}</span>
            <input
              type="search" inputMode="search" enterKeyHint="search" value={text} maxLength={SEARCH_MAX}
              autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
              onChange={onSearch} onKeyDown={onSearchKey}
              placeholder={t('findItems', 'Find Items')}
              className="min-w-0 flex-1 bg-transparent text-base font-medium outline-none placeholder:text-[color:var(--mut)] sm:text-sm"
            />
            {text && (
              <button type="button" onClick={clearSearch} aria-label={t('clear', 'Clear')} className={`grid h-7 w-7 flex-none cursor-pointer place-items-center rounded-lg transition-colors duration-150 hover:bg-[color:var(--hover)] ${FOCUS}`}>
                <FiX aria-hidden="true" size={15} />
              </button>
            )}
          </label>
          <PeriodSelect value={period} onChange={setPeriod} options={periodOptions} label={t('period', 'Period')} className="sm:w-48" />
        </div>

        <p className="sr-only" aria-live="polite">{filtered.length} {filtered.length === 1 ? 'result' : 'results'}</p>
        <div className="mt-5">{content}</div>
      </main>
      {dlg && <ConfirmDialog dlg={dlg} onAnswer={answer} />}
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