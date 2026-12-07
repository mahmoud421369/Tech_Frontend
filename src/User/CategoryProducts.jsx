import React, {
  useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef, useId, memo, Suspense, lazy, useTransition,
} from 'react';
import { createPortal } from 'react-dom';
import { useParams, Link, useNavigate, useNavigationType } from 'react-router-dom';
import { useQuery, QueryClientProvider } from '@tanstack/react-query';
import {
  FiClock, FiRefreshCw, FiSliders, FiHeart, FiArrowUp, FiPercent, FiList, FiX,
} from 'react-icons/fi';
import { RiStoreLine } from 'react-icons/ri';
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
import useAuthStore from '../common/store/Auth';
import Navbar from '../components/user/Navbar';
import { EXTRAS_CSS, Toaster, toast } from '../components/user/UiExtras';
import {
  LISTING_CSS, CONDITIONS, readStorage, priceStep, clean, loadSwal,
  useBackToTop, useModalLock, PriceRangeSlider,
} from '../components/user/ListingKit';
import {
  FOCUS, PRESS, HOVER_OK, ACCENT, prefersReduced, fold,
  useIsDesktop, useDebounced, useLenisPause, FilterOption, FilterGroup, FilterSidebar,
  Dropdown, Chip, CountBadge, ChipRail, SearchField, Pager, FilterToolbar,
} from '../components/user/FilterKit';
import ProductCard, {
  ProductCardSkeleton, ID_RE, EMPTY_LIST, DS, validId, safeImgSrc, pickCover,
} from '../components/user/ProductCard';
import { resolveImageSrc } from '../common/utils/productutils';
import { warmImages } from '../common/utils/imageCache';
import { useAppLanguage, languageDirection } from '../common/utils/useAppLanguage';
import enTranslations from '../locales/en/translation.json';
import arTranslations from '../locales/ar/translation.json';
import frTranslations from '../locales/fr/translation.json';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });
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

const Footer = lazy(() => import('../components/user/Footer'));

const LENIS_KEY = '__trLenis';
const TOKEN_RE = /^[A-Za-z0-9._~+/=-]{8,4096}$/;
const SCHEME_RE = /^[a-z][a-z0-9+.-]*:/i;
const CTRL_RE = /[\p{Cc}\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff<>]/gu;
const SAVED_KEY = 'nb_saved_products';
const SAVED_MAX = 500;
const PAGE_SIZE_KEY = 'nb_category_page_size';
const PAGE_SIZES = Object.freeze([12, 24, 36]);
const DEFAULT_PAGE_SIZE = 12;
const PRODUCTS_MAX = 2000;
const ORDERS_MAX = 200;
const SEARCH_MAX = 80;
const SEARCH_DEBOUNCE = 300;
const CARD_GALLERY_MAX = 6;
const DEALS_LIMIT = 4;
const BUY_AGAIN_LIMIT = 5;
const OFFERS_LIMIT = 6;
const PRIORITY_CARDS = 4;
const SOON_DAYS = 3;
const CACHE_VER = 4;
const CACHE_PREFIX = 'nb_cat_v4:';
const CACHE_LEGACY = 'nb_cat_v';
const CACHE_MAX_AGE = 30 * 60 * 1000;
const CACHE_MAX_ENTRIES = 6;
const CACHE_MAX_CHARS = 1500000;
const ORDERS_ENDPOINT = '/api/orders/my';
const OFFERS_ENDPOINT = '/api/users/offers';
const CAIRO_URL = 'https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&display=swap';
const LOCALES = Object.freeze({ en: 'en-US', ar: 'ar-EG', fr: 'fr-FR' });
const SORT_KEYS = Object.freeze([
  ['relevance', 'sortRelevance'],
  ['priceLowToHigh', 'sortPriceLow'],
  ['priceHighToLow', 'sortPriceHigh'],
  ['newest', 'sortNewest'],
  ['discount', 'sortDiscount'],
]);
const PAGE_SIZE_OPTIONS = PAGE_SIZES.map((n) => ({ value: n, label: String(n) }));

const GRID = 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-4';
const GRID_FIVE = 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 lg:gap-4';
const OFFER_GRID = 'grid grid-cols-1 gap-6 min-[720px]:grid-cols-2 xl:grid-cols-3';
const SK_FILTERS = [0, 1, 2];
const SK_ROWS = [0, 1, 2];
const SK_DEALS = [0, 1, 2, 3];
const SK_BUY_AGAIN = [0, 1, 2, 3, 4];

const shouldRetry = (count, err) => count < 2 && ![400, 401, 403, 404].includes(err?.response?.status);

const idleRun = (fn) => {
  if (typeof window === 'undefined') return;
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(fn, { timeout: 2000 });
  else window.setTimeout(fn, 200);
};

const HOMEPAGE = {
  en: enTranslations.homepage,
  ar: arTranslations.homepage || arTranslations.hero?.homepage,
  fr: frTranslations.homepage || frTranslations.hero?.homepage,
};

const CARD_TEXT = {
  en: {
    originalPrice: 'Original price', discountedPrice: 'Price after discount',
    onlyLeft: 'Only {{count}} left in stock', imageUnavailable: 'Image unavailable',
    youSave: 'Save {{value}}', off: 'off', save: 'Save product', saved: 'Saved', noProductDescription: 'No description available',
    prevImage: 'Previous image', nextImage: 'Next image', imageOf: 'Image {{i}} of {{n}}',
    condNew: 'New', condUsed: 'Used', condRefurb: 'Refurbished',
  },
  ar: {
    originalPrice: 'السعر الأصلي', discountedPrice: 'السعر بعد الخصم',
    onlyLeft: 'متبقي {{count}} فقط في المخزون', imageUnavailable: 'الصورة غير متاحة',
    youSave: 'وفّر {{value}}', off: 'خصم', save: 'حفظ المنتج', saved: 'تم الحفظ', noProductDescription: 'لا يوجد وصف متاح',
    prevImage: 'الصورة السابقة', nextImage: 'الصورة التالية', imageOf: 'الصورة {{i}} من {{n}}',
    condNew: 'جديد', condUsed: 'مستعمل', condRefurb: 'مجدّد',
  },
  fr: {
    originalPrice: "Prix d'origine", discountedPrice: 'Prix après remise',
    onlyLeft: 'Plus que {{count}} en stock', imageUnavailable: 'Image indisponible',
    youSave: 'Économisez {{value}}', off: 'de remise', save: 'Enregistrer le produit', saved: 'Enregistré', noProductDescription: 'Aucune description disponible',
    prevImage: 'Image précédente', nextImage: 'Image suivante', imageOf: 'Image {{i}} sur {{n}}',
    condNew: 'Neuf', condUsed: 'Occasion', condRefurb: 'Reconditionné',
  },
};

const EXTRA = {
  en: {
    savedOnly: 'Saved only', inStockOnly: 'In stock only', inStock: 'In stock', moreFilters: 'More filters', sortDiscount: 'Biggest discount',
    perPage: 'Rows', showItems: 'Show {{count}} items', loading: 'Loading',
    dealsTitle: 'Deals in {{name}}', dealsGeneric: 'Deals and offers', dealsSub: 'Active shop offers and the biggest price drops',
    offersTitle: 'Shop offers', offersSub: 'Active offers from shops selling in this category',
    buyAgainTitle: 'Buy it again', buyAgainSub: 'Items you have purchased before',
    viewShop: 'View shop', offerEnds: 'Ends {{when}}', offerNoEnd: 'Limited time',
    resultsLabel: 'Results for', clearGroup: 'Clear', dealsChip: 'Deals', savedChip: 'Saved', availability: 'Availability',
    scrollNext: 'Show more filters', scrollPrev: 'Show previous filters',
    emptyCategoryTitle: 'No products in this category yet',
    emptyCategoryText: 'New items are added regularly. Check back soon or explore other categories.',
    browseAll: 'Browse other categories',
  },
  ar: {
    savedOnly: 'المحفوظة فقط', inStockOnly: 'المتوفر فقط', inStock: 'متوفر', moreFilters: 'فلاتر إضافية', sortDiscount: 'أكبر خصم',
    perPage: 'الصفوف', showItems: 'عرض {{count}} منتج', loading: 'جارٍ التحميل',
    dealsTitle: 'عروض في {{name}}', dealsGeneric: 'العروض والتخفيضات', dealsSub: 'عروض المتاجر النشطة وأكبر التخفيضات',
    offersTitle: 'عروض المتاجر', offersSub: 'عروض نشطة من متاجر تبيع في هذا القسم',
    buyAgainTitle: 'اشترِ مرة أخرى', buyAgainSub: 'منتجات اشتريتها من قبل',
    viewShop: 'عرض المتجر', offerEnds: 'ينتهي {{when}}', offerNoEnd: 'لفترة محدودة',
    resultsLabel: 'نتيجة لـ', clearGroup: 'مسح', dealsChip: 'العروض', savedChip: 'المحفوظة', availability: 'التوفر',
    scrollNext: 'عرض المزيد من الفلاتر', scrollPrev: 'عرض الفلاتر السابقة',
    emptyCategoryTitle: 'لا توجد منتجات في هذا القسم بعد',
    emptyCategoryText: 'تتم إضافة منتجات جديدة باستمرار. عد قريبًا أو تصفح أقسامًا أخرى.',
    browseAll: 'تصفح أقسامًا أخرى',
  },
  fr: {
    savedOnly: 'Enregistrés uniquement', inStockOnly: 'En stock uniquement', inStock: 'En stock', moreFilters: 'Plus de filtres', sortDiscount: 'Plus grande remise',
    perPage: 'Lignes', showItems: 'Afficher {{count}} articles', loading: 'Chargement',
    dealsTitle: 'Bonnes affaires : {{name}}', dealsGeneric: 'Offres et promotions', dealsSub: 'Offres actives des boutiques et plus fortes baisses de prix',
    offersTitle: 'Offres des boutiques', offersSub: 'Offres actives de boutiques vendant dans cette catégorie',
    buyAgainTitle: 'Racheter', buyAgainSub: 'Articles que vous avez déjà achetés',
    viewShop: 'Voir la boutique', offerEnds: 'Se termine {{when}}', offerNoEnd: 'Durée limitée',
    resultsLabel: 'résultats pour', clearGroup: 'Effacer', dealsChip: 'Offres', savedChip: 'Enregistrés', availability: 'Disponibilité',
    scrollNext: 'Afficher plus de filtres', scrollPrev: 'Afficher les filtres précédents',
    emptyCategoryTitle: 'Aucun produit dans cette catégorie pour le moment',
    emptyCategoryText: 'De nouveaux articles sont ajoutés régulièrement. Revenez bientôt ou explorez d’autres catégories.',
    browseAll: 'Parcourir d’autres catégories',
  },
};

const NS = {
  en: { ...enTranslations.devices, ...enTranslations.categoryProducts, ...EXTRA.en },
  ar: { ...arTranslations.devices, ...arTranslations.categoryProducts, ...EXTRA.ar },
  fr: { ...frTranslations.devices, ...frTranslations.categoryProducts, ...EXTRA.fr },
};

const PAGE_SRC = [NS, CARD_TEXT, HOMEPAGE];
const CARD_SRC = [HOMEPAGE, CARD_TEXT, NS];
const PLACEHOLDER_RE = /\{\{\s*([\w.]+)\s*\}\}|\{\s*([\w.]+)\s*\}/g;

const lookup = (lang, key, sources) => {
  for (const src of sources) {
    const v = src[lang]?.[key];
    if (typeof v === 'string') return v;
  }
  for (const src of sources) {
    const v = src.en?.[key];
    if (typeof v === 'string') return v;
  }
  return key;
};

const fill = (s, vars) => {
  if (!vars || typeof vars !== 'object') return s;
  return s.replace(PLACEHOLDER_RE, (match, a, b) => {
    const name = a || b;
    return Object.prototype.hasOwnProperty.call(vars, name) && vars[name] != null ? String(vars[name]) : match;
  });
};

const tr = (lang, key, vars) => fill(lookup(lang, key, PAGE_SRC), vars);
const ctr = (lang, key, vars) => fill(lookup(lang, key, CARD_SRC), vars);

const PAGE_CSS = `
${LISTING_CSS}
${EXTRAS_CSS}
@font-face{font-family:'Poppins Fallback';src:local('Arial'),local('Helvetica');size-adjust:112.6%;ascent-override:93.4%;descent-override:35.2%;line-gap-override:7.4%}
html.lenis,html.lenis body{height:auto}
.lenis.lenis-smooth{scroll-behavior:auto!important}
.lenis.lenis-smooth [data-lenis-prevent]{overscroll-behavior:contain}
.lenis.lenis-stopped{overflow:clip}
.cg{--dx:1;--nb:#e5e7eb;--nbh:#c4c9d0;--nba:#c4c8d0;--nbt:#052e1e;--pg:#f1f3f5;--bg:#f1f3f5;--sf:#ffffff;--sf2:#f3f4f6;--tx:#052e1e;--mu:rgba(5,46,30,.72);--ln:#dde1e6;--bd:#cbd0d6;--shd:#e5e7eb;--sd:#e5e7eb;--acc:#059669;--ring:#047857;--good:#047857;--hi:rgba(255,255,255,.8);--scrim:rgba(0,0,0,.6);--warn:#c2410c;--wr:#b45309;--sale:#c2410c;--btn:#39ff88;--btn2:#7dffb0;--btn-ink:#052e1e;--bone-a:#eceef1;--bone-b:#f8f9fb;--card:var(--sf);--soft:var(--sf2);--txt:var(--tx);--mut:var(--mu);--line:var(--ln);background:var(--pg);color:var(--tx);color-scheme:light;font-family:'Poppins','Poppins Fallback',ui-sans-serif,system-ui,-apple-system,'Segoe UI','Cairo',sans-serif;font-kerning:normal;font-synthesis:none;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;-webkit-text-size-adjust:100%;text-size-adjust:100%;text-rendering:optimizeLegibility;-webkit-tap-highlight-color:transparent}
.cg[dir=rtl]{--dx:-1}
.cg-dark{--nb:#2a3b32;--nbh:#35493e;--nba:#415a4c;--nbt:#f2fbf6;--pg:#0a120e;--bg:#0a120e;--sf:#111d17;--sf2:#1a2b22;--tx:#f2fbf6;--mu:rgba(242,251,246,.72);--ln:#26372e;--bd:#3a4d42;--shd:#0c1f17;--sd:#0c1f17;--acc:#39ff88;--ring:#39ff88;--good:#39ff88;--hi:rgba(255,255,255,.08);--scrim:rgba(0,0,0,.72);--warn:#fdba74;--wr:#fbbf24;--sale:#fdba74;--bone-a:#16251d;--bone-b:#21352a;color-scheme:dark}
.cg.cg-portal{background:transparent;min-height:0}
.cg .ct-solid{background-color:var(--sf)}
.cg[lang=ar]{font-family:'Cairo','Poppins',ui-sans-serif,system-ui,sans-serif}
.cg[lang=ar] *{letter-spacing:0!important}
.cg[lang=ar] :is(h1,h2,h3){line-height:1.45}
.cg :is(h1,h2,h3){text-wrap:balance}
.cg :is(p,dd){text-wrap:pretty}
.cg button,.cg input{font-family:inherit}
@keyframes cgShimmer{from{transform:translateX(-100%)}to{transform:translateX(100%)}}
@keyframes ctShimmer{from{background-position:120% 0}to{background-position:-120% 0}}
.cg-sk{overflow:hidden;border-radius:8px;background:var(--sf2)}
.cg-sk:not(.absolute){position:relative}
.cg-sk::after{content:"";position:absolute;inset:0;transform:translateX(-100%);background:linear-gradient(90deg,transparent,var(--hi),transparent);animation:cgShimmer 1.3s ease-in-out infinite}
.cg[dir=rtl] .cg-sk::after{animation-direction:reverse}
@keyframes cgFade{from{opacity:0}to{opacity:1}}
.cg-fade,.ct-in{animation:cgFade .18s ease-out both}
@keyframes cgFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
@keyframes cgTwinkle{0%,100%{opacity:1}50%{opacity:.3}}
@keyframes cgOrbit{to{stroke-dashoffset:-44}}
@keyframes cgDrift{0%,100%{transform:translateY(0) rotate(0)}50%{transform:translateY(-10px) rotate(4deg)}}
@keyframes cgPulse{0%,100%{opacity:.35}50%{opacity:.8}}
.cg-float{animation:cgFloat 3.2s ease-in-out infinite}
.cg-twinkle{animation:cgTwinkle 2s ease-in-out infinite}
.cg-orbit{animation:cgOrbit 6s linear infinite}
.cg-drift{animation:cgDrift 4.4s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
.cg-pulse{animation:cgPulse 2.6s ease-in-out infinite}
@keyframes cgPop{from{opacity:0;transform:translateY(-6px) scale(.98)}to{opacity:1;transform:none}}
.cg-pop{animation:cgPop .14s cubic-bezier(.2,.8,.2,1) both;transform-origin:top}
@keyframes cgBounce{0%{transform:scale(.3);opacity:0}60%{transform:scale(1.25);opacity:1}100%{transform:scale(1)}}
.cg-bounce,.ct-pop{animation:cgBounce .35s cubic-bezier(.34,1.56,.64,1) both}
.cg-grid{padding:10px;margin:-10px}
.cg-defer{content-visibility:auto;contain-intrinsic-size:auto 560px}
.cg-scroll{scrollbar-width:thin;scrollbar-color:var(--bd) transparent;overscroll-behavior:contain}
@media (prefers-reduced-motion:reduce){.cg-float,.cg-twinkle,.cg-orbit,.cg-drift,.cg-pulse{animation:none!important}.cg-sk::after,.cg-fade,.cg-pop,.cg-bounce,.ct-in,.ct-pop{animation:none!important}}
`;

if (typeof document !== 'undefined') {
  const existing = document.querySelector('style[data-category-styles]');
  if (!existing) {
    const tag = document.createElement('style');
    tag.setAttribute('data-category-styles', 'true');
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

const CARD = 'rounded-xl border border-solid border-[color:var(--ln)] bg-[color:var(--sf)] text-[color:var(--tx)]';
const CHIP = `border border-solid ${ACCENT}`;
const CHIP_BAD = 'border border-solid border-[#fb7185] bg-[#fb7185] text-[#4c0519]';
const BTN_BASE = `inline-flex min-h-11 cursor-pointer select-none items-center justify-center gap-2 rounded-lg border border-solid px-5 py-2.5 text-sm font-bold ${PRESS} ${FOCUS} disabled:cursor-not-allowed disabled:opacity-50`;
const BTN_PRIMARY = `${BTN_BASE} ${ACCENT} ${HOVER_OK}:hover:border-[#7dffb0] ${HOVER_OK}:hover:bg-[#7dffb0]`;
const BTN_SECONDARY = `${BTN_BASE} border-[color:var(--ln)] bg-[color:var(--sf)] text-[color:var(--tx)] ${HOVER_OK}:hover:border-[color:var(--nbh)] ${HOVER_OK}:hover:bg-[color:var(--sf2)]`;
const TEXT_LINK = `rounded-md hover:underline hover:decoration-2 hover:underline-offset-4 ${FOCUS}`;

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

const useIdleFlag = (active) => {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!active || on) return undefined;
    if (typeof window.requestIdleCallback === 'function') {
      const h = window.requestIdleCallback(() => setOn(true), { timeout: 1200 });
      return () => window.cancelIdleCallback(h);
    }
    const h = setTimeout(() => setOn(true), 300);
    return () => clearTimeout(h);
  }, [active, on]);
  return on;
};

const useScrollTopOnEnter = (key) => {
  const navType = useNavigationType();
  useLayoutEffect(() => {
    if (navType === 'POP') return;
    getLenis()?.scrollTo(0, { immediate: true, force: true });
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [navType, key]);
};

const useNavOffset = (hostRef) => {
  const [offset, setOffset] = useState(0);
  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    const measure = () => {
      let bottom = 0;
      for (const el of Array.from(host.children)) {
        if (window.getComputedStyle(el).position !== 'fixed') continue;
        const r = el.getBoundingClientRect();
        if (r.top <= 1 && r.height > 0) bottom = Math.max(bottom, Math.round(r.bottom));
      }
      setOffset((prev) => (prev === bottom ? prev : bottom));
    };
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (ro) {
      ro.observe(host);
      Array.from(host.children).forEach((c) => ro.observe(c));
    }
    window.addEventListener('resize', measure, { passive: true });
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [hostRef]);
  return offset;
};

const safeId = (v) => {
  if (typeof v !== 'string' && typeof v !== 'number') return '';
  const s = String(v);
  return ID_RE.test(s) ? s : '';
};
const round2 = (n) => Math.round(n * 100) / 100;
const clamp = (n, min, max) => Math.min(Math.max(n, min), max);
const numOf = (v, min, max) => {
  const n = Number(v);
  return Number.isFinite(n) ? clamp(n, min, max) : 0;
};
const sanitizeText = (v, max = 200) => String(v ?? '').normalize('NFKC').replace(CTRL_RE, '').replace(/\s+/g, ' ').slice(0, max);

const nameOf = (v, lang, depth = 0) => {
  if (!v || depth > 3) return '';
  if (typeof v === 'string' || typeof v === 'number') return sanitizeText(v, 120).trim();
  if (typeof v === 'object' && !Array.isArray(v)) {
    return nameOf(v[lang] ?? v.name ?? v.en ?? v.categoryName ?? v.title ?? v.label, lang, depth + 1);
  }
  return '';
};

const rawCategory = (p) => p.categoryName ?? p.category?.name ?? p.category ?? p.categoryTitle ?? p.category_name;
const categoryNameOf = (p) => nameOf(rawCategory(p), 'en');

const readToken = () => {
  const store = useAuthStore.getState().accessToken;
  if (typeof store === 'string' && TOKEN_RE.test(store)) return store;
  const raw = readStorage('authToken');
  return typeof raw === 'string' && TOKEN_RE.test(raw) ? raw : '';
};
const getToken = readToken;

const snippetOf = (text, max = 90) => {
  const s = String(text ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\p{Cc}\p{Cf}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const i = cut.lastIndexOf(' ');
  return `${cut.slice(0, i > max * 0.6 ? i : max).trimEnd()}…`;
};

const computeFinal = (price, type, value) => {
  if (!(price > 0) || !(value > 0) || !type) return price;
  if (type === 'PERCENTAGE') return value < 100 ? round2(price - (price * value) / 100) : price;
  return value < price ? round2(price - value) : price;
};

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
  if (!s || s.length > 2048 || /[\u0000-\u001f\u007f<>`\\]/.test(s)) return '';
  if (/^https?%3A/i.test(s)) {
    try { s = decodeURIComponent(s); } catch { return ''; }
  }
  s = s.replace(/(https?:)\/+(?=[^/])/i, '$1//');
  const at = s.search(/https?:\/\//i);
  if (at > 0) s = s.slice(at);
  else if (s.startsWith('//')) s = `https:${s}`;
  if (SCHEME_RE.test(s) && !/^https?:\/\//i.test(s)) return '';
  return s;
};

const galleryOf = (p, max = CARD_GALLERY_MAX) => {
  if (!p || typeof p !== 'object') return EMPTY_LIST;
  const cover = pickCover(p);
  const source = [p.images, p.imageUrls, p.gallery, p.photos, p.pictures].find(Array.isArray) || EMPTY_LIST;
  const seen = new Set(cover ? [cover] : []);
  const out = cover ? [cover] : [];
  const cap = Math.min(source.length, 24);
  for (let i = 0; i < cap && out.length < max; i += 1) {
    const v = cleanImage(source[i]);
    if (v && !seen.has(v)) {
      seen.add(v);
      out.push(v);
    }
  }
  return out;
};

const normalizeProduct = (p) => {
  if (!p || typeof p !== 'object' || Array.isArray(p) || p.deleted || !validId(p.id)) return null;
  const price = numOf(p.price, 0, 1e9);
  const legacy = numOf(p.discount, 0, 100);
  const apiFinal = numOf(p.finalPrice, 0, 1e9);
  const discountValue = numOf(p.discountValue, 0, 1e9);
  const apiType = p.discountType === 'PERCENTAGE' || p.discountType === 'FIXED' ? p.discountType : null;
  let finalPrice = price;
  if (apiFinal > 0 && apiFinal < price) finalPrice = apiFinal;
  else if (discountValue > 0 && apiType) finalPrice = computeFinal(price, apiType, discountValue);
  else if (legacy) finalPrice = round2(price * (1 - legacy / 100));
  const saving = round2(Math.max(0, price - finalPrice));
  const stockNum = p.stock == null || p.stock === '' ? NaN : Number(p.stock);
  const images = galleryOf(p);
  const name = sanitizeText(p.name, 120);
  const shopName = clean(p.shopName, 40);
  const categoryName = clean(categoryNameOf(p), 40);
  return {
    id: p.id,
    name,
    categoryName,
    shopId: safeId(p.shopId),
    shopName,
    condition: sanitizeText(p.condition, 20),
    stock: Number.isFinite(stockNum) ? clamp(stockNum, 0, 999999) : undefined,
    price,
    finalPrice,
    saving,
    rating: numOf(p.rating ?? p.averageRating, 0, 5),
    reviews: numOf(p.reviewCount ?? p.ratingCount ?? p.reviewsCount, 0, 1e9),
    discount: price > 0 ? (saving / price) * 100 : 0,
    _images: images,
    _snippet: snippetOf(p.description, 140),
    _ts: Date.parse(p.createdAt || p.created_at) || 0,
    _cond: String(p.condition ?? p.productCondition ?? '').trim().toUpperCase().slice(0, 20),
    _name: fold(`${name} ${shopName} ${categoryName}`),
  };
};

const slimOf = (p) => ({
  id: p.id,
  name: p.name,
  categoryName: categoryNameOf(p),
  shopId: p.shopId,
  shopName: p.shopName,
  condition: p.condition ?? p.productCondition,
  stock: p.stock,
  price: p.price,
  finalPrice: p.finalPrice,
  discountValue: p.discountValue,
  discountType: p.discountType,
  discount: p.discount,
  rating: p.rating ?? p.averageRating,
  reviewCount: p.reviewCount ?? p.ratingCount ?? p.reviewsCount,
  createdAt: p.createdAt || p.created_at,
  description: typeof p.description === 'string' ? p.description.slice(0, 400) : '',
  images: galleryOf(p),
});

const listKeys = () => {
  const keys = [];
  for (let i = 0; i < window.localStorage.length; i += 1) {
    const k = window.localStorage.key(i);
    if (k && k.startsWith(CACHE_LEGACY)) keys.push(k);
  }
  return keys;
};

const readCache = (categoryId) => {
  if (typeof window === 'undefined' || !categoryId) return null;
  const key = `${CACHE_PREFIX}${categoryId}`;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw || raw.length > CACHE_MAX_CHARS) {
      if (raw) window.localStorage.removeItem(key);
      return null;
    }
    const body = JSON.parse(raw);
    const now = Date.now();
    const valid = body && typeof body === 'object'
      && body.v === CACHE_VER
      && body.cid === categoryId
      && Number.isFinite(body.ts)
      && body.ts <= now + 60000
      && now - body.ts <= CACHE_MAX_AGE
      && Array.isArray(body.items)
      && body.items.length <= PRODUCTS_MAX;
    if (!valid) {
      window.localStorage.removeItem(key);
      return null;
    }
    const products = [];
    for (const item of body.items) {
      const p = normalizeProduct(item);
      if (p) products.push(p);
    }
    if (!products.length) {
      window.localStorage.removeItem(key);
      return null;
    }
    return { products, ts: body.ts };
  } catch {
    try { window.localStorage.removeItem(key); } catch { }
    return null;
  }
};

const writeCache = (categoryId, items) => {
  if (typeof window === 'undefined' || !categoryId) return;
  try {
    if (!items.length) {
      window.localStorage.removeItem(`${CACHE_PREFIX}${categoryId}`);
      return;
    }
    const payload = JSON.stringify({ v: CACHE_VER, cid: categoryId, ts: Date.now(), items });
    if (payload.length > CACHE_MAX_CHARS) return;
    const keys = listKeys();
    keys.filter((k) => !k.startsWith(CACHE_PREFIX)).forEach((k) => window.localStorage.removeItem(k));
    const own = keys.filter((k) => k.startsWith(CACHE_PREFIX) && k !== `${CACHE_PREFIX}${categoryId}`);
    if (own.length >= CACHE_MAX_ENTRIES) {
      const aged = own.map((k) => {
        let ts = 0;
        try { ts = JSON.parse(window.localStorage.getItem(k) || '{}').ts || 0; } catch { }
        return [k, ts];
      }).sort((a, b) => a[1] - b[1]);
      aged.slice(0, own.length - CACHE_MAX_ENTRIES + 1).forEach(([k]) => window.localStorage.removeItem(k));
    }
    window.localStorage.setItem(`${CACHE_PREFIX}${categoryId}`, payload);
  } catch { }
};

const preconnected = new Set();
const preloaded = new Set();

const preconnectTo = (url) => {
  if (typeof document === 'undefined' || !url) return;
  try {
    const u = new URL(url, window.location.href);
    if (!/^https?:$/.test(u.protocol)) return;
    if (u.origin === window.location.origin || preconnected.has(u.origin)) return;
    preconnected.add(u.origin);
    const link = document.createElement('link');
    link.rel = 'preconnect';
    link.href = u.origin;
    link.crossOrigin = 'anonymous';
    document.head.appendChild(link);
  } catch { }
};

const preloadImage = (url) => {
  if (typeof document === 'undefined' || !url || preloaded.has(url) || preloaded.size > 64) return;
  try {
    const u = new URL(url, window.location.href);
    if (!/^https?:$/.test(u.protocol)) return;
  } catch {
    return;
  }
  preloaded.add(url);
  const link = document.createElement('link');
  link.rel = 'preload';
  link.as = 'image';
  link.href = url;
  link.setAttribute('fetchpriority', 'high');
  link.referrerPolicy = 'no-referrer';
  document.head.appendChild(link);
};

const firstImageUrls = (list) => {
  const out = [];
  for (const p of list) {
    const first = p._images[0];
    if (!first) continue;
    const src = safeImgSrc(String(resolveImageSrc(first) || ''));
    if (src) out.push(src);
  }
  return out;
};

const normType = (type) => {
  const s = String(type ?? '').toUpperCase();
  if (s === 'PERCENTAGE' || s === 'PERCENT') return 'PERCENTAGE';
  if (s === 'FIXED_AMOUNT' || s === 'FIXED_VALUE' || s === 'FIXED') return 'FIXED_AMOUNT';
  return '';
};

const normalizeOffer = (o) => {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const id = safeId(o.id);
  const shopId = safeId(o.shopId);
  if (!id || !shopId) return null;
  const type = normType(o.discountType);
  const raw = Math.max(0, Number(o.discountValue) || 0);
  const value = Number.isFinite(raw) ? raw : 0;
  const end = Date.parse(o.endDate);
  return {
    id,
    name: sanitizeText(o.name, 120),
    description: sanitizeText(o.description, 200),
    discountType: type,
    discountValue: type === 'PERCENTAGE' ? Math.min(value, 100) : Math.min(value, 1e9),
    endTs: Number.isFinite(end) ? end : null,
    status: o.status === 'ACTIVE' ? 'ACTIVE' : 'INACTIVE',
    shopId,
    shopName: sanitizeText(o.shopName, 80),
  };
};

const extractPurchasedIds = (data) => {
  const orders = data?.content ?? data?.data ?? data ?? [];
  if (!Array.isArray(orders)) return EMPTY_LIST;
  const seen = new Set();
  const out = [];
  for (const o of orders.slice(0, ORDERS_MAX)) {
    const items = o?.items ?? o?.orderItems ?? o?.products ?? [];
    if (!Array.isArray(items)) continue;
    for (const it of items.slice(0, 50)) {
      const id = safeId(it?.productId ?? it?.product?.id ?? it?.id);
      if (id && !seen.has(id)) {
        seen.add(id);
        out.push(id);
      }
    }
  }
  return out;
};

const readSaved = () => {
  try {
    const v = JSON.parse(window.localStorage.getItem(SAVED_KEY) || '[]');
    if (!Array.isArray(v)) return [];
    return v.filter((x) => (typeof x === 'string' && ID_RE.test(x)) || Number.isFinite(x)).slice(-SAVED_MAX);
  } catch {
    return [];
  }
};

const useSavedProducts = () => {
  const [ids, setIds] = useState(readSaved);
  const toggle = useCallback((id) => {
    if (!validId(id)) return;
    setIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id].slice(-SAVED_MAX);
      try { window.localStorage.setItem(SAVED_KEY, JSON.stringify(next)); } catch { }
      return next;
    });
  }, []);
  const set = useMemo(() => new Set(ids), [ids]);
  return [set, toggle];
};

const readPageSize = () => {
  try {
    const n = Number(window.localStorage.getItem(PAGE_SIZE_KEY));
    return PAGE_SIZES.includes(n) ? n : DEFAULT_PAGE_SIZE;
  } catch {
    return DEFAULT_PAGE_SIZE;
  }
};

const numCache = {};
const getNumber = (language) => {
  const loc = LOCALES[language] || LOCALES.en;
  numCache[loc] ||= new Intl.NumberFormat(loc, { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  return (n) => numCache[loc].format(Number(n || 0));
};

const rtfCache = {};
const getRtf = (language) => {
  const loc = LOCALES[language] || LOCALES.en;
  rtfCache[loc] ||= new Intl.RelativeTimeFormat(loc, { numeric: 'auto' });
  return rtfCache[loc];
};

const ILLO = {
  box: (
    <>
      <path d="M12 14l4-6h16l4 6Z" fill="var(--soft)" />
      <rect x="8" y="14" width="32" height="27" rx="4" fill="var(--card)" />
      <path d="M19 14h10v11H19Z" fill="#39ff88" />
    </>
  ),
  tag: (
    <>
      <path d="M6 8a2 2 0 0 1 2-2h15l19 19a3 3 0 0 1 0 4L29 41a3 3 0 0 1-4 0L6 23Z" fill="#39ff88" />
      <circle cx="15" cy="15" r="3" fill="var(--card)" />
    </>
  ),
  star: <path d="M24 5l5.500 11.500 12.500 1.500-9.200 8.600 2.400 12.400L24 32.800 12.800 39l2.400-12.400L6 18l12.500-1.500Z" fill="#fbbf24" />,
  store: (
    <>
      <path d="M7 20h34v21H7Z" fill="var(--card)" />
      <path d="M5 9h38l3 11H2Z" fill="#39ff88" />
      <path d="M20 41V29h8v12" fill="var(--soft)" />
    </>
  ),
  filter: <path d="M6 10h36L28 26v13l-8 4V26Z" fill="#39ff88" />,
  shield: (
    <>
      <path d="M24 5l15 6v11c0 10-6 17-15 21C15 39 9 32 9 22V11Z" fill="var(--card)" />
      <path d="M24 5l15 6v11c0 10-6 17-15 21Z" fill="#39ff88" />
      <path d="M17 24l5 5 9-10" />
    </>
  ),
};

const Illo = memo(({ name, className = 'h-9 w-9' }) => (
  <svg
    viewBox="0 0 48 48" className={className} aria-hidden="true" focusable="false" fill="none"
    stroke="var(--tx)" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round"
  >
    <ellipse cx="24" cy="45" rx="13" ry="1.6" fill="var(--tx)" stroke="none" opacity=".1" />
    {ILLO[name] || ILLO.box}
  </svg>
));

const Sk = ({ className = '' }) => <div aria-hidden="true" className={`cg-sk ${className}`} />;

const Sparkle = ({ x, y, s = 1, delay = 0, fill: color = '#39ff88' }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path
      className="cg-twinkle" style={{ animationDelay: `${delay}s` }}
      d="M0 -9 C1 -3 3 -1 9 0 C3 1 1 3 0 9 C-1 3 -3 1 -9 0 C-3 -1 -1 -3 0 -9 Z"
      fill={color} stroke="var(--tx)" strokeWidth="1.6" strokeLinejoin="round"
    />
  </g>
);

const StateArt = memo(({ variant }) => (
  <svg viewBox="0 0 240 200" className="h-40 w-auto max-w-full sm:h-48" aria-hidden="true" focusable="false" fill="none">
    <circle cx="120" cy="96" r="80" fill="var(--soft)" />
    <circle className="cg-orbit" cx="120" cy="96" r="58" stroke="var(--acc)" strokeOpacity=".5" strokeWidth="2" strokeDasharray="4 7" />
    <ellipse cx="120" cy="178" rx="58" ry="7" fill="var(--txt)" opacity=".12" />
    <Sparkle x={44} y={62} />
    <Sparkle x={198} y={48} s={0.7} delay={0.8} fill="var(--card)" />
    <Sparkle x={204} y={134} s={0.9} delay={1.4} />
    <circle cx="38" cy="130" r="5" fill="var(--card)" stroke="var(--txt)" strokeWidth="2" />
    {variant === 'empty' && (
      <g className="cg-float" stroke="var(--txt)" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
        <path d="M72 88 L120 66 L168 88 V138 L120 160 L72 138 Z" fill="var(--card)" />
        <path d="M72 88 L120 110 L168 88" fill="var(--soft)" />
        <path d="M120 110 V160" />
        <path d="M96 77 L144 99" stroke="#39ff88" strokeWidth="8" strokeLinecap="butt" />
      </g>
    )}
    {variant === 'search' && (
      <g className="cg-float" stroke="var(--txt)" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
        <circle cx="112" cy="90" r="38" fill="var(--card)" />
        <circle cx="112" cy="90" r="26" fill="#39ff88" fillOpacity=".35" />
        <path d="M140 118l26 26" strokeWidth="9" />
        <path d="M98 90h28" />
      </g>
    )}
    {variant === 'error' && (
      <g className="cg-float">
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

const EmptyCategoryArt = memo(() => {
  const uid = useId().replace(/:/g, '');
  const glow = `${uid}-glow`;
  const dots = `${uid}-dots`;
  return (
    <svg viewBox="0 0 360 260" className="h-52 w-auto max-w-full sm:h-64" aria-hidden="true" focusable="false" fill="none">
      <defs>
        <radialGradient id={glow} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#39ff88" stopOpacity=".42" />
          <stop offset="1" stopColor="#39ff88" stopOpacity="0" />
        </radialGradient>
        <pattern id={dots} width="14" height="14" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.4" fill="var(--tx)" opacity=".16" />
        </pattern>
      </defs>
      <circle cx="180" cy="118" r="112" fill={`url(#${glow})`} />
      <rect x="40" y="40" width="280" height="150" rx="22" fill={`url(#${dots})`} />
      <circle className="cg-orbit" cx="180" cy="116" r="86" stroke="var(--acc)" strokeOpacity=".45" strokeWidth="2" strokeDasharray="4 8" />
      <ellipse cx="180" cy="222" rx="118" ry="9" fill="var(--tx)" opacity=".1" />
      <g stroke="var(--tx)" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round">
        <rect x="52" y="186" width="256" height="16" rx="8" fill="var(--card)" />
        <path d="M70 202v14M290 202v14" />
      </g>
      <g strokeWidth="2.5" strokeLinecap="round" strokeDasharray="6 7" stroke="var(--bd)">
        <rect className="cg-pulse" x="66" y="118" width="64" height="62" rx="12" fill="var(--soft)" />
        <rect className="cg-pulse" x="230" y="118" width="64" height="62" rx="12" fill="var(--soft)" style={{ animationDelay: '1.2s' }} />
      </g>
      <g stroke="var(--mu)" strokeWidth="3" strokeLinecap="round">
        <path d="M98 142v14M91 149h14" />
        <path d="M262 142v14M255 149h14" />
      </g>
      <g className="cg-float" stroke="var(--tx)" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
        <path d="M138 104 L124 82 L152 74 L160 104Z" fill="var(--soft)" />
        <path d="M222 104 L236 82 L208 74 L200 104Z" fill="var(--soft)" />
        <rect x="132" y="102" width="96" height="82" rx="10" fill="var(--card)" />
        <rect x="132" y="102" width="96" height="22" rx="10" fill="#39ff88" />
        <path d="M132 118h96" />
        <path d="M164 140h32" />
        <path d="M156 160h48" strokeWidth="3" opacity=".35" />
      </g>
      <g className="cg-drift" stroke="var(--tx)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
        <rect x="256" y="52" width="34" height="24" rx="6" fill="#fbbf24" />
        <circle cx="267" cy="64" r="3" fill="var(--card)" />
      </g>
      <g className="cg-drift" style={{ animationDelay: '1.4s' }} stroke="var(--tx)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
        <circle cx="84" cy="70" r="14" fill="var(--card)" />
        <path d="M84 63v7l5 3" />
      </g>
      <Sparkle x={52} y={110} s={0.8} />
      <Sparkle x={314} y={118} s={0.7} delay={0.7} fill="var(--card)" />
      <Sparkle x={180} y={44} s={0.9} delay={1.3} />
    </svg>
  );
});

const EmptyCategory = memo(({ t, onRetry, fetching }) => (
  <div className={`relative mx-auto flex w-full max-w-2xl flex-col items-center overflow-hidden px-6 py-10 text-center sm:py-14 ${CARD}`}>
    <EmptyCategoryArt />
    <h2 className="mt-2 text-lg font-bold tracking-[-0.01em] rtl:tracking-normal sm:text-2xl">{t('emptyCategoryTitle')}</h2>
    <p className="mt-3 max-w-md text-sm font-medium leading-6 text-[color:var(--mu)]">{t('emptyCategoryText')}</p>
    <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
      <Link to="/" className={BTN_PRIMARY}>
        <RiStoreLine aria-hidden="true" className="h-4 w-4" />{t('browseAll')}
      </Link>
      <button type="button" onClick={() => onRetry()} className={BTN_SECONDARY}>
        <FiRefreshCw aria-hidden="true" className={`h-4 w-4 ${fetching ? 'animate-spin motion-reduce:animate-none' : ''}`} />{t('tryAgain')}
      </button>
    </div>
  </div>
));

const Overlay = ({ darkMode, language, children }) => {
  if (typeof document === 'undefined') return null;
  return createPortal(
    <div dir={languageDirection(language)} lang={language} className={`cg cg-portal ${darkMode ? 'cg-dark' : ''}`}>
      {children}
    </div>,
    document.body,
  );
};

const OfferCard = memo(({ offer, language, num, t }) => {
  const days = offer.endTs == null ? null : Math.max(0, Math.ceil((offer.endTs - Date.now()) / 86400000));
  const isPct = offer.discountType === 'PERCENTAGE';
  const when = days == null ? '' : getRtf(language).format(days, 'day');
  const urgent = days != null && days <= SOON_DAYS;
  const shopHref = `/shops/${encodeURIComponent(offer.shopId)}`;
  return (
    <article aria-label={offer.name} className={`flex h-full flex-col overflow-hidden ${CARD}`}>
      <div className="flex items-center justify-between gap-3 border-b border-solid border-[color:var(--ln)] bg-[color:var(--sf2)] px-4 py-3">
        <div dir="ltr" className="flex items-baseline gap-1 leading-none">
          {!isPct && <span className="text-xs font-semibold">EGP</span>}
          <span className="text-3xl font-bold tabular-nums tracking-tight">{num(offer.discountValue)}</span>
          {isPct && <FiPercent aria-hidden="true" className="h-5 w-5 self-center" strokeWidth={3} />}
          <span className="ms-1 text-[11px] font-bold text-[color:var(--good)]">{ctr(language, 'off')}</span>
        </div>
        <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ${offer.status === 'ACTIVE' ? CHIP : CHIP_BAD}`}>
          <FiClock aria-hidden="true" className="h-3 w-3" />
          <span>{days == null ? t('offerNoEnd') : t('offerEnds', { when })}</span>
        </span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2 p-4">
        <h3 className="line-clamp-2 text-base font-bold leading-snug">{offer.name}</h3>
        {offer.description && <p className="line-clamp-2 text-xs leading-5 text-[color:var(--mu)]">{offer.description}</p>}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-solid border-[color:var(--ln)] pt-3 text-xs">
          <Link to={shopHref} className={`flex min-w-0 items-center gap-1.5 font-bold ${TEXT_LINK}`}>
            <RiStoreLine aria-hidden="true" className="h-3.5 w-3.5 flex-shrink-0 text-[color:var(--acc)]" />
            <span className="truncate">{offer.shopName || t('viewShop')}</span>
          </Link>
          {urgent && <span className="flex items-center gap-1 font-semibold text-[color:var(--warn)]"><FiClock aria-hidden="true" className="h-3 w-3" />{when}</span>}
        </div>
      </div>
    </article>
  );
});

const CardCell = memo(({ product, t, isRTL, isSaved, onSave, onAddToCart, priority, reveal }) => (
  <li {...(reveal ? { 'data-reveal': '' } : { 'data-card': '' })} className="h-full min-w-0">
    <ProductCard
      product={product} t={t} isRTL={isRTL} isSaved={isSaved} onSave={onSave} onAddToCart={onAddToCart} priority={priority}
    />
  </li>
));

const GridSkeleton = memo(({ count, label, grid = GRID }) => (
  <div className={grid} role="status" aria-busy="true" aria-label={label}>
    {Array.from({ length: count }, (_, i) => <ProductCardSkeleton key={i} />)}
  </div>
));

const OfferSkeleton = memo(() => (
  <div aria-hidden="true" className={`flex h-[220px] flex-col overflow-hidden ${CARD}`}>
    <div className="flex items-center justify-between border-b border-solid border-[color:var(--ln)] bg-[color:var(--sf2)] px-4 py-3">
      <Sk className="h-8 w-24" />
      <Sk className="h-7 w-20 !rounded-full" />
    </div>
    <div className="flex flex-1 flex-col gap-2.5 p-4">
      <Sk className="h-5 w-4/5" />
      <Sk className="h-3 w-full" />
      <Sk className="mt-auto h-8 w-full" />
    </div>
  </div>
));

const ToolbarSkeleton = memo(() => (
  <div aria-hidden="true" className="mb-5 space-y-4 border-b border-solid border-[color:var(--ln)] pb-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Sk className="h-7 w-72 max-w-full" />
    </div>
    <div className="flex flex-wrap gap-3">
      <Sk className="h-14 min-w-0 flex-1 basis-full lg:basis-0" />
      <Sk className="h-14 w-56" />
      <Sk className="h-14 w-32" />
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

const LowerSkeleton = memo(() => (
  <div aria-hidden="true" className="mt-16 space-y-10">
    <div className="flex items-center gap-3">
      <Sk className="h-11 w-11 !rounded-full" />
      <div className="space-y-2"><Sk className="h-5 w-48" /><Sk className="h-3 w-64 max-w-full" /></div>
    </div>
    <div className={OFFER_GRID}>{[0, 1, 2].map((i) => <OfferSkeleton key={i} />)}</div>
    <div className={GRID}>{SK_DEALS.map((i) => <ProductCardSkeleton key={i} />)}</div>
    <div className={GRID_FIVE}>{SK_BUY_AGAIN.map((i) => <ProductCardSkeleton key={i} />)}</div>
  </div>
));

const SectionHead = memo(({ art, title, subtitle }) => (
  <header className="mb-5 flex items-center gap-3">
    <Illo name={art} className="h-11 w-11 flex-none sm:h-12 sm:w-12" />
    <div className="min-w-0">
      <h2 className="text-lg font-bold leading-7 tracking-[-0.01em] rtl:tracking-normal sm:text-xl">{title}</h2>
      {subtitle && <p className="mt-0.5 text-sm font-medium text-[color:var(--mu)]">{subtitle}</p>}
    </div>
  </header>
));

const StateBox = memo(({ label, hint, onRetry, fetching, retryLabel, variant = 'empty' }) => (
  <div role={variant === 'error' ? 'alert' : undefined} className={`mx-auto flex max-w-md flex-col items-center px-6 py-10 text-center ${CARD}`}>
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

const ART_BOX = <Illo name="box" className="h-6 w-6 flex-none" />;
const ART_TAG = <Illo name="tag" className="h-6 w-6 flex-none" />;
const ART_STAR = <Illo name="star" className="h-6 w-6 flex-none" />;
const ART_SHIELD = <Illo name="shield" className="h-6 w-6 flex-none" />;
const ART_FILTER = <Illo name="filter" className="h-7 w-7 flex-shrink-0" />;
const ART_FILTER_LG = <Illo name="filter" className="h-8 w-8 flex-none" />;
const ICON_SORT = <FiList aria-hidden="true" className="h-4 w-4 flex-shrink-0 text-[color:var(--mu)]" />;
const ICON_SLIDERS = <FiSliders aria-hidden="true" className="h-4 w-4" />;
const ICON_PERCENT = <FiPercent aria-hidden="true" className="h-4 w-4" />;
const ICON_HEART = <FiHeart aria-hidden="true" className="h-4 w-4" />;

const FilterPanel = memo((p) => {
  const {
    t, condLabel, countsByCondition, conditions, toggleCondition, clearConditions, onSaleOnly, toggleOnSale, onSaleCount,
    inStockOnly, toggleInStock, savedOnly, toggleSaved, priceRange, setPriceRange, clearPrice, maxPrice, darkMode,
    clearAvailability, clearOffers,
  } = p;
  const step = priceStep(maxPrice);
  const clearLabel = t('clearGroup');
  return (
    <div className="w-full min-w-0 max-w-full">
      <FilterGroup art={ART_BOX} title={t('condition')} showClear={conditions.length > 0} onClear={clearConditions} clearLabel={clearLabel}>
        {CONDITIONS.map((c) => (
          <FilterOption key={c} active={conditions.includes(c)} label={condLabel(c)} count={countsByCondition[c] || 0} onClick={() => toggleCondition(c)} />
        ))}
      </FilterGroup>
      {maxPrice > 0 && (
        <FilterGroup art={ART_TAG} title={t('priceRange')} showClear={!!priceRange} onClear={clearPrice} clearLabel={clearLabel}>
          <div className="px-3 pb-2 pt-1">
            <PriceRangeSlider range={priceRange || [0, maxPrice]} max={maxPrice} step={step} onChange={setPriceRange} darkMode={darkMode} />
          </div>
        </FilterGroup>
      )}
      <FilterGroup art={ART_STAR} title={t('offersFilter')} showClear={onSaleOnly} onClear={clearOffers} clearLabel={clearLabel}>
        <FilterOption active={onSaleOnly} label={t('onSaleOnly')} count={onSaleCount} onClick={toggleOnSale} />
      </FilterGroup>
      <FilterGroup art={ART_SHIELD} title={t('availability')} showClear={inStockOnly || savedOnly} onClear={clearAvailability} clearLabel={clearLabel}>
        <FilterOption active={inStockOnly} label={t('inStockOnly')} onClick={toggleInStock} />
        <FilterOption active={savedOnly} label={t('savedOnly')} onClick={toggleSaved} />
      </FilterGroup>
    </div>
  );
});

const FilterSheet = memo(({
  onClose, title, icon, closeLabel, clearLabel, applyLabel, hasFilters, onClear, children,
}) => {
  const titleId = useId();
  const panelRef = useRef(null);
  const veilRef = useRef(null);
  const closing = useRef(false);
  const timeline = useRef(null);
  const drag = useRef({ y: 0, t: 0, active: false });

  const requestClose = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    const panel = panelRef.current;
    const veil = veilRef.current;
    if (!panel || !veil || prefersReduced()) { onClose(); return; }
    timeline.current = gsap.timeline({ onComplete: onClose })
      .to(panel, { y: panel.offsetHeight, duration: 0.24, ease: 'power2.in' }, 0)
      .to(veil, { opacity: 0, duration: 0.24, ease: 'power1.in' }, 0);
  }, [onClose]);

  useModalLock(true, requestClose);
  useLenisPause(true);

  useEffect(() => () => { timeline.current?.kill(); }, []);

  useLayoutEffect(() => {
    const panel = panelRef.current;
    const veil = veilRef.current;
    if (!panel || !veil || prefersReduced()) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo(veil, { opacity: 0 }, { opacity: 1, duration: 0.25, ease: 'power1.out' });
      gsap.fromTo(panel, { y: panel.offsetHeight }, { y: 0, duration: 0.38, ease: DS.ease });
      gsap.from(panel.querySelectorAll('[data-sheet-body] section'), {
        opacity: 0, y: 12, duration: 0.28, ease: DS.ease, stagger: 0.05, delay: 0.14, clearProps: 'opacity,transform',
      });
    });
    return () => ctx.revert();
  }, []);

  const onDown = useCallback((e) => {
    if (closing.current) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { y: e.clientY, t: performance.now(), active: true };
    gsap.killTweensOf(panelRef.current);
  }, []);

  const onMove = useCallback((e) => {
    const d = drag.current;
    if (!d.active) return;
    gsap.set(panelRef.current, { y: Math.max(0, e.clientY - d.y) });
  }, []);

  const onUp = useCallback((e) => {
    const d = drag.current;
    if (!d.active) return;
    d.active = false;
    const panel = panelRef.current;
    const dy = Math.max(0, e.clientY - d.y);
    const velocity = dy / Math.max(1, performance.now() - d.t);
    if (dy > panel.offsetHeight * 0.3 || velocity > 0.6) requestClose();
    else gsap.to(panel, { y: 0, duration: 0.25, ease: DS.ease });
  }, [requestClose]);

  return (
    <div className="fixed inset-0 z-[1100] flex items-end" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <div ref={veilRef} className="absolute inset-0 bg-[color:var(--scrim)]" onClick={requestClose} aria-hidden="true" />
      <div
        ref={panelRef}
        className="relative flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-b-0 border-solid border-[color:var(--ln)] bg-[color:var(--sf)] text-[color:var(--tx)]"
      >
        <div
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
          className="flex flex-none cursor-grab touch-none justify-center pb-1 pt-3"
        >
          <span aria-hidden="true" className="h-1.5 w-12 rounded-full bg-[color:var(--bd)]" />
        </div>
        <div className="flex flex-none items-center justify-between gap-3 border-b border-solid border-[color:var(--ln)] px-5 pb-3 pt-2">
          <h2 id={titleId} className="flex min-w-0 items-center gap-2 text-xl font-extrabold">
            {icon}<span className="truncate">{title}</span>
          </h2>
          <button
            type="button" onClick={requestClose} aria-label={closeLabel}
            className={`inline-flex h-10 w-10 flex-none cursor-pointer items-center justify-center rounded-full border border-solid border-[color:var(--ln)] bg-[color:var(--sf)] ${FOCUS}`}
          >
            <FiX aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>
        <div data-lenis-prevent data-sheet-body className="cg-scroll min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
        <div className="flex flex-none gap-3 border-t border-solid border-[color:var(--ln)] p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {hasFilters && (
            <button type="button" onClick={onClear} className={`${BTN_SECONDARY} flex-1`}>{clearLabel}</button>
          )}
          <button type="button" onClick={requestClose} className={`${BTN_PRIMARY} flex-[2]`}>{applyLabel}</button>
        </div>
      </div>
    </div>
  );
});

const CategoryProductsContent = memo(({ darkMode, toggleDarkMode }) => {
  const language = useAppLanguage();
  const dir = languageDirection(language);
  const isRTL = dir === 'rtl';
  const t = useCallback((k, vars) => tr(language, k, vars), [language]);
  const ct = useCallback((k, vars) => ctr(language, k, vars), [language]);
  const num = useMemo(() => getNumber(language), [language]);
  const currency = t('currency');
  const navigate = useNavigate();
  const { categoryId: rawCategoryId } = useParams();
  const categoryId = ID_RE.test(rawCategoryId || '') ? rawCategoryId : '';
  const isDesktop = useIsDesktop();
  const showTop = useBackToTop();
  useScrollTopOnEnter(categoryId);
  useLenis();

  const [saved, toggleSaved] = useSavedProducts();
  const [query, setQuery] = useState('');
  const debounced = useDebounced(query, SEARCH_DEBOUNCE);
  const [priceRange, setPriceRangeState] = useState(null);
  const [conditions, setConditions] = useState([]);
  const [onSaleOnly, setOnSaleOnly] = useState(false);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [sortBy, setSortBy] = useState('relevance');
  const [pageSize, setPageSizeState] = useState(readPageSize);
  const [currentPage, setCurrentPage] = useState(1);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const rootRef = useRef(null);
  const navRef = useRef(null);
  const listRef = useRef(null);
  const gridRef = useRef(null);
  const lowerRef = useRef(null);
  const barRef = useRef(null);
  const navOffset = useNavOffset(navRef);

  useScrollProgress(barRef);
  useEffect(() => { if (language === 'ar') ensureCairo(); }, [language]);
  useEffect(() => { if (isDesktop) setDrawerOpen(false); }, [isDesktop]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || prefersReduced()) return undefined;
    const ctx = gsap.context(() => {
      gsap.from('[data-hero]', { opacity: 0, y: 12, duration: DS.dur, ease: DS.ease, stagger: 0.06, clearProps: 'opacity,transform' });
    }, root);
    return () => ctx.revert();
  }, []);

  const condLabel = useCallback((c) => {
    const k = `condition${c}`;
    const s = t(k);
    return s === k ? c : s;
  }, [t]);
  const sortOptions = useMemo(() => SORT_KEYS.map(([value, k]) => ({ value, label: t(k) })), [t]);

  const term = useMemo(() => fold(debounced).trim(), [debounced]);
  const isStale = query !== debounced;

  const storeToken = useAuthStore((s) => s.accessToken);
  const hasToken = useMemo(() => !!readToken(), [storeToken]);

  const { data: category, isLoading: categoryLoading } = useQuery({
    queryKey: ['category', categoryId],
    queryFn: async ({ signal }) => {
      const token = getToken();
      const cfg = token ? { signal, headers: { Authorization: `Bearer ${token}` } } : { signal };
      const fieldOf = (c) => (c && typeof c === 'object' ? c.name ?? c.categoryName ?? c.title ?? c.label ?? null : null);
      const pick = (body) => {
        if (Array.isArray(body)) return body.find((x) => String(x?.id) === String(categoryId)) || null;
        if (body && typeof body === 'object') return body.category && typeof body.category === 'object' ? body.category : body;
        return null;
      };
      let found = null;
      try {
        const res = await api.get(`/api/categories/${encodeURIComponent(categoryId)}`, cfg);
        found = pick(res.data?.content ?? res.data?.data ?? res.data);
      } catch (e) {
        if (signal?.aborted) throw e;
      }
      if (!nameOf(fieldOf(found), 'en')) {
        try {
          const res = await api.get('/api/categories', cfg);
          const body = res.data?.content ?? res.data?.data ?? res.data;
          const hit = Array.isArray(body) ? body.find((x) => String(x?.id) === String(categoryId)) : null;
          if (hit) found = hit;
        } catch (e) {
          if (signal?.aborted) throw e;
        }
      }
      return { id: categoryId, name: fieldOf(found) };
    },
    enabled: !!categoryId,
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    retry: shouldRetry,
    refetchOnWindowFocus: false,
  });

  const seed = useMemo(() => readCache(categoryId), [categoryId]);

  const { data: products = EMPTY_LIST, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ['products', 'category', categoryId],
    queryFn: async ({ signal }) => {
      const res = await api.get(`/api/products/category/${encodeURIComponent(categoryId)}`, { signal });
      const list = res.data?.content || res.data || [];
      if (!Array.isArray(list)) return EMPTY_LIST;
      const out = [];
      const slim = [];
      const max = Math.min(list.length, PRODUCTS_MAX);
      for (let i = 0; i < max; i += 1) {
        const p = normalizeProduct(list[i]);
        if (!p) continue;
        out.push(p);
        slim.push(slimOf(list[i]));
      }
      idleRun(() => writeCache(categoryId, slim));
      return out.length ? out : EMPTY_LIST;
    },
    initialData: seed ? seed.products : undefined,
    initialDataUpdatedAt: seed ? seed.ts : undefined,
    enabled: !!categoryId,
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000,
    retry: shouldRetry,
    refetchOnWindowFocus: false,
  });

  const idle = useIdleFlag(!isLoading);

  const { data: purchasedIds = EMPTY_LIST } = useQuery({
    queryKey: ['orders', 'purchased-ids'],
    queryFn: async ({ signal }) => {
      const res = await api.get(ORDERS_ENDPOINT, { signal, headers: { Authorization: `Bearer ${getToken()}` } });
      return extractPurchasedIds(res.data);
    },
    enabled: hasToken && idle,
    staleTime: 5 * 60 * 1000,
    retry: false,
    refetchOnWindowFocus: false,
  });

  const { data: allOffers = EMPTY_LIST } = useQuery({
    queryKey: ['categoryOffers'],
    queryFn: async ({ signal }) => {
      const res = await api.get(OFFERS_ENDPOINT, { signal, headers: { Authorization: `Bearer ${getToken()}` } });
      const raw = res.data?.content || res.data || [];
      const out = [];
      for (const item of Array.isArray(raw) ? raw.slice(0, 500) : []) {
        const o = normalizeOffer(item);
        if (o) out.push(o);
      }
      return out;
    },
    enabled: hasToken && idle,
    staleTime: 2 * 60 * 1000,
    retry: false,
    refetchOnWindowFocus: false,
  });

  const categoryName = useMemo(() => {
    const direct = nameOf(category?.name, language);
    if (direct) return direct;
    for (const p of products) {
      if (p.categoryName) return p.categoryName;
    }
    return '';
  }, [category, products, language]);
  const nameLoading = !categoryName && (categoryLoading || isLoading);
  const heading = categoryName || t('categoryTitle');

  useEffect(() => {
    document.title = categoryName ? `${categoryName} | ${t('titleSuffix')}` : t('titleSuffix');
  }, [categoryName, t]);

  const clearFilters = useCallback(() => {
    setQuery('');
    setPriceRangeState(null);
    setConditions([]);
    setOnSaleOnly(false);
    setInStockOnly(false);
    setSavedOnly(false);
    setSortBy('relevance');
    setCurrentPage(1);
  }, []);
  useEffect(() => { clearFilters(); }, [categoryId, clearFilters]);

  const maxPrice = useMemo(() => {
    const top = products.reduce((mx, p) => Math.max(mx, p.finalPrice), 0);
    const step = priceStep(top);
    return top ? Math.ceil(top / step) * step : 0;
  }, [products]);
  const setPriceRange = useCallback((r) => setPriceRangeState(r[0] <= 0 && r[1] >= maxPrice ? null : r), [maxPrice]);

  const { countsByCondition, onSaleCount, deals } = useMemo(() => {
    const c = {};
    let sale = 0;
    const discounted = [];
    for (const p of products) {
      if (p.condition) c[p.condition] = (c[p.condition] || 0) + 1;
      if (p.saving > 0) { sale += 1; if (p.stock !== 0) discounted.push(p); }
    }
    discounted.sort((a, b) => b.discount - a.discount);
    return { countsByCondition: c, onSaleCount: sale, deals: discounted.slice(0, DEALS_LIMIT) };
  }, [products]);

  const categoryOffers = useMemo(() => {
    if (!allOffers.length || !products.length) return EMPTY_LIST;
    const ids = new Set();
    for (const p of products) if (p.shopId) ids.add(p.shopId);
    const now = Date.now();
    return allOffers
      .filter((o) => o.status === 'ACTIVE' && ids.has(o.shopId) && (o.endTs == null || o.endTs >= now))
      .sort((a, b) => (a.endTs ?? Infinity) - (b.endTs ?? Infinity))
      .slice(0, OFFERS_LIMIT);
  }, [allOffers, products]);

  const purchased = useMemo(() => {
    if (!purchasedIds.length || !products.length) return EMPTY_LIST;
    const map = new Map();
    for (const p of products) map.set(String(p.id), p);
    const out = [];
    for (const id of purchasedIds) {
      const p = map.get(id);
      if (p) out.push(p);
      if (out.length >= BUY_AGAIN_LIMIT) break;
    }
    return out;
  }, [purchasedIds, products]);

  const filtered = useMemo(() => {
    if (!products.length) return EMPTY_LIST;
    const lo = priceRange ? priceRange[0] : 0;
    const hi = priceRange ? priceRange[1] : Infinity;
    const list = products.filter((p) => {
      if (p.finalPrice < lo || p.finalPrice > hi) return false;
      if (conditions.length && !conditions.includes(p.condition)) return false;
      if (onSaleOnly && !(p.saving > 0)) return false;
      if (inStockOnly && p.stock === 0) return false;
      if (savedOnly && !saved.has(p.id)) return false;
      if (term && !p._name.includes(term)) return false;
      return true;
    });
    if (sortBy === 'priceLowToHigh') list.sort((a, b) => a.finalPrice - b.finalPrice);
    else if (sortBy === 'priceHighToLow') list.sort((a, b) => b.finalPrice - a.finalPrice);
    else if (sortBy === 'newest') list.sort((a, b) => b._ts - a._ts);
    else if (sortBy === 'discount') list.sort((a, b) => b.discount - a.discount);
    return list;
  }, [products, saved, term, priceRange, conditions, onSaleOnly, inStockOnly, savedOnly, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  useEffect(() => { setCurrentPage(1); }, [term, priceRange, conditions, onSaleOnly, inStockOnly, savedOnly, sortBy]);
  useEffect(() => { setCurrentPage((p) => Math.min(p, totalPages)); }, [totalPages]);
  const safePage = Math.min(currentPage, totalPages);
  const paged = useMemo(() => filtered.slice((safePage - 1) * pageSize, safePage * pageSize), [filtered, safePage, pageSize]);
  const nextPaged = useMemo(
    () => (safePage < totalPages ? filtered.slice(safePage * pageSize, (safePage + 1) * pageSize) : EMPTY_LIST),
    [filtered, safePage, pageSize, totalPages],
  );
  const pageKey = useMemo(() => `${safePage}:${pageSize}:${paged.map((p) => p.id).join(',')}`, [safePage, pageSize, paged]);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid || prefersReduced()) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo('[data-card]', { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: DS.dur, ease: DS.ease, stagger: 0.04, clearProps: 'opacity,transform' });
    }, grid);
    return () => ctx.revert();
  }, [pageKey]);

  const showOffers = categoryOffers.length > 0;
  const showDeals = deals.length > 0;
  const showBuyAgain = purchased.length > 0;
  const lowerKey = `${categoryOffers.length}:${deals.length}:${purchased.length}`;

  useEffect(() => {
    const el = lowerRef.current;
    if (!el || prefersReduced()) return undefined;
    const ctx = gsap.context(() => {
      const targets = gsap.utils.toArray('[data-reveal]');
      if (!targets.length) return;
      gsap.set(targets, { opacity: 0, y: 14 });
      ScrollTrigger.batch(targets, {
        start: 'top 94%',
        once: true,
        onEnter: (batch) => gsap.to(batch, { opacity: 1, y: 0, duration: DS.dur, ease: DS.ease, stagger: 0.06, overwrite: true, clearProps: 'opacity,transform' }),
      });
    }, el);
    return () => ctx.revert();
  }, [lowerKey]);

  useEffect(() => {
    if (isLoading) return undefined;
    const id = requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => cancelAnimationFrame(id);
  }, [isLoading, products.length, lowerKey]);

  useEffect(() => {
    const list = firstImageUrls(paged);
    if (!list.length) return undefined;
    preconnectTo(list[0]);
    list.slice(0, PRIORITY_CARDS).forEach(preloadImage);
    return warmImages(list);
  }, [paged]);

  useEffect(() => {
    if (!nextPaged.length) return undefined;
    const list = firstImageUrls(nextPaged);
    if (!list.length) return undefined;
    let stop;
    const h = window.setTimeout(() => { stop = warmImages(list); }, 700);
    return () => {
      clearTimeout(h);
      if (typeof stop === 'function') stop();
    };
  }, [nextPaged]);

  const activeCount = (query ? 1 : 0) + conditions.length + (priceRange ? 1 : 0) + (onSaleOnly ? 1 : 0) + (inStockOnly ? 1 : 0) + (savedOnly ? 1 : 0);
  const hasFilters = activeCount > 0;
  const hasProducts = products.length > 0;
  const showTools = !isLoading && (!isError || hasProducts);
  const showSidebar = isDesktop && (isLoading || showTools);
  const showFilterButton = !isDesktop && showTools;

  const chipCondList = useMemo(
    () => CONDITIONS.filter((c) => (countsByCondition[c] || 0) > 0 || conditions.includes(c)),
    [countsByCondition, conditions],
  );
  const chipKey = `${chipCondList.length}:${showFilterButton}:${priceRange ? 1 : 0}`;

  const setPageSize = useCallback((n) => {
    const safe = PAGE_SIZES.includes(Number(n)) ? Number(n) : DEFAULT_PAGE_SIZE;
    setPageSizeState(safe);
    setCurrentPage(1);
    try { window.localStorage.setItem(PAGE_SIZE_KEY, String(safe)); } catch { }
  }, []);
  const changePage = useCallback((p) => {
    startTransition(() => setCurrentPage(Math.min(Math.max(1, p), totalPages)));
    scrollToEl(listRef.current);
  }, [totalPages]);
  const toggleCondition = useCallback((c) => setConditions((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c])), []);
  const clearConditions = useCallback(() => setConditions([]), []);
  const clearPrice = useCallback(() => setPriceRangeState(null), []);
  const clearOffers = useCallback(() => setOnSaleOnly(false), []);
  const clearAvailability = useCallback(() => { setInStockOnly(false); setSavedOnly(false); }, []);
  const toggleOnSale = useCallback(() => setOnSaleOnly((v) => !v), []);
  const toggleInStock = useCallback(() => setInStockOnly((v) => !v), []);
  const toggleSavedOnly = useCallback(() => setSavedOnly((v) => !v), []);
  const openDrawer = useCallback(() => setDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);
  const handleCartClick = useCallback(() => navigate('/cart'), [navigate]);

  const lastCartTs = useRef(0);
  const handleAddToCart = useCallback(async (product) => {
    if (product?.id == null || !validId(product.id)) return false;
    const nowTs = Date.now();
    if (nowTs - lastCartTs.current < 400) return false;
    lastCartTs.current = nowTs;
    const token = getToken();
    if (!token) {
      const Swal = await loadSwal();
      const result = await Swal.fire({
        title: t('loginRequiredTitle'), text: t('loginRequiredText'),
        icon: 'info', showCancelButton: true, confirmButtonText: t('goToLogin'), cancelButtonText: t('cancel'),
      });
      if (result.isConfirmed) navigate('/login');
      return false;
    }
    try {
      const res = await api.post('/api/cart/items', { productId: product.id, quantity: 1 }, { headers: { Authorization: `Bearer ${token}` } });
      if (res.status < 200 || res.status >= 300) throw new Error('Unexpected response');
      window.dispatchEvent(new Event('cart:updated'));
      toast({ icon: 'success', title: t('addedToCartTitle'), text: t('addedToCartText', { name: clean(product.name, 60) }), timer: 2800 });
      return true;
    } catch (err) {
      const serverMsg = clean(err?.response?.data?.message, 120);
      toast({ icon: 'error', title: t('errorTitle'), text: serverMsg || t('addToCartFailedTitle'), timer: 3500 });
      return false;
    }
  }, [navigate, t]);

  const panelProps = {
    t, condLabel, countsByCondition, conditions, toggleCondition, clearConditions, onSaleOnly, toggleOnSale, onSaleCount,
    inStockOnly, toggleInStock, savedOnly, toggleSaved: toggleSavedOnly, priceRange, setPriceRange, clearPrice, maxPrice, darkMode,
    clearAvailability, clearOffers,
  };

  const dealsTitle = categoryName ? t('dealsTitle', { name: categoryName }) : t('dealsGeneric');
  const priceChipLabel = priceRange ? `${currency} ${num(priceRange[0])} – ${num(priceRange[1])}` : '';

  const cell = (p, i, reveal, priority) => (
    <CardCell
      key={p.id} product={p} t={ct} isRTL={isRTL} isSaved={saved.has(p.id)} onSave={toggleSaved}
      onAddToCart={handleAddToCart} priority={priority && i < PRIORITY_CARDS} reveal={reveal}
    />
  );

  return (
    <div
      ref={rootRef}
      dir={dir}
      lang={language}
      className={`cg cp-page ${darkMode ? 'cg-dark' : ''} min-h-screen [overflow-x:clip]`}
    >
      <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-[1200] h-1">
        <div ref={barRef} className="h-full origin-left bg-[#39ff88] rtl:origin-right" style={{ transform: 'scaleX(0)' }} />
      </div>
      <Toaster darkMode={darkMode} />

      <div ref={navRef} className="contents">
        <Navbar darkMode={darkMode} toggleDarkMode={toggleDarkMode} onCartClick={handleCartClick} />
      </div>

      <main
        style={{ paddingTop: navOffset || undefined }}
        className="mx-auto max-w-[1680px] px-4 pb-28 sm:px-6 md:pb-16 lg:px-10"
        aria-busy={isLoading || isPending}
      >
        <div data-hero className={`grid gap-x-8 gap-y-4 pt-4 sm:pt-6 ${showSidebar ? 'lg:grid-cols-[17rem_minmax(0,1fr)]' : ''}`}>
          {showSidebar && (isLoading ? (
            <FilterSkeleton />
          ) : (
            <FilterSidebar
              label={t('filters')}
              title={t('filters')}
              icon={ART_FILTER_LG}
              bodyClassName="p-5"
            >
              <FilterPanel {...panelProps} />
            </FilterSidebar>
          ))}

          <section ref={listRef} className="min-w-0 scroll-mt-6" aria-label={heading}>
            <h1 className="sr-only">{heading}</h1>
            {isLoading && <ToolbarSkeleton />}

            {showTools && (
              <FilterToolbar
                count={num(filtered.length)}
                countLabel={(
                  <>
                    {t('resultsLabel')}{' '}
                    {nameLoading
                      ? <span aria-hidden="true" className="cg-sk inline-block h-5 w-32 align-middle" />
                      : <span className="font-bold">{heading}</span>}
                  </>
                )}
                hasFilters={hasFilters}
                onClearAll={clearFilters}
                clearAllLabel={t('clearAll')}
              >
                <div className="flex flex-wrap items-center gap-3 lg:flex-nowrap">
                  <SearchField
                    tall value={query} onChange={setQuery} placeholder={t('search')} ariaLabel={t('searchAria')}
                    clearLabel={t('clearSearch')} max={SEARCH_MAX}
                  />
                  <Dropdown
                    tall value={sortBy} onChange={setSortBy} options={sortOptions} label={t('sortBy')} icon={ICON_SORT}
                    className="min-w-0 flex-1 lg:w-64 lg:flex-none"
                  />
                  <Dropdown tall value={pageSize} onChange={setPageSize} options={PAGE_SIZE_OPTIONS} label={t('perPage')} className="w-36 flex-none" />
                </div>

                {!isDesktop && (
                  <ChipRail isRTL={isRTL} prevLabel={t('scrollPrev')} nextLabel={t('scrollNext')} depKey={chipKey}>
                    {showFilterButton && (
                      <Chip onClick={openDrawer} ariaHaspopup="dialog" icon={ICON_SLIDERS}>
                        {t('filters')}
                        {activeCount > 0 && <> <CountBadge count={activeCount} /></>}
                      </Chip>
                    )}
                    <Chip active={onSaleOnly} onClick={toggleOnSale} icon={ICON_PERCENT}>{t('dealsChip')}</Chip>
                    <Chip active={inStockOnly} onClick={toggleInStock}>{t('inStock')}</Chip>
                    <Chip active={savedOnly} onClick={toggleSavedOnly} icon={ICON_HEART}>{t('savedChip')}</Chip>
                    {chipCondList.map((c) => (
                      <Chip key={c} active={conditions.includes(c)} onClick={() => toggleCondition(c)}>{condLabel(c)}</Chip>
                    ))}
                    {priceRange && (
                      <Chip active onClick={clearPrice}><span dir="ltr" className="tabular-nums">{priceChipLabel}</span></Chip>
                    )}
                  </ChipRail>
                )}
              </FilterToolbar>
            )}

            <div aria-busy={isStale} className={`transition-opacity duration-200 motion-reduce:transition-none ${isPending || isStale ? 'opacity-60' : ''}`}>
              {isLoading ? (
                <GridSkeleton count={pageSize} label={t('loading')} />
              ) : isError && !hasProducts ? (
                <StateBox variant="error" label={t('loadErrorTitle')} hint={t('loadErrorText')} onRetry={refetch} fetching={isFetching} retryLabel={t('tryAgain')} />
              ) : !hasProducts ? (
                <EmptyCategory t={t} onRetry={refetch} fetching={isFetching} />
              ) : paged.length === 0 ? (
                <StateBox variant="search" label={t('noProducts')} hint={t('removeFilter')} onRetry={clearFilters} retryLabel={t('clearFilters')} />
              ) : (
                <>
                  <ul ref={gridRef} className={`${GRID} cg-grid`}>
                    {paged.map((p, i) => cell(p, i, false, true))}
                  </ul>
                  <Pager
                    page={safePage} totalPages={totalPages} onChange={changePage} pending={isPending}
                    navLabel={t('paginationLabel')} prevLabel={t('prevPage')} nextLabel={t('nextPage')}
                  />
                </>
              )}
            </div>
          </section>
        </div>

        {isLoading && <LowerSkeleton />}

        {!isLoading && (showOffers || showDeals || showBuyAgain) && (
          <div ref={lowerRef} className="cg-defer mt-16 space-y-16">
            {showOffers && (
              <section aria-label={t('offersTitle')}>
                <SectionHead art="store" title={t('offersTitle')} subtitle={t('offersSub')} />
                <ul className={OFFER_GRID}>
                  {categoryOffers.map((o) => (
                    <li key={o.id} data-reveal className="h-full min-w-0">
                      <OfferCard offer={o} language={language} num={num} t={t} />
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {showDeals && (
              <section aria-label={dealsTitle}>
                <SectionHead art="tag" title={dealsTitle} subtitle={t('dealsSub')} />
                <ul className={GRID}>
                  {deals.map((p, i) => cell(p, i, true, false))}
                </ul>
              </section>
            )}

            {showBuyAgain && (
              <section aria-label={t('buyAgainTitle')}>
                <SectionHead art="star" title={t('buyAgainTitle')} subtitle={t('buyAgainSub')} />
                <ul className={GRID_FIVE}>
                  {purchased.map((p, i) => cell(p, i, true, false))}
                </ul>
              </section>
            )}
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
        <Overlay darkMode={darkMode} language={language}>
          <FilterSheet
            onClose={closeDrawer}
            title={t('filters')}
            icon={ART_FILTER}
            closeLabel={t('closeFilters')}
            clearLabel={t('clearAll')}
            applyLabel={t('showItems', { count: num(filtered.length) })}
            hasFilters={hasFilters}
            onClear={clearFilters}
          >
            <FilterPanel {...panelProps} />
          </FilterSheet>
        </Overlay>
      )}

      <Suspense fallback={null}><Footer darkMode={darkMode} /></Suspense>
    </div>
  );
});

export { queryClient };

export default function CategoryProducts(props) {
  return (
    <QueryClientProvider client={queryClient}>
      <CategoryProductsContent darkMode={!!props.darkMode} toggleDarkMode={props.toggleDarkMode} />
    </QueryClientProvider>
  );
}