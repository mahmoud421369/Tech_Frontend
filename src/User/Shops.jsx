import React, {
  useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef, useId, memo, Suspense, lazy,
  useTransition, useSyncExternalStore,
} from 'react';
import { Link, useNavigate, useNavigationType } from 'react-router-dom';
import { useQuery, QueryClientProvider } from '@tanstack/react-query';
import {
  FiX, FiSliders, FiArrowRight, FiArrowUp, FiRefreshCw, FiExternalLink, FiNavigation, FiList, FiTool, FiShoppingBag, FiHeart,
} from 'react-icons/fi';
import {
  RiStarFill, RiVerifiedBadgeLine, RiStoreLine, RiTrophyFill,
} from 'react-icons/ri';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import '@fontsource/poppins/latin-400.css';
import '@fontsource/poppins/latin-600.css';
import '@fontsource/poppins/latin-700.css';
import poppins400 from '@fontsource/poppins/files/poppins-latin-400-normal.woff2';
import poppins600 from '@fontsource/poppins/files/poppins-latin-600-normal.woff2';
import poppins700 from '@fontsource/poppins/files/poppins-latin-700-normal.woff2';
import api from '../common/api/api';
import queryClient from '../common/utils/queryClient';
import ShopCard, {
  ShopCardSkeleton, Illo, IconTile, Sk, ShopImage, ShopStats, useShopLogo, safeId, phoneHref, shopFallback,
  CARD, CHIP, BTN_PRIMARY, BTN_SECONDARY, BTN_ICON, TEXT_LINK,
} from '../components/user/ShopCard';
import {
  FilterSidebar, FilterGroup, FilterOptionList, SortList, RatingFilter, FilterSwitch, FilterToolbar,
  SearchField, Dropdown, Chip, ChipRail, CountBadge, Pager, useIsDesktop, useLenisPause, prefersReduced, fold,
} from '../components/user/FilterKit';
import { useBackToTop, useModalLock } from '../components/user/ListingKit';
import enTranslations from '../locales/en/translation.json';
import arTranslations from '../locales/ar/translation.json';
import frTranslations from '../locales/fr/translation.json';
import { useAppLanguage, languageDirection } from '../common/utils/useAppLanguage';
import {
  getShopRole, serviceLabel, addressLine, directionsUrl,
} from '../common/utils/shopsutils';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

if (typeof document !== 'undefined') {
  [poppins400, poppins600, poppins700].forEach((href) => {
    if (!href || document.head.querySelector(`link[rel="preload"][href="${href}"]`)) return;
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'font';
    link.type = 'font/woff2';
    link.crossOrigin = 'anonymous';
    link.href = href;
    document.head.appendChild(link);
  });
}

const DeliveryMap = lazy(() => import('../Delivery/DeliveryMap'));

const LENIS_KEY = '__trLenis';
const SAVED_KEY = 'nb_saved_shops';
const SAVED_MAX = 500;
const SHOPS_MAX = 2000;
const PAGE_SIZE = 12;
const LOWER_LIMIT = 3;
const TYPE_CHIPS = 6;
const SEARCH_DEBOUNCE = 300;
const LEAVE_MS = 180;
const STATS_STALE = 5 * 60 * 1000;
const MOBILE_Q = '(max-width: 639.98px)';
const CAIRO_URL = 'https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&display=swap';
const BLOCKED_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const ROLE_VALUES = new Set(['ALL', 'REPAIRER', 'SELLER', 'BOTH']);
const SORT_VALUES = new Set(['relevance', 'ratingHighToLow', 'verifiedFirst', 'nameAZ']);
const RATING_VALUES = new Set([1, 2, 3, 4]);
const GRID = 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:gap-4';
const SPLIT = 'lg:grid-cols-[17rem_minmax(0,1fr)]';
const EMPTY_LIST = [];
const SK_FILTERS = [0, 1, 2];
const SK_ROWS = [0, 1, 2];
const SK_LOWER = [0, 1, 2];
const ACTIVITY_SOURCES = { orders: '/api/users/orders', repairs: '/api/users/repair-request' };
const ACTIVITY_DONE = { orders: 'DELIVERED', repairs: 'DEVICE_DELIVERED' };
const ACTIVITY_PAGE_SIZE = 1000;
const ACTIVITY_LIST_MAX = 5000;
const ACTIVITY_KEY_MAX = 128;
const ACTIVITY_ITEMS_MAX = 50;
const DS = { dur: 0.28, ease: 'power3.out' };
const SHEET_IN = 0.42;
const SHEET_OUT = 0.28;
const SHEET_DRAG_CLOSE = 110;
const SHEET_VELOCITY_CLOSE = 0.6;
const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
const CLEAN_RE = /[\p{Cc}\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/gu;

const shouldRetry = (count, err) => count < 2 && ![400, 401, 403, 404].includes(err?.response?.status);

const SHOPS_TRANSLATIONS = {
  en: enTranslations.shops,
  ar: arTranslations.shops || arTranslations.hero?.shops,
  fr: frTranslations.shops || frTranslations.hero?.shops,
};

const EXTRA = {
  en: {
    reviewOne: 'review', reviewMany: 'reviews', productOne: 'product', productMany: 'products',
    statOrders: 'Orders', statRepairs: 'Repairs', shopActivity: 'Shop activity',
    noAddress: 'No address listed',
    save: 'Save shop', saved: 'Saved', savedOnly: 'Saved only', directionsTo: 'Directions to', yourLocation: 'Your location',
    locating: 'Finding your location', locationDenied: 'We could not get your location. The shop is shown on the map.',
    openInMaps: 'Open in Maps', retryLocation: 'Try again',
    moreFilters: 'More filters', ratedOnly: 'Has ratings', hasPhone: 'Has phone number', hasAddress: 'Has address',
    repairAndSell: 'Repair & sell', sortVerified: 'Verified first', scrollPrev: 'Show previous filters', scrollNext: 'Show more filters',
    crumbHome: 'Home', crumbShops: 'Shops', breadcrumb: 'Breadcrumb',
    pagination: 'Pagination', prevPage: 'Previous page', nextPage: 'Next page',
    clearGroup: 'Clear', availability: 'Availability',
    topRatedTitle: 'Top rated shops', topRatedHint: 'Highest rated by our customers', topRatedBadge: 'Top rated',
    searchTypes: 'Search shop types', searchCities: 'Search cities', showMore: 'Show more', showLess: 'Show less', andUp: '& up',
  },
  ar: {
    reviewOne: 'تقييم', reviewMany: 'تقييمات', productOne: 'منتج', productMany: 'منتجات',
    statOrders: 'الطلبات', statRepairs: 'الإصلاحات', shopActivity: 'نشاط المتجر',
    noAddress: 'لا يوجد عنوان مسجل',
    save: 'حفظ المتجر', saved: 'تم الحفظ', savedOnly: 'المحفوظة فقط', directionsTo: 'الاتجاهات إلى', yourLocation: 'موقعك',
    locating: 'جارٍ تحديد موقعك', locationDenied: 'تعذر تحديد موقعك. يظهر المتجر على الخريطة.',
    openInMaps: 'فتح في الخرائط', retryLocation: 'إعادة المحاولة',
    moreFilters: 'فلاتر إضافية', ratedOnly: 'لديه تقييمات', hasPhone: 'لديه رقم هاتف', hasAddress: 'لديه عنوان',
    repairAndSell: 'صيانة وبيع', sortVerified: 'الموثقة أولاً', scrollPrev: 'عرض الفلاتر السابقة', scrollNext: 'عرض المزيد من الفلاتر',
    crumbHome: 'الرئيسية', crumbShops: 'المتاجر', breadcrumb: 'مسار التنقل',
    pagination: 'ترقيم الصفحات', prevPage: 'الصفحة السابقة', nextPage: 'الصفحة التالية',
    clearGroup: 'مسح', availability: 'التوفر',
    topRatedTitle: 'أعلى المتاجر تقييماً', topRatedHint: 'الأعلى تقييماً من عملائنا', topRatedBadge: 'الأعلى تقييماً',
    searchTypes: 'ابحث في أنواع المتاجر', searchCities: 'ابحث في المدن', showMore: 'عرض المزيد', showLess: 'عرض أقل', andUp: 'فأكثر',
  },
  fr: {
    reviewOne: 'avis', reviewMany: 'avis', productOne: 'produit', productMany: 'produits',
    statOrders: 'Commandes', statRepairs: 'Réparations', shopActivity: 'Activité de la boutique',
    noAddress: 'Aucune adresse indiquée',
    save: 'Enregistrer', saved: 'Enregistré', savedOnly: 'Enregistrées uniquement', directionsTo: 'Itinéraire vers', yourLocation: 'Votre position',
    locating: 'Localisation en cours', locationDenied: 'Position introuvable. La boutique est affichée sur la carte.',
    openInMaps: 'Ouvrir dans Maps', retryLocation: 'Réessayer',
    moreFilters: 'Plus de filtres', ratedOnly: 'Avec des notes', hasPhone: 'Avec téléphone', hasAddress: 'Avec adresse',
    repairAndSell: 'Réparation & vente', sortVerified: 'Vérifiées d’abord', scrollPrev: 'Afficher les filtres précédents', scrollNext: 'Afficher plus de filtres',
    crumbHome: 'Accueil', crumbShops: 'Boutiques', breadcrumb: "Fil d'Ariane",
    pagination: 'Pagination', prevPage: 'Page précédente', nextPage: 'Page suivante',
    clearGroup: 'Effacer', availability: 'Disponibilité',
    topRatedTitle: 'Boutiques les mieux notées', topRatedHint: 'Les mieux notées par nos clients', topRatedBadge: 'Mieux notée',
    searchTypes: 'Rechercher un type de boutique', searchCities: 'Rechercher une ville', showMore: 'Voir plus', showLess: 'Voir moins', andUp: 'et plus',
  },
};

const tr = (lang, key, params) => {
  const raw = SHOPS_TRANSLATIONS[lang]?.[key] ?? EXTRA[lang]?.[key] ?? SHOPS_TRANSLATIONS.en?.[key] ?? EXTRA.en[key] ?? key;
  const text = typeof raw === 'string' ? raw : String(key);
  return params ? text.replace(/\{\{(\w+)\}\}/g, (_, k) => (params[k] !== undefined ? params[k] : '')) : text;
};

const NUM_LOCALE = { en: 'en-US', ar: 'ar-EG', fr: 'fr-FR' };
const numCache = {};
const getNumber = (language) => {
  const loc = NUM_LOCALE[language] || NUM_LOCALE.en;
  numCache[loc] ||= new Intl.NumberFormat(loc, { maximumFractionDigits: 0 });
  return (n) => numCache[loc].format(Number(n || 0));
};

const clean = (v, max = 200) => (typeof v === 'string' ? v.replace(CLEAN_RE, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '');

const safeHref = (raw) => {
  if (typeof raw !== 'string' || raw.length > 2048) return undefined;
  try {
    const u = new URL(raw, window.location.origin);
    return u.protocol === 'https:' ? u.href : undefined;
  } catch {
    return undefined;
  }
};

const cleanAddress = (a) => {
  if (!a || typeof a !== 'object' || Array.isArray(a)) return undefined;
  const out = {};
  for (const [k, v] of Object.entries(a)) {
    if (BLOCKED_KEYS.has(k)) continue;
    if (typeof v === 'string') out[k] = clean(v, 200);
    else if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
  }
  return out;
};

const normalizeShop = (s) => {
  if (!s || typeof s !== 'object' || Array.isArray(s)) return null;
  const id = safeId(s.id);
  if (!id) return null;
  const rating = Number(s.rating);
  return {
    ...s,
    id,
    name: clean(s.name, 120),
    description: clean(s.description, 1000),
    phone: clean(typeof s.phone === 'number' ? String(s.phone) : s.phone, 30),
    shopType: clean(s.shopType, 60),
    rating: Number.isFinite(rating) ? Math.min(5, Math.max(0, rating)) : 0,
    verified: s.verified === true || s.verified === 'true',
    shopAddress: cleanAddress(s.shopAddress),
  };
};

const getLenis = () => (typeof window === 'undefined' ? null : window[LENIS_KEY] || null);

const scrollToEl = (el, offset = -24) => {
  if (!el) return;
  const lenis = getLenis();
  if (lenis) lenis.scrollTo(el, { offset, duration: 1 });
  else el.scrollIntoView({ block: 'start', behavior: prefersReduced() ? 'auto' : 'smooth' });
};

const scrollToTop = () => {
  const lenis = getLenis();
  if (lenis) {
    lenis.scrollTo(0, { duration: 1.2 });
    return;
  }
  window.scrollTo({ top: 0, behavior: prefersReduced() ? 'auto' : 'smooth' });
};

const PAGE_CSS = `
@font-face{font-family:'Poppins Fallback';src:local('Arial'),local('Helvetica');size-adjust:112.6%;ascent-override:93.4%;descent-override:35.2%;line-gap-override:7.4%}
html.lenis,html.lenis body{height:auto}
.lenis.lenis-smooth{scroll-behavior:auto!important}
.lenis.lenis-smooth [data-lenis-prevent]{overscroll-behavior:contain}
.lenis.lenis-stopped{overflow:clip}
.lenis.lenis-smooth iframe{pointer-events:none}
.sp{--dx:1;--nb:#e5e7eb;--nbh:#c4c9d0;--pg:#f1f3f5;--sk:#e6e9ed;--sf:#ffffff;--sf2:#f3f4f6;--tx:#052e1e;--mu:rgba(5,46,30,.72);--ln:#dde1e6;--bd:#cbd0d6;--acc:#059669;--ring:#047857;--good:#047857;--hi:rgba(255,255,255,.8);--scrim:rgba(0,0,0,.6);--warn:#c2410c;--bone-a:#eceef1;--bone-b:#f8f9fb;--card:var(--sf);--soft:var(--sf2);--txt:var(--tx);--mut:var(--mu);--line:var(--ln);background:var(--pg);color:var(--tx);color-scheme:light;font-family:'Poppins','Poppins Fallback',ui-sans-serif,system-ui,-apple-system,'Segoe UI','Cairo',sans-serif;font-kerning:normal;font-synthesis:none;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;-webkit-text-size-adjust:100%;text-size-adjust:100%;text-rendering:optimizeLegibility;-webkit-tap-highlight-color:transparent}
.sp[dir=rtl]{--dx:-1}
.sp-dark{--nb:#2a3b32;--nbh:#35493e;--pg:#0a120e;--sk:#1a2b22;--sf:#111d17;--sf2:#1a2b22;--tx:#f2fbf6;--mu:rgba(242,251,246,.72);--ln:#26372e;--bd:#3a4d42;--acc:#39ff88;--ring:#39ff88;--good:#39ff88;--hi:rgba(255,255,255,.08);--scrim:rgba(0,0,0,.72);--warn:#fdba74;--bone-a:#16251d;--bone-b:#21352a;color-scheme:dark}
.sp[lang=ar]{font-family:'Cairo','Poppins',ui-sans-serif,system-ui,sans-serif}
.sp[lang=ar] *{letter-spacing:0!important}
.sp[lang=ar] :is(h1,h2,h3){line-height:1.45}
.sp :is(h1,h2,h3){text-wrap:balance}
.sp :is(p,dd){text-wrap:pretty}
.sp button,.sp input{font-family:inherit}
.sp-solid{background-color:var(--sf)!important;opacity:1}
@keyframes spShimmer{from{transform:translateX(-100%)}to{transform:translateX(100%)}}
.sp-sk{position:relative;overflow:hidden;border-radius:8px;background:var(--sk)}
.sp-sk.absolute{position:absolute}
.sp-sk::after{content:"";position:absolute;inset:0;transform:translateX(-100%);background:linear-gradient(90deg,transparent,var(--hi),transparent);animation:spShimmer 1.3s ease-in-out infinite}
.sp[dir=rtl] .sp-sk::after{animation-direction:reverse}
@keyframes spFade{from{opacity:0}to{opacity:1}}
@keyframes spFadeOut{from{opacity:1}to{opacity:0}}
@keyframes spModal{from{opacity:0;transform:translate3d(0,24px,0)}to{opacity:1;transform:none}}
@keyframes spModalOut{from{opacity:1;transform:none}to{opacity:0;transform:translate3d(0,24px,0)}}
@keyframes spHeart{0%{transform:scale(1)}40%{transform:scale(1.35)}100%{transform:scale(1)}}
@keyframes spFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
@keyframes spTwinkle{0%,100%{opacity:1}50%{opacity:.3}}
@keyframes spOrbit{to{stroke-dashoffset:-44}}
.sp-fade{animation:spFade .18s ease-out both}
.sp-fade-out{animation:spFadeOut .18s ease-in both}
.sp-modal{animation:spModal .24s cubic-bezier(.2,.8,.2,1) both}
.sp-modal-out{animation:spModalOut .18s ease-in both}
.sp-heart{animation:spHeart .3s ease-out}
.sp-float{animation:spFloat 3.2s ease-in-out infinite}
.sp-twinkle{animation:spTwinkle 2s ease-in-out infinite}
.sp-orbit{animation:spOrbit 6s linear infinite}
.sp-grid{padding:10px;margin:-10px}
.sp-defer{content-visibility:auto;contain-intrinsic-size:auto 520px}
.sp-scroll{scrollbar-width:thin;scrollbar-color:var(--bd) transparent;overscroll-behavior:contain}
.sp-layer{will-change:opacity;contain:layout paint style}
.sp-sheet{will-change:transform;contain:layout paint;backface-visibility:hidden;padding-bottom:env(safe-area-inset-bottom)}
.sp-sheet-head{touch-action:none;-webkit-user-select:none;user-select:none}
@media (prefers-reduced-motion:reduce){.sp-float,.sp-twinkle,.sp-orbit,.sp-heart,.sp-sk::after,.sp-fade,.sp-fade-out,.sp-modal,.sp-modal-out{animation:none!important}}
`;

if (typeof document !== 'undefined') {
  const existing = document.querySelector('style[data-shops-styles]');
  if (!existing) {
    const tag = document.createElement('style');
    tag.setAttribute('data-shops-styles', 'true');
    tag.textContent = PAGE_CSS;
    document.head.appendChild(tag);
  } else if (existing.textContent !== PAGE_CSS) {
    existing.textContent = PAGE_CSS;
  }
}

let cairoRequested = false;
const ensureCairo = () => {
  if (typeof document === 'undefined' || cairoRequested) return;
  cairoRequested = true;
  const pre1 = document.createElement('link');
  pre1.rel = 'preconnect';
  pre1.href = 'https://fonts.googleapis.com';
  const pre2 = document.createElement('link');
  pre2.rel = 'preconnect';
  pre2.href = 'https://fonts.gstatic.com';
  pre2.crossOrigin = 'anonymous';
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = CAIRO_URL;
  css.referrerPolicy = 'no-referrer';
  document.head.append(pre1, pre2, css);
};

const useLenis = () => {
  useEffect(() => {
    if (prefersReduced() || getLenis()) return undefined;
    let lenis;
    try {
      lenis = new Lenis({
        duration: 1.1,
        easing: (x) => Math.min(1, 1.001 - 2 ** (-10 * x)),
        smoothWheel: true,
        wheelMultiplier: 1,
        touchMultiplier: 1.4,
        autoRaf: false,
      });
    } catch {
      return undefined;
    }
    window[LENIS_KEY] = lenis;
    lenis.on('scroll', ScrollTrigger.update);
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

const useScrollProgress = (barRef) => {
  useEffect(() => {
    const bar = barRef.current;
    if (!bar || prefersReduced()) return undefined;
    let raf = 0;
    const update = () => {
      raf = 0;
      const el = document.documentElement;
      const limit = el.scrollHeight - el.clientHeight;
      bar.style.transform = `scaleX(${limit > 0 ? Math.min(1, Math.max(0, window.scrollY / limit)) : 0})`;
    };
    const schedule = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [barRef]);
};

const subscribeMobile = (cb) => {
  const m = window.matchMedia(MOBILE_Q);
  m.addEventListener('change', cb);
  return () => m.removeEventListener('change', cb);
};
const getMobile = () => window.matchMedia(MOBILE_Q).matches;
const getFalse = () => false;
const useIsMobile = () => useSyncExternalStore(subscribeMobile, getMobile, getFalse);

const useLeave = (onClose) => {
  const [leaving, setLeaving] = useState(false);
  const timer = useRef(0);
  const request = useCallback(() => {
    if (timer.current) return;
    if (prefersReduced()) { onClose(); return; }
    setLeaving(true);
    timer.current = window.setTimeout(onClose, LEAVE_MS);
  }, [onClose]);
  useEffect(() => () => clearTimeout(timer.current), []);
  return [leaving, request];
};

const useScrollTopOnEnter = () => {
  const navType = useNavigationType();
  useLayoutEffect(() => {
    if (navType === 'POP') return;
    getLenis()?.scrollTo(0, { immediate: true, force: true });
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [navType]);
};

const findNavBottom = (root) => {
  let bottom = 0;
  for (const el of document.querySelectorAll('header, nav, [role="banner"]')) {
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
    const measure = () => {
      const next = findNavBottom(rootRef.current);
      setOffset((prev) => (prev === next ? prev : next));
    };
    measure();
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
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [rootRef]);
  return offset;
};

const readSaved = () => {
  try {
    const v = JSON.parse(localStorage.getItem(SAVED_KEY) || '[]');
    if (!Array.isArray(v)) return [];
    const out = [];
    for (const x of v) {
      const id = safeId(x);
      if (id) out.push(id);
    }
    return out.slice(-SAVED_MAX);
  } catch {
    return [];
  }
};

const useSavedShops = () => {
  const [ids, setIds] = useState(readSaved);
  const toggle = useCallback((id) => {
    setIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id].slice(-SAVED_MAX);
      try { localStorage.setItem(SAVED_KEY, JSON.stringify(next)); } catch { }
      return next;
    });
  }, []);
  useEffect(() => {
    const onStorage = (e) => { if (e.key === SAVED_KEY) setIds(readSaved()); };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
  const set = useMemo(() => new Set(ids), [ids]);
  return [set, toggle];
};

const optCount = (...vals) => {
  for (const v of vals) {
    if (v === undefined || v === null || v === '') continue;
    const n = Number(v);
    if (Number.isFinite(n) && n >= 0) return Math.floor(n);
  }
  return null;
};

const shopActivityDirect = (s) => ({
  orders: optCount(s.completedOrders, s.completedOrdersCount, s.ordersCompleted),
  repairs: optCount(s.completedRepairs, s.completedRepairsCount, s.repairsCompleted),
});

const activityNameKey = (v) => {
  const k = fold(clean(v, 120)).trim();
  return k ? `n:${k}` : '';
};

const activityKeysOf = (entity) => {
  const keys = new Set();
  const add = (id, name) => {
    const sid = safeId(id);
    if (sid) keys.add(`i:${sid}`);
    else {
      const nk = activityNameKey(name);
      if (nk) keys.add(nk);
    }
  };
  add(entity.shopId ?? entity.shop?.id, entity.shopName ?? entity.shop?.name);
  if (Array.isArray(entity.orderItems)) {
    const items = entity.orderItems.length > ACTIVITY_ITEMS_MAX ? entity.orderItems.slice(0, ACTIVITY_ITEMS_MAX) : entity.orderItems;
    for (const it of items) {
      if (it && typeof it === 'object') add(it.shopId ?? it.shop?.id, it.shopName ?? it.shop?.name);
    }
  }
  return keys;
};

const tallyActivity = (list, doneStatus) => {
  if (!Array.isArray(list)) return null;
  const map = new Map();
  const capped = list.length > ACTIVITY_LIST_MAX ? list.slice(0, ACTIVITY_LIST_MAX) : list;
  for (const x of capped) {
    if (!x || typeof x !== 'object' || String(x.status || '').toUpperCase() !== doneStatus) continue;
    for (const k of activityKeysOf(x)) {
      if (k.length <= ACTIVITY_KEY_MAX) map.set(k, (map.get(k) || 0) + 1);
    }
  }
  return map;
};

const fetchActivityList = async (path, signal) => {
  try {
    const res = await api.get(path, { params: { page: 0, size: ACTIVITY_PAGE_SIZE }, signal });
    const raw = res.data?.content ?? res.data;
    return Array.isArray(raw) ? raw : null;
  } catch (e) {
    if (signal?.aborted) throw e;
    return null;
  }
};

const fetchActivityStats = async (signal) => {
  const [orders, repairs] = await Promise.all([
    fetchActivityList(ACTIVITY_SOURCES.orders, signal),
    fetchActivityList(ACTIVITY_SOURCES.repairs, signal),
  ]);
  return {
    orders: tallyActivity(orders, ACTIVITY_DONE.orders),
    repairs: tallyActivity(repairs, ACTIVITY_DONE.repairs),
  };
};

const activityOf = (direct, map, shop, key) => {
  if (direct[key] != null) return direct[key];
  const m = map?.[key];
  if (!m) return null;
  return m.get(`i:${shop.id}`) ?? m.get(activityNameKey(shop.name)) ?? 0;
};

const useShopActivity = (shop) => {
  const direct = useMemo(() => shopActivityDirect(shop), [shop]);
  const needsFetch = direct.orders == null || direct.repairs == null;
  const q = useQuery({
    queryKey: ['shopsActivityStats'],
    queryFn: ({ signal }) => fetchActivityStats(signal),
    enabled: needsFetch,
    staleTime: STATS_STALE,
    retry: false,
    refetchOnWindowFocus: false,
  });
  return useMemo(() => ({
    orders: activityOf(direct, q.data, shop, 'orders'),
    repairs: activityOf(direct, q.data, shop, 'repairs'),
    loading: needsFetch && q.isLoading,
  }), [direct, q.data, q.isLoading, needsFetch, shop]);
};

const countOf = (data) => {
  const total = Number(data?.totalElements);
  if (Number.isFinite(total) && total >= 0) return total;
  const list = data?.content ?? data;
  return Array.isArray(list) ? list.filter(Boolean).length : 0;
};

const useShopCounts = (shop) => {
  const id = shop.id;
  const products = useQuery({
    queryKey: ['shopProductsCount', id],
    queryFn: async ({ signal }) => countOf((await api.get(`/api/products/shop/${encodeURIComponent(id)}`, { signal })).data),
    staleTime: STATS_STALE,
    refetchOnMount: false,
  });
  const reviews = useQuery({
    queryKey: ['shopReviewsCount', id],
    queryFn: async ({ signal }) => countOf((await api.get(`/api/reviews/${encodeURIComponent(id)}/reviews`, { signal })).data),
    staleTime: STATS_STALE,
    refetchOnMount: false,
  });
  const fb = useMemo(() => shopFallback(shop), [shop]);
  return {
    products: products.data ?? (products.isError ? fb.products : fb.products > 0 ? fb.products : null),
    reviews: reviews.data ?? (reviews.isError ? fb.reviews : fb.reviews > 0 ? fb.reviews : null),
  };
};

const REPAIR_CAPS = [
  { art: 'wrench', titleKey: 'capRepairTitle', textKey: 'capRepairText' },
  { art: 'shield', titleKey: 'capCertifiedTitle', textKey: 'capCertifiedText' },
];
const SELL_CAPS = [
  { art: 'package', titleKey: 'capBuySellTitle', textKey: 'capBuySellText' },
  { art: 'tag', titleKey: 'capTradeInTitle', textKey: 'capTradeInText' },
];
const BOTH_CAPS = [...REPAIR_CAPS, ...SELL_CAPS];
const capabilitiesFor = (role) => (role === 'REPAIRER' ? REPAIR_CAPS : role === 'SELLER' ? SELL_CAPS : BOTH_CAPS);

const ROLE_SECTIONS = [
  { role: 'REPAIRER', title: 'repairSectionTitle', sub: 'repairSectionSub', art: 'wrench' },
  { role: 'SELLER', title: 'sellSectionTitle', sub: 'sellSectionSub', art: 'package' },
];

const Sparkle = ({ x, y, s = 1, delay = 0, fill = '#39ff88' }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path
      className="sp-twinkle" style={{ animationDelay: `${delay}s` }}
      d="M0 -9 C1 -3 3 -1 9 0 C3 1 1 3 0 9 C-1 3 -3 1 -9 0 C-3 -1 -1 -3 0 -9 Z"
      fill={fill} stroke="var(--tx)" strokeWidth="1.6" strokeLinejoin="round"
    />
  </g>
);

const StateArt = memo(({ variant }) => (
  <svg viewBox="0 0 240 200" className="h-40 w-auto max-w-full sm:h-48" aria-hidden="true" focusable="false" fill="none">
    <circle cx="120" cy="96" r="80" fill="var(--soft)" />
    <circle className="sp-orbit" cx="120" cy="96" r="58" stroke="var(--acc)" strokeOpacity=".5" strokeWidth="2" strokeDasharray="4 7" />
    <ellipse cx="120" cy="178" rx="58" ry="7" fill="var(--tx)" opacity=".12" />
    <Sparkle x={44} y={62} />
    <Sparkle x={198} y={48} s={0.7} delay={0.8} fill="var(--card)" />
    <Sparkle x={204} y={134} s={0.9} delay={1.4} />
    <circle cx="38" cy="130" r="5" fill="var(--card)" stroke="var(--tx)" strokeWidth="2" />
    {variant === 'search' && (
      <g className="sp-float" stroke="var(--tx)" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
        <circle cx="112" cy="90" r="38" fill="var(--card)" />
        <circle cx="112" cy="90" r="26" fill="#39ff88" fillOpacity=".35" />
        <path d="M140 118l26 26" strokeWidth="9" />
        <path d="M98 90h28" />
      </g>
    )}
    {variant === 'error' && (
      <g className="sp-float">
        <path d="M120 48 L176 146 H64 Z" fill="var(--card)" stroke="var(--tx)" strokeWidth="4" strokeLinejoin="round" />
        <path d="M120 68 L162 140 H78 Z" fill="#39ff88" opacity=".45" />
        <path d="M120 88 V114" stroke="var(--tx)" strokeWidth="7" strokeLinecap="round" />
        <circle cx="120" cy="128" r="4.5" fill="var(--tx)" />
        <path d="M48 100 a14 14 0 0 1 14 -14 M42 110 a24 24 0 0 1 20 -24" stroke="#fb7185" strokeWidth="3" strokeLinecap="round" opacity=".85" />
        <path d="M192 100 a14 14 0 0 0 -14 -14 M198 110 a24 24 0 0 0 -20 -24" stroke="#fb7185" strokeWidth="3" strokeLinecap="round" opacity=".85" />
      </g>
    )}
  </svg>
));

const SCALLOPS = [0, 1, 2, 3, 4, 5];
const SPARKLE = 'M0 -9 L2.4 -2.4 L9 0 L2.4 2.4 L0 9 L-2.4 2.4 L-9 0 L-2.4 -2.4 Z';
const STAR = 'M0 -9 L2.6 -3 L9 -2.6 L4.2 1.6 L5.6 8 L0 4.6 L-5.6 8 L-4.2 1.6 L-9 -2.6 L-2.6 -3 Z';
const PIN = 'M0 -17 C9 -17 15 -10 15 -2 C15 9 0 21 0 21 C0 21 -15 9 -15 -2 C-15 -10 -9 -17 0 -17 Z';

const ShopsArt = memo(() => {
  const uid = useId().replace(/:/g, '');
  const id = (n) => `${uid}-${n}`;
  const ref = (n) => `url(#${id(n)})`;
  return (
    <svg viewBox="0 0 480 360" aria-hidden="true" focusable="false" className="h-auto max-h-[22rem] w-full sm:max-h-[28rem]">
      <defs>
        <radialGradient id={id('blob')} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#39ff88" stopOpacity=".38" />
          <stop offset="1" stopColor="#39ff88" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('brand')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6ee7b7" />
          <stop offset="1" stopColor="#059669" />
        </linearGradient>
        <linearGradient id={id('awn')} gradientUnits="userSpaceOnUse" x1="136" y1="96" x2="344" y2="160">
          <stop offset="0" stopColor="#6ee7b7" />
          <stop offset="1" stopColor="#047857" />
        </linearGradient>
        <linearGradient id={id('door')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#10b981" />
          <stop offset="1" stopColor="#064e3b" />
        </linearGradient>
        <linearGradient id={id('glass')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity=".95" />
          <stop offset="1" stopColor="#a7f3d0" stopOpacity=".55" />
        </linearGradient>
        <linearGradient id={id('amber')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fde68a" />
          <stop offset="1" stopColor="#f59e0b" />
        </linearGradient>
        <filter id={id('sh')} x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow dx="0" dy="14" stdDeviation="12" floodColor="#052e1e" floodOpacity=".22" />
        </filter>
        <filter id={id('sm')} x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow dx="0" dy="7" stdDeviation="6" floodColor="#052e1e" floodOpacity=".18" />
        </filter>
        <clipPath id={id('awnclip')}>
          <rect x="136" y="96" width="208" height="46" rx="16" />
          {SCALLOPS.map((i) => <circle key={i} cx={153.33 + i * 34.67} cy="142" r="17.33" />)}
        </clipPath>
        <clipPath id={id('win')}><rect x="168" y="168" width="84" height="68" rx="12" /></clipPath>
      </defs>

      <circle cx="240" cy="188" r="178" fill={ref('blob')} />
      <circle cx="240" cy="188" r="150" fill="none" stroke="var(--bd)" strokeWidth="2" strokeDasharray="2 9" strokeLinecap="round" />
      <circle cx="240" cy="188" r="116" fill="none" stroke="var(--bd)" strokeWidth="2" strokeDasharray="2 9" strokeLinecap="round" />
      <ellipse cx="240" cy="318" rx="162" ry="13" fill="#052e1e" opacity=".12" />

      <g filter={`url(#${id('sh')})`}>
        <rect x="150" y="118" width="180" height="190" rx="24" fill="var(--sf)" />
      </g>
      <rect x="150" y="118" width="180" height="190" rx="24" fill={ref('brand')} opacity=".07" />

      <g clipPath={`url(#${id('awnclip')})`}>
        <rect x="136" y="96" width="208" height="64" fill={ref('awn')} />
        {SCALLOPS.map((i) => (
          <rect key={i} x={136 + i * 34.67} y="96" width="17.33" height="64" fill="#ffffff" opacity=".16" />
        ))}
        <rect x="136" y="96" width="208" height="12" fill="#ffffff" opacity=".18" />
      </g>

      <g filter={`url(#${id('sm')})`}>
        <rect x="188" y="56" width="104" height="34" rx="17" fill="var(--sf)" />
      </g>
      <circle cx="207" cy="73" r="11" fill={ref('brand')} />
      <path d="M201.5 74.5 V70.5 H212.5 V74.5 M200.5 70.5 L202 66.5 H212 L213.5 70.5 M204 74.5 V77.5 H210 V74.5" fill="none" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="224" y="67" width="50" height="6" rx="3" fill="var(--tx)" opacity=".7" />
      <rect x="224" y="77" width="32" height="5" rx="2.5" fill="var(--tx)" opacity=".25" />

      <rect x="168" y="168" width="84" height="68" rx="12" fill={ref('glass')} stroke="var(--bd)" strokeWidth="2" />
      <g clipPath={`url(#${id('win')})`}>
        <path d="M168 236 L214 168 L232 168 L186 236 Z" fill="#ffffff" opacity=".45" />
        <path d="M200 236 L246 168 L252 168 L252 176 L212 236 Z" fill="#ffffff" opacity=".3" />
      </g>
      <g filter={`url(#${id('sm')})`}>
        <rect x="196" y="176" width="28" height="50" rx="8" fill={ref('brand')} />
      </g>
      <rect x="205" y="181" width="10" height="3" rx="1.5" fill="#ffffff" opacity=".8" />
      <circle cx="210" cy="214" r="4" fill="#ffffff" opacity=".7" />

      <rect x="268" y="168" width="46" height="140" rx="14" fill={ref('door')} />
      <rect x="276" y="178" width="30" height="62" rx="9" fill="#ffffff" opacity=".16" />
      <circle cx="277" cy="262" r="9" fill="#39ff88" opacity=".28" />
      <circle cx="277" cy="262" r="4" fill="#39ff88" />
      <rect x="277" y="200" width="28" height="16" rx="8" fill={ref('amber')} />
      <circle cx="285" cy="208" r="3" fill="#ffffff" opacity=".9" />

      <g data-float>
        <g transform="translate(42 104)" filter={`url(#${id('sh')})`}>
          <rect width="118" height="64" rx="18" fill="var(--sf)" />
          <rect x="14" y="14" width="36" height="36" rx="12" fill={ref('amber')} />
          <path d={STAR} transform="translate(32 32) scale(1.15)" fill="#ffffff" />
          <rect x="60" y="17" width="42" height="7" rx="3.5" fill="var(--tx)" opacity=".7" />
          <rect x="60" y="30" width="30" height="6" rx="3" fill="var(--tx)" opacity=".25" />
          <rect x="60" y="42" width="42" height="5" rx="2.5" fill="var(--bd)" />
          <rect x="60" y="42" width="34" height="5" rx="2.5" fill={ref('brand')} />
        </g>
      </g>

      <g data-float>
        <g transform="translate(372 88)">
          <circle r="42" fill="#39ff88" opacity=".12" />
          <circle r="31" fill="var(--sf)" filter={`url(#${id('sh')})`} />
          <path d={PIN} fill={ref('brand')} transform="translate(0 -1)" />
          <circle cx="0" cy="-4" r="5.5" fill="#ffffff" />
        </g>
      </g>

      <g data-float>
        <g transform="translate(366 218)" filter={`url(#${id('sh')})`}>
          <rect width="62" height="62" rx="20" fill={ref('brand')} />
          <path d="M19 32 L28 41 L44 23" fill="none" stroke="#ffffff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </g>

      <g data-float>
        <g transform="translate(44 232)" filter={`url(#${id('sh')})`}>
          <rect width="112" height="52" rx="26" fill="var(--sf)" />
          <circle cx="26" cy="26" r="17" fill={ref('brand')} />
          <circle cx="26" cy="26" r="10" fill="none" stroke="#ffffff" strokeWidth="4" strokeDasharray="4 3" />
          <circle cx="26" cy="26" r="3.5" fill="#ffffff" />
          <rect x="52" y="17" width="44" height="7" rx="3.5" fill="var(--tx)" opacity=".7" />
          <rect x="52" y="29" width="28" height="6" rx="3" fill="var(--tx)" opacity=".25" />
        </g>
      </g>

      <g data-float><path d={SPARKLE} transform="translate(326 44) scale(1.3)" fill="#39ff88" /></g>
      <g data-float><path d={SPARKLE} transform="translate(130 60)" fill="#6ee7b7" /></g>
      <circle cx="96" cy="198" r="4" fill="#39ff88" opacity=".7" />
      <circle cx="414" cy="172" r="5" fill="#6ee7b7" opacity=".8" />
      <circle cx="318" cy="332" r="3.5" fill="#39ff88" opacity=".6" />
      <circle cx="170" cy="338" r="4.5" fill="#6ee7b7" opacity=".7" />
    </svg>
  );
});

const StateBox = memo(({ label, hint, onRetry, fetching, retryLabel, variant = 'search' }) => (
  <div role={variant === 'error' ? 'alert' : undefined} className={`mx-auto flex max-w-md flex-col items-center rounded-xl px-6 py-10 text-center ${CARD}`}>
    <StateArt variant={variant} />
    <h2 className="text-lg font-bold tracking-[-0.01em] rtl:tracking-normal sm:text-xl">{label}</h2>
    {hint && <p className="mt-3 text-sm font-medium text-[color:var(--mu)]">{hint}</p>}
    {onRetry && (
      <button type="button" onClick={() => onRetry()} className={`${BTN_PRIMARY} mt-6`}>
        <FiRefreshCw aria-hidden="true" className={`h-4 w-4 ${fetching ? 'animate-spin motion-reduce:animate-none' : ''}`} />{retryLabel}
      </button>
    )}
  </div>
));

const EMPTY_FEATURES = [
  { key: 'repairServices', art: 'wrench' },
  { key: 'sellTradeIn', art: 'package' },
  { key: 'verified', art: 'star' },
];

const EmptyShops = memo(({ t, onRetry, fetching }) => {
  const rootRef = useRef(null);
  useEffect(() => {
    const el = rootRef.current;
    if (!el || prefersReduced()) return undefined;
    const ctx = gsap.context(() => {
      gsap.from('[data-item]', { opacity: 0, y: 14, duration: DS.dur, ease: DS.ease, stagger: 0.06, clearProps: 'opacity,transform' });
      gsap.utils.toArray('[data-float]').forEach((node, i) => {
        gsap.to(node, { y: i % 2 ? 8 : -8, duration: 2.2 + i * 0.35, ease: 'sine.inOut', yoyo: true, repeat: -1 });
      });
    }, el);
    return () => ctx.revert();
  }, []);
  return (
    <section ref={rootRef} aria-label={t('noShops')} className={`flex w-full flex-col overflow-hidden rounded-xl ${CARD}`}>
      <div className="relative flex w-full items-center justify-center overflow-hidden border-b border-solid border-[color:var(--ln)] bg-[color:var(--sf2)] px-4 py-8 md:py-12">
        <div data-item className="flex w-full justify-center"><ShopsArt /></div>
      </div>
      <div className="flex min-w-0 flex-col justify-center gap-6 p-6 sm:p-10">
        <div className="space-y-4">
          <span data-item className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold ${CHIP}`}>
            <RiStoreLine aria-hidden="true" className="h-4 w-4" />{t('crumbShops')}
          </span>
          <h2 data-item className="text-2xl font-bold leading-tight tracking-[-0.01em] rtl:tracking-normal sm:text-3xl">{t('noShops')}</h2>
          <p data-item className="max-w-md text-sm font-medium leading-relaxed text-[color:var(--mu)] sm:text-base">{t('newShopsSoon')}</p>
        </div>
        <ul className="grid gap-3 sm:grid-cols-3">
          {EMPTY_FEATURES.map(({ key, art }) => (
            <li key={key} data-item className="flex items-center gap-3 rounded-lg border border-solid border-[color:var(--ln)] bg-[color:var(--sf2)] p-3">
              <Illo name={art} className="h-9 w-9 flex-none" />
              <span className="min-w-0 text-xs font-bold leading-snug">{t(key)}</span>
            </li>
          ))}
        </ul>
        <div data-item className="flex flex-wrap gap-3">
          <button type="button" onClick={() => onRetry()} className={BTN_PRIMARY}>
            <FiRefreshCw aria-hidden="true" className={`h-4 w-4 ${fetching ? 'animate-spin motion-reduce:animate-none' : ''}`} />{t('tryAgain')}
          </button>
          <Link to="/" className={BTN_SECONDARY}>
            {t('crumbHome')}<FiArrowRight aria-hidden="true" className="h-4 w-4 rtl:rotate-180" />
          </Link>
        </div>
      </div>
    </section>
  );
});

const GridSkeleton = memo(({ count, label, grid = GRID }) => (
  <div className={grid} role="status" aria-busy="true" aria-label={label}>
    {Array.from({ length: count }, (_, i) => <ShopCardSkeleton key={i} />)}
  </div>
));

const ToolbarSkeleton = memo(() => (
  <div aria-hidden="true" className="mb-5 space-y-4 pb-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Sk className="h-7 w-72 max-w-full" />
      <Sk className="h-11 w-56" />
    </div>
    <div className="flex gap-2">
      <Sk className="h-12 w-56" /><Sk className="h-12 w-28" /><Sk className="h-12 w-28" />
    </div>
  </div>
));

const FilterSkeleton = memo(() => (
  <div aria-hidden="true" className="space-y-6 self-start rounded-3xl border border-solid border-[color:var(--ln)] bg-[color:var(--sf)] p-5">
    <Sk className="h-7 w-28" />
    {SK_FILTERS.map((g) => (
      <div key={g} className="space-y-2">
        <Sk className="h-5 w-24" />
        {SK_ROWS.map((r) => <Sk key={r} className="h-9 w-full" />)}
      </div>
    ))}
  </div>
));

const LowerSkeleton = memo(({ showSidebar }) => (
  <div aria-hidden="true" className={`mt-16 grid gap-x-8 ${showSidebar ? SPLIT : ''}`}>
    {showSidebar && <div className="hidden lg:block" />}
    <div className="min-w-0 space-y-10">
      <div className="flex items-center gap-3">
        <Sk className="h-11 w-11 !rounded-full" />
        <div className="space-y-2"><Sk className="h-5 w-48" /><Sk className="h-3 w-64 max-w-full" /></div>
      </div>
      <div className={GRID}>{SK_LOWER.map((i) => <ShopCardSkeleton key={i} />)}</div>
    </div>
  </div>
));

const CupTile = memo(() => (
  <span
    data-cup
    className="inline-flex h-11 w-11 flex-none items-center justify-center rounded-2xl border border-solid border-amber-500 bg-amber-300 text-amber-950 shadow-md sm:h-12 sm:w-12"
  >
    <RiTrophyFill aria-hidden="true" className="h-6 w-6" />
  </span>
));

const TopBadge = memo(({ label }) => (
  <span
    title={label}
    className="pointer-events-none absolute start-2 top-2 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full border border-solid border-amber-500 bg-amber-300 text-amber-950 shadow-md"
  >
    <RiTrophyFill aria-hidden="true" className="h-4 w-4" />
    <span className="sr-only">{label}</span>
  </span>
));

const SectionHead = memo(({ art, title, subtitle }) => (
  <header className="mb-5 flex items-center gap-3">
    <div className="flex min-w-0 items-center gap-3">
      {art === 'cup' ? <CupTile /> : <Illo name={art} className="h-11 w-11 flex-none sm:h-12 sm:w-12" />}
      <div className="min-w-0">
        <h2 className="text-lg font-bold leading-7 tracking-[-0.01em] rtl:tracking-normal sm:text-xl">{title}</h2>
        {subtitle && <p className="mt-0.5 line-clamp-1 text-sm font-medium text-[color:var(--mu)]">{subtitle}</p>}
      </div>
    </div>
  </header>
));

const FilterPanel = memo((p) => {
  const {
    t, roleOptions, typeOptions, cityOptions, selectedShopTypes, toggleShopType, clearTypes, selectedCities, toggleCity, clearCities,
    roleFilter, changeRole, clearRole, minRating, changeRating, clearRating, showVerifiedOnly, setShowVerifiedOnly,
    savedOnly, setSavedOnly, ratedOnly, setRatedOnly, hasPhoneOnly, setHasPhoneOnly, hasAddressOnly, setHasAddressOnly,
    clearAvailability, clearMore,
  } = p;
  const clearLabel = t('clearGroup');
  const availabilityCount = (showVerifiedOnly ? 1 : 0) + (savedOnly ? 1 : 0);
  const moreCount = (ratedOnly ? 1 : 0) + (hasPhoneOnly ? 1 : 0) + (hasAddressOnly ? 1 : 0);
  return (
    <div className="w-full min-w-0 max-w-full">
      <FilterGroup art={<Illo name="wrench" className="h-6 w-6 flex-none" />} title={t('serviceType')} showClear={roleFilter !== 'ALL'} onClear={clearRole} clearLabel={clearLabel}>
        <SortList label={t('serviceType')} value={roleFilter} onChange={changeRole} options={roleOptions} />
      </FilterGroup>

      <FilterGroup art={<Illo name="store" className="h-6 w-6 flex-none" />} title={t('shopType')} count={selectedShopTypes.length} showClear={selectedShopTypes.length > 0} onClear={clearTypes} clearLabel={clearLabel}>
        {typeOptions.length === 0
          ? <p className="px-2 text-sm text-[color:var(--mu)]">{t('noTypes')}</p>
          : (
            <FilterOptionList
              searchLabel={t('shopType')}
              options={typeOptions}
              selected={selectedShopTypes}
              onToggle={toggleShopType}
              showMoreLabel={t('showMore')}
              showLessLabel={t('showLess')}
              emptyLabel={t('noTypes')}
            />
          )}
      </FilterGroup>

      {cityOptions.length > 0 && (
        <FilterGroup art={<Illo name="pin" className="h-6 w-6 flex-none" />} title={t('city')} count={selectedCities.length} showClear={selectedCities.length > 0} onClear={clearCities} clearLabel={clearLabel} defaultOpen={false}>
          <FilterOptionList
            searchLabel={t('city')}
            options={cityOptions}
            selected={selectedCities}
            onToggle={toggleCity}
            showMoreLabel={t('showMore')}
            showLessLabel={t('showLess')}
            emptyLabel={t('noTypes')}
          />
        </FilterGroup>
      )}

      <FilterGroup art={<Illo name="star" className="h-6 w-6 flex-none" />} title={t('minimumRating')} showClear={minRating > 0} onClear={clearRating} clearLabel={clearLabel}>
        <RatingFilter label={t('minimumRating')} value={minRating > 0 ? minRating : null} onChange={changeRating} suffix={t('andUp')} />
      </FilterGroup>

      <FilterGroup art={<Illo name="shield" className="h-6 w-6 flex-none" />} title={t('availability')} count={availabilityCount} showClear={availabilityCount > 0} onClear={clearAvailability} clearLabel={clearLabel}>
        <FilterSwitch label={t('verifiedOnly')} checked={showVerifiedOnly} onChange={setShowVerifiedOnly} />
        <FilterSwitch label={t('savedOnly')} checked={savedOnly} onChange={setSavedOnly} />
      </FilterGroup>

      <FilterGroup art={<Illo name="filter" className="h-6 w-6 flex-none" />} title={t('moreFilters')} count={moreCount} showClear={moreCount > 0} onClear={clearMore} clearLabel={clearLabel} defaultOpen={false}>
        <FilterSwitch label={t('ratedOnly')} checked={ratedOnly} onChange={setRatedOnly} />
        <FilterSwitch label={t('hasPhone')} checked={hasPhoneOnly} onChange={setHasPhoneOnly} />
        <FilterSwitch label={t('hasAddress')} checked={hasAddressOnly} onChange={setHasAddressOnly} />
      </FilterGroup>
    </div>
  );
});

const FilterSheet = memo(({ onClose, title, icon, closeLabel, clearLabel, applyLabel, hasFilters, onClear, children }) => {
  const uid = useId();
  const titleId = `${uid}-title`;
  const panelRef = useRef(null);
  const backdropRef = useRef(null);
  const closingRef = useRef(false);
  const dragRef = useRef(null);
  const returnRef = useRef(null);

  useLayoutEffect(() => {
    const panel = panelRef.current;
    const backdrop = backdropRef.current;
    returnRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (panel) panel.focus({ preventScroll: true });
    if (!panel || !backdrop || prefersReduced()) return undefined;
    gsap.set(panel, { yPercent: 100 });
    gsap.set(backdrop, { opacity: 0 });
    const tl = gsap.timeline();
    tl.to(backdrop, { opacity: 1, duration: 0.3, ease: 'power1.out' }, 0)
      .to(panel, { yPercent: 0, duration: SHEET_IN, ease: 'power4.out', clearProps: 'transform' }, 0);
    return () => { tl.kill(); };
  }, []);

  useEffect(() => () => {
    const el = returnRef.current;
    if (el && document.contains(el)) el.focus({ preventScroll: true });
  }, []);

  const close = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    const panel = panelRef.current;
    const backdrop = backdropRef.current;
    if (!panel || !backdrop || prefersReduced()) { onClose(); return; }
    gsap.killTweensOf([panel, backdrop]);
    gsap.to(backdrop, { opacity: 0, duration: SHEET_OUT, ease: 'power1.in' });
    gsap.to(panel, { yPercent: 100, duration: SHEET_OUT, ease: 'power3.in', onComplete: onClose });
  }, [onClose]);

  useModalLock(true, close);
  useLenisPause();

  const onPointerDown = useCallback((e) => {
    if (closingRef.current || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if (e.target instanceof Element && e.target.closest('button')) return;
    const panel = panelRef.current;
    if (!panel) return;
    gsap.killTweensOf(panel);
    dragRef.current = { id: e.pointerId, startY: e.clientY, lastY: e.clientY, lastT: e.timeStamp, v: 0, dy: 0 };
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { }
  }, []);

  const onPointerMove = useCallback((e) => {
    const d = dragRef.current;
    const panel = panelRef.current;
    const backdrop = backdropRef.current;
    if (!d || d.id !== e.pointerId || !panel || !backdrop) return;
    const dy = Math.max(0, e.clientY - d.startY);
    const dt = e.timeStamp - d.lastT;
    if (dt > 0) d.v = (e.clientY - d.lastY) / dt;
    d.lastY = e.clientY;
    d.lastT = e.timeStamp;
    d.dy = dy;
    gsap.set(panel, { y: dy });
    gsap.set(backdrop, { opacity: 1 - Math.min(1, dy / (panel.offsetHeight || 1)) });
  }, []);

  const onPointerEnd = useCallback((e) => {
    const d = dragRef.current;
    const panel = panelRef.current;
    const backdrop = backdropRef.current;
    if (!d || d.id !== e.pointerId) return;
    dragRef.current = null;
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch { }
    if (!panel || !backdrop) return;
    if (d.dy > SHEET_DRAG_CLOSE || d.v > SHEET_VELOCITY_CLOSE) { close(); return; }
    gsap.to(panel, { y: 0, duration: 0.3, ease: 'power3.out', clearProps: 'transform' });
    gsap.to(backdrop, { opacity: 1, duration: 0.3, ease: 'power1.out' });
  }, [close]);

  const onKeyDown = useCallback((e) => {
    if (e.key !== 'Tab') return;
    const panel = panelRef.current;
    if (!panel) return;
    const nodes = panel.querySelectorAll(FOCUSABLE);
    if (!nodes.length) { e.preventDefault(); return; }
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === panel)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
  }, []);

  return (
    <div className="fixed inset-0 z-[1100] flex items-end justify-center" role="presentation">
      <div ref={backdropRef} className="sp-layer absolute inset-0 bg-[color:var(--scrim)]" onClick={close} aria-hidden="true" />
      <div
        ref={panelRef} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} onKeyDown={onKeyDown}
        className={`${CARD} sp-solid sp-sheet relative flex max-h-[88vh] w-full flex-col overflow-hidden !rounded-b-none !rounded-t-3xl outline-none sm:max-w-lg`}
      >
        <div
          onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd}
          className="sp-sheet-head flex-shrink-0 cursor-grab border-b border-solid border-[color:var(--ln)] bg-[color:var(--sf2)] active:cursor-grabbing"
        >
          <div className="flex justify-center pt-2.5">
            <span aria-hidden="true" className="h-1.5 w-12 rounded-full bg-[color:var(--bd)]" />
          </div>
          <div className="flex items-center gap-3 px-4 pb-3 pt-2">
            {icon}
            <h2 id={titleId} className="min-w-0 flex-1 truncate text-base font-bold">{title}</h2>
            <button type="button" onClick={close} aria-label={closeLabel} className={`${BTN_ICON} h-9 w-9 flex-shrink-0`}>
              <FiX aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div data-lenis-prevent className="sp-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
          {children}
        </div>

        <footer className={`grid flex-shrink-0 gap-3 border-t border-solid border-[color:var(--ln)] bg-[color:var(--sf)] p-3 ${hasFilters ? 'grid-cols-[auto_1fr]' : 'grid-cols-1'}`}>
          {hasFilters && (
            <button type="button" onClick={onClear} className={`${BTN_SECONDARY} min-h-11 px-4 text-sm`}>{clearLabel}</button>
          )}
          <button type="button" onClick={close} className={`${BTN_PRIMARY} min-h-11 px-4 text-sm`}>{applyLabel}</button>
        </footer>
      </div>
    </div>
  );
});

const SectionTitle = memo(({ art, children }) => (
  <h3 className="mb-3 flex items-center gap-2 text-sm font-bold">
    <Illo name={art} className="h-7 w-7 flex-none" />{children}
  </h3>
));

const InfoRow = memo(({ art, children }) => (
  <div className="flex items-center gap-3 border border-solid border-[color:var(--ln)] bg-[color:var(--sf2)] p-2.5">
    <IconTile name={art} className="h-10 w-10" />
    <div className="min-w-0 flex-1 break-words text-sm font-bold">{children}</div>
  </div>
));

const CountStats = memo(({ shop, t }) => {
  const { reviews, products } = useShopCounts(shop);
  const plus = (n) => (n == null ? '+–' : `+${n}`);
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold">
      <span className="inline-flex items-center gap-1.5">
        <Illo name="chat" className="h-6 w-6" />
        <span dir="ltr" className="tabular-nums">{plus(reviews)}</span> {reviews === 1 ? t('reviewOne') : t('reviewMany')}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <Illo name="package" className="h-6 w-6" />
        <span dir="ltr" className="tabular-nums">{plus(products)}</span> {products === 1 ? t('productOne') : t('productMany')}
      </span>
    </div>
  );
});

const ModalActivity = memo(({ shop, t, language }) => {
  const a = useShopActivity(shop);
  return <ShopStats orders={a.orders} repairs={a.repairs} loading={a.loading} language={language} t={t} />;
});

const DirectionsModal = memo(({ shop, onClose, t }) => {
  const isMobile = useIsMobile();
  const [leaving, close] = useLeave(onClose);
  const [status, setStatus] = useState('locating');
  const [origin, setOrigin] = useState(null);
  const address = addressLine(shop);
  const name = shop.name || t('unnamedShop');
  const mapsHref = useMemo(() => safeHref(directionsUrl(shop, null)), [shop]);

  const locate = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) { setStatus('denied'); return; }
    setStatus('locating');
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const { latitude, longitude } = p.coords;
        if (Number.isFinite(latitude) && Number.isFinite(longitude)) {
          setOrigin({ latitude, longitude });
          setStatus('ready');
        } else {
          setStatus('denied');
        }
      },
      () => setStatus('denied'),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  }, []);

  useEffect(() => { locate(); }, [locate]);
  useModalLock(true, close);
  useLenisPause();

  const items = useMemo(() => [{ id: shop.id, pickup: origin, drop: shop.shopAddress || {} }], [shop, origin]);
  const noop = useCallback(() => {}, []);

  return (
    <div className="fixed inset-0 z-[1100] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={`${t('directionsTo')} ${name}`}>
      <div className={`${leaving ? 'sp-fade-out' : 'sp-fade'} sp-layer absolute inset-0 bg-[color:var(--scrim)]`} onClick={close} aria-hidden="true" />
      <div className={`${CARD} sp-solid ${leaving ? 'sp-modal-out' : 'sp-modal'} relative flex max-h-[94vh] w-full flex-col overflow-hidden sm:max-w-2xl`}>
        <header className="flex flex-shrink-0 items-center gap-3 border-b border-solid border-[color:var(--ln)] bg-[color:var(--sf2)] px-4 py-3.5 sm:px-5">
          <IconTile name="pin" className="h-11 w-11" />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold text-[color:var(--mu)]">{t('directionsTo')}</p>
            <h2 className="line-clamp-1 text-base font-bold">{name}</h2>
            <p className="line-clamp-1 text-xs text-[color:var(--mu)]">{address || t('noAddress')}</p>
          </div>
          <button type="button" onClick={close} aria-label={t('close')} className={`${BTN_ICON} h-9 w-9 flex-shrink-0 !rounded-none`}>
            <FiX aria-hidden="true" className="h-4 w-4" />
          </button>
        </header>

        <div data-lenis-prevent className="sp-scroll min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          <Suspense fallback={<Sk className="w-full !rounded-none" />}>
            <DeliveryMap
              items={items} selectedId={origin ? shop.id : null} onSelect={noop} aspect={isMobile ? 1 : 0.62}
              startLabel={t('yourLocation')} endLabel={name}
              className="!rounded-none !border !border-[color:var(--ln)]"
            />
          </Suspense>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div role="status" aria-live="polite" className="min-w-0 flex-1 text-xs font-semibold">
              {status === 'locating' && (
                <span className="inline-flex items-center gap-2">
                  <span aria-hidden="true" className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" />
                  {t('locating')}
                </span>
              )}
              {status === 'denied' && <span>{t('locationDenied')}</span>}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {status === 'denied' && (
                <button type="button" onClick={locate} className={`${BTN_SECONDARY} min-h-10 !rounded-none !px-4 !py-2 text-xs`}>
                  <FiRefreshCw className="h-4 w-4" aria-hidden="true" />{t('retryLocation')}
                </button>
              )}
              {mapsHref && (
                <a href={mapsHref} target="_blank" rel="noopener noreferrer nofollow" className={`${BTN_PRIMARY} min-h-10 !rounded-none !px-4 !py-2 text-xs`}>
                  <FiExternalLink className="h-4 w-4" aria-hidden="true" />{t('openInMaps')}
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

const DetailsModal = memo(({ shop, onClose, onOpen, onDirections, t, language }) => {
  const [leaving, close] = useLeave(onClose);
  const role = getShopRole(shop);
  const caps = capabilitiesFor(role);
  const address = addressLine(shop);
  const hasRating = shop.rating > 0;
  const [, logo, onLogoError, onLogoLoad] = useShopLogo(shop, true);
  const tel = phoneHref(shop.phone);
  useModalLock(true, close);
  useLenisPause();

  return (
    <div className="fixed inset-0 z-[1100] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={shop.name || t('unnamedShop')}>
      <div className={`${leaving ? 'sp-fade-out' : 'sp-fade'} sp-layer absolute inset-0 bg-[color:var(--scrim)]`} onClick={close} aria-hidden="true" />
      <div className={`${CARD} sp-solid ${leaving ? 'sp-modal-out' : 'sp-modal'} relative flex max-h-[92vh] w-full flex-col overflow-hidden sm:max-w-md`}>
        <div className="relative h-44 w-full flex-shrink-0 overflow-hidden border-b border-solid border-[color:var(--ln)] bg-white sm:h-52">
          <ShopImage src={logo} name={shop.name} role={role} eager onError={onLogoError} onLoad={onLogoLoad} />
          <div className="absolute end-3 top-3 z-10 flex items-center gap-2">
            <button type="button" onClick={() => onDirections(shop)} aria-label={t('getDirections')} title={t('getDirections')} className={`${BTN_ICON} h-9 w-9 !rounded-none`}>
              <FiNavigation aria-hidden="true" className="h-4 w-4" />
            </button>
            <button type="button" onClick={close} aria-label={t('close')} className={`${BTN_ICON} h-9 w-9 !rounded-none`}>
              <FiX aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div data-lenis-prevent className="sp-scroll min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`inline-flex items-center gap-1.5 px-2 py-1 text-[11px] font-bold ${CHIP}`}>{serviceLabel(role, t)}</span>
              {hasRating && (
                <span className="inline-flex items-center gap-1 text-xs font-bold">
                  <Illo name="star" className="h-6 w-6" /><span dir="ltr" className="tabular-nums">{shop.rating.toFixed(1)}</span>
                </span>
              )}
            </div>
            <h2 className="mt-2 flex items-center gap-2 text-lg font-bold leading-snug">
              <span className="line-clamp-2 min-w-0">{shop.name || t('unnamedShop')}</span>
              {shop.verified && (
                <span className="inline-flex flex-shrink-0 text-[color:var(--acc)]">
                  <RiVerifiedBadgeLine aria-hidden="true" className="h-4 w-4" /><span className="sr-only">{t('verified')}</span>
                </span>
              )}
            </h2>
            <div className="mt-3"><CountStats shop={shop} t={t} /></div>
          </div>

          <section aria-label={t('shopActivity')}><ModalActivity shop={shop} t={t} language={language} /></section>

          <section>
            <SectionTitle art="store">{t('about')}</SectionTitle>
            <p className="text-sm leading-relaxed text-[color:var(--mu)]">{shop.description || t('noDescription')}</p>
          </section>

          <section>
            <SectionTitle art="shield">{t('whatShopCanDo')}</SectionTitle>
            <ul className="grid gap-3">
              {caps.map(({ art, titleKey, textKey }) => (
                <li key={titleKey} className="flex items-start gap-3">
                  <IconTile name={art} className="h-10 w-10" />
                  <div className="min-w-0">
                    <p className="text-sm font-bold">{t(titleKey)}</p>
                    <p className="text-xs text-[color:var(--mu)]">{t(textKey)}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className="grid gap-2.5">
            {shop.shopType && <InfoRow art="tag">{shop.shopType}</InfoRow>}
            <InfoRow art="pin">{address || t('noAddress')}</InfoRow>
            {tel && (
              <InfoRow art="phone">
                <a href={tel} dir="ltr" className={TEXT_LINK}>{shop.phone}</a>
              </InfoRow>
            )}
          </section>
        </div>

        <footer className="grid flex-shrink-0 grid-cols-2 gap-3 border-t border-solid border-[color:var(--ln)] px-4 py-3.5 sm:px-5">
          <button type="button" onClick={close} className={`${BTN_SECONDARY} min-h-11 !rounded-none px-4 text-xs`}>{t('close')}</button>
          <button type="button" onClick={() => onOpen(shop.id)} className={`${BTN_PRIMARY} min-h-11 !rounded-none px-4 text-xs`}>
            <RiStoreLine className="h-4 w-4" aria-hidden="true" />{t('visitShop')}
          </button>
        </footer>
      </div>
    </div>
  );
});

const ShopCell = memo(({ shop, saved, actions, t, language, eager, top }) => {
  const a = useShopActivity(shop);
  return (
    <>
      {top && <TopBadge label={t('topRatedBadge')} />}
      <ShopCard
        shop={shop} isSaved={saved} actions={actions} t={t} language={language} eager={eager}
        orders={a.orders} repairs={a.repairs} statsLoading={a.loading}
      />
    </>
  );
});

const ShopsContent = memo(({ darkMode }) => {
  const language = useAppLanguage();
  const dir = languageDirection(language);
  const isRTL = dir === 'rtl';
  const t = useCallback((k, params) => tr(language, k, params), [language]);
  const num = useMemo(() => getNumber(language), [language]);
  const navigate = useNavigate();
  const isDesktop = useIsDesktop();
  const showTop = useBackToTop();
  const [isPending, startTransition] = useTransition();
  useScrollTopOnEnter();
  useLenis();

  const [saved, toggleSaved] = useSavedShops();
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [selectedShopTypes, setSelectedShopTypes] = useState([]);
  const [selectedCities, setSelectedCities] = useState([]);
  const [minRating, setMinRating] = useState(0);
  const [showVerifiedOnly, setShowVerifiedOnly] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [ratedOnly, setRatedOnly] = useState(false);
  const [hasPhoneOnly, setHasPhoneOnly] = useState(false);
  const [hasAddressOnly, setHasAddressOnly] = useState(false);
  const [sortBy, setSortBy] = useState('relevance');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [detailsShop, setDetailsShop] = useState(null);
  const [directionsShop, setDirectionsShop] = useState(null);

  const rootRef = useRef(null);
  const listRef = useRef(null);
  const gridRef = useRef(null);
  const lowerRef = useRef(null);
  const barRef = useRef(null);
  const navOffset = useNavOffset(rootRef);

  useScrollProgress(barRef);
  useEffect(() => { if (language === 'ar') ensureCairo(); }, [language]);
  useEffect(() => { document.title = `${t('pageTitle')} | Tech-Restore`; }, [t]);
  useEffect(() => { if (isDesktop) setDrawerOpen(false); }, [isDesktop]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || prefersReduced()) return undefined;
    const ctx = gsap.context(() => {
      gsap.from('[data-hero]', { opacity: 0, y: 12, duration: DS.dur, ease: DS.ease, stagger: 0.06, clearProps: 'opacity,transform' });
    }, root);
    return () => ctx.revert();
  }, []);

  const { data: shops = EMPTY_LIST, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ['shopsList'],
    queryFn: async ({ signal }) => {
      const res = await api.get('/api/users/shops/all', { signal });
      const list = res.data?.content || res.data || [];
      if (!Array.isArray(list)) return [];
      const out = [];
      for (const item of list) {
        if (out.length >= SHOPS_MAX) break;
        const shop = normalizeShop(item);
        if (shop) out.push(shop);
      }
      return out;
    },
    staleTime: 5 * 60 * 1000,
    retry: shouldRetry,
    refetchOnWindowFocus: false,
  });

  const {
    shopTypes, cityOptions, countsByType, roleCounts, lowerGroups, searchIndex, topIds,
  } = useMemo(() => {
    const types = new Set();
    const cityCounts = Object.create(null);
    const counts = Object.create(null);
    const index = new Map();
    let rep = 0; let sell = 0; let both = 0; let ver = 0;
    const byRole = { REPAIRER: [], SELLER: [] };
    for (const s of shops) {
      if (s.shopType) { types.add(s.shopType); counts[s.shopType] = (counts[s.shopType] || 0) + 1; }
      const city = s.shopAddress?.city;
      if (city) cityCounts[city] = (cityCounts[city] || 0) + 1;
      const r = getShopRole(s);
      if (r !== 'SELLER') rep++;
      if (r !== 'REPAIRER') sell++;
      if (r === 'BOTH') both++;
      if (s.verified) ver++;
      if (r === 'REPAIRER' || r === 'SELLER') byRole[r].push(s);
      index.set(s.id, fold(`${s.name || ''} ${s.shopType || ''} ${city || ''} ${s.shopAddress?.street || ''} ${s.description || ''} ${s.phone || ''}`));
    }
    const top = shops.filter((s) => s.rating > 0).sort((a, b) => b.rating - a.rating).slice(0, LOWER_LIMIT);
    const groups = [];
    if (top.length) groups.push({ key: 'top', art: 'cup', title: 'topRatedTitle', sub: 'topRatedHint', list: top });
    for (const sec of ROLE_SECTIONS) {
      const list = [...byRole[sec.role]].sort((a, b) => (b.rating || 0) - (a.rating || 0)).slice(0, LOWER_LIMIT);
      if (list.length) groups.push({ key: sec.role, art: sec.art, title: sec.title, sub: sec.sub, list });
    }
    return {
      shopTypes: [...types].sort(),
      cityOptions: Object.keys(cityCounts).sort().map((c) => ({ value: c, label: c, count: cityCounts[c] })),
      countsByType: counts,
      roleCounts: { ALL: shops.length, REPAIRER: rep, SELLER: sell, BOTH: both, VERIFIED: ver },
      lowerGroups: groups,
      searchIndex: index,
      topIds: new Set(top.map((s) => s.id)),
    };
  }, [shops]);

  const typeOptions = useMemo(
    () => shopTypes.map((ty) => ({ value: ty, label: ty, count: countsByType[ty] || 0 })),
    [shopTypes, countsByType],
  );

  const roleOptions = useMemo(() => [
    { value: 'ALL', label: t('allShops'), count: roleCounts.ALL },
    { value: 'REPAIRER', label: t('repairServices'), count: roleCounts.REPAIRER },
    { value: 'SELLER', label: t('sellTradeIn'), count: roleCounts.SELLER },
    { value: 'BOTH', label: t('repairAndSell'), count: roleCounts.BOTH },
  ], [t, roleCounts]);

  const chipTypes = useMemo(
    () => [...shopTypes].sort((a, b) => (countsByType[b] || 0) - (countsByType[a] || 0)).slice(0, TYPE_CHIPS),
    [shopTypes, countsByType],
  );

  const term = useMemo(() => fold(query).trim(), [query]);

  const filteredShops = useMemo(() => {
    const list = shops.filter((s) => {
      const role = getShopRole(s);
      if (roleFilter !== 'ALL' && role !== roleFilter && role !== 'BOTH') return false;
      if (selectedShopTypes.length && !selectedShopTypes.includes(s.shopType)) return false;
      if (selectedCities.length && !selectedCities.includes(s.shopAddress?.city)) return false;
      if ((s.rating || 0) < minRating) return false;
      if (showVerifiedOnly && !s.verified) return false;
      if (savedOnly && !saved.has(s.id)) return false;
      if (ratedOnly && !(s.rating > 0)) return false;
      if (hasPhoneOnly && !s.phone) return false;
      if (hasAddressOnly && !addressLine(s)) return false;
      if (term && !searchIndex.get(s.id)?.includes(term)) return false;
      return true;
    });
    if (sortBy === 'ratingHighToLow') list.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    else if (sortBy === 'verifiedFirst') list.sort((a, b) => (b.verified ? 1 : 0) - (a.verified ? 1 : 0) || (b.rating || 0) - (a.rating || 0));
    else if (sortBy === 'nameAZ') list.sort((a, b) => (a.name || '').localeCompare(b.name || '', language));
    return list;
  }, [shops, searchIndex, saved, term, roleFilter, selectedShopTypes, selectedCities, minRating, showVerifiedOnly, savedOnly, ratedOnly, hasPhoneOnly, hasAddressOnly, sortBy, language]);

  useEffect(() => {
    setPage(1);
  }, [term, roleFilter, selectedShopTypes, selectedCities, minRating, showVerifiedOnly, savedOnly, ratedOnly, hasPhoneOnly, hasAddressOnly, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredShops.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paged = useMemo(() => filteredShops.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE), [filteredShops, safePage]);
  const pageKey = useMemo(() => `${safePage}:${paged.map((s) => s.id).join(',')}`, [safePage, paged]);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid || prefersReduced()) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo('[data-card]', { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: DS.dur, ease: DS.ease, stagger: 0.04, clearProps: 'opacity,transform' });
    }, grid);
    return () => ctx.revert();
  }, [pageKey]);

  const lowerKey = lowerGroups.map((g) => `${g.key}:${g.list.length}`).join('|');

  useEffect(() => {
    const el = lowerRef.current;
    if (!el || prefersReduced()) return undefined;
    const ctx = gsap.context(() => {
      const targets = gsap.utils.toArray('[data-reveal]');
      if (targets.length) {
        gsap.set(targets, { opacity: 0, y: 14 });
        ScrollTrigger.batch(targets, {
          start: 'top 94%',
          once: true,
          onEnter: (batch) => gsap.to(batch, { opacity: 1, y: 0, duration: DS.dur, ease: DS.ease, stagger: 0.06, overwrite: true, clearProps: 'opacity,transform' }),
        });
      }
      const cups = gsap.utils.toArray('[data-cup]');
      if (cups.length) {
        gsap.from(cups, {
          scale: 0.4,
          rotate: -18,
          opacity: 0,
          duration: 0.55,
          ease: 'back.out(1.8)',
          stagger: 0.08,
          clearProps: 'opacity,transform',
          scrollTrigger: { trigger: el, start: 'top 90%', once: true },
        });
      }
    }, el);
    return () => ctx.revert();
  }, [lowerKey]);

  useEffect(() => {
    if (isLoading) return undefined;
    const id = requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => cancelAnimationFrame(id);
  }, [isLoading, shops.length, lowerKey]);

  const activeCount = (query ? 1 : 0) + (roleFilter !== 'ALL' ? 1 : 0) + selectedShopTypes.length + selectedCities.length
    + (minRating > 0 ? 1 : 0) + (showVerifiedOnly ? 1 : 0) + (savedOnly ? 1 : 0) + (ratedOnly ? 1 : 0) + (hasPhoneOnly ? 1 : 0) + (hasAddressOnly ? 1 : 0);
  const hasFilters = activeCount > 0;
  const hasShops = shops.length > 0;
  const showTools = !isLoading && !isError && hasShops;
  const showSidebar = isDesktop && (isLoading || (!isError && hasShops));
  const showFilterButton = !isDesktop && showTools;
  const showLower = !isLoading && !isError && lowerGroups.length > 0;
  const chipKey = `${chipTypes.length}:${showFilterButton}:${selectedShopTypes.length}`;

  const changePage = useCallback((p) => {
    startTransition(() => setPage(Math.min(Math.max(1, Math.floor(Number(p)) || 1), totalPages)));
    scrollToEl(listRef.current);
  }, [totalPages]);
  const changeRole = useCallback((v) => { if (ROLE_VALUES.has(v)) setRoleFilter(v); }, []);
  const changeSort = useCallback((v) => { if (SORT_VALUES.has(v)) setSortBy(v); }, []);
  const changeRating = useCallback((v) => { const n = Number(v); setMinRating(RATING_VALUES.has(n) ? n : 0); }, []);
  const clearRole = useCallback(() => setRoleFilter('ALL'), []);
  const clearRating = useCallback(() => setMinRating(0), []);
  const toggleRepairer = useCallback(() => setRoleFilter((p) => (p === 'REPAIRER' ? 'ALL' : 'REPAIRER')), []);
  const toggleSeller = useCallback(() => setRoleFilter((p) => (p === 'SELLER' ? 'ALL' : 'SELLER')), []);
  const toggleBoth = useCallback(() => setRoleFilter((p) => (p === 'BOTH' ? 'ALL' : 'BOTH')), []);
  const toggleTopRating = useCallback(() => setMinRating((p) => (p >= 4 ? 0 : 4)), []);
  const toggleShopType = useCallback((ty) => setSelectedShopTypes((p) => (p.includes(ty) ? p.filter((x) => x !== ty) : [...p, ty])), []);
  const toggleCity = useCallback((c) => setSelectedCities((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c])), []);
  const clearTypes = useCallback(() => setSelectedShopTypes([]), []);
  const clearCities = useCallback(() => setSelectedCities([]), []);
  const toggleVerified = useCallback(() => setShowVerifiedOnly((v) => !v), []);
  const toggleSavedOnly = useCallback(() => setSavedOnly((v) => !v), []);
  const clearAvailability = useCallback(() => { setShowVerifiedOnly(false); setSavedOnly(false); }, []);
  const clearMore = useCallback(() => { setRatedOnly(false); setHasPhoneOnly(false); setHasAddressOnly(false); }, []);
  const clearFilters = useCallback(() => {
    setQuery(''); setRoleFilter('ALL'); setSelectedShopTypes([]); setSelectedCities([]); setMinRating(0);
    setShowVerifiedOnly(false); setSavedOnly(false); setRatedOnly(false); setHasPhoneOnly(false); setHasAddressOnly(false);
    setSortBy('relevance'); setPage(1);
  }, []);
  const openDrawer = useCallback(() => setDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);
  const openShop = useCallback((id) => {
    const safe = safeId(id);
    if (safe) navigate(`/shops/${encodeURIComponent(safe)}`);
  }, [navigate]);
  const openDetails = useCallback((shop) => setDetailsShop(shop), []);
  const closeDetails = useCallback(() => setDetailsShop(null), []);
  const openDirections = useCallback((shop) => setDirectionsShop(shop), []);
  const closeDirections = useCallback(() => setDirectionsShop(null), []);
  const openFromModal = useCallback((id) => { setDetailsShop(null); openShop(id); }, [openShop]);
  const directionsFromModal = useCallback((shop) => { setDetailsShop(null); setDirectionsShop(shop); }, []);
  const actions = useMemo(() => ({
    onDetails: openDetails, onOpen: openShop, onDirections: openDirections, onSave: toggleSaved,
  }), [openDetails, openShop, openDirections, toggleSaved]);

  const sortOptions = useMemo(() => [
    { value: 'relevance', label: t('sortRelevance') },
    { value: 'ratingHighToLow', label: t('sortRating') },
    { value: 'verifiedFirst', label: t('sortVerified') },
    { value: 'nameAZ', label: t('sortName') },
  ], [t]);

  const panelProps = {
    t, roleOptions, typeOptions, cityOptions, selectedShopTypes, toggleShopType, clearTypes, selectedCities, toggleCity, clearCities,
    roleFilter, changeRole, clearRole, minRating, changeRating, clearRating, showVerifiedOnly, setShowVerifiedOnly,
    savedOnly, setSavedOnly, ratedOnly, setRatedOnly, hasPhoneOnly, setHasPhoneOnly, hasAddressOnly, setHasAddressOnly,
    clearAvailability, clearMore,
  };

  const renderCard = (s, i) => (
    <ShopCell shop={s} saved={saved.has(s.id)} actions={actions} t={t} language={language} eager={i < 3} top={topIds.has(s.id)} />
  );

  const railChips = !isDesktop && showTools ? (
    <div className="min-w-0 flex-1 basis-full">
      <ChipRail isRTL={isRTL} prevLabel={t('scrollPrev')} nextLabel={t('scrollNext')} depKey={chipKey}>
        <Chip onClick={openDrawer} ariaHaspopup="dialog" icon={<FiSliders aria-hidden="true" className="h-4 w-4" />}>
          {t('filters')}
          {activeCount > 0 && <CountBadge count={activeCount} />}
        </Chip>
        <Chip active={roleFilter === 'REPAIRER'} onClick={toggleRepairer} icon={<FiTool aria-hidden="true" className="h-4 w-4" />}>{t('repairServices')}</Chip>
        <Chip active={roleFilter === 'SELLER'} onClick={toggleSeller} icon={<FiShoppingBag aria-hidden="true" className="h-4 w-4" />}>{t('sellTradeIn')}</Chip>
        <Chip active={roleFilter === 'BOTH'} onClick={toggleBoth} icon={<FiRefreshCw aria-hidden="true" className="h-4 w-4" />}>{t('repairAndSell')}</Chip>
        <Chip active={minRating >= 4} onClick={toggleTopRating} icon={<RiStarFill aria-hidden="true" className="h-4 w-4" />}>4+ {t('stars')}</Chip>
        <Chip active={showVerifiedOnly} onClick={toggleVerified} icon={<RiVerifiedBadgeLine aria-hidden="true" className="h-4 w-4" />}>{t('verified')}</Chip>
        <Chip active={savedOnly} onClick={toggleSavedOnly} icon={<FiHeart aria-hidden="true" className="h-4 w-4" />}>{t('savedOnly')}</Chip>
        {chipTypes.map((ty) => (
          <Chip key={ty} active={selectedShopTypes.includes(ty)} onClick={() => toggleShopType(ty)}>{ty}</Chip>
        ))}
      </ChipRail>
    </div>
  ) : null;

  return (
    <div
      ref={rootRef} dir={dir} lang={language}
      className={`sp ${darkMode ? 'sp-dark' : ''} min-h-screen [overflow-x:clip]`}
    >
      <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-[1200] h-1">
        <div ref={barRef} className="h-full origin-left bg-[#39ff88] rtl:origin-right" style={{ transform: 'scaleX(0)' }} />
      </div>

      <main
        style={{ paddingTop: navOffset || undefined }}
        className="mx-auto max-w-[1680px] px-4 pb-28 sm:px-6 md:pb-16 lg:px-10"
        aria-busy={isLoading || isPending}
      >
        <div data-hero className={`grid gap-x-8 gap-y-4 pt-4 sm:pt-6 ${showSidebar ? SPLIT : ''}`}>
          {showSidebar && (
            <div className="self-start">
              {isLoading ? <FilterSkeleton /> : (
                <FilterSidebar
                  label={t('filters')}
                  title={t('filters')}
                  icon={<Illo name="filter" className="h-8 w-8 flex-none" />}
                  bodyClassName="p-5"
                >
                  <FilterPanel {...panelProps} />
                </FilterSidebar>
              )}
            </div>
          )}

          <section ref={listRef} className="min-w-0 scroll-mt-6" aria-label={t('allShopsTitle')}>
            {isLoading && <ToolbarSkeleton />}

            {showTools && (
              <FilterToolbar
                count={num(filteredShops.length)}
                countLabel={t('shopsFound')}
                hasFilters={hasFilters}
                onClearAll={clearFilters}
                clearAllLabel={t('clearAll')}
                lead={<Illo name="store" className="h-10 w-10 flex-none" />}
                below={railChips}
              >
                <SearchField
                  value={query}
                  onChange={setQuery}
                  placeholder={t('search')}
                  ariaLabel={t('searchAria')}
                  clearLabel={t('clearSearch')}
                  delay={SEARCH_DEBOUNCE}
                />
                <Dropdown
                  tall
                  value={sortBy}
                  onChange={changeSort}
                  options={sortOptions}
                  label={t('sortBy')}
                  icon={<FiList aria-hidden="true" className="h-4 w-4 flex-shrink-0 text-[color:var(--mu)]" />}
                  className="min-w-0 flex-1 sm:w-64 sm:flex-none"
                />
              </FilterToolbar>
            )}

            <div className={`transition-opacity duration-200 motion-reduce:transition-none ${isPending ? 'opacity-60' : ''}`}>
              {isLoading ? (
                <GridSkeleton count={PAGE_SIZE} label={t('loading')} />
              ) : isError && !hasShops ? (
                <StateBox variant="error" label={t('loadErrorTitle')} hint={t('loadErrorText')} onRetry={refetch} fetching={isFetching} retryLabel={t('tryAgain')} />
              ) : !hasShops ? (
                <EmptyShops t={t} onRetry={refetch} fetching={isFetching} />
              ) : paged.length === 0 ? (
                <StateBox variant="search" label={t('noMatch')} hint={t('tryRemoveFilter')} onRetry={clearFilters} retryLabel={t('clearFilters')} />
              ) : (
                <>
                  <ul ref={gridRef} className={`${GRID} sp-grid`}>
                    {paged.map((s, i) => (
                      <li key={s.id} data-card className="relative h-full min-w-0">{renderCard(s, i)}</li>
                    ))}
                  </ul>
                  <Pager
                    page={safePage}
                    totalPages={totalPages}
                    onChange={changePage}
                    pending={isPending}
                    navLabel={t('pagination')}
                    prevLabel={t('prevPage')}
                    nextLabel={t('nextPage')}
                  />
                </>
              )}
            </div>
          </section>
        </div>

        {isLoading && <LowerSkeleton showSidebar={showSidebar} />}

        {showLower && (
          <div className={`sp-defer mt-16 grid gap-x-8 ${showSidebar ? SPLIT : ''}`}>
            {showSidebar && <div aria-hidden="true" className="hidden lg:block" />}
            <div ref={lowerRef} className="min-w-0 space-y-16">
              {lowerGroups.map((g) => (
                <section key={g.key} aria-label={t(g.title)}>
                  <SectionHead art={g.art} title={t(g.title)} subtitle={t(g.sub)} />
                  <ul className={GRID}>
                    {g.list.map((s, i) => (
                      <li key={s.id} data-reveal className="relative h-full min-w-0">{renderCard(s, i + 6)}</li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </div>
        )}
      </main>

      <div
        className={`fixed bottom-5 end-5 z-40 transition-[opacity,transform,visibility] duration-300 motion-reduce:transition-none ${
          showTop ? 'visible translate-y-0 opacity-100' : 'invisible translate-y-4 opacity-0'
        }`}
      >
        <button type="button" onClick={scrollToTop} aria-label={t('backToTop')} className={`${BTN_PRIMARY} !h-12 !w-12 !rounded-full !p-0 shadow-md`}>
          <FiArrowUp aria-hidden="true" className="h-5 w-5" strokeWidth={3} />
        </button>
      </div>

      {drawerOpen && !isDesktop && (
        <FilterSheet
          onClose={closeDrawer}
          title={t('filters')}
          icon={<Illo name="filter" className="h-8 w-8 flex-shrink-0" />}
          closeLabel={t('closeFilters')}
          clearLabel={t('clearAll')}
          applyLabel={t('showShops', { count: num(filteredShops.length) })}
          hasFilters={hasFilters}
          onClear={clearFilters}
        >
          <FilterPanel {...panelProps} />
        </FilterSheet>
      )}

      {detailsShop && (
        <DetailsModal key={detailsShop.id} shop={detailsShop} onClose={closeDetails} onOpen={openFromModal} onDirections={directionsFromModal} t={t} language={language} />
      )}

      {directionsShop && (
        <DirectionsModal key={`dir-${directionsShop.id}`} shop={directionsShop} onClose={closeDirections} t={t} />
      )}
    </div>
  );
});

export { queryClient };
export default function Shops(props) {
  return (
    <QueryClientProvider client={queryClient}>
      <ShopsContent darkMode={!!props.darkMode} />
    </QueryClientProvider>
  );
}