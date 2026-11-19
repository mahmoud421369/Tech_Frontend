import React, {
  useState, useEffect, useRef, useMemo, useCallback, useId, useSyncExternalStore, memo,
} from 'react';
import {
  FiChevronDown, FiChevronUp, FiChevronLeft, FiChevronRight, FiX,
} from 'react-icons/fi';
import { useAppLanguage } from '../../common/utils/useAppLanguage';
import { getFontStyle } from '../../common/utils/shopFonts';
import shopAr from '../../common/ShopLocales/shopAr';
import shopEn from '../../common/ShopLocales/shopEn';

export const ROWS_OPTIONS = [5, 10, 25, 50];
export const POLL_MS = 60_000;
export const SEARCH_MAX = 60;
export const SPAN_MS = { today: 864e5, week: 6048e5, month: 2592e6 };

export const reducedMotion = () => typeof window !== 'undefined'
  && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export const REDUCED = reducedMotion();

export const DEFAULT_LABELS = {
  paginationAria: 'Pagination',
  prev: 'Previous',
  next: 'Next',
  close: 'Close',
  reset: 'Reset',
  apply: 'Apply',
  rows: '{n}',
  showing: '{range} / {total} {unit}',
  price: '{n}',
};

export const BTN = 'nb-btn';
export const BTN_MD = `${BTN} px-4 h-11 text-sm`;
export const BTN_ICON = `${BTN} w-10 h-10`;
export const BTN_PRIMARY = `${BTN} nb-btn-a px-4 h-11 text-sm`;
export const BTN_DANGER = `${BTN} nb-btn-danger px-4 h-11 text-sm`;
export const CARD = 'nb-card';
export const PANEL = 'nb-gray nb-line border-2 border-dotted';
export const FIELD = 'nb-input w-full h-11 px-3 text-base sm:text-sm font-semibold';
export const LABEL = 'nb-muted block text-xs font-bold rtl:tracking-normal mb-1.5';
export const TH = 'px-3 py-3 text-start text-xs font-extrabold rtl:tracking-normal';
export const FOCUS = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400';
export const ROW_CLS = 'nb-line border-b-2 last:border-b-0';

export const FLOAT_BASE = 'nb-muted pointer-events-none absolute start-3 z-[1] max-w-[calc(100%-1.5rem)] -translate-y-1/2 truncate px-1 font-bold transition-all duration-150 motion-reduce:transition-none';
export const FLOAT_REST = 'top-1/2 text-sm group-focus-within:top-0 group-focus-within:text-xs group-focus-within:bg-[var(--nb-card)] group-focus-within:text-[color:var(--nb-accent)]';
export const FLOAT_UP = 'top-0 text-xs bg-[var(--nb-card)] group-focus-within:text-[color:var(--nb-accent)]';

export const TONE_BG = {
  em: '#34d399',
  te: '#2dd4bf',
  sky: '#38bdf8',
  vi: '#a78bfa',
  am: '#fbbf24',
  ro: '#fb7185',
  teal: '#2dd4bf',
  lime: '#a3e635',
  cyan: '#22d3ee',
  red: '#fb7185',
  amber: '#fbbf24',
};

const INK = '#04261a';

export const STATUS_STYLE = {
  PENDING: { hex: '#f59e0b', ink: INK },
  SUBMITTED: { hex: '#f59e0b', ink: INK },
  PROCESSING: { hex: '#3b82f6', ink: '#ffffff' },
  IN_PROGRESS: { hex: '#3b82f6', ink: '#ffffff' },
  SHIPPED: { hex: '#6366f1', ink: '#ffffff' },
  DELIVERED: { hex: '#10b981', ink: INK },
  COMPLETED: { hex: '#34d399', ink: INK },
  REJECTED: { hex: '#ef4444', ink: '#ffffff' },
  CANCELLED: { hex: '#ef4444', ink: '#ffffff' },
};
const FALLBACK_STATUS = { hex: '#9ca3af', ink: INK };
export const normStatus = (s) => (s ? String(s).toUpperCase() : '');
export const getStatusStyle = (s) => STATUS_STYLE[normStatus(s)] || FALLBACK_STATUS;

export const NB_CSS = `
:root{--nb-bg:#f9fafb;--nb-card:#ffffff;--nb-ink:#04261a;--nb-muted:#47665a;--nb-line:#04261a;--nb-shadow:#04261a;--nb-gray:#e8ebe9;--nb-dot:#04261a;--nb-accent:#10b981;--nb-btn:#059669;--nb-on:#ffffff}
:root.dark{--nb-bg:#141414;--nb-card:#2a2a2a;--nb-ink:#ffffff;--nb-muted:#b0b0b0;--nb-line:#000000;--nb-shadow:#000000;--nb-gray:#1e1e1e;--nb-dot:#3f3f3f;--nb-accent:#39ff88;--nb-btn:#39ff88;--nb-on:#022c22}
html.lenis,html.lenis body{height:auto}
.lenis.lenis-smooth{scroll-behavior:auto!important}
.lenis.lenis-stopped{overflow:hidden}
[data-lenis-prevent]{overscroll-behavior:contain}
.nb-page{background:var(--nb-bg);color:var(--nb-ink);font-size:14px;line-height:1.5}
.nb-gray{background:var(--nb-gray)}
.nb-muted{color:var(--nb-muted)}
.nb-ic{color:var(--nb-accent)}
.nb-line{border-color:var(--nb-line)}
.nb-card{background:var(--nb-card);color:var(--nb-ink);border:2px solid var(--nb-line);box-shadow:3px 3px 0 var(--nb-shadow);transition:transform .15s ease,box-shadow .15s ease}
.nb-lift:hover{transform:translate(-1px,-1px);box-shadow:4px 4px 0 var(--nb-shadow)}
.nb-bar{display:inline-block;width:40px;height:12px;background:var(--nb-accent);border:2px solid var(--nb-line)}
.nb-chip{display:inline-flex;align-items:center;gap:5px;background:var(--nb-card);color:var(--nb-ink);border:2px solid var(--nb-line);padding:2px 9px;font-size:12px;font-weight:800;line-height:1.5;white-space:nowrap}
.nb-chip-n{background:var(--nb-gray);color:var(--nb-muted);border-style:dashed}
.nb-ico{display:inline-flex;align-items:center;justify-content:center;flex:none;border:2px solid var(--nb-line);color:#04261a}
.nb-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;background:var(--nb-card);color:var(--nb-ink);border:2px solid var(--nb-line);box-shadow:2px 2px 0 var(--nb-shadow);font-weight:700;cursor:pointer;touch-action:manipulation;transition:transform .12s ease,box-shadow .12s ease,background-color .12s ease}
.nb-btn:hover:not(:disabled){transform:translate(-1px,-1px);box-shadow:3px 3px 0 var(--nb-shadow)}
.nb-btn:active:not(:disabled){transform:translate(1px,1px);box-shadow:0 0 0 var(--nb-shadow)}
.nb-btn:disabled{opacity:.45;cursor:not-allowed}
.nb-btn-a,.nb-btn-on{background:var(--nb-btn);color:var(--nb-on)}
.nb-btn-danger{background:#ef4444;color:#fff}
.nb-btn:focus-visible,.nb-field:focus-within{outline:3px solid var(--nb-accent);outline-offset:2px}
.nb-field{background:var(--nb-card);color:var(--nb-ink);border:2px solid var(--nb-line);box-shadow:2px 2px 0 var(--nb-shadow)}
.nb-input{background:var(--nb-card);color:var(--nb-ink);border:2px solid var(--nb-line);box-shadow:2px 2px 0 var(--nb-shadow);outline:none}
.nb-input:focus{outline:3px solid var(--nb-accent);outline-offset:2px}
.nb-input::placeholder{opacity:.65}
.nb-page select option{background:var(--nb-card);color:var(--nb-ink)}
.nb-menu{background:var(--nb-card);color:var(--nb-ink);border:2px solid var(--nb-line);box-shadow:3px 3px 0 var(--nb-shadow)}
.nb-opt{display:flex;width:100%;align-items:center;justify-content:space-between;gap:8px;padding:11px 14px;font-size:14px;font-weight:700;text-align:start;cursor:pointer}
.nb-opt:hover{background:var(--nb-gray)}
.nb-opt[aria-selected=true]{background:var(--nb-btn);color:var(--nb-on)}
.nb-rows>tr+tr{border-top:2px dotted var(--nb-dot)}
.nb-rows>tr:hover{background:var(--nb-gray)}
.nb-track{height:12px;background:var(--nb-gray);border:2px solid var(--nb-line);overflow:hidden}
@keyframes nbFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
@keyframes nbTwinkle{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.35;transform:scale(.8)}}
@keyframes nbBob{0%,100%{transform:translate(0,0) rotate(0deg)}50%{transform:translate(-4px,-5px) rotate(-5deg)}}
@keyframes nbScan{0%,100%{transform:translateY(0);opacity:.0}15%{opacity:.9}50%{transform:translateY(58px);opacity:.9}85%{opacity:.0}}
@keyframes nbFade{from{opacity:0}to{opacity:1}}
.nb-fade{animation:nbFade .2s ease-out both}
.nb-float{animation:nbFloat 4s ease-in-out infinite}
.nb-twinkle{transform-box:fill-box;transform-origin:center;animation:nbTwinkle 2.4s ease-in-out infinite}
.nb-twinkle-b{animation-delay:.8s}
.nb-twinkle-c{animation-delay:1.6s}
.nb-bob{transform-box:fill-box;transform-origin:center;animation:nbBob 3.6s ease-in-out infinite}
.nb-scan{animation:nbScan 4.2s ease-in-out infinite}
@media (prefers-reduced-motion:reduce){.nb-card,.nb-btn{transition:none}.nb-lift:hover,.nb-btn:hover:not(:disabled),.nb-btn:active:not(:disabled){transform:none}.nb-float,.nb-twinkle,.nb-bob,.nb-scan,.nb-fade{animation:none}.nb-scan{opacity:0}}
`;

const SCROLL_BASE = `
  .slim-scroll { scrollbar-width: thin; scrollbar-color: rgba(52,211,153,.6) transparent; }
  .slim-scroll::-webkit-scrollbar { width: 6px; height: 6px; }
  .slim-scroll::-webkit-scrollbar-track { background: transparent; }
  .slim-scroll::-webkit-scrollbar-thumb { background: rgba(52,211,153,.55); }
  .slim-scroll::-webkit-scrollbar-thumb:hover { background: #34d399; }
`;

export const SCROLL_CSS = SCROLL_BASE + NB_CSS;

const FORMATS = {};
export const getFormats = (locale) => (FORMATS[locale] ||= {
  date: new Intl.DateTimeFormat(locale, { day: '2-digit', month: 'short', year: 'numeric' }),
  time: new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }),
  full: new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }),
  number: new Intl.NumberFormat(locale),
});

const COLLATORS = {};
export const getCollator = (locale) => (COLLATORS[locale] ||= new Intl.Collator(locale));

let gsapLib = null;
let gsapLoading = null;
let lenisInstance = null;
let lenisUsers = 0;
let lenisCleanup = null;

export const loadGsap = () => {
  if (!gsapLoading) {
    gsapLoading = import('gsap')
      .then((m) => { gsapLib = m.gsap || m.default; return gsapLib; })
      .catch(() => { gsapLoading = null; return null; });
  }
  return gsapLoading;
};

export const getGsap = () => gsapLib;
export const getLenis = () => lenisInstance;

export const scrollToEl = (el, offset = -88) => {
  if (!el) return;
  if (lenisInstance) lenisInstance.scrollTo(el, { offset, duration: 0.8 });
  else el.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
};

export const useSmoothScroll = () => {
  useEffect(() => {
    if (reducedMotion()) return undefined;
    lenisUsers += 1;
    if (!lenisInstance) {
      Promise.all([import('lenis'), loadGsap()]).then(([mod, gsap]) => {
        if (lenisUsers <= 0 || lenisInstance || !gsap) return;
        const Lenis = mod.default || mod.Lenis;
        const lenis = new Lenis({ lerp: 0.1, smoothWheel: true, anchors: false });
        const tick = (time) => lenis.raf(time * 1000);
        lenisInstance = lenis;
        gsap.ticker.add(tick);
        gsap.ticker.lagSmoothing(0);
        lenisCleanup = () => {
          gsap.ticker.remove(tick);
          lenis.destroy();
          lenisInstance = null;
          lenisCleanup = null;
        };
      }).catch(() => {});
    }
    return () => {
      lenisUsers -= 1;
      if (lenisUsers <= 0) {
        lenisUsers = 0;
        lenisCleanup?.();
      }
    };
  }, []);
};

export const useLockScroll = () => {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    lenisInstance?.stop();
    return () => {
      document.body.style.overflow = prev;
      lenisInstance?.start();
    };
  }, []);
};

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

export const useFocusTrap = (ref) => {
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const prev = document.activeElement;
    const list = () => [...el.querySelectorAll(FOCUSABLE)].filter((n) => n.offsetParent !== null || n === document.activeElement);
    const first = el.querySelector('[data-autofocus]') || list()[0] || el;
    first.focus({ preventScroll: true });
    const onKey = (e) => {
      if (e.key !== 'Tab') return;
      const l = list();
      if (!l.length) { e.preventDefault(); return; }
      const a = l[0];
      const z = l[l.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    };
    el.addEventListener('keydown', onKey);
    return () => {
      el.removeEventListener('keydown', onKey);
      if (prev && prev.focus) prev.focus({ preventScroll: true });
    };
  }, [ref]);
};

export const useMedia = (query) => useSyncExternalStore(
  (cb) => {
    const m = window.matchMedia(query);
    m.addEventListener('change', cb);
    return () => m.removeEventListener('change', cb);
  },
  () => window.matchMedia(query).matches,
  () => true,
);

export const useShopLocale = () => {
  const language = useAppLanguage();
  return useMemo(() => {
    const isAr = language === 'ar';
    const L = isAr ? shopAr : shopEn;
    return {
      language,
      isAr,
      L,
      fm: getFormats(L.locale),
      dir: isAr ? 'rtl' : 'ltr',
      font: getFontStyle(language),
    };
  }, [language]);
};

const TPL_RE = /\{(\w+)\}/g;
const TPL_SPLIT_RE = /(\{\w+\})/g;
const TPL_PART_RE = /^\{(\w+)\}$/;
const SEARCH_STRIP_RE = /[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2066-\u2069<>]/g;
const MULTI_SPACE_RE = /\s{2,}/g;
const SAFE_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const CSV_DANGER_RE = /^[\s\u0000-\u001F]*[=+\-@]/;

export const tpl = (str, vars = {}) => (str == null
  ? ''
  : String(str).replace(TPL_RE, (_, k) => vars[k] ?? ''));

export const renderTpl = (str, vars = {}) => (str == null
  ? []
  : String(str).split(TPL_SPLIT_RE).map((part, i) => {
    const m = part.match(TPL_PART_RE);
    return m && m[1] in vars
      ? <React.Fragment key={i}>{vars[m[1]] ?? ''}</React.Fragment>
      : <React.Fragment key={i}>{part}</React.Fragment>;
  }));

export const toTs = (v) => { const t = new Date(v).getTime(); return Number.isNaN(t) ? 0 : t; };
export const fmt = (f, v) => { const t = toTs(v); return t ? f.format(t) : '—'; };
export const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
export const formatPrice = (p, template, nf) => tpl(template || DEFAULT_LABELS.price, { n: nf.format(num(p)) });

export const timeAgo = (v, tm = {}, nf) => {
  const t = toTs(v);
  if (!t) return '';
  const mins = Math.floor((Date.now() - t) / 60000);
  if (mins < 1) return tm.now ?? '';
  if (mins < 60) return tpl(tm.min, { n: nf.format(mins) });
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return tpl(tm.hour, { n: nf.format(hrs) });
  const days = Math.floor(hrs / 24);
  return days < 2 ? (tm.yesterday ?? '') : tpl(tm.days, { n: nf.format(days) });
};

export const sanitizeSearch = (v) => String(v ?? '')
  .replace(SEARCH_STRIP_RE, '')
  .replace(MULTI_SPACE_RE, ' ')
  .slice(0, SEARCH_MAX);

export const isSafeId = (id) => SAFE_ID_RE.test(String(id));

export const safePhone = (p) => {
  const s = String(p ?? '').trim();
  const digits = s.replace(/\D/g, '').slice(0, 19);
  if (!digits) return '';
  return s.startsWith('+') ? `+${digits}` : digits;
};

export const shortId = (id) => String(id ?? '').slice(0, 8);
export const errText = (err) => String(err?.response?.data?.message || '').slice(0, 120) || undefined;
export const upper = (v) => String(v ?? '').toUpperCase();

export const pageList = (cur, total) => {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = [...new Set([1, total, cur - 1, cur, cur + 1])]
    .filter((p) => p >= 1 && p <= total)
    .sort((a, b) => a - b);
  const out = [];
  pages.forEach((p, i) => { if (i && p - pages[i - 1] > 1) out.push(`gap${p}`); out.push(p); });
  return out;
};

export const csvCell = (v) => {
  let s = String(v ?? '').replace(/\u0000/g, '');
  if (CSV_DANGER_RE.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

let swalPromise = null;
const loadSwal = () => (swalPromise ||= import('sweetalert2').then((m) => m.default).catch((e) => { swalPromise = null; throw e; }));
export const confirmDialog = (o) => loadSwal().then((S) => S.fire({
  showCancelButton: true,
  heightAuto: false,
  scrollbarPadding: false,
  reverseButtons: document.dir === 'rtl',
  ...o,
}));

const darkListeners = new Set();
let darkObserver = null;
const subscribeDark = (cb) => {
  darkListeners.add(cb);
  if (!darkObserver && typeof document !== 'undefined') {
    darkObserver = new MutationObserver(() => darkListeners.forEach((l) => l()));
    darkObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  }
  return () => {
    darkListeners.delete(cb);
    if (!darkListeners.size && darkObserver) { darkObserver.disconnect(); darkObserver = null; }
  };
};
const getDarkSnapshot = () => document.documentElement.classList.contains('dark');
const getDarkServerSnapshot = () => false;

export const useDarkMode = () => useSyncExternalStore(subscribeDark, getDarkSnapshot, getDarkServerSnapshot);

export const useEscape = (fn, active = true) => {
  const ref = useRef(fn);
  useEffect(() => { ref.current = fn; }, [fn]);
  useEffect(() => {
    if (!active) return undefined;
    const h = (e) => { if (e.key === 'Escape') ref.current(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [active]);
};

export const useDismiss = (open, onClose) => {
  const ref = useRef(null);
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; }, [onClose]);
  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (e) => { if (ref.current && !ref.current.contains(e.target)) closeRef.current(); };
    const onKey = (e) => { if (e.key === 'Escape') closeRef.current(); };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return ref;
};

export const useInView = (margin = '240px') => {
  const ref = useRef(null);
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    if (seen || !ref.current) return undefined;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { setSeen(true); io.disconnect(); }
    }, { rootMargin: margin });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [seen, margin]);
  return [ref, seen];
};

export const NbStyles = memo(() => <style>{SCROLL_CSS}</style>);

export const ShopPage = memo(({ children, className = '' }) => {
  const { language, dir, font } = useShopLocale();
  useSmoothScroll();
  return (
    <div
      dir={dir}
      lang={language}
      style={font}
      className={`nb-page mt-16 min-h-screen overflow-x-hidden py-5 text-start sm:py-6 lg:ps-52 ${className}`}
    >
      <NbStyles />
      <div key={language} className="lang-fade mx-auto max-w-7xl space-y-5 px-3 sm:space-y-6 sm:px-6">
        {children}
      </div>
    </div>
  );
});

export const Spinner = memo(({ size = 20, className = '' }) => (
  <svg className={`animate-spin motion-reduce:animate-none ${className}`} width={size} height={size} viewBox="0 0 24 24" fill="none" role="presentation" aria-hidden="true">
    <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" className="opacity-20" />
    <path d="M21 12a9 9 0 00-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
  </svg>
));

export const EmptyIllustration = memo(({ className = 'h-40 w-auto sm:h-44' }) => {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const blob = `nb-blob-${uid}`;
  const glass = `nb-glass-${uid}`;
  const clip = `nb-clip-${uid}`;

  return (
    <svg viewBox="0 0 240 180" className={`nb-float ${className}`} fill="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={blob} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--nb-accent)" stopOpacity="0.32" />
          <stop offset="1" stopColor="var(--nb-accent)" stopOpacity="0.04" />
        </linearGradient>
        <linearGradient id={glass} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--nb-accent)" stopOpacity="0.38" />
          <stop offset="1" stopColor="var(--nb-accent)" stopOpacity="0.1" />
        </linearGradient>
        <clipPath id={clip}>
          <rect x="56" y="60" width="124" height="74" />
        </clipPath>
      </defs>

      <path d="M120 12c42 0 82 22 90 60s-12 72-52 88-94 10-120-26S6 56 46 30c20-13 46-18 74-18z" fill={`url(#${blob})`} />
      <ellipse cx="120" cy="92" rx="104" ry="76" stroke="var(--nb-dot)" strokeWidth="1.5" strokeDasharray="1 9" strokeLinecap="round" opacity="0.5" />
      <ellipse cx="116" cy="166" rx="68" ry="6" fill="var(--nb-line)" opacity="0.14" />

      <rect x="63" y="41" width="124" height="100" rx="14" fill="var(--nb-line)" />
      <rect x="56" y="34" width="124" height="100" rx="14" fill="var(--nb-card)" />
      <rect x="56" y="34" width="124" height="24" rx="14" fill="var(--nb-accent)" />
      <rect x="56" y="46" width="124" height="12" fill="var(--nb-accent)" />
      <circle cx="70" cy="46" r="3.5" fill="var(--nb-card)" />
      <circle cx="82" cy="46" r="3.5" fill="var(--nb-card)" opacity="0.75" />
      <circle cx="94" cy="46" r="3.5" fill="var(--nb-card)" opacity="0.5" />
      <rect x="130" y="42" width="38" height="8" rx="4" fill="var(--nb-card)" opacity="0.55" />
      <rect x="56" y="34" width="124" height="100" rx="14" stroke="var(--nb-line)" strokeWidth="3" />
      <line x1="56" y1="58" x2="180" y2="58" stroke="var(--nb-line)" strokeWidth="3" />

      <g>
        <circle cx="74" cy="76" r="7" fill="var(--nb-gray)" stroke="var(--nb-line)" strokeWidth="2" />
        <rect x="88" y="70" width="54" height="6" rx="3" fill="var(--nb-gray)" />
        <rect x="88" y="80" width="34" height="5" rx="2.5" fill="var(--nb-gray)" opacity="0.7" />
        <rect x="150" y="72" width="20" height="9" rx="4.5" fill="var(--nb-gray)" />

        <g opacity="0.65">
          <circle cx="74" cy="100" r="7" fill="var(--nb-gray)" stroke="var(--nb-line)" strokeWidth="2" strokeDasharray="3 3" />
          <rect x="88" y="94" width="44" height="6" rx="3" fill="var(--nb-gray)" />
          <rect x="88" y="104" width="28" height="5" rx="2.5" fill="var(--nb-gray)" opacity="0.7" />
          <rect x="150" y="96" width="20" height="9" rx="4.5" fill="var(--nb-gray)" />
        </g>

        <g opacity="0.35">
          <circle cx="74" cy="124" r="7" fill="var(--nb-gray)" stroke="var(--nb-line)" strokeWidth="2" strokeDasharray="2 3" />
          <rect x="88" y="118" width="38" height="6" rx="3" fill="var(--nb-gray)" />
          <rect x="150" y="120" width="20" height="9" rx="4.5" fill="var(--nb-gray)" />
        </g>
      </g>

      <g clipPath={`url(#${clip})`}>
        <rect className="nb-scan" x="56" y="62" width="124" height="3" fill="var(--nb-accent)" opacity="0.9" />
      </g>

      <g className="nb-bob">
        <circle cx="176" cy="126" r="25" fill="var(--nb-line)" />
        <line x1="190" y1="140" x2="206" y2="156" stroke="var(--nb-line)" strokeWidth="12" strokeLinecap="round" />
        <circle cx="171" cy="121" r="25" fill="var(--nb-card)" />
        <circle cx="171" cy="121" r="25" fill={`url(#${glass})`} />
        <line x1="185" y1="135" x2="200" y2="150" stroke="var(--nb-accent)" strokeWidth="6" strokeLinecap="round" />
        <circle cx="171" cy="121" r="25" stroke="var(--nb-line)" strokeWidth="3.5" />
        <path d="M156 113a17 17 0 0 1 12-10" stroke="var(--nb-card)" strokeWidth="3.5" strokeLinecap="round" opacity="0.9" />
        <path d="M163 114l16 16M179 114l-16 16" stroke="var(--nb-line)" strokeWidth="4" strokeLinecap="round" />
      </g>

      <g className="nb-twinkle">
        <path d="M30 52v18M21 61h18" stroke="#fbbf24" strokeWidth="4" strokeLinecap="round" />
      </g>
      <g className="nb-twinkle nb-twinkle-b">
        <circle cx="208" cy="48" r="5" fill="#a78bfa" stroke="var(--nb-line)" strokeWidth="2.5" />
      </g>
      <g className="nb-twinkle nb-twinkle-c">
        <rect x="24" y="112" width="11" height="11" rx="3" fill="#38bdf8" stroke="var(--nb-line)" strokeWidth="2.5" transform="rotate(14 29 117)" />
      </g>
      <g className="nb-twinkle nb-twinkle-b">
        <path d="M214 88l6 6-6 6-6-6z" fill="#fb7185" stroke="var(--nb-line)" strokeWidth="2.5" strokeLinejoin="round" />
      </g>
      <g className="nb-twinkle nb-twinkle-c">
        <path d="M44 150v8M40 154h8" stroke="var(--nb-accent)" strokeWidth="3" strokeLinecap="round" />
      </g>
    </svg>
  );
});

export const EmptyState = memo(({ title, subtitle, className = '' }) => (
  <div role="status" className={`flex flex-col items-center gap-3 text-center ${className}`}>
    <EmptyIllustration />
    <div className="max-w-sm">
      <p className="text-lg font-extrabold rtl:tracking-normal">{title}</p>
      {subtitle && <p className="nb-muted mt-1.5 text-sm font-medium leading-relaxed">{subtitle}</p>}
    </div>
  </div>
));

export const SectionTitle = memo(({ icon: Icon, children }) => (
  <h3 className="flex items-center gap-2 text-base font-extrabold">
    {Icon && <Icon size={16} className="nb-ic flex-shrink-0" aria-hidden="true" />}
    <span>{children}</span>
  </h3>
));

export const Meter = memo(({ pct, color, className = 'h-2.5' }) => (
  <span className={`nb-gray nb-line block overflow-hidden border-2 ${className}`} aria-hidden="true">
    <span
      className="block h-full"
      style={{
        width: `${Math.max(0, Math.min(100, pct))}%`,
        background: color || 'var(--nb-accent)',
        transition: REDUCED ? 'none' : 'width .5s ease',
      }}
    />
  </span>
));

export const SkeletonBlock = memo(({ className = '' }) => (
  <div className={`${CARD} nb-gray animate-pulse motion-reduce:animate-none ${className}`} aria-hidden="true" />
));

export const Panel = memo(({ title, subtitle, icon, action, children, className = '' }) => (
  <section className={`${CARD} flex min-w-0 flex-col p-4 sm:p-5 ${className}`}>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
      <div className="min-w-0">
        <SectionTitle icon={icon}>{title}</SectionTitle>
        {subtitle && <p className="nb-muted mt-1 text-sm font-medium">{subtitle}</p>}
      </div>
      {action}
    </div>
    {children}
  </section>
));

export const StatusChip = memo(({ status, labels = {} }) => {
  const st = getStatusStyle(status);
  return (
    <span className="nb-chip" style={{ background: st.hex, color: st.ink }}>
      {labels[normStatus(status)] || status || '—'}
    </span>
  );
});

export const TableShell = memo(({ icon, tone, title, children }) => (
  <section className={`${CARD} min-w-0 overflow-hidden`}>
    <div className="nb-gray nb-line flex items-center gap-2.5 border-b-2 px-4 py-3.5 sm:px-5">
      <IconTile icon={icon} tone={tone} className="h-10 w-10 flex-shrink-0" size={18} />
      <h3 className="text-base font-extrabold">{title}</h3>
    </div>
    <div data-lenis-prevent className="slim-scroll min-h-[260px] overflow-x-auto">{children}</div>
  </section>
));

export const TableHead = memo(({ cols }) => (
  <thead>
    <tr className="nb-line nb-gray border-b-2">
      {cols.map(([label, align = 'text-start'], i) => (
        <th key={label} scope="col" className={`${TH} ${i === 0 || i === cols.length - 1 ? 'px-5' : ''} ${align}`}>{label}</th>
      ))}
    </tr>
  </thead>
));

export const IconTile = memo(({ icon: Icon, tone = 'em', className = 'w-11 h-11', size = 18 }) => (
  <span className={`nb-ico ${className}`} style={{ background: TONE_BG[tone] || TONE_BG.em }}>
    <Icon size={size} aria-hidden="true" />
  </span>
));

export const StatCard = memo(({ label, value, description, icon, tone, percent, color }) => (
  <div className="nb-card nb-lift min-w-0 p-3.5 sm:p-4">
    <div className="flex items-center gap-3 sm:gap-3.5">
      <IconTile icon={icon} tone={tone} className="h-11 w-11 flex-shrink-0 sm:h-12 sm:w-12" size={20} />
      <div className="min-w-0 text-start">
        <p className="nb-muted truncate text-xs font-bold sm:text-sm">{label}</p>
        <p className="truncate text-2xl font-extrabold leading-tight tabular-nums sm:text-3xl">{value}</p>
        {description && <p className="nb-muted hidden truncate text-xs font-medium sm:block">{description}</p>}
      </div>
    </div>
    {percent !== undefined && (
      <div className="mt-3 flex items-center gap-2">
        <Meter pct={percent} color={color || TONE_BG[tone]} className="h-2.5 flex-1" />
        <span className="w-10 text-end text-xs font-extrabold tabular-nums">{percent}%</span>
      </div>
    )}
  </div>
));

export const RowsDropdown = memo(({ value, onChange, label, formatNumber }) => {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const toggle = useCallback(() => setOpen((o) => !o), []);
  const ref = useDismiss(open, close);
  const menuRef = useRef(null);
  const text = label || DEFAULT_LABELS.rows;

  const select = useCallback((e) => {
    onChange(Number(e.currentTarget.dataset.n));
    setOpen(false);
  }, [onChange]);

  useEffect(() => {
    if (!open) return;
    const sel = menuRef.current?.querySelector('[aria-selected="true"]');
    sel?.focus({ preventScroll: true });
  }, [open]);

  const onMenuKey = useCallback((e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const items = [...menuRef.current.querySelectorAll('[role="option"]')];
    const i = items.indexOf(document.activeElement);
    const next = e.key === 'ArrowDown' ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
    items[next]?.focus();
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={toggle}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`${BTN_MD} min-w-[130px] justify-between`}
      >
        <span>{tpl(text, { n: formatNumber(value) })}</span>
        <FiChevronDown size={16} aria-hidden="true" className={`transition-transform duration-200 motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div ref={menuRef} role="listbox" onKeyDown={onMenuKey} className="nb-menu absolute z-20 mt-2 w-full overflow-hidden">
          {ROWS_OPTIONS.map((n) => (
            <button
              key={n}
              type="button"
              role="option"
              data-n={n}
              aria-selected={value === n}
              onClick={select}
              className={`nb-opt ${FOCUS}`}
            >
              {tpl(text, { n: formatNumber(n) })}
            </button>
          ))}
        </div>
      )}
    </div>
  );
});

export const SortTh = memo(({ label, active, dir, onClick, className = '' }) => (
  <th scope="col" className={`${TH} ${className}`} aria-sort={active ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
    <button type="button" onClick={onClick} className={`inline-flex items-center gap-1 underline-offset-4 hover:underline ${FOCUS}`}>
      {label}
      <span className={`flex flex-col -space-y-1 ${active ? 'nb-ic' : 'nb-muted'}`} aria-hidden="true">
        <FiChevronUp size={11} className={active && dir === 'asc' ? '' : 'opacity-50'} />
        <FiChevronDown size={11} className={active && dir === 'desc' ? '' : 'opacity-50'} />
      </span>
    </button>
  </th>
));

const PageBtn = memo(({ p, current, onChange, formatNumber }) => {
  const click = useCallback(() => onChange(p), [onChange, p]);
  return (
    <button
      type="button"
      onClick={click}
      aria-current={current ? 'page' : undefined}
      className={`${BTN} h-10 min-w-[40px] px-2 text-sm tabular-nums ${current ? 'nb-btn-on' : ''}`}
    >
      {formatNumber(p)}
    </button>
  );
});

export const Pagination = memo(({ page, total, onChange, labels = {}, formatNumber }) => {
  const pages = useMemo(() => pageList(page, total), [page, total]);
  const prev = useCallback(() => onChange(page - 1), [onChange, page]);
  const next = useCallback(() => onChange(page + 1), [onChange, page]);

  return (
    <nav className="flex flex-wrap items-center justify-center gap-1.5" aria-label={labels.paginationAria || DEFAULT_LABELS.paginationAria}>
      <button type="button" className={BTN_ICON} onClick={prev} disabled={page <= 1} aria-label={labels.prev || DEFAULT_LABELS.prev}>
        <FiChevronLeft size={16} className="rtl:rotate-180" aria-hidden="true" />
      </button>
      {pages.map((p) => (typeof p === 'string'
        ? <span key={p} className="w-6 text-center text-sm font-bold" aria-hidden="true">…</span>
        : <PageBtn key={p} p={p} current={p === page} onChange={onChange} formatNumber={formatNumber} />))}
      <button type="button" className={BTN_ICON} onClick={next} disabled={page >= total} aria-label={labels.next || DEFAULT_LABELS.next}>
        <FiChevronRight size={16} className="rtl:rotate-180" aria-hidden="true" />
      </button>
    </nav>
  );
});

export const Overlay = memo(({ onClose, children, bottom = false }) => {
  const ref = useRef(null);
  useLockScroll();
  useFocusTrap(ref);

  useEffect(() => {
    const dialog = ref.current?.lastElementChild;
    if (!dialog) return undefined;
    let tween;
    let dead = false;
    loadGsap().then((gsap) => {
      if (dead || !gsap || reducedMotion()) return;
      tween = gsap.fromTo(dialog, { y: 26, opacity: 0 }, { y: 0, opacity: 1, duration: 0.28, ease: 'power3.out', clearProps: 'transform,opacity' });
    });
    return () => { dead = true; tween?.kill(); };
  }, []);

  return (
    <div
      ref={ref}
      tabIndex={-1}
      className={`fixed inset-0 z-[100] flex justify-center outline-none ${bottom ? 'items-end p-0 lg:items-center lg:p-4' : 'items-center p-3 sm:p-4'}`}
    >
      <div className="nb-fade absolute inset-0 bg-black/60" onClick={onClose} aria-hidden="true" />
      {children}
    </div>
  );
});

export const Choice = memo(({ active, onClick, value, onSelect, children }) => {
  const handle = useCallback(() => (onSelect ? onSelect(value) : onClick?.()), [onSelect, onClick, value]);
  return (
    <button
      type="button"
      onClick={handle}
      aria-pressed={active}
      className={`${BTN} h-11 px-4 text-sm rtl:tracking-normal ${active ? 'nb-btn-on' : ''}`}
    >
      {children}
    </button>
  );
});

const FilterGroup = memo(({ title, options, value, onChange }) => (
  <fieldset>
    <legend className="mb-2.5 text-sm font-extrabold rtl:tracking-normal">{title}</legend>
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <Choice key={o.value} value={o.value} active={value === o.value} onSelect={onChange}>{o.label}</Choice>
      ))}
    </div>
  </fieldset>
));

export const FilterPanel = memo(({ title, note, groups, onReset, onClose, labels = {} }) => {
  useEscape(onClose);
  return (
    <Overlay onClose={onClose} bottom>
      <div role="dialog" aria-modal="true" aria-label={title} className="nb-card relative flex max-h-[92dvh] w-full flex-col overflow-hidden border-b-0 lg:max-w-md lg:border-b-2">
        <div className="nb-gray nb-line flex flex-shrink-0 items-center justify-between gap-3 border-b-2 px-5 py-4">
          <div className="min-w-0">
            <h3 className="text-base font-extrabold">{title}</h3>
            {note && <p className="nb-muted mt-1 text-sm font-medium">{note}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label={labels.close || DEFAULT_LABELS.close} className={BTN_ICON}><FiX size={17} aria-hidden="true" /></button>
        </div>
        <div data-lenis-prevent className="slim-scroll space-y-5 overflow-y-auto p-5">
          {groups.map(([gTitle, options, value, onChange]) => (
            <FilterGroup key={gTitle} title={gTitle} options={options} value={value} onChange={onChange} />
          ))}
        </div>
        <div className="nb-gray nb-line flex flex-shrink-0 gap-2.5 border-t-2 px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button type="button" onClick={onReset} className={`${BTN_MD} flex-1`}>{labels.reset || DEFAULT_LABELS.reset}</button>
          <button type="button" onClick={onClose} className={`${BTN_PRIMARY} flex-1`}>{labels.apply || DEFAULT_LABELS.apply}</button>
        </div>
      </div>
    </Overlay>
  );
});