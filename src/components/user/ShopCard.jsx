import React, {
  memo, useState, useRef, useEffect, useLayoutEffect, useCallback, useMemo,
} from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import gsap from 'gsap';
import Lenis from 'lenis';
import api from '../../common/api/api';
import { resolveLogoSources, rawLogoOf, rememberLogoSource } from '../../common/utils/productutils';
import { readLogoEntry, writeLogo, LOGO_STALE_MS } from '../../common/utils/imageCache';
import { getShopRole, addressLine } from '../../common/utils/shopsutils';

const LOGO_RETRIES = 3;
const LOADED_MAX = 600;
const ID_RE = /^[\w-]{1,64}$/;
const UNSAFE_CHARS_RE = /[\p{Cc}\u202A-\u202E\u2066-\u2069]/gu;
const FONT_HREF = 'https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap';
export const LENIS_KEY = '__trLenis';
const MOBILE_QUERY = '(max-width: 639.98px)';
const MAP_LANGS = Object.freeze(['en', 'ar', 'fr']);

export const FONT = '[font-family:Poppins,ui-sans-serif,system-ui,sans-serif]';
export const HOVER_OK = '[@media(hover:hover)]';
export const FOCUS = 'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ring)]';
export const PRESS = 'transition-[transform,background-color,color,border-color,opacity] duration-200 ease-out active:scale-[0.98] motion-reduce:transition-none';
const GRAY_LINE = 'border-[color:var(--line)]';
export const CARD = `border border-solid ${GRAY_LINE} bg-[color:var(--card)] text-[color:var(--txt)] ${FONT}`;
export const CHIP = 'border border-solid border-[#39ff88] bg-[#39ff88] text-[#052e1e]';
export const BTN_BASE = `inline-flex min-h-11 cursor-pointer select-none items-center justify-center gap-2 rounded-xl border border-solid px-5 py-2.5 text-sm font-semibold ${FONT} ${PRESS} ${FOCUS} disabled:cursor-not-allowed disabled:opacity-50`;
export const BTN_PRIMARY = `${BTN_BASE} border-[#39ff88] bg-[#39ff88] text-[#052e1e] active:border-[#22e676] active:bg-[#22e676] ${HOVER_OK}:hover:border-[#7dffb0] ${HOVER_OK}:hover:bg-[#7dffb0]`;
export const BTN_SECONDARY = `${BTN_BASE} border-[color:var(--line)] bg-[color:var(--card)] text-[color:var(--txt)] ${HOVER_OK}:hover:border-[#39ff88] ${HOVER_OK}:hover:bg-[color:var(--soft)]`;
export const BTN_ICON = `inline-flex cursor-pointer select-none items-center justify-center rounded-xl border border-solid border-[color:var(--line)] bg-[color:var(--card)] text-[color:var(--txt)] ${PRESS} ${FOCUS} ${HOVER_OK}:hover:border-[color:var(--bd)] ${HOVER_OK}:hover:bg-[color:var(--soft)] disabled:cursor-not-allowed disabled:opacity-40`;
export const FIELD = 'rounded-xl border border-solid border-[color:var(--line)] bg-[color:var(--card)] text-[color:var(--txt)]';
export const TEXT_LINK = `rounded-md hover:underline hover:decoration-2 hover:underline-offset-4 ${FOCUS}`;

export const LIGHT_VARS = Object.freeze({
  '--card': '#ffffff',
  '--soft': '#f3f4f6',
  '--txt': '#052e1e',
  '--mut': 'rgba(5,46,30,.74)',
  '--line': '#e5e7eb',
  '--nbh': '#d1d5db',
  '--bd': '#d1d5db',
  '--imgbg': '#f3f4f6',
  '--hover': '#e5e7eb',
  '--good': '#374151',
  '--ring': '#6b7280',
  '--bone-a': 'rgba(17,24,39,.06)',
  '--bone-b': 'rgba(17,24,39,.12)',
  colorScheme: 'light',
});

const ensureFont = () => {
  if (typeof document === 'undefined' || document.getElementById('poppins-font')) return;
  const pre1 = document.createElement('link');
  pre1.rel = 'preconnect';
  pre1.href = 'https://fonts.googleapis.com';
  const pre2 = document.createElement('link');
  pre2.rel = 'preconnect';
  pre2.href = 'https://fonts.gstatic.com';
  pre2.crossOrigin = 'anonymous';
  const css = document.createElement('link');
  css.id = 'poppins-font';
  css.rel = 'stylesheet';
  css.href = FONT_HREF;
  css.referrerPolicy = 'no-referrer';
  document.head.append(pre1, pre2, css);
};
ensureFont();

export const prefersReduced = () => typeof window !== 'undefined'
  && typeof window.matchMedia === 'function'
  && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const isMobileView = () => typeof window !== 'undefined'
  && typeof window.matchMedia === 'function'
  && window.matchMedia(MOBILE_QUERY).matches;

export const cleanText = (value, max) => String(value ?? '').replace(UNSAFE_CHARS_RE, ' ').trim().slice(0, max);

export const safeId = (id) => {
  if (typeof id !== 'string' && typeof id !== 'number') return '';
  const s = String(id);
  return ID_RE.test(s) ? s : '';
};

export const safeImgSrc = (value) => {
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

const withVersion = (src, v) => {
  if (!src || !v || src.startsWith('blob:') || src.startsWith('data:')) return src;
  const hash = src.indexOf('#');
  const base = hash === -1 ? src : src.slice(0, hash);
  return base.includes('?') ? `${base}#v=${v}` : `${base}?v=${v}`;
};

export const phoneHref = (phone) => {
  const raw = String(phone || '').replace(/[^\d+]/g, '');
  const digits = raw.replace(/\+/g, '').slice(0, 20);
  if (!digits) return undefined;
  return `tel:${raw.startsWith('+') ? '+' : ''}${digits}`;
};

const NUMBER_LOCALE = { en: 'en', fr: 'fr', ar: 'ar-EG' };
const numFormats = {};
export const formatStat = (language, value) => {
  const locale = NUMBER_LOCALE[language] || 'en';
  const fmt = (numFormats[locale] ||= new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }));
  return value > 0 ? `${fmt.format(value)}+` : fmt.format(0);
};

export const toCount = (...vals) => {
  for (const v of vals) {
    if (v === undefined || v === null || v === '') continue;
    const n = Number(v);
    if (Number.isFinite(n) && n >= 0) return n;
  }
  return 0;
};

export const shopFallback = (s) => ({
  reviews: toCount(s.reviewCount, s.reviewsCount, s.totalReviews, s.numReviews, s.ratingCount, s.reviews?.length),
  products: toCount(s.productCount, s.productsCount, s.totalProducts, s.numProducts, s.products?.length),
});

const loadedSrcs = new Set();
const markLoaded = (src) => {
  if (!src) return;
  if (loadedSrcs.size >= LOADED_MAX) loadedSrcs.clear();
  loadedSrcs.add(src);
};

const createObserveOnce = (rootMargin) => {
  let io;
  const callbacks = new WeakMap();
  return (el, cb) => {
    if (typeof IntersectionObserver === 'undefined') { cb(); return undefined; }
    io ||= new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const fn = callbacks.get(e.target);
        io.unobserve(e.target);
        callbacks.delete(e.target);
        fn?.();
      }
    }, { rootMargin });
    callbacks.set(el, cb);
    io.observe(el);
    return () => { io.unobserve(el); callbacks.delete(el); };
  };
};

const observeNearby = createObserveOnce('300px');
const observeVisible = createObserveOnce('0px');

const useSeen = () => {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (seen || !ref.current) return undefined;
    return observeNearby(ref.current, () => setSeen(true));
  }, [seen]);
  return [ref, seen];
};

const useReveal = (ref, index = 0) => {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || prefersReduced()) return undefined;
    const mobile = isMobileView();
    const dir = el.closest('[dir=rtl]') ? -1 : 1;
    const clear = 'opacity,transform,transition';
    let tween;
    gsap.set(el, { opacity: 0, x: mobile ? 24 * dir : 0, y: mobile ? 0 : 18, transition: 'none' });
    const stop = observeVisible(el, () => {
      tween = gsap.to(el, {
        opacity: 1,
        x: 0,
        y: 0,
        duration: mobile ? 0.45 : 0.55,
        delay: mobile ? 0 : (index % 6) * 0.04,
        ease: 'power3.out',
        clearProps: clear,
      });
    });
    return () => {
      stop?.();
      tween?.kill();
      gsap.set(el, { clearProps: clear });
    };
  }, [ref, index]);
};

export const useSmoothScroll = (enabled = true) => {
  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || prefersReduced() || window[LENIS_KEY]) return undefined;
    let lenis;
    try {
      lenis = new Lenis({
        duration: 1.1,
        easing: (x) => Math.min(1, 1.001 - 2 ** (-10 * x)),
        smoothWheel: true,
        syncTouch: false,
        touchMultiplier: 1.2,
        autoRaf: false,
      });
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
  }, [enabled]);
};

const useIconSpin = (angle = 35) => {
  const ref = useRef(null);
  const enter = useCallback((e) => {
    if (e?.pointerType && e.pointerType !== 'mouse') return;
    const el = ref.current;
    if (!el || prefersReduced()) return;
    gsap.to(el, { rotate: angle, scale: 1.12, duration: 0.6, ease: 'elastic.out(1,0.4)', overwrite: true });
  }, [angle]);
  const leave = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    gsap.to(el, { rotate: 0, scale: 1, duration: 0.35, ease: 'power3.out', overwrite: true });
  }, []);
  useEffect(() => () => { if (ref.current) gsap.killTweensOf(ref.current); }, []);
  return [ref, enter, leave];
};

export const ILLO = {
  package: (
    <>
      <path d="M7 16 24 8l17 8-17 8Z" fill="var(--soft)" />
      <path d="M7 16v18l17 8V24Z" fill="var(--card)" />
      <path d="M41 16v18l-17 8V24Z" fill="#39ff88" />
      <path d="M15.5 12l17 8" />
    </>
  ),
  wrench: <path d="M33 6a10 10 0 0 0-9 13L7 36a4 4 0 0 0 5 5l17-17a10 10 0 0 0 13-9l-6 5-5-1-1-5Z" fill="#39ff88" />,
  store: (
    <>
      <path d="M7 20h34v21H7Z" fill="var(--card)" />
      <path d="M5 9h38l3 11H2Z" fill="#39ff88" />
      <path d="M20 41V29h8v12" fill="var(--soft)" />
    </>
  ),
  orders: (
    <>
      <path d="M9 15h26l2 27H7Z" fill="var(--card)" />
      <path d="M16 20v-7a6 6 0 0 1 12 0v7" />
      <circle cx="34" cy="33" r="10" fill="#39ff88" />
      <path d="M29.500 33l3 3 6-6" />
    </>
  ),
  repairs: (
    <>
      <rect x="7" y="4" width="25" height="38" rx="6" fill="var(--card)" />
      <path d="M22 5l-5 11 7 4-5 9" />
      <circle cx="33" cy="32" r="12" fill="#39ff88" />
      <path d="M36 24.500a6 6 0 0 0-6.500 8l-4.500 4.500 3.500 3.500 4.500-4.500a6 6 0 0 0 8-6.500l-4 3.500-3.500-1-1-3.500Z" fill="var(--card)" strokeWidth="2" />
    </>
  ),
  star: <path d="M24 5l5.600 12 13.100 1.600-9.700 9 2.600 13L24 33.800 12.400 40.600l2.600-13-9.700-9L18.400 17Z" fill="#fbbf24" />,
  pin: (
    <>
      <path d="M24 43S9 30 9 19a15 15 0 0 1 30 0c0 11-15 24-15 24Z" fill="var(--card)" />
      <circle cx="24" cy="19" r="6" fill="#39ff88" />
    </>
  ),
  phone: (
    <>
      <rect x="13" y="4" width="22" height="38" rx="6" fill="var(--card)" />
      <rect x="17" y="10" width="14" height="22" rx="2" fill="#39ff88" stroke="none" />
      <path d="M21 37h6" />
    </>
  ),
  shield: (
    <>
      <path d="M24 5l15 6v11c0 10-6 17-15 21C15 39 9 32 9 22V11Z" fill="var(--card)" />
      <path d="M24 5l15 6v11c0 10-6 17-15 21Z" fill="#39ff88" />
      <path d="M17 24l5 5 9-10" />
    </>
  ),
  compass: (
    <>
      <circle cx="24" cy="24" r="17" fill="var(--card)" />
      <path d="M31 17l-5 10-10 4 5-10Z" fill="#39ff88" />
      <circle cx="24" cy="24" r="2" fill="var(--txt)" stroke="none" />
    </>
  ),
  car: (
    <>
      <path d="M8 26l4-10a4 4 0 0 1 4-3h16a4 4 0 0 1 4 3l4 10Z" fill="var(--soft)" />
      <rect x="5" y="25" width="38" height="11" rx="4" fill="#39ff88" />
      <circle cx="14" cy="37" r="4.500" fill="var(--card)" />
      <circle cx="34" cy="37" r="4.500" fill="var(--card)" />
    </>
  ),
  walk: (
    <>
      <circle cx="26" cy="9" r="4" fill="#39ff88" />
      <path d="M26 15l-5 9 6 5-2 12" />
      <path d="M21 24l-6 4M26 15l7 7M27 29l7 4" />
    </>
  ),
  target: (
    <>
      <circle cx="24" cy="24" r="16" fill="var(--card)" />
      <circle cx="24" cy="24" r="8" fill="#39ff88" />
      <path d="M24 3v8M24 37v8M3 24h8M37 24h8" />
    </>
  ),
  close: <path d="M12 12l24 24M36 12L12 36" />,
};

export const Illo = memo(({ name, className = 'h-6 w-6' }) => {
  const art = Object.prototype.hasOwnProperty.call(ILLO, name) ? ILLO[name] : ILLO.store;
  return (
    <svg
      viewBox="0 0 48 48" className={className} aria-hidden="true" focusable="false" fill="none"
      stroke="var(--txt)" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round"
    >
      <ellipse cx="24" cy="45" rx="13" ry="1.6" fill="var(--txt)" stroke="none" opacity=".1" />
      {art}
    </svg>
  );
});

export const IconTile = memo(({ name, className = 'h-8 w-8' }) => (
  <span aria-hidden="true" className={`flex flex-shrink-0 items-center justify-center ${className}`}>
    <Illo name={name} className="h-[85%] w-[85%]" />
  </span>
));

export const Sk = ({ className = '' }) => (
  <div
    aria-hidden="true"
    className={`rounded-xl bg-[color:var(--bone-a)] bg-[linear-gradient(100deg,var(--bone-a)_30%,var(--bone-b)_50%,var(--bone-a)_70%)] bg-[length:220%_100%] [animation:ctShimmer_1.1s_linear_infinite] motion-reduce:[animation:none] ${className}`}
  />
);

export const useShopLogo = (shop, eager = false) => {
  const [ref, seen] = useSeen();
  const sid = safeId(shop.id);
  const listRaw = rawLogoOf(shop) || '';
  const entry = useMemo(() => (listRaw || !sid ? undefined : readLogoEntry(sid)), [sid, listRaw]);
  const q = useQuery({
    queryKey: ['shopLogoRaw', sid],
    queryFn: async ({ signal }) => {
      const res = await api.get(`/api/shops/${encodeURIComponent(sid)}`, { signal });
      const found = rawLogoOf(res.data) || '';
      writeLogo(sid, found || null);
      return found;
    },
    initialData: entry ? (entry.u || '') : undefined,
    initialDataUpdatedAt: entry ? entry.t : undefined,
    enabled: (eager || seen) && !listRaw && Boolean(sid),
    staleTime: LOGO_STALE_MS,
    retry: false,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
  });
  const raw = listRaw || q.data || '';
  const sources = useMemo(() => resolveLogoSources(raw), [raw]);
  const [idx, setIdx] = useState(0);
  const [ver, setVer] = useState(0);
  const [broken, setBroken] = useState(false);
  const retries = useRef(0);
  const timer = useRef(null);
  const lastFailed = useRef('');

  useEffect(() => {
    clearTimeout(timer.current);
    timer.current = null;
    retries.current = 0;
    lastFailed.current = '';
    setIdx(0);
    setBroken(false);
  }, [raw]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const src = useMemo(
    () => (broken ? '' : withVersion(safeImgSrc(sources[idx] || ''), ver)),
    [broken, sources, idx, ver],
  );

  const onError = useCallback((e) => {
    const failed = e?.currentTarget?.getAttribute('src') || '';
    if (!failed || failed !== src || lastFailed.current === failed) return;
    lastFailed.current = failed;
    if (idx < sources.length - 1) { setIdx(idx + 1); return; }
    if (timer.current) return;
    if (retries.current >= LOGO_RETRIES) { setBroken(true); return; }
    retries.current += 1;
    timer.current = setTimeout(() => {
      timer.current = null;
      setIdx(0);
      setVer(Date.now());
    }, 700 * retries.current);
  }, [src, idx, sources.length]);

  const onLoad = useCallback((e) => {
    const loaded = e?.currentTarget?.getAttribute('src') || '';
    if (!loaded || loaded !== src) return;
    retries.current = 0;
    markLoaded(src);
    rememberLogoSource(raw, sources[idx]);
  }, [src, raw, sources, idx]);

  return [ref, src, onError, onLoad];
};

const roleArt = (role) => (role === 'REPAIRER' ? 'wrench' : role === 'SELLER' ? 'package' : 'store');
const SERVICE_TEXT = Object.freeze({
  SELLER: { en: 'Sell', fr: 'Vendre', ar: 'بيع' },
  REPAIRER: { en: 'Repair', fr: 'Réparer', ar: 'إصلاح' },
});
const rolesOf = (role) => (role === 'SELLER' ? ['SELLER'] : role === 'REPAIRER' ? ['REPAIRER'] : ['SELLER', 'REPAIRER']);

const PlaceholderArt = memo(({ role }) => {
  const art = ILLO[roleArt(role)];
  return (
    <svg viewBox="0 0 160 120" className="sp-float h-full max-h-40 w-auto max-w-full p-2" aria-hidden="true" focusable="false" fill="none">
      <g stroke="var(--txt)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
        <rect x="36" y="32" width="88" height="70" fill="var(--card)" />
        <rect x="44" y="62" width="40" height="32" fill="var(--soft)" />
        <svg x="46" y="61" width="36" height="36" viewBox="0 0 48 48" strokeWidth="2.6">
          {art}
        </svg>
        <rect x="92" y="62" width="24" height="40" fill="#39ff88" />
        <path d="M110 80v6" />
        <path d="M38 28H122L132 48a13 13 0 0 1-26 0a13 13 0 0 1-26 0a13 13 0 0 1-26 0a13 13 0 0 1-26 0Z" fill="#39ff88" />
        <path d="M59 28L54 48M80 28V48M101 28L106 48" strokeWidth="2" />
        <rect x="58" y="12" width="44" height="14" fill="var(--card)" />
        <path d="M66 19h28" strokeWidth="2.500" />
        <path d="M18 102H142" />
      </g>
    </svg>
  );
});

export const ShopImage = memo(({ src, name, role, eager = false, onError, onLoad }) => {
  const [loaded, setLoaded] = useState(() => loadedSrcs.has(src));
  const imgRef = useRef(null);

  useEffect(() => {
    setLoaded(loadedSrcs.has(src));
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      markLoaded(src);
      setLoaded(true);
    }
  }, [src]);

  const handleLoad = useCallback((e) => {
    setLoaded(true);
    onLoad?.(e);
  }, [onLoad]);

  if (!src) {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-transparent">
        <PlaceholderArt role={role} />
      </div>
    );
  }
  return (
    <>
      {!loaded && <Sk className="absolute inset-0 !rounded-none" />}
      <img
        key={src} ref={imgRef} src={src} alt={cleanText(name, 120)} width={480} height={300}
        loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : 'low'} decoding="async" referrerPolicy="no-referrer" draggable={false}
        onLoad={handleLoad} onError={onError}
        className={`absolute inset-0 h-full w-full bg-transparent object-contain object-center p-1.5 ct-blend transition-[opacity,transform] duration-500 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none sm:p-3 ${HOVER_OK}:group-hover:scale-105 ${loaded ? 'opacity-100' : 'opacity-0'}`}
      />
    </>
  );
});

const STAT_ITEMS = Object.freeze([
  { key: 'statOrders', field: 'orders', art: 'orders' },
  { key: 'statRepairs', field: 'repairs', art: 'repairs' },
]);

export const ShopStats = memo(({ orders, repairs, loading, language, t }) => {
  const values = { orders, repairs };
  return (
    <dl className="m-0 flex flex-wrap items-center gap-x-3 gap-y-1 sm:gap-x-4 sm:gap-y-1.5">
      {STAT_ITEMS.map(({ key, field, art }) => {
        const value = values[field];
        return (
          <div key={key} className="flex min-w-0 items-center gap-1.5 text-xs font-medium">
            <dt className="flex min-w-0 items-center gap-1.5 text-[color:var(--mut)]">
              <IconTile name={art} className="h-6 w-6 sm:h-8 sm:w-8" />
              <span className="truncate">{t(key)}</span>
            </dt>
            <dd dir="ltr" className="m-0 font-semibold tabular-nums text-[color:var(--txt)]">
              {value == null && loading
                ? <Sk className="inline-block h-3.5 w-8 !rounded" />
                : value == null ? '—' : formatStat(language, value)}
            </dd>
          </div>
        );
      })}
    </dl>
  );
});

const MEDIA_WRAP = 'flex flex-shrink-0 items-center p-2.5 pe-0 sm:block sm:p-2 sm:pb-0';
const MEDIA_BOX = 'relative h-20 w-20 overflow-hidden rounded-xl sm:aspect-[16/10] sm:h-auto sm:w-full sm:rounded-2xl';
const BODY_BOX = 'flex min-w-0 flex-1 flex-col p-2.5 sm:p-4';

export const ShopCardSkeleton = memo(() => (
  <div aria-hidden="true" className={`${CARD} flex h-full flex-row overflow-hidden rounded-2xl sm:flex-col`}>
    <div className={MEDIA_WRAP}>
      <Sk className={MEDIA_BOX} />
    </div>
    <div className={`${BODY_BOX} gap-2 sm:gap-3`}>
      <Sk className="h-4 w-20" />
      <Sk className="h-5 w-2/3" />
      <Sk className="h-3 w-4/5" />
      <Sk className="h-3 w-3/5" />
      <Sk className="h-3 w-1/2" />
      <Sk className="h-11 w-full !rounded-xl" />
    </div>
  </div>
));

let directionsPromise;
const loadDirections = () => (directionsPromise ||= import('./DirectionsModal').catch((error) => {
  directionsPromise = undefined;
  throw error;
}));
const preloadDirections = () => { loadDirections().catch(() => {}); };

export const ShopCard = memo(({
  shop, actions, onOpen: onOpenProp, onDetails: onDetailsProp, t, language, eager = false, index = 0, orders, repairs, statsLoading,
}) => {
  const handlers = actions || {};
  const onOpen = [handlers.onOpen, onOpenProp].find((fn) => typeof fn === 'function');
  const onDetails = [handlers.onDetails, onDetailsProp].find((fn) => typeof fn === 'function');
  const cardRef = useRef(null);
  const sid = safeId(shop.id);
  const role = getShopRole(shop);
  const service = useMemo(() => rolesOf(role).map((r) => SERVICE_TEXT[r][language] || SERVICE_TEXT[r].en).join(' / '), [role, language]);
  const address = cleanText(addressLine(shop), 200);
  const tel = phoneHref(shop.phone);
  const title = cleanText(shop.name || t('unnamedShop'), 120);
  const rating = Math.min(5, Number(shop.rating));
  const hasRating = Number.isFinite(rating) && rating > 0;
  const reviews = useMemo(() => shopFallback(shop).reviews, [shop]);
  const [mediaRef, logo, onLogoError, onLogoLoad] = useShopLogo(shop, eager);
  const [mapMount, setMapMount] = useState(null);
  const [mapLang, setMapLang] = useState('en');
  const [DirectionsModal, setDirectionsModal] = useState(null);
  const [compassRef, spinCompass, resetCompass] = useIconSpin(35);

  useReveal(cardRef, index);

  const open = useCallback(() => { if (sid) onOpen?.(sid); }, [onOpen, sid]);
  const details = useCallback((e) => { e.stopPropagation(); onDetails?.(shop); }, [onDetails, shop]);
  const directions = useCallback((e) => {
    e.stopPropagation();
    const host = cardRef.current?.closest('.ct') || document.body;
    const raw = String(language || host.getAttribute('lang') || document.documentElement.lang || 'en').slice(0, 2).toLowerCase();
    setMapLang(MAP_LANGS.includes(raw) ? raw : 'en');
    setMapMount(host);
    loadDirections()
      .then((module) => setDirectionsModal(() => module.default))
      .catch(() => setMapMount(null));
  }, [language]);
  const closeMap = useCallback(() => setMapMount(null), []);
  const stop = useCallback((e) => e.stopPropagation(), []);
  const onKey = useCallback((e) => { if (e.key === 'Enter' && e.target === e.currentTarget && sid) onOpen?.(sid); }, [onOpen, sid]);

  return (
    <>
      <article
        ref={cardRef} onClick={open} onKeyDown={onKey} tabIndex={0} aria-label={title}
        className={`${CARD} ${FOCUS} group flex h-full min-w-0 cursor-pointer flex-row overflow-hidden rounded-2xl transition-[border-color,transform] duration-200 active:scale-[0.99] motion-reduce:transition-none sm:flex-col sm:active:scale-100 ${HOVER_OK}:hover:-translate-y-0.5 ${HOVER_OK}:hover:border-[color:var(--bd)]`}
      >
        <div className={MEDIA_WRAP}>
          <div ref={mediaRef} className={`${MEDIA_BOX} bg-[color:var(--imgbg)] [contain:layout_paint]`}>
            <ShopImage src={logo} name={shop.name} role={role} eager={eager} onError={onLogoError} onLoad={onLogoLoad} />
          </div>
        </div>

        <div className={`${BODY_BOX} gap-1.5 sm:gap-2.5`}>
          <p className="m-0 truncate text-xs font-semibold text-[color:var(--good)] sm:text-sm">{service}</p>

          <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
            <h3 className="m-0 flex min-w-0 flex-1 basis-24 items-center gap-1.5 text-sm font-semibold leading-5 tracking-[-0.01em] rtl:tracking-normal sm:text-base sm:leading-6">
              <span className="line-clamp-1 min-w-0">{title}</span>
              {shop.verified && (
                <span className="inline-flex flex-shrink-0">
                  <Illo name="shield" className="h-5 w-5 sm:h-6 sm:w-6" />
                  <span className="sr-only">{t('verified')}</span>
                </span>
              )}
            </h3>
            {hasRating && (
              <span className="flex flex-shrink-0 items-center gap-1 text-xs font-semibold" dir="ltr">
                <Illo name="star" className="h-5 w-5" />
                <span className="tabular-nums">{rating.toFixed(1)}</span>
                {reviews > 0 && <span className="font-medium tabular-nums text-[color:var(--mut)]">({reviews})</span>}
              </span>
            )}
          </div>

          <p className={`m-0 flex min-w-0 items-center gap-1.5 text-xs font-medium ${address ? 'text-[color:var(--mut)]' : 'text-[color:var(--warn)]'}`}>
            <IconTile name="pin" className="h-5 w-5 sm:h-7 sm:w-7" />
            <span className="line-clamp-1 min-w-0">{address || t('noAddress')}</span>
          </p>

          {tel && (
            <a href={tel} onClick={stop} className={`relative flex min-h-6 min-w-0 items-center gap-1.5 self-start rounded text-xs font-medium outline-none transition-colors duration-300 motion-reduce:transition-none ${HOVER_OK}:hover:text-[color:var(--good)] ${FOCUS}`}>
              <IconTile name="phone" className="h-5 w-5 sm:h-7 sm:w-7" />
              <span className="truncate" dir="ltr">{cleanText(shop.phone, 32)}</span>
            </a>
          )}

          <ShopStats orders={orders} repairs={repairs} loading={statsLoading} language={language} t={t} />

          <div className="mt-auto flex items-center gap-2 pt-1 sm:pt-1.5">
            <button type="button" onClick={details} className={`${BTN_PRIMARY} min-h-11 min-w-0 flex-1 px-3 text-xs`}>
              <span className="truncate capitalize">{t('details')}</span>
            </button>
            <button
              type="button"
              onClick={directions}
              onPointerEnter={(e) => { preloadDirections(); spinCompass(e); }}
              onPointerDown={preloadDirections}
              onPointerLeave={resetCompass}
              onFocus={() => { preloadDirections(); spinCompass(); }}
              onBlur={resetCompass}
              aria-haspopup="dialog"
              aria-label={t('getDirections')}
              title={t('getDirections')}
              className={`${BTN_SECONDARY} h-11 w-11 flex-shrink-0 !px-0`}
            >
              <span ref={compassRef} className="inline-flex will-change-transform">
                <Illo name="compass" className="h-7 w-7" />
              </span>
            </button>
          </div>
        </div>
      </article>

      {mapMount && DirectionsModal && createPortal(
        <DirectionsModal shop={shop} title={title} lang={mapLang} onClose={closeMap} />,
        mapMount,
      )}
    </>
  );
});

export const ShopBadge = memo(({ shop }) => {
  const [ref, logo, onError, onLoad] = useShopLogo(shop);
  const id = safeId(shop.id);
  if (!id) return null;
  const name = cleanText(shop.name, 120);
  const initial = (name.charAt(0) || '?').toUpperCase();
  return (
    <Link
      ref={ref}
      to={`/shops/${id}`}
      aria-label={name}
      className={`group flex min-w-0 flex-col items-center gap-2 text-center outline-none ${FONT} ${FOCUS}`}
    >
      <span className={`grid h-16 w-16 place-items-center overflow-hidden rounded-2xl border border-solid ${GRAY_LINE} bg-white ${PRESS} ${HOVER_OK}:group-hover:-translate-y-0.5 ${HOVER_OK}:group-hover:border-[color:var(--bd)] sm:h-20 sm:w-20`}>
        {logo ? (
          <img
            key={logo} src={logo} alt="" width={96} height={96} loading="lazy" decoding="async" referrerPolicy="no-referrer" draggable={false}
            onError={onError} onLoad={onLoad} className="h-full w-full bg-white object-contain object-center p-1.5"
          />
        ) : (
          <span aria-hidden="true" className="text-2xl font-semibold text-emerald-700">{initial}</span>
        )}
      </span>
      <span className="line-clamp-1 w-full text-xs font-medium text-[color:var(--txt)]">{name}</span>
    </Link>
  );
});

export default ShopCard;