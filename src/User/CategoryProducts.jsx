import React, {
  useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef, useId, memo, Suspense, lazy, useDeferredValue,
} from 'react';
import { useParams, Link, useNavigate, useNavigationType } from 'react-router-dom';
import { useQuery, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  FiSearch, FiChevronLeft, FiChevronRight, FiChevronDown, FiX, FiSliders,
  FiArrowUp, FiRefreshCw, FiCheck, FiHeart, FiPlus, FiAlertCircle, FiClock, FiShoppingBag,
} from 'react-icons/fi';
import { RiStarFill } from 'react-icons/ri';
import { LazyMotion, domAnimation, m, AnimatePresence, MotionConfig } from 'framer-motion';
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
import Navbar from '../components/user/Navbar';
import { UI3D_CSS, Defs3D } from '../components/user/Ui3D';
import { EXTRAS_CSS, Toaster, toast } from '../components/user/UiExtras';
import {
  LISTING_CSS, CONDITIONS, readStorage, kindOfCategory, priceStep, clamp, clean, loadSwal,
  useBackToTop, useModalLock, useHScroll, PriceRangeSlider,
} from '../components/user/ListingKit';
import { IsoIllustration, isoCatKey } from '../components/user/IsoIllustrations';
import { useAppLanguage, languageDirection } from '../common/utils/useAppLanguage';
import { useResolvedImage, resolveImageSrc } from '../common/utils/productutils';
import { warmImages } from '../common/utils/imageCache';
import enTranslations from '../locales/en/translation.json';
import arTranslations from '../locales/ar/translation.json';
import frTranslations from '../locales/fr/translation.json';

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

const Footer = lazy(() => import('../components/user/Footer'));
const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: false, gcTime: 10 * 60 * 1000 } },
});

const DEALS_LIMIT = 8;
const BUY_AGAIN_LIMIT = 12;
const OFFERS_LIMIT = 12;
const CARD_IMG_W = 480;
const CARD_IMG_H = 480;
const SAVED_KEY = 'nb_saved_devices';
const PAGE_SIZE_KEY = 'nb_category_page_size';
const PAGE_SIZES = [12, 24, 36];
const DEFAULT_PAGE_SIZE = 12;
const SAVED_MAX = 500;
const PRODUCTS_MAX = 2000;
const ORDERS_MAX = 200;
const PRIORITY_CARDS = 4;
const LOW_STOCK = 5;
const TOP_RATING = 4.5;
const TOP_REVIEWS = 100;
const GALLERY_MAX = 9;
const DOTS_MAX = 6;
const IMAGES_STALE = 5 * 60 * 1000;
const SCROLL_OFFSET = 112;
const SEARCH_MAX = 80;
const ORDERS_ENDPOINT = '/api/orders/my';
const OFFERS_ENDPOINT = '/api/users/offers';
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const CTRL_RE = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff<>]/g;
const TOKEN_RE = /^[A-Za-z0-9._~+/=-]{8,4096}$/;
const UNSAFE_SCHEME = /^\s*(javascript|data|blob|vbscript|file):/i;
const EMPTY_LIST = [];

const sanitizeText = (v, max = 200) => String(v ?? '').normalize('NFKC').replace(CTRL_RE, '').replace(/\s+/g, ' ').slice(0, max);

const getToken = () => {
  const raw = readStorage('authToken');
  return typeof raw === 'string' && TOKEN_RE.test(raw) ? raw : '';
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

const toDirect = (raw) => {
  if (!raw || typeof raw !== 'string') return '';
  const path = /^(https?:)?\/\//i.test(raw) || raw.startsWith('/') || raw.startsWith('blob:') ? raw : `/${raw}`;
  try { return safeImgSrc(String(resolveImageSrc(path) || path)); } catch { return ''; }
};

const COVER_KEYS = [
  'imageUrl', 'imagePath', 'image', 'imageName', 'imageFileName', 'image_url', 'imageURL',
  'mainImage', 'primaryImage', 'coverImage', 'cover', 'thumbnail', 'thumbnailUrl', 'thumb', 'photo', 'picture', 'img',
];

const pickCover = (p) => {
  if (!p || typeof p !== 'object') return '';
  for (const k of COVER_KEYS) {
    const v = cleanImage(p[k]);
    if (v) return v;
  }
  return '';
};

const PG_CSS = `
@font-face{font-family:'Poppins Fallback';src:local('Arial'),local('Helvetica');size-adjust:112.6%;ascent-override:93.4%;descent-override:35.2%;line-gap-override:7.4%}
html.lenis,html.lenis body{height:auto}
.lenis.lenis-smooth{scroll-behavior:auto!important}
.lenis.lenis-smooth [data-lenis-prevent]{overscroll-behavior:contain}
.lenis.lenis-stopped{overflow:clip}
.pg-root{font-family:'Poppins','Poppins Fallback',ui-sans-serif,system-ui,-apple-system,'Segoe UI','Cairo',sans-serif}
.pg-root[lang=ar]{font-family:'Cairo','Poppins',ui-sans-serif,system-ui,sans-serif}
.pg-root[lang=ar] *{letter-spacing:0!important}
.pg-root button,.pg-root input,.pg-root select,.pg-root textarea{font-family:inherit}
.pg-root.cp-page{--dx:1;--bg:#ffffff;--card:#ffffff;--tx:#052e1e;--mu:rgba(5,46,30,.68);--ln:#e5e7eb;--soft:#f3f4f6;--acc:#059669;--btn:#39ff88;--btn2:#7dffb0;--btn-ink:#022c22;--sale:#dc2626;--pos:#15803d;--img:#f3f4f6;--bd:#000000;--sd:#000000;--ring:#059669;--sk1:#eceef1;--sk2:#f7f8f9;--ease:cubic-bezier(.22,.8,.2,1);--sh2:calc(var(--dx)*2px) 2px 0 0 var(--sd);--sh3:calc(var(--dx)*3px) 3px 0 0 var(--sd);--sh:calc(var(--dx)*4px) 4px 0 0 var(--sd);--sh6:calc(var(--dx)*6px) 6px 0 0 var(--sd);background:var(--bg);color:var(--tx);color-scheme:light;line-height:1.55;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
.pg-root.cp-page[dir=rtl]{--dx:-1}
.pg-root.cp-page.pg-dark{--bg:#121212;--card:#1c1c1e;--tx:#ffffff;--mu:rgba(255,255,255,.66);--ln:rgba(255,255,255,.12);--soft:#2a2a2e;--acc:#39ff88;--img:#232327;--bd:rgba(255,255,255,.16);--sd:#0b4a35;--ring:#39ff88;--sale:#fb7185;--pos:#4ade80;--sk1:#2a2a2e;--sk2:#343438;color-scheme:dark}
.pg-enter{animation:pgEnter .4s cubic-bezier(.16,1,.3,1) backwards}
@keyframes pgEnter{from{opacity:0;transform:translate3d(0,10px,0)}to{opacity:1;transform:none}}
.pg-pop{animation:pgPop .14s ease-out both;transform-origin:top}
@keyframes pgPop{from{opacity:0;transform:translate3d(0,-6px,0) scale(.98)}to{opacity:1;transform:none}}
.pg-fade{animation:pgFade .3s ease both}
@keyframes pgFade{from{opacity:0}to{opacity:1}}
.pg-skel{background:linear-gradient(100deg,var(--sk1) 30%,var(--sk2) 50%,var(--sk1) 70%);background-size:200% 100%;animation:pgShimmer 1.4s linear infinite}
@keyframes pgShimmer{from{background-position:100% 0}to{background-position:-100% 0}}
.pg-nosb{scrollbar-width:none}
.pg-nosb::-webkit-scrollbar{display:none}
.pg-sb{scrollbar-width:thin;scrollbar-color:var(--ln) transparent}
.pg-pcard{box-shadow:var(--sh);transition:transform .35s var(--ease),box-shadow .35s var(--ease)}
.pg-pcard img{transition:opacity .3s ease}
@media (hover:hover){.pg-pcard:hover{transform:translate3d(0,-3px,0);box-shadow:var(--sh6)}}
.pg-float{animation:pgFloat 3.6s ease-in-out infinite}
@keyframes pgFloat{0%,100%{transform:translate3d(0,0,0)}50%{transform:translate3d(0,-7px,0)}}
.pg-twinkle{animation:pgTwinkle 2.4s ease-in-out infinite}
@keyframes pgTwinkle{0%,100%{opacity:1}50%{opacity:.35}}
.pg-defer{content-visibility:auto;contain-intrinsic-size:auto 560px}
@media (prefers-reduced-motion:reduce){.pg-enter,.pg-pop,.pg-fade,.pg-skel,.pg-float,.pg-twinkle{animation:none}.pg-pcard,.pg-pcard img{transition:none}.pg-pcard:hover{transform:none}}
`;

const injectStyles = () => {
  if (typeof document === 'undefined' || document.getElementById('category-page-styles')) return;
  const tag = document.createElement('style');
  tag.id = 'category-page-styles';
  tag.textContent = `${UI3D_CSS}${EXTRAS_CSS}${LISTING_CSS}${PG_CSS}`;
  document.head.appendChild(tag);
};
injectStyles();

const CAIRO_URL = 'https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&display=swap';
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

const FOCUS = 'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ring)]';
const CARD = 'rounded-[18px] border-2 border-solid border-[color:var(--bd)] bg-[color:var(--card)] text-[color:var(--tx)]';
const PANEL = 'rounded-[20px] border-[3px] border-solid border-[color:var(--bd)] bg-[color:var(--card)] text-[color:var(--tx)] [box-shadow:var(--sh)]';
const BTN = `inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-[color:var(--bd)] bg-[color:var(--card)] px-4 py-2.5 text-sm font-bold text-[color:var(--tx)] [box-shadow:var(--sh3)] transition-[transform,box-shadow,background-color] duration-200 motion-reduce:transition-none [@media(hover:hover)]:hover:-translate-y-px [@media(hover:hover)]:hover:bg-[color:var(--btn)] [@media(hover:hover)]:hover:text-[color:var(--btn-ink)] active:translate-y-0.5 active:[box-shadow:none] disabled:cursor-not-allowed disabled:opacity-45 ${FOCUS}`;
const BTN_ON = '!bg-[color:var(--btn)] !text-[color:var(--btn-ink)]';
const FAB = `flex flex-none cursor-pointer items-center justify-center rounded-full border-2 border-[color:var(--bd)] bg-white/95 text-[#111111] [box-shadow:var(--sh2)] transition-[transform,background-color] duration-200 motion-reduce:transition-none [@media(hover:hover)]:hover:scale-110 active:scale-95 disabled:cursor-not-allowed disabled:opacity-45 ${FOCUS}`;
const CHIP = `inline-flex h-10 flex-none cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border-2 border-transparent bg-[color:var(--soft)] px-3.5 text-sm font-semibold text-[color:var(--tx)] transition-[background-color,border-color] duration-200 motion-reduce:transition-none [@media(hover:hover)]:hover:border-[color:var(--bd)] ${FOCUS}`;
const CHIP_ON = '!border-[color:var(--bd)] !bg-[color:var(--btn)] !text-[color:var(--btn-ink)]';
const FIELD = `rounded-xl border-2 border-solid border-[color:var(--bd)] bg-[color:var(--card)] text-[color:var(--tx)] [box-shadow:var(--sh2)] focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-[color:var(--ring)]`;
const WRAP = 'mx-auto max-w-[88rem] px-4 sm:px-6 lg:px-8';
const MUTED = 'text-[color:var(--mu)]';
const GRID_COLS = 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4';

const shouldRetry = (count, err) => count < 2 && ![400, 401, 403, 404].includes(err?.response?.status);

const prefersReduced = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const scrollBehavior = () => (prefersReduced() ? 'auto' : 'smooth');

let lenisInstance = null;

const scrollToEl = (el, offset = -SCROLL_OFFSET) => {
  if (!el) return;
  if (lenisInstance) {
    lenisInstance.scrollTo(el, { offset, duration: 1.1 });
    return;
  }
  el.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
};

const scrollToTopSmooth = () => {
  if (lenisInstance) {
    lenisInstance.scrollTo(0, { duration: 1.2 });
    return;
  }
  window.scrollTo({ top: 0, behavior: scrollBehavior() });
};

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
    lenis.on('scroll', ScrollTrigger.update);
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

const useStagger = (key) => {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || prefersReduced()) return undefined;
    const items = Array.from(el.children);
    if (!items.length) return undefined;
    const ctx = gsap.context(() => {
      gsap.set(items, { autoAlpha: 0, y: 28 });
      ScrollTrigger.batch(items, {
        start: 'top 94%',
        once: true,
        onEnter: (batch) => gsap.to(batch, {
          autoAlpha: 1,
          y: 0,
          duration: 0.6,
          stagger: 0.07,
          ease: 'power3.out',
          overwrite: true,
          clearProps: 'opacity,visibility,transform',
        }),
      });
    }, el);
    return () => ctx.revert();
  }, [key]);
  return ref;
};

const EXTRA = {
  en: {
    save: 'Save', saved: 'Saved', savedOnly: 'Saved only', inStockOnly: 'In stock only', inStock: 'In stock', moreFilters: 'More filters', sortDiscount: 'Biggest discount',
    originalPrice: 'Original price', discountedPrice: 'Price after discount', discountValue: 'Discount', off: 'OFF', topRated: 'Top rated',
    onlyLeft: 'Only {{count}} left in stock',
    buyAgainTitle: 'Buy it again', buyAgainSub: 'Items you have purchased before',
    loading: 'Loading',
    perPage: 'Per page', imageDot: 'Show image {{n}}',
    showItems: 'Show {{count}} items',
    dealsTitle: 'Deals in {{name}}', dealsGeneric: 'Deals and offers', dealsSub: 'Active shop offers and the biggest price drops',
    offersTitle: 'Shop offers', offersSub: 'Active offers from shops selling in this category',
    viewShop: 'View shop', offerEnds: 'Ends {{when}}', offerNoEnd: 'Limited time',
  },
  ar: {
    save: 'حفظ', saved: 'تم الحفظ', savedOnly: 'المحفوظة فقط', inStockOnly: 'المتوفر فقط', inStock: 'متوفر', moreFilters: 'فلاتر إضافية', sortDiscount: 'أكبر خصم',
    originalPrice: 'السعر الأصلي', discountedPrice: 'السعر بعد الخصم', discountValue: 'الخصم', off: 'خصم', topRated: 'الأعلى تقييمًا',
    onlyLeft: 'متبقي {{count}} فقط في المخزون',
    buyAgainTitle: 'اشترِ مرة أخرى', buyAgainSub: 'منتجات اشتريتها من قبل',
    loading: 'جارٍ التحميل',
    perPage: 'لكل صفحة', imageDot: 'عرض الصورة {{n}}',
    showItems: 'عرض {{count}} منتج',
    dealsTitle: 'عروض في {{name}}', dealsGeneric: 'العروض والتخفيضات', dealsSub: 'عروض المتاجر النشطة وأكبر التخفيضات',
    offersTitle: 'عروض المتاجر', offersSub: 'عروض نشطة من متاجر تبيع في هذا القسم',
    viewShop: 'عرض المتجر', offerEnds: 'ينتهي {{when}}', offerNoEnd: 'لفترة محدودة',
  },
  fr: {
    save: 'Enregistrer', saved: 'Enregistré', savedOnly: 'Enregistrés uniquement', inStockOnly: 'En stock uniquement', inStock: 'En stock', moreFilters: 'Plus de filtres', sortDiscount: 'Plus grande remise',
    originalPrice: "Prix d'origine", discountedPrice: 'Prix après remise', discountValue: 'Remise', off: 'de remise', topRated: 'Les mieux notés',
    onlyLeft: 'Plus que {{count}} en stock',
    buyAgainTitle: 'Racheter', buyAgainSub: 'Articles que vous avez déjà achetés',
    loading: 'Chargement',
    perPage: 'Par page', imageDot: "Afficher l'image {{n}}",
    showItems: 'Afficher {{count}} articles',
    dealsTitle: 'Bonnes affaires : {{name}}', dealsGeneric: 'Offres et promotions', dealsSub: 'Offres actives des boutiques et plus fortes baisses de prix',
    offersTitle: 'Offres des boutiques', offersSub: 'Offres actives de boutiques vendant dans cette catégorie',
    viewShop: 'Voir la boutique', offerEnds: 'Se termine {{when}}', offerNoEnd: 'Durée limitée',
  },
};

const NS = {
  en: { ...enTranslations.devices, ...enTranslations.categoryProducts, ...EXTRA.en },
  ar: { ...arTranslations.devices, ...arTranslations.categoryProducts, ...EXTRA.ar },
  fr: { ...frTranslations.devices, ...frTranslations.categoryProducts, ...EXTRA.fr },
};
const PLACEHOLDER_RE = /\{\{\s*([\w.]+)\s*\}\}|\{\s*([\w.]+)\s*\}/g;
const tr = (lang, key, vars) => {
  const raw = NS[lang]?.[key] ?? NS.en?.[key] ?? key;
  const s = typeof raw === 'string' ? raw : String(key);
  if (!vars || typeof vars !== 'object') return s;
  return s.replace(PLACEHOLDER_RE, (match, a, b) => {
    const name = a || b;
    return Object.prototype.hasOwnProperty.call(vars, name) && vars[name] != null ? String(vars[name]) : match;
  });
};

const LOCALES = { en: 'en-US', ar: 'ar-EG', fr: 'fr-FR' };
const NUM_CACHE = Object.create(null);
const getNumber = (language) => {
  const fmt = (NUM_CACHE[language] ||= new Intl.NumberFormat(LOCALES[language] || LOCALES.en, { minimumFractionDigits: 0, maximumFractionDigits: 2 }));
  return (n) => fmt.format(Number(n || 0));
};
const COMPACT_FORMAT = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const rtfCache = Object.create(null);
const getRtf = (language) => {
  const loc = LOCALES[language] || LOCALES.en;
  rtfCache[loc] ||= new Intl.RelativeTimeFormat(loc, { numeric: 'auto' });
  return rtfCache[loc];
};
const round2 = (n) => Math.round(n * 100) / 100;

const computeFinal = (price, type, value) => {
  if (!(price > 0) || !(value > 0) || !type) return price;
  if (type === 'PERCENTAGE') return value < 100 ? round2(price - (price * value) / 100) : price;
  return value < price ? round2(price - value) : price;
};

const galleryOf = (p) => {
  const extra = [p.images, p.imageUrls, p.gallery].find(Array.isArray) || EMPTY_LIST;
  const out = [];
  const seen = new Set();
  const push = (raw) => {
    const src = cleanImage(raw);
    if (src && !seen.has(src) && out.length < GALLERY_MAX) {
      seen.add(src);
      out.push(src);
    }
  };
  push(pickCover(p));
  for (let i = 0; i < extra.length && out.length < GALLERY_MAX; i += 1) push(extra[i]);
  return out;
};

const imagesKey = (id) => ['productImages', String(id)];
const fetchProductImages = async (id, signal) => {
  try {
    const { data } = await api.get(`/api/products/${encodeURIComponent(id)}`, { signal });
    return galleryOf(data || {});
  } catch {
    return EMPTY_LIST;
  }
};

const normalizeProduct = (p) => {
  const price = Math.max(0, Number(p.price) || 0);
  const legacy = clamp(Number(p.discount) || 0, 0, 100);
  const apiFinal = Number(p.finalPrice);
  const discountValue = Number(p.discountValue) || 0;
  const apiType = p.discountType || null;
  let finalPrice = price;
  if (apiFinal > 0 && apiFinal < price) finalPrice = apiFinal;
  else if (discountValue > 0 && apiType) finalPrice = computeFinal(price, apiType, discountValue);
  else if (legacy) finalPrice = round2(price * (1 - legacy / 100));
  const saving = round2(Math.max(0, price - finalPrice));
  const discount = price > 0 ? (saving / price) * 100 : 0;
  const images = galleryOf(p);
  const stockNum = p.stock == null || p.stock === '' ? NaN : Number(p.stock);
  return {
    ...p,
    name: sanitizeText(p.name, 200),
    stock: Number.isFinite(stockNum) ? Math.max(0, stockNum) : undefined,
    price,
    finalPrice,
    saving,
    discount,
    discountType: saving > 0 ? (apiType || 'PERCENTAGE') : null,
    discountValue: saving > 0 && discountValue > 0 ? discountValue : 0,
    images,
    _img: images[0] || '',
    _desc: clean(p.description, 140),
    _pct: saving > 0 ? Math.max(1, Math.round(discount)) : 0,
    _rating: clamp(Number(p.rating ?? p.averageRating) || 0, 0, 5),
    _reviews: Math.max(0, Number(p.reviewCount ?? p.reviewsCount ?? p.ratingCount) || 0),
    _name: String(p.name || '').toLowerCase(),
    _ts: Date.parse(p.createdAt) || 0,
  };
};

const normType = (type) => {
  const s = String(type ?? '').toUpperCase();
  if (s === 'PERCENTAGE' || s === 'PERCENT') return 'PERCENTAGE';
  if (s === 'FIXED_AMOUNT' || s === 'FIXED_VALUE' || s === 'FIXED') return 'FIXED_AMOUNT';
  return '';
};

const normalizeOffer = (o) => {
  const type = normType(o.discountType);
  const raw = Math.max(0, Number(o.discountValue) || 0);
  const end = Date.parse(o.endDate);
  return {
    id: String(o.id),
    name: clean(String(o.name ?? ''), 120),
    description: o.description ? clean(String(o.description), 200) : '',
    discountType: type,
    discountValue: type === 'PERCENTAGE' ? Math.min(raw, 100) : raw,
    endTs: Number.isFinite(end) ? end : null,
    status: o.status === 'ACTIVE' ? 'ACTIVE' : 'INACTIVE',
    shopId: o.shopId != null ? String(o.shopId) : '',
    shopName: o.shopName ? clean(String(o.shopName), 80) : '',
  };
};

const nameOf = (v, lang, depth = 0) => {
  if (!v || depth > 3) return '';
  if (typeof v === 'string' || typeof v === 'number') return sanitizeText(v, 120);
  if (typeof v === 'object') return nameOf(v[lang] ?? v.name ?? v.en ?? v.categoryName ?? v.title, lang, depth + 1);
  return '';
};

const extractPurchasedIds = (data) => {
  const orders = data?.content ?? data?.data ?? data ?? [];
  if (!Array.isArray(orders)) return [];
  const seen = new Set();
  const out = [];
  for (const o of orders.slice(0, ORDERS_MAX)) {
    const items = o?.items ?? o?.orderItems ?? o?.products ?? [];
    if (!Array.isArray(items)) continue;
    for (const it of items) {
      const id = it?.productId ?? it?.product?.id ?? it?.id;
      if (id == null) continue;
      const key = String(id);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(key);
    }
  }
  return out;
};

const SORT_KEYS = [
  ['relevance', 'sortRelevance'],
  ['priceLowToHigh', 'sortPriceLow'],
  ['priceHighToLow', 'sortPriceHigh'],
  ['newest', 'sortNewest'],
  ['discount', 'sortDiscount'],
];
const PAGE_SIZE_OPTIONS = PAGE_SIZES.map((n) => ({ value: n, label: String(n) }));

const readSaved = () => {
  try {
    const v = JSON.parse(localStorage.getItem(SAVED_KEY) || '[]');
    if (!Array.isArray(v)) return [];
    return v.filter((x) => typeof x === 'string' || typeof x === 'number').slice(0, SAVED_MAX);
  } catch {
    return [];
  }
};

const readPageSize = () => {
  try {
    const n = Number(localStorage.getItem(PAGE_SIZE_KEY));
    return PAGE_SIZES.includes(n) ? n : DEFAULT_PAGE_SIZE;
  } catch {
    return DEFAULT_PAGE_SIZE;
  }
};

const useSavedProducts = () => {
  const [ids, setIds] = useState(readSaved);
  const toggle = useCallback((id) => {
    setIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id].slice(-SAVED_MAX);
      try { localStorage.setItem(SAVED_KEY, JSON.stringify(next)); } catch { }
      return next;
    });
  }, []);
  const set = useMemo(() => new Set(ids), [ids]);
  return [set, toggle];
};

const useScrollTopOnEnter = (key) => {
  const navType = useNavigationType();
  useLayoutEffect(() => {
    if (navType === 'POP') return;
    if (lenisInstance) lenisInstance.scrollTo(0, { immediate: true, force: true });
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [navType, key]);
};

const EASE = [0.16, 1, 0.3, 1];
const BACKDROP_MOTION = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.16, ease: 'easeOut' } },
  exit: { opacity: 0, transition: { duration: 0.12, ease: 'easeIn' } },
};
const drawerMotion = (rtl) => {
  const off = rtl ? '100%' : '-100%';
  return {
    initial: { x: off },
    animate: { x: 0, transition: { duration: 0.24, ease: EASE } },
    exit: { x: off, transition: { duration: 0.16, ease: 'easeIn' } },
  };
};
const GPU = { willChange: 'transform, opacity' };

const useIsMobile = (query = '(max-width: 1023.98px)') => {
  const [matches, setMatches] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setMatches(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return matches;
};

const Skel = ({ className = '' }) => <div aria-hidden="true" className={`pg-skel rounded-xl ${className}`} />;

const CardSkeleton = memo(() => (
  <div aria-hidden="true" className={`flex h-full flex-col p-2.5 [box-shadow:var(--sh)] ${CARD}`}>
    <Skel className="aspect-square w-full !rounded-[14px]" />
    <div className="flex min-w-0 flex-1 flex-col gap-2.5 px-1.5 pb-1.5 pt-3">
      <Skel className="h-3.5 w-4/5 !rounded" />
      <Skel className="h-3 w-full !rounded" />
      <Skel className="h-3 w-2/3 !rounded" />
      <Skel className="h-5 w-16 !rounded-full" />
      <Skel className="mt-2 h-6 w-1/2 !rounded" />
    </div>
  </div>
));

const GridSkeleton = memo(({ count, label }) => (
  <div className={`grid gap-4 sm:gap-5 ${GRID_COLS}`} role="status" aria-label={label} aria-busy="true">
    {Array.from({ length: count }, (_, i) => <CardSkeleton key={i} />)}
  </div>
));

const FilterSkeleton = memo(() => (
  <div aria-hidden="true" className="w-full space-y-7">
    {[0, 1, 2].map((i) => (
      <div key={i} className="space-y-3">
        <Skel className="h-5 w-28 !rounded" />
        <Skel className="h-4 w-full !rounded" />
        <Skel className="h-4 w-4/5 !rounded" />
      </div>
    ))}
  </div>
));

const ToolbarSkeleton = memo(() => (
  <div aria-hidden="true" className="mb-6 space-y-3">
    <div className="flex flex-wrap items-center gap-3">
      <Skel className="h-11 w-56 max-w-full" />
      <Skel className="h-11 w-40 max-w-full" />
    </div>
    <div className="flex gap-2.5 overflow-hidden">
      {[0, 1, 2, 3, 4, 5].map((i) => <Skel key={i} className="h-10 w-24 flex-none" />)}
    </div>
  </div>
));

const OfferSkeleton = memo(() => (
  <div aria-hidden="true" className={`w-[17rem] flex-shrink-0 space-y-3 p-4 sm:w-[19rem] [box-shadow:var(--sh)] ${CARD}`}>
    <Skel className="h-10 w-24" />
    <Skel className="h-4 w-4/5 !rounded" />
    <Skel className="h-3 w-full !rounded" />
    <Skel className="h-3 w-2/3 !rounded" />
  </div>
));

const SliderSkeleton = memo(() => (
  <div aria-hidden="true">
    <div className="mb-6 flex items-center justify-between gap-3">
      <Skel className="h-7 w-56 !rounded" />
      <div className="flex gap-2"><Skel className="h-10 w-10" /><Skel className="h-10 w-10" /></div>
    </div>
    <div className="flex gap-4 overflow-hidden pb-4">
      {[0, 1, 2, 3].map((i) => <div key={i} className="w-[210px] flex-shrink-0 sm:w-[250px]"><CardSkeleton /></div>)}
    </div>
  </div>
));

const DealsSkeleton = memo(() => (
  <div aria-hidden="true" className="space-y-10">
    <div>
      <Skel className="mb-6 h-7 w-48 !rounded" />
      <div className="flex gap-4 overflow-hidden pb-4">{[0, 1, 2].map((i) => <OfferSkeleton key={i} />)}</div>
    </div>
    <SliderSkeleton />
  </div>
));

const Deferred = ({ children, fallback = null, minHeight = 420, margin = '480px' }) => {
  const ref = useRef(null);
  const [shown, setShown] = useState(() => typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    if (shown) return undefined;
    const el = ref.current;
    if (!el) return undefined;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { setShown(true); io.disconnect(); }
    }, { rootMargin: margin });
    io.observe(el);
    return () => io.disconnect();
  }, [shown, margin]);
  return <div ref={ref} style={shown ? undefined : { minHeight }}>{shown ? <div className="pg-fade">{children}</div> : fallback}</div>;
};

const SectionTitle = memo(({ title, subtitle, children }) => (
  <div className="mb-5 flex items-end justify-between gap-4">
    <div className="min-w-0">
      <h2 className="min-w-0 text-xl font-bold leading-tight tracking-tight [text-wrap:balance] rtl:leading-[1.4] rtl:tracking-normal sm:text-2xl">{title}</h2>
      {subtitle && <p className={`mt-1.5 text-sm ${MUTED}`}>{subtitle}</p>}
    </div>
    {children && <div className="flex-shrink-0">{children}</div>}
  </div>
));

const NbDropdown = memo(({ value, onChange, options, ariaLabel, prefix, className = '', align = 'start' }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [active, setActive] = useState(0);
  const rootRef = useRef(null);
  const btnRef = useRef(null);
  const listRef = useRef(null);
  const uid = useId();
  const selectedIdx = Math.max(0, options.findIndex((o) => o.value === value));
  const current = options[selectedIdx];

  useEffect(() => {
    if (!isOpen) return undefined;
    const onDown = (e) => { if (!rootRef.current?.contains(e.target)) setIsOpen(false); };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [isOpen]);
  useEffect(() => { if (isOpen) setActive(selectedIdx); }, [isOpen, selectedIdx]);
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
    <div ref={rootRef} className={`relative ${isOpen ? 'z-[90]' : 'z-10'} ${className}`}>
      <button
        ref={btnRef} type="button" aria-label={ariaLabel} aria-haspopup="listbox" aria-expanded={isOpen} aria-controls={`${uid}-list`}
        aria-activedescendant={isOpen ? `${uid}-o${active}` : undefined}
        onClick={() => setIsOpen((o) => !o)} onKeyDown={onKeyDown}
        className={`flex h-11 w-full cursor-pointer items-center justify-between gap-2 px-3.5 text-start text-sm font-semibold outline-none ${FIELD} ${FOCUS}`}
      >
        <span className="flex min-w-0 items-center gap-1.5">
          {prefix && <span className={`hidden flex-none sm:inline ${MUTED}`}>{prefix}:</span>}
          <span className="truncate">{current?.label}</span>
        </span>
        <FiChevronDown aria-hidden="true" className={`h-4 w-4 flex-shrink-0 transition-transform duration-200 motion-reduce:transition-none ${isOpen ? 'rotate-180' : ''}`} />
      </button>
      {isOpen && (
        <ul ref={listRef} id={`${uid}-list`} role="listbox" aria-label={ariaLabel} tabIndex={-1} data-lenis-prevent
          className={`pg-pop pg-sb absolute top-full z-[100] mt-3 max-h-64 min-w-full overflow-y-auto overscroll-contain p-1 ${PANEL} ${align === 'end' ? 'end-0' : 'start-0'}`}>
          {options.map((o, i) => {
            const selected = o.value === value;
            return (
              <li key={o.value} id={`${uid}-o${i}`} role="option" aria-selected={selected}
                onPointerEnter={() => setActive(i)} onClick={() => choose(i)}
                className={`flex min-h-10 cursor-pointer items-center justify-between gap-2 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-semibold ${selected ? 'bg-[color:var(--btn)] font-bold text-[color:var(--btn-ink)]' : i === active ? 'bg-[color:var(--soft)]' : ''}`}>
                <span className="truncate">{o.label}</span>
                {selected && <FiCheck aria-hidden="true" className="h-4 w-4 flex-shrink-0" strokeWidth={3} />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
});

const OptionRow = memo(({ label, count, selected, onClick }) => (
  <button type="button" role="checkbox" aria-checked={selected} onClick={onClick}
    className={`flex min-h-10 w-full cursor-pointer items-center gap-3 rounded-lg py-1.5 text-start text-sm font-medium ${FOCUS}`}>
    <span className={`flex h-5 w-5 flex-none items-center justify-center rounded-md border-2 border-[color:var(--bd)] text-[color:var(--btn-ink)] transition-colors duration-200 motion-reduce:transition-none ${selected ? 'bg-[color:var(--btn)]' : 'bg-[color:var(--card)]'}`}>
      {selected && <FiCheck aria-hidden="true" className="h-3 w-3" strokeWidth={3} />}
    </span>
    <span className="min-w-0 flex-1 truncate">{label}</span>
    {count !== undefined && <span className={`text-xs tabular-nums ${MUTED}`} dir="ltr">{count}</span>}
  </button>
));

const FilterBlock = memo(({ title, isOpen, onToggle, children }) => (
  <section className="mb-2">
    <button type="button" onClick={onToggle} aria-expanded={isOpen} className={`flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-lg py-3 text-start ${FOCUS}`}>
      <span className="min-w-0 flex-1 truncate text-base font-bold">{title}</span>
      <FiChevronDown aria-hidden="true" className={`h-5 w-5 flex-shrink-0 transition-transform duration-200 motion-reduce:transition-none ${isOpen ? 'rotate-180' : ''}`} />
    </button>
    {isOpen && <div className="pg-fade min-w-0 pb-3">{children}</div>}
  </section>
));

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

const PAGE_BTN = `${BTN} !min-h-10 !min-w-[2.5rem] !px-2 tabular-nums`;

const Pagination = memo(({ page, total, onChange, t }) => {
  const items = useMemo(() => pageWindow(page, total), [page, total]);
  if (total <= 1) return null;
  return (
    <nav aria-label={t('paginationLabel')} className="flex flex-wrap items-center justify-center gap-2.5">
      <button type="button" className={PAGE_BTN} disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label={t('prevPage')}><FiChevronLeft aria-hidden="true" className="h-4 w-4 rtl:rotate-180" /></button>
      {items.map((x) => (typeof x === 'number' ? (
        <button key={x} type="button" onClick={() => onChange(x)} aria-label={`${x}`} aria-current={x === page ? 'page' : undefined}
          className={`${PAGE_BTN} ${x === page ? BTN_ON : ''}`}>{x}</button>
      ) : <span key={x} aria-hidden="true" className="px-1 font-bold">…</span>))}
      <button type="button" className={PAGE_BTN} disabled={page >= total} onClick={() => onChange(page + 1)} aria-label={t('nextPage')}><FiChevronRight aria-hidden="true" className="h-4 w-4 rtl:rotate-180" /></button>
    </nav>
  );
});

const Crumbs = memo(({ name, nameLoading, t }) => (
  <nav aria-label="Breadcrumb" className={`flex flex-wrap items-center gap-2 text-sm font-medium ${MUTED}`}>
    <Link to="/" className={`rounded-md transition-colors duration-200 hover:text-[color:var(--acc)] ${FOCUS}`}>{t('home')}</Link>
    <FiChevronRight aria-hidden="true" className="h-3.5 w-3.5 flex-shrink-0 rtl:rotate-180" />
    {nameLoading
      ? <Skel className="h-4 w-24 !rounded" />
      : <span aria-current="page" className="max-w-[14rem] truncate font-semibold text-[color:var(--tx)]">{name}</span>}
  </nav>
));

const Price = memo(({ product, num, currency, t }) => {
  const d = product.saving > 0;
  return (
    <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5" dir="ltr">
      <span className="sr-only">{d ? `${t('discountedPrice')}: ` : ''}</span>
      <span className="text-xs font-semibold">{currency}</span>
      <span className="text-xl font-bold leading-tight tabular-nums tracking-tight">{num(product.finalPrice)}</span>
      {d && (
        <>
          <span className={`text-[11px] font-medium tabular-nums line-through ${MUTED}`}>
            <span className="sr-only">{t('originalPrice')}: </span>{num(product.price)}
          </span>
          <span className="text-xs font-bold tabular-nums text-[color:var(--pos)]">{product._pct}% {t('off')}</span>
        </>
      )}
    </div>
  );
});

const DeviceImage = memo(({ raw, alt, catKey, darkMode, priority }) => {
  const { src: hookSrc, failed, onError: hookError } = useResolvedImage(raw);
  const direct = useMemo(() => toDirect(raw), [raw]);
  const usingDirect = !hookSrc;
  const src = useMemo(() => safeImgSrc(hookSrc || '') || direct, [hookSrc, direct]);
  const [directBad, setDirectBad] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const imgRef = useRef(null);

  useEffect(() => { setDirectBad(false); }, [raw]);
  useEffect(() => { setLoaded(false); }, [src]);
  useEffect(() => {
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) setLoaded(true);
  }, [src]);

  const handleLoad = useCallback(() => setLoaded(true), []);
  const handleError = useCallback((e) => {
    if (usingDirect) setDirectBad(true);
    else hookError?.(e);
  }, [usingDirect, hookError]);

  const showArt = !src || (usingDirect ? directBad : failed);
  if (showArt) {
    return (
      <div role="img" aria-label={alt} className="pg-fade absolute inset-0 flex items-center justify-center overflow-hidden [contain:layout_paint]">
        <IsoIllustration type={catKey} tone="emerald" darkMode={darkMode} onGreen={false} hoverOnly className="aspect-square h-[78%]" />
      </div>
    );
  }
  return (
    <>
      {!loaded && <Skel className="absolute inset-0 !rounded-none" />}
      <img
        key={src} ref={imgRef} src={src} alt={alt} width={CARD_IMG_W} height={CARD_IMG_H}
        loading={priority ? 'eager' : 'lazy'} decoding="async" fetchPriority={priority ? 'high' : 'low'} referrerPolicy="no-referrer" draggable={false}
        onLoad={handleLoad} onError={handleError}
        className={`absolute inset-0 block h-full w-full object-contain p-4 ${loaded ? 'opacity-100' : 'opacity-0'}`}
      />
    </>
  );
});

const CardDots = memo(({ count, active, onSelect, t }) => {
  const total = Math.min(count, DOTS_MAX);
  return (
    <div className="absolute bottom-2.5 start-2.5 z-10 flex items-center rounded-full bg-black/40 px-1" role="group" aria-label={t('imageDot', { n: active + 1 })}>
      {Array.from({ length: total }, (_, i) => (
        <button
          key={i} type="button" aria-label={t('imageDot', { n: i + 1 })} aria-current={i === active ? 'true' : undefined}
          onPointerEnter={(e) => { if (e.pointerType === 'mouse') onSelect(i); }}
          onClick={(e) => { e.stopPropagation(); onSelect(i); }}
          onKeyDown={(e) => e.stopPropagation()}
          className={`flex h-6 cursor-pointer items-center px-[3px] ${FOCUS}`}
        >
          <span className={`block h-2 rounded-full border border-black transition-[width,background-color] duration-200 motion-reduce:transition-none ${i === active ? 'w-5 bg-[#39ff88]' : 'w-2 bg-white/90'}`} />
        </button>
      ))}
    </div>
  );
});

const ProductCard = memo(({ product, darkMode, isSaved = false, priority = false, onSave, onAddToCart, onOpen, t, num, currency, catKey }) => {
  const [btn, setBtn] = useState('idle');
  const [active, setActive] = useState(0);
  const [warm, setWarm] = useState(false);
  const timer = useRef();
  const mounted = useRef(true);
  const out = product.stock === 0;
  const low = product.stock > 0 && product.stock <= LOW_STOCK;
  const top = product._rating >= TOP_RATING && product._reviews >= TOP_REVIEWS;

  const { data: fetched } = useQuery({
    queryKey: imagesKey(product.id),
    queryFn: ({ signal }) => fetchProductImages(product.id, signal),
    enabled: warm && product.images.length < 2,
    staleTime: IMAGES_STALE,
  });
  const gallery = fetched && fetched.length > product.images.length ? fetched : product.images;
  const idx = Math.min(active, Math.max(0, gallery.length - 1));
  const raw = gallery[idx] || product._img;

  useEffect(() => { mounted.current = true; return () => { mounted.current = false; clearTimeout(timer.current); }; }, []);
  useEffect(() => {
    if (!warm || gallery.length < 2) return undefined;
    const urls = [];
    for (let i = 1; i < gallery.length; i += 1) {
      const u = toDirect(gallery[i]);
      if (u) urls.push(u);
    }
    return warmImages(urls);
  }, [warm, gallery]);

  const open = useCallback(() => onOpen(product.id), [onOpen, product.id]);
  const save = useCallback((e) => { e.stopPropagation(); onSave(product.id); }, [onSave, product.id]);
  const handleKey = useCallback((e) => { if (e.key === 'Enter' && e.target === e.currentTarget) open(); }, [open]);
  const warmUp = useCallback(() => setWarm(true), []);
  const handleCart = useCallback(async (e) => {
    e.stopPropagation();
    if (out || btn === 'adding') return;
    setBtn('adding');
    const ok = await onAddToCart(product);
    if (!mounted.current) return;
    setBtn(ok ? 'added' : 'idle');
    if (ok) timer.current = setTimeout(() => mounted.current && setBtn('idle'), 1600);
  }, [out, btn, onAddToCart, product]);

  return (
    <article
      onClick={open} onKeyDown={handleKey} onPointerEnter={warmUp} onFocus={warmUp} tabIndex={0} aria-label={product.name}
      className={`pg-pcard group relative flex h-full cursor-pointer flex-col p-2.5 ${CARD} ${FOCUS}`}
    >
      <div className="relative aspect-square w-full overflow-hidden rounded-[14px] border-2 border-dotted border-[color:var(--bd)] bg-[color:var(--img)] [contain:layout_paint]">
        <DeviceImage raw={raw} alt={product.name} catKey={catKey} darkMode={darkMode} priority={priority} />
        {top && (
          <span className="absolute start-0 top-0 z-10 rounded-ee-xl bg-[color:var(--btn)] px-2.5 py-1 text-[11px] font-bold leading-none text-[color:var(--btn-ink)]">{t('topRated')}</span>
        )}
        <button
          type="button" onClick={save} aria-pressed={isSaved} aria-label={isSaved ? t('saved') : t('save')} title={isSaved ? t('saved') : t('save')}
          className={`${FAB} absolute end-2 top-2 z-10 h-9 w-9`}
        >
          <FiHeart aria-hidden="true" className={`h-4 w-4 ${isSaved ? 'text-rose-500' : ''}`} fill={isSaved ? 'currentColor' : 'none'} />
        </button>
        <button
          type="button" onClick={handleCart} disabled={out || btn === 'adding'} aria-busy={btn === 'adding'} aria-label={t('addToCart')} title={t('addToCart')}
          className={`${FAB} absolute bottom-2 end-2 z-10 h-10 w-10 ${btn === 'added' ? '!bg-[color:var(--btn)]' : ''}`}
        >
          {btn === 'adding' ? <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" />
            : btn === 'added' ? <FiCheck aria-hidden="true" className="h-5 w-5" strokeWidth={3} />
              : <FiPlus aria-hidden="true" className="h-5 w-5" />}
        </button>
        {gallery.length > 1 && <CardDots count={gallery.length} active={idx} onSelect={setActive} t={t} />}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-2 px-1.5 pb-1.5 pt-3">
        <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-semibold leading-snug">{product.name}</h3>
        {product._desc && <p className={`line-clamp-2 text-xs leading-relaxed ${MUTED}`}>{product._desc}</p>}

        {product._rating > 0 && (
          <p className="inline-flex w-fit items-center gap-1 rounded-full border-2 border-dotted border-[color:var(--bd)] px-2 py-0.5 text-xs font-semibold" dir="ltr">
            <RiStarFill aria-hidden="true" className="h-3 w-3 text-[color:var(--pos)]" />
            <span className="tabular-nums">{product._rating.toFixed(1)}</span>
            {product._reviews > 0 && <span className={`font-medium tabular-nums ${MUTED}`}>({COMPACT_FORMAT.format(product._reviews)})</span>}
          </p>
        )}

        <div className="mt-auto pt-1">
          <Price product={product} num={num} currency={currency} t={t} />
        </div>

        {out ? (
          <p className="flex items-center gap-1.5 text-xs font-semibold text-[color:var(--sale)]">
            <FiAlertCircle aria-hidden="true" className="h-3.5 w-3.5 flex-shrink-0" />{t('outOfStock')}
          </p>
        ) : low ? (
          <p className="flex items-center gap-1.5 text-xs font-medium">
            <span aria-hidden="true" className="h-2.5 w-2.5 flex-shrink-0 rounded-full bg-orange-500" />{t('onlyLeft', { count: num(product.stock) })}
          </p>
        ) : null}
      </div>
    </article>
  );
});

const Rail = memo(({ title, subtitle, itemCount, isRTL, t, children }) => {
  const { ref, edge, scroll } = useHScroll(itemCount, isRTL);
  const BackIcon = isRTL ? FiChevronRight : FiChevronLeft;
  const ForwardIcon = isRTL ? FiChevronLeft : FiChevronRight;
  return (
    <div>
      <SectionTitle title={title} subtitle={subtitle}>
        <div className="flex gap-2">
          <button type="button" className={`${BTN} !min-h-10 !w-10 !px-0`} onClick={() => scroll('back')} disabled={!edge.l} aria-label={t('scrollBack')}><BackIcon aria-hidden="true" className="h-5 w-5" /></button>
          <button type="button" className={`${BTN} !min-h-10 !w-10 !px-0`} onClick={() => scroll('forward')} disabled={!edge.r} aria-label={t('scrollForward')}><ForwardIcon aria-hidden="true" className="h-5 w-5" /></button>
        </div>
      </SectionTitle>
      <div ref={ref} data-lenis-prevent-wheel className="pg-nosb -mx-2 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-2 pb-6 pt-2 motion-reduce:scroll-auto">
        {children}
      </div>
    </div>
  );
});

const ProductSlider = memo(({ title, subtitle, products, darkMode, isRTL, saved, onSave, onAddToCart, onOpen, t, num, currency, catKey }) => {
  if (!products.length) return null;
  return (
    <Rail title={title} subtitle={subtitle} itemCount={products.length} isRTL={isRTL} t={t}>
      {products.map((p) => (
        <div key={p.id} className="w-[210px] flex-shrink-0 snap-start sm:w-[250px]">
          <ProductCard product={p} darkMode={darkMode} isSaved={saved.has(p.id)} onSave={onSave} onAddToCart={onAddToCart} onOpen={onOpen} t={t} num={num} currency={currency} catKey={catKey} />
        </div>
      ))}
    </Rail>
  );
});

const OfferCard = memo(({ offer, language, currency, num, t }) => {
  const days = offer.endTs == null ? null : Math.ceil((offer.endTs - Date.now()) / 86400000);
  const isPct = offer.discountType === 'PERCENTAGE';
  const when = days == null ? '' : getRtf(language).format(days, 'day');
  const urgent = days != null && days <= 3;
  return (
    <article className={`flex h-full flex-col gap-3 p-4 [box-shadow:var(--sh)] ${CARD}`}>
      <div className="flex items-start justify-between gap-3">
        <p dir="ltr" className="flex items-baseline gap-1 rounded-xl border-2 border-dotted border-black bg-[#39ff88] px-3 py-1.5 text-emerald-950">
          {!isPct && <span className="text-xs font-bold">{currency}</span>}
          <span className="text-3xl font-bold leading-none tabular-nums">{isPct ? `${offer.discountValue}%` : num(offer.discountValue)}</span>
          <span className="text-[11px] font-bold uppercase">{t('off')}</span>
        </p>
        <p className={`flex items-center gap-1 pt-1 text-xs font-bold ${urgent ? 'text-[color:var(--sale)]' : MUTED}`}>
          <FiClock aria-hidden="true" className="h-3.5 w-3.5 flex-shrink-0" />
          <span>{days == null ? t('offerNoEnd') : t('offerEnds', { when })}</span>
        </p>
      </div>
      <h3 className="line-clamp-2 text-sm font-bold leading-snug">{offer.name}</h3>
      {offer.description && <p className={`line-clamp-2 text-xs leading-relaxed ${MUTED}`}>{offer.description}</p>}
      {offer.shopId && ID_RE.test(offer.shopId) && (
        <Link
          to={`/shops/${encodeURIComponent(offer.shopId)}`}
          className={`mt-auto inline-flex min-h-10 items-center justify-between gap-2 rounded-xl border-2 border-dotted border-[color:var(--bd)] px-3 text-xs font-bold transition-colors duration-200 hover:bg-[color:var(--btn)] hover:text-[color:var(--btn-ink)] ${FOCUS}`}
        >
          <span className="flex min-w-0 items-center gap-2"><FiShoppingBag aria-hidden="true" className="h-4 w-4 flex-shrink-0" /><span className="truncate">{offer.shopName || t('viewShop')}</span></span>
          <FiChevronRight aria-hidden="true" className="h-4 w-4 flex-shrink-0 rtl:rotate-180" />
        </Link>
      )}
    </article>
  );
});

const OffersRail = memo(({ offers, language, currency, num, isRTL, t }) => {
  const ref = useStagger(offers.length);
  const { ref: scrollRef, edge, scroll } = useHScroll(offers.length, isRTL);
  const BackIcon = isRTL ? FiChevronRight : FiChevronLeft;
  const ForwardIcon = isRTL ? FiChevronLeft : FiChevronRight;
  const setRefs = useCallback((el) => { ref.current = el; scrollRef.current = el; }, [ref, scrollRef]);
  return (
    <div>
      <SectionTitle title={t('offersTitle')} subtitle={t('offersSub')}>
        <div className="flex gap-2">
          <button type="button" className={`${BTN} !min-h-10 !w-10 !px-0`} onClick={() => scroll('back')} disabled={!edge.l} aria-label={t('scrollBack')}><BackIcon aria-hidden="true" className="h-5 w-5" /></button>
          <button type="button" className={`${BTN} !min-h-10 !w-10 !px-0`} onClick={() => scroll('forward')} disabled={!edge.r} aria-label={t('scrollForward')}><ForwardIcon aria-hidden="true" className="h-5 w-5" /></button>
        </div>
      </SectionTitle>
      <div ref={setRefs} data-lenis-prevent-wheel className="pg-nosb -mx-2 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-2 pb-6 pt-2 motion-reduce:scroll-auto">
        {offers.map((o) => (
          <div key={o.id} className="w-[17rem] flex-shrink-0 snap-start sm:w-[19rem]">
            <OfferCard offer={o} language={language} currency={currency} num={num} t={t} />
          </div>
        ))}
      </div>
    </div>
  );
});

const Sparkle = ({ x, y, s = 1, delay = 0, fill = 'var(--btn)' }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path
      className="pg-twinkle" style={{ animationDelay: `${delay}s` }}
      d="M0 -9 C1 -3 3 -1 9 0 C3 1 1 3 0 9 C-1 3 -3 1 -9 0 C-3 -1 -1 -3 0 -9 Z"
      fill={fill} stroke="var(--bd)" strokeWidth="1.6" strokeLinejoin="round"
    />
  </g>
);

const StateArt = memo(({ variant }) => (
  <svg viewBox="0 0 240 200" aria-hidden="true" focusable="false" className="mx-auto mb-4 h-40 w-auto max-w-full sm:h-48">
    <circle cx="120" cy="96" r="80" fill="var(--soft)" />
    <circle cx="120" cy="96" r="58" fill="none" stroke="var(--bd)" strokeOpacity=".14" strokeWidth="2" strokeDasharray="4 7" />
    <ellipse cx="120" cy="178" rx="58" ry="7" fill="var(--bd)" opacity=".16" />
    <Sparkle x={46} y={60} s={1} />
    <Sparkle x={196} y={50} s={0.7} delay={0.8} fill="var(--card)" />
    <Sparkle x={202} y={132} s={0.9} delay={1.4} />
    <circle cx="40" cy="128" r="5" fill="var(--card)" stroke="var(--bd)" strokeWidth="2" />

    {variant === 'empty' && (
      <g className="pg-float">
        <path d="M76 104 L56 84 L106 76 L114 104 Z" fill="var(--btn)" stroke="var(--bd)" strokeWidth="3" strokeLinejoin="round" />
        <path d="M164 104 L184 84 L134 76 L126 104 Z" fill="var(--card)" stroke="var(--bd)" strokeWidth="3" strokeLinejoin="round" />
        <rect x="76" y="100" width="88" height="64" rx="8" fill="var(--card)" stroke="var(--bd)" strokeWidth="3" />
        <rect x="106" y="100" width="28" height="24" fill="var(--btn)" stroke="var(--bd)" strokeWidth="3" strokeLinejoin="round" />
        <path d="M88 140 H120 M88 150 H108" stroke="var(--bd)" strokeOpacity=".35" strokeWidth="3" strokeLinecap="round" />
        <path d="M100 64 V50 M120 60 V42 M140 64 V50" stroke="var(--bd)" strokeWidth="3" strokeLinecap="round" strokeDasharray="1 8" />
      </g>
    )}

    {variant === 'search' && (
      <g className="pg-float">
        <g transform="rotate(-9 82 84)">
          <rect x="56" y="50" width="48" height="64" rx="9" fill="var(--card)" stroke="var(--bd)" strokeWidth="3" />
          <rect x="63" y="57" width="34" height="26" rx="5" fill="var(--soft)" />
          <path d="M63 92 H92 M63 101 H80" stroke="var(--bd)" strokeOpacity=".35" strokeWidth="3" strokeLinecap="round" />
        </g>
        <g transform="rotate(9 158 84)">
          <rect x="136" y="50" width="48" height="64" rx="9" fill="var(--card)" stroke="var(--bd)" strokeWidth="3" />
          <rect x="143" y="57" width="34" height="26" rx="5" fill="var(--soft)" />
          <path d="M143 92 H172 M143 101 H160" stroke="var(--bd)" strokeOpacity=".35" strokeWidth="3" strokeLinecap="round" />
        </g>
        <path d="M137 120 L162 146" stroke="var(--bd)" strokeWidth="14" strokeLinecap="round" />
        <path d="M137 120 L162 146" stroke="var(--btn)" strokeWidth="6" strokeLinecap="round" />
        <circle cx="112" cy="96" r="32" fill="var(--card)" stroke="var(--bd)" strokeWidth="4" />
        <circle cx="112" cy="96" r="25" fill="var(--soft)" opacity=".7" />
        <path d="M101 85 L123 107 M123 85 L101 107" stroke="var(--sale)" strokeWidth="5" strokeLinecap="round" />
      </g>
    )}

    {variant === 'error' && (
      <g className="pg-float">
        <path d="M120 48 L176 146 H64 Z" fill="var(--card)" stroke="var(--bd)" strokeWidth="4" strokeLinejoin="round" />
        <path d="M120 66 L162 140 H78 Z" fill="var(--btn)" opacity=".5" />
        <path d="M120 86 V112" stroke="var(--bd)" strokeWidth="7" strokeLinecap="round" />
        <circle cx="120" cy="127" r="4.5" fill="var(--bd)" />
        <path d="M48 98 a14 14 0 0 1 14 -14 M42 108 a24 24 0 0 1 20 -24" fill="none" stroke="var(--sale)" strokeWidth="3" strokeLinecap="round" opacity=".7" />
        <path d="M192 98 a14 14 0 0 0 -14 -14 M198 108 a24 24 0 0 0 -20 -24" fill="none" stroke="var(--sale)" strokeWidth="3" strokeLinecap="round" opacity=".7" />
      </g>
    )}
  </svg>
));

const StateCard = memo(({ variant, title, subtitle, children }) => (
  <div className={`pg-fade px-4 py-12 text-center sm:py-16 ${PANEL}`}>
    <StateArt variant={variant} />
    <p className="mb-2 text-lg font-bold sm:text-2xl">{title}</p>
    <p className={`mx-auto mb-6 max-w-md text-sm font-medium sm:text-base ${MUTED}`}>{subtitle}</p>
    {children}
  </div>
));

const SearchBar = memo(({ value, onChange, onClear, placeholder, ariaLabel, clearLabel, className = '' }) => {
  const handleKey = (e) => {
    if (e.key === 'Escape' && value) { e.preventDefault(); onClear(); }
  };
  return (
    <div role="search" className={`relative flex h-11 min-w-0 items-center gap-2.5 ps-1.5 pe-3 transition-transform duration-200 focus-within:-translate-y-px motion-reduce:transition-none ${FIELD} ${className}`}>
      <span aria-hidden="true" className="flex h-8 w-8 flex-none items-center justify-center rounded-lg border-2 border-dotted border-[color:var(--bd)] bg-[color:var(--btn)] text-[color:var(--btn-ink)]">
        <FiSearch className="h-4 w-4" strokeWidth={3} />
      </span>
      <input
        type="search" inputMode="search" enterKeyHint="search" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
        value={value} maxLength={SEARCH_MAX} onChange={onChange} onKeyDown={handleKey} placeholder={placeholder} aria-label={ariaLabel}
        className="min-w-0 flex-1 bg-transparent text-base font-semibold outline-none placeholder:font-medium placeholder:opacity-60 sm:text-sm [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden"
      />
      {value && (
        <button type="button" onClick={onClear} aria-label={clearLabel} className={`flex h-7 w-7 flex-none cursor-pointer items-center justify-center rounded-full bg-[color:var(--soft)] transition-colors duration-200 hover:bg-[color:var(--btn)] hover:text-[color:var(--btn-ink)] motion-reduce:transition-none ${FOCUS}`}>
          <FiX aria-hidden="true" className="h-4 w-4" />
        </button>
      )}
    </div>
  );
});

const FilterPanel = memo((p) => {
  const { t, condLabel, countsByCondition, conditions, toggleCondition, onSaleOnly, setOnSaleOnly, onSaleCount,
    inStockOnly, setInStockOnly, savedOnly, setSavedOnly,
    priceRange, setPriceRange, maxPrice, open, setOpen, clearFilters, activeFiltersCount, darkMode } = p;
  const toggle = (k) => setOpen((o) => ({ ...o, [k]: !o[k] }));
  const step = priceStep(maxPrice);
  return (
    <div className="w-full min-w-0 max-w-full overflow-x-hidden">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pb-2">
        <h3 className="flex min-w-0 items-center gap-2 text-lg font-bold">
          <FiSliders aria-hidden="true" className="h-4 w-4 flex-shrink-0" /> <span className="truncate">{t('filters')}</span>
        </h3>
        {activeFiltersCount > 0 && <button type="button" onClick={clearFilters} className={`flex-shrink-0 cursor-pointer rounded-md text-xs font-bold text-[color:var(--acc)] transition-opacity hover:opacity-80 ${FOCUS}`}>{t('resetAll')}</button>}
      </div>

      <FilterBlock title={t('condition')} isOpen={open.cond} onToggle={() => toggle('cond')}>
        {CONDITIONS.map((c) => <OptionRow key={c} label={condLabel(c)} count={countsByCondition[c] || 0} selected={conditions.includes(c)} onClick={() => toggleCondition(c)} />)}
      </FilterBlock>

      {maxPrice > 0 && (
        <FilterBlock title={t('priceRange')} isOpen={open.price} onToggle={() => toggle('price')}>
          <PriceRangeSlider range={priceRange || [0, maxPrice]} max={maxPrice} step={step} onChange={setPriceRange} darkMode={darkMode} />
        </FilterBlock>
      )}

      <FilterBlock title={t('offersFilter')} isOpen={open.offers} onToggle={() => toggle('offers')}>
        <OptionRow label={t('onSaleOnly')} count={onSaleCount} selected={onSaleOnly} onClick={() => setOnSaleOnly((v) => !v)} />
      </FilterBlock>

      <FilterBlock title={t('moreFilters')} isOpen={open.more} onToggle={() => toggle('more')}>
        <OptionRow label={t('inStockOnly')} selected={inStockOnly} onClick={() => setInStockOnly((v) => !v)} />
        <OptionRow label={t('savedOnly')} selected={savedOnly} onClick={() => setSavedOnly((v) => !v)} />
      </FilterBlock>
    </div>
  );
});

function CategoryProductsContent({ darkMode, toggleDarkMode }) {
  const language = useAppLanguage();
  const t = useCallback((k, vars) => tr(language, k, vars), [language]);
  const currency = t('currency');
  const num = useMemo(() => getNumber(language), [language]);
  const numLocale = LOCALES[language] || LOCALES.en;
  const dir = languageDirection(language);
  const isRTL = dir === 'rtl';
  const isAr = language === 'ar';
  const { categoryId: rawCategoryId } = useParams();
  const categoryId = ID_RE.test(rawCategoryId || '') ? rawCategoryId : '';
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  useScrollTopOnEnter(categoryId);
  useLenis();

  useEffect(() => { if (isAr) ensureCairo(); }, [isAr]);

  const condLabel = useCallback((c) => {
    const k = `condition${c}`;
    const s = t(k);
    return s === k ? c : s;
  }, [t]);
  const sortOptions = useMemo(() => SORT_KEYS.map(([value, k]) => ({ value, label: t(k) })), [t]);

  const [saved, toggleSaved] = useSavedProducts();
  const [hasToken] = useState(() => !!getToken());
  const [searchTerm, setSearchTerm] = useState('');
  const [priceRange, setPriceRangeState] = useState(null);
  const [conditions, setConditions] = useState([]);
  const [onSaleOnly, setOnSaleOnly] = useState(false);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [sortBy, setSortBy] = useState('relevance');
  const [pageSize, setPageSizeState] = useState(readPageSize);
  const [currentPage, setCurrentPage] = useState(1);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [open, setOpen] = useState({ cond: true, price: true, offers: true, more: true });
  const sectionRef = useRef(null);
  const showTop = useBackToTop();
  const closeSidebar = useCallback(() => setIsSidebarOpen(false), []);
  const openSidebar = useCallback(() => setIsSidebarOpen(true), []);
  useModalLock(isSidebarOpen, closeSidebar);
  useLenisLock(isSidebarOpen);
  useEffect(() => { if (!isMobile) setIsSidebarOpen(false); }, [isMobile]);

  const setPageSize = useCallback((n) => {
    const safe = PAGE_SIZES.includes(Number(n)) ? Number(n) : DEFAULT_PAGE_SIZE;
    setPageSizeState(safe);
    setCurrentPage(1);
    try { localStorage.setItem(PAGE_SIZE_KEY, String(safe)); } catch { }
  }, []);

  const onSearchChange = useCallback((e) => {
    setSearchTerm(sanitizeText(e.target.value, SEARCH_MAX).replace(/^\s+/, ''));
  }, []);
  const clearSearch = useCallback(() => setSearchTerm(''), []);

  const filters = useMemo(
    () => ({ searchTerm, priceRange, conditions, onSaleOnly, inStockOnly, savedOnly, sortBy }),
    [searchTerm, priceRange, conditions, onSaleOnly, inStockOnly, savedOnly, sortBy]
  );
  const deferred = useDeferredValue(filters);
  const isStale = deferred !== filters;

  const { data: category, isLoading: categoryLoading } = useQuery({
    queryKey: ['category', categoryId],
    queryFn: async ({ signal }) => {
      const token = getToken();
      const res = await api.get(
        `/api/categories/${encodeURIComponent(categoryId)}`,
        token ? { signal, headers: { Authorization: `Bearer ${token}` } } : { signal }
      );
      const body = res.data?.content ?? res.data?.data ?? res.data ?? {};
      const c = Array.isArray(body) ? body.find((x) => String(x?.id) === String(categoryId)) || {} : body;
      return { id: c.id ?? categoryId, name: c.name ?? c.categoryName ?? c.title ?? null };
    },
    enabled: !!categoryId,
    staleTime: 10 * 60 * 1000,
    retry: shouldRetry,
  });

  const { data: enriched = EMPTY_LIST, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ['products', 'category', categoryId],
    queryFn: async ({ signal }) => {
      const res = await api.get(`/api/products/category/${encodeURIComponent(categoryId)}`, { signal });
      const list = res.data?.content || res.data || [];
      if (!Array.isArray(list)) return [];
      const out = [];
      for (const p of list.slice(0, PRODUCTS_MAX)) if (p && typeof p === 'object' && ID_RE.test(String(p.id ?? ''))) out.push(normalizeProduct(p));
      return out;
    },
    enabled: !!categoryId,
    staleTime: 5 * 60 * 1000,
    retry: shouldRetry,
  });

  const { data: purchasedIds = EMPTY_LIST } = useQuery({
    queryKey: ['orders', 'purchased-ids'],
    queryFn: async ({ signal }) => {
      const token = getToken();
      const res = await api.get(ORDERS_ENDPOINT, { signal, headers: { Authorization: `Bearer ${token}` } });
      return extractPurchasedIds(res.data);
    },
    enabled: hasToken,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const { data: allOffers = EMPTY_LIST } = useQuery({
    queryKey: ['categoryOffers'],
    queryFn: async ({ signal }) => {
      const token = getToken();
      const res = await api.get(OFFERS_ENDPOINT, { signal, headers: { Authorization: `Bearer ${token}` } });
      const raw = res.data?.content || res.data || [];
      return (Array.isArray(raw) ? raw : [])
        .filter((o) => o && o.id != null && o.shopId != null)
        .map(normalizeOffer);
    },
    enabled: hasToken,
    staleTime: 2 * 60 * 1000,
    retry: false,
  });

  const categoryName = useMemo(() => {
    const direct = nameOf(category?.name, language);
    if (direct) return direct;
    for (const p of enriched) {
      const n = nameOf(p.category ?? p.categoryName, language);
      if (n) return n;
    }
    return '';
  }, [category, enriched, language]);
  const nameLoading = !categoryName && (categoryLoading || isLoading);
  const heading = categoryName || t('categoryTitle');

  useEffect(() => {
    document.title = categoryName ? `${categoryName} | ${t('titleSuffix')}` : t('titleSuffix');
  }, [categoryName, t]);

  const clearFilters = useCallback(() => {
    setSearchTerm(''); setPriceRangeState(null); setConditions([]); setOnSaleOnly(false); setInStockOnly(false); setSavedOnly(false); setSortBy('relevance'); setCurrentPage(1);
  }, []);
  useEffect(() => { clearFilters(); }, [categoryId, clearFilters]);

  const maxPrice = useMemo(() => {
    const top = enriched.reduce((mx, p) => Math.max(mx, p.finalPrice), 0);
    const step = priceStep(top);
    return top ? Math.ceil(top / step) * step : 0;
  }, [enriched]);
  const setPriceRange = useCallback((r) => setPriceRangeState(r[0] <= 0 && r[1] >= maxPrice ? null : r), [maxPrice]);

  const { countsByCondition, onSaleCount, deals } = useMemo(() => {
    const c = {};
    let sale = 0;
    const discounted = [];
    for (const p of enriched) {
      if (p.condition) c[p.condition] = (c[p.condition] || 0) + 1;
      if (p.saving > 0) { sale++; discounted.push(p); }
    }
    discounted.sort((a, b) => b.discount - a.discount);
    return { countsByCondition: c, onSaleCount: sale, deals: discounted.slice(0, DEALS_LIMIT) };
  }, [enriched]);

  const categoryOffers = useMemo(() => {
    if (!allOffers.length || !enriched.length) return EMPTY_LIST;
    const ids = new Set();
    for (const p of enriched) if (p.shopId != null) ids.add(String(p.shopId));
    const now = Date.now();
    return allOffers
      .filter((o) => o.status === 'ACTIVE' && ids.has(o.shopId) && (o.endTs == null || o.endTs >= now))
      .sort((a, b) => (a.endTs ?? Infinity) - (b.endTs ?? Infinity))
      .slice(0, OFFERS_LIMIT);
  }, [allOffers, enriched]);

  const purchased = useMemo(() => {
    if (!purchasedIds.length || !enriched.length) return EMPTY_LIST;
    const map = new Map();
    for (const p of enriched) map.set(String(p.id), p);
    const out = [];
    for (const id of purchasedIds) {
      const p = map.get(id);
      if (p) out.push(p);
      if (out.length >= BUY_AGAIN_LIMIT) break;
    }
    return out;
  }, [purchasedIds, enriched]);

  const filteredProducts = useMemo(() => {
    const { searchTerm: s, priceRange: pr, conditions: cs, onSaleOnly: os, inStockOnly: st, savedOnly: sv, sortBy: sb } = deferred;
    const term = s.trim().toLowerCase();
    const lo = pr ? pr[0] : 0;
    const hi = pr ? pr[1] : Infinity;
    const list = enriched.filter((p) => {
      if (p.finalPrice < lo || p.finalPrice > hi) return false;
      if (cs.length && !cs.includes(p.condition)) return false;
      if (os && !(p.saving > 0)) return false;
      if (st && p.stock === 0) return false;
      if (sv && !saved.has(p.id)) return false;
      if (term && !p._name.includes(term)) return false;
      return true;
    });
    if (sb === 'priceLowToHigh') list.sort((a, b) => a.finalPrice - b.finalPrice);
    else if (sb === 'priceHighToLow') list.sort((a, b) => b.finalPrice - a.finalPrice);
    else if (sb === 'newest') list.sort((a, b) => b._ts - a._ts);
    else if (sb === 'discount') list.sort((a, b) => b.discount - a.discount);
    return list;
  }, [enriched, deferred, saved]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / pageSize));
  useEffect(() => { setCurrentPage(1); }, [deferred]);
  useEffect(() => { setCurrentPage((p) => Math.min(p, totalPages)); }, [totalPages]);

  const paginated = useMemo(() => filteredProducts.slice((currentPage - 1) * pageSize, currentPage * pageSize), [filteredProducts, currentPage, pageSize]);
  const startItem = filteredProducts.length ? (currentPage - 1) * pageSize + 1 : 0;
  const endItem = Math.min(currentPage * pageSize, filteredProducts.length);
  const activeFiltersCount = (searchTerm ? 1 : 0) + conditions.length + (priceRange ? 1 : 0) + (onSaleOnly ? 1 : 0) + (inStockOnly ? 1 : 0) + (savedOnly ? 1 : 0);

  const gridRef = useStagger(`${currentPage}:${pageSize}:${paginated.length}:${paginated[0]?.id ?? ''}:${paginated[paginated.length - 1]?.id ?? ''}:${isLoading}`);

  useEffect(() => {
    const urls = [];
    for (const p of paginated) {
      const u = toDirect(p._img);
      if (u) urls.push(u);
    }
    return warmImages(urls);
  }, [paginated]);

  useEffect(() => {
    if (isLoading) return undefined;
    const id = requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => cancelAnimationFrame(id);
  }, [isLoading, enriched.length, currentPage, pageSize, filteredProducts.length]);

  const scrollToGrid = useCallback(() => scrollToEl(sectionRef.current), []);
  const scrollToTop = useCallback(() => scrollToTopSmooth(), []);
  const goToPage = useCallback((pg) => { setCurrentPage(pg); scrollToGrid(); }, [scrollToGrid]);
  const toggleCondition = useCallback((c) => setConditions((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c])), []);
  const openProduct = useCallback((id) => {
    const safe = String(id ?? '');
    if (ID_RE.test(safe)) navigate(`/device/${encodeURIComponent(safe)}`);
  }, [navigate]);
  const handleCartClick = useCallback(() => navigate('/cart'), [navigate]);

  const lastCartTs = useRef(0);
  const handleAddToCart = useCallback(async (product) => {
    if (product?.id == null || !ID_RE.test(String(product.id))) return false;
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
      toast({ icon: 'success', title: t('addedToCartTitle'), text: t('addedToCartText', { name: String(product.name || '').slice(0, 60) }), timer: 2500 });
      return true;
    } catch {
      toast({ icon: 'error', title: t('errorTitle'), text: t('addToCartFailedTitle'), timer: 3000 });
      return false;
    }
  }, [navigate, t]);

  const categoryKind = useMemo(() => kindOfCategory(categoryName), [categoryName]);
  const catKey = useMemo(() => isoCatKey(categoryKind), [categoryKind]);

  const filterPanelProps = useMemo(() => ({
    darkMode, t, condLabel, countsByCondition, conditions, toggleCondition, onSaleOnly, setOnSaleOnly, onSaleCount,
    inStockOnly, setInStockOnly, savedOnly, setSavedOnly,
    priceRange, setPriceRange, maxPrice, open, setOpen, clearFilters, activeFiltersCount,
  }), [darkMode, t, condLabel, countsByCondition, conditions, toggleCondition, onSaleOnly, onSaleCount,
    inStockOnly, savedOnly, priceRange, setPriceRange, maxPrice, open, clearFilters, activeFiltersCount]);

  const railCount = CONDITIONS.length + 6;
  const { ref: railRef, edge: railEdge, scroll: railScroll } = useHScroll(railCount, isRTL);
  const RailIcon = isRTL ? FiChevronLeft : FiChevronRight;

  const hasDeals = deals.length > 0 || categoryOffers.length > 0;
  const dealsTitle = categoryName ? t('dealsTitle', { name: categoryName }) : t('dealsGeneric');

  return (
    <div
      dir={dir} lang={language}
      className={`pg-root cp-page ${darkMode ? 'pg-dark' : ''} min-h-screen [overflow-x:clip]`}
    >
      <Defs3D />
      <Toaster darkMode={darkMode} />
      <Navbar darkMode={darkMode} toggleDarkMode={toggleDarkMode} onCartClick={handleCartClick} />

      <main key={categoryId} className="pg-enter">
        <div className={`${WRAP} pb-12 pt-28 sm:pt-32`}>
          <Crumbs name={heading} nameLoading={nameLoading} t={t} />

          <div ref={sectionRef} id="category-products" className="mt-6 flex scroll-mt-24 items-start gap-6 lg:gap-8 xl:gap-10">
            <aside aria-label={t('filters')} data-lenis-prevent className="pg-sb sticky top-28 hidden max-h-[calc(100vh-8rem)] w-60 flex-shrink-0 overflow-y-auto overscroll-contain pe-2 lg:block xl:w-72">
              {isLoading ? <FilterSkeleton /> : <FilterPanel {...filterPanelProps} />}
            </aside>

            <div className="min-w-0 flex-1">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
                <div className="min-w-0">
                  {nameLoading
                    ? <Skel className="h-8 w-56 !rounded" />
                    : <h1 className="pg-fade min-w-0 text-xl font-bold leading-tight tracking-tight [text-wrap:balance] rtl:leading-[1.4] rtl:tracking-normal sm:text-2xl">
                      {isLoading ? heading : <><b dir="ltr" className="tabular-nums">{num(filteredProducts.length)}</b> {t('productsLabel')} <span className={`font-medium ${MUTED}`}>· {heading}</span></>}
                    </h1>}
                </div>
              </div>

              {isLoading ? <ToolbarSkeleton /> : (
                <>
                  <div className="relative z-[80] mb-4 flex flex-wrap items-center gap-3">
                    <NbDropdown ariaLabel={t('sortBy')} prefix={t('sortBy')} value={sortBy} onChange={setSortBy} options={sortOptions} className="min-w-0 flex-1 sm:w-64 sm:flex-none" />
                    <NbDropdown ariaLabel={t('perPage')} prefix={t('perPage')} value={pageSize} onChange={setPageSize} options={PAGE_SIZE_OPTIONS} className="w-36 flex-none sm:w-44" />
                    <SearchBar value={searchTerm} onChange={onSearchChange} onClear={clearSearch} placeholder={t('search')} ariaLabel={t('searchAria')} clearLabel={t('clearSearch')} className="w-full flex-1 basis-full sm:basis-60 lg:max-w-sm" />
                    {isStale && <span aria-hidden="true" className="h-4 w-4 flex-shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" />}
                  </div>

                  <div className="relative mb-6 flex items-center gap-3">
                    <div ref={railRef} data-lenis-prevent-wheel className="pg-nosb -mx-1 flex min-w-0 flex-1 items-center gap-2.5 overflow-x-auto px-1 py-2">
                      <button type="button" onClick={openSidebar} aria-haspopup="dialog" aria-expanded={isSidebarOpen} className={`${CHIP} ${CHIP_ON} lg:hidden`}>
                        <FiSliders aria-hidden="true" className="h-4 w-4" />{t('filters')}
                        {activeFiltersCount > 0 && <span dir="ltr" className="tabular-nums">({num(activeFiltersCount)})</span>}
                      </button>
                      {CONDITIONS.map((c) => (
                        <button key={c} type="button" aria-pressed={conditions.includes(c)} onClick={() => toggleCondition(c)} className={`${CHIP} ${conditions.includes(c) ? CHIP_ON : ''}`}>{condLabel(c)}</button>
                      ))}
                      <button type="button" aria-pressed={onSaleOnly} onClick={() => setOnSaleOnly((v) => !v)} className={`${CHIP} ${onSaleOnly ? CHIP_ON : ''}`}>{t('onSale')}</button>
                      <button type="button" aria-pressed={inStockOnly} onClick={() => setInStockOnly((v) => !v)} className={`${CHIP} ${inStockOnly ? CHIP_ON : ''}`}>{t('inStock')}</button>
                      <button type="button" aria-pressed={savedOnly} onClick={() => setSavedOnly((v) => !v)} className={`${CHIP} ${savedOnly ? CHIP_ON : ''}`}>{t('savedOnly')}</button>
                      {priceRange && (
                        <button type="button" onClick={() => setPriceRangeState(null)} className={`${CHIP} ${CHIP_ON}`}>
                          {currency} {priceRange[0].toLocaleString(numLocale)} – {priceRange[1].toLocaleString(numLocale)}<FiX aria-hidden="true" className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {activeFiltersCount > 0 && (
                        <button type="button" onClick={clearFilters} className={`flex-none cursor-pointer whitespace-nowrap rounded-md px-2 text-sm font-bold text-[color:var(--acc)] transition-opacity hover:opacity-80 ${FOCUS}`}>{t('clearAll')}</button>
                      )}
                    </div>
                    {railEdge.r && (
                      <button type="button" onClick={() => railScroll('forward')} aria-label={t('scrollForward')} className={`${FAB} hidden h-10 w-10 sm:flex`}>
                        <RailIcon aria-hidden="true" className="h-5 w-5" />
                      </button>
                    )}
                  </div>
                </>
              )}

              <div aria-busy={isStale} className={`relative z-0 transition-opacity duration-200 motion-reduce:transition-none ${isStale ? 'opacity-70' : 'opacity-100'}`}>
                {isLoading ? (
                  <GridSkeleton count={pageSize} label={t('loading')} />
                ) : isError ? (
                  <StateCard variant="error" title={t('loadErrorTitle')} subtitle={t('loadErrorText')}>
                    <button type="button" onClick={() => refetch()} className={`${BTN} ${BTN_ON}`}><FiRefreshCw aria-hidden="true" className={`h-4 w-4 ${isFetching ? 'animate-spin motion-reduce:animate-none' : ''}`} />{t('tryAgain')}</button>
                  </StateCard>
                ) : filteredProducts.length === 0 ? (
                  <StateCard variant={enriched.length ? 'search' : 'empty'} title={enriched.length ? t('noProducts') : t('nothingHere')} subtitle={enriched.length ? t('removeFilter') : t('checkBackSoon')}>
                    {enriched.length > 0 && <button type="button" onClick={clearFilters} className={`${BTN} ${BTN_ON}`}>{t('clearFilters')}</button>}
                  </StateCard>
                ) : (
                  <div ref={gridRef} className={`grid gap-4 sm:gap-5 ${GRID_COLS}`}>
                    {paginated.map((p, i) => (
                      <div key={p.id} className="min-w-0">
                        <ProductCard product={p} darkMode={darkMode} isSaved={saved.has(p.id)} priority={i < PRIORITY_CARDS} onSave={toggleSaved} onAddToCart={handleAddToCart} onOpen={openProduct} t={t} num={num} currency={currency} catKey={catKey} />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {!isLoading && !isError && filteredProducts.length > 0 && (
                <div className="flex flex-col items-center gap-3 pt-10">
                  <Pagination page={currentPage} total={totalPages} onChange={goToPage} t={t} />
                  <p className={`text-xs font-medium ${MUTED}`}><span dir="ltr">{num(startItem)}–{num(endItem)}</span> / <span dir="ltr">{num(filteredProducts.length)}</span> {t('productsLabel')}</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {isLoading && (
          <section aria-hidden="true" className="border-t-[3px] border-solid border-[color:var(--bd)] bg-[color:var(--bg)] py-10 sm:py-14">
            <div className={WRAP}><DealsSkeleton /></div>
          </section>
        )}

        {!isLoading && hasDeals && (
          <section id="category-deals" aria-label={dealsTitle} className="pg-defer border-t-[3px] border-solid border-[color:var(--bd)] bg-[color:var(--bg)] py-10 sm:py-14">
            <div className={`${WRAP} space-y-12`}>
              <Deferred fallback={<DealsSkeleton />}>
                <div className="space-y-12">
                  <div>
                    <h2 className="mb-8 text-2xl font-bold leading-tight tracking-tight [text-wrap:balance] rtl:leading-[1.4] rtl:tracking-normal sm:text-3xl">{dealsTitle}</h2>
                    {categoryOffers.length > 0 && (
                      <OffersRail offers={categoryOffers} language={language} currency={currency} num={num} isRTL={isRTL} t={t} />
                    )}
                  </div>
                  {deals.length > 0 && (
                    <ProductSlider
                      title={t('biggestDiscounts')} subtitle={categoryName ? t('bestSavings', { name: categoryName }) : t('dealsSub')}
                      products={deals} darkMode={darkMode} isRTL={isRTL} saved={saved} onSave={toggleSaved} onAddToCart={handleAddToCart} onOpen={openProduct}
                      t={t} num={num} currency={currency} catKey={catKey}
                    />
                  )}
                </div>
              </Deferred>
            </div>
          </section>
        )}

        {purchased.length > 0 && (
          <section aria-label={t('buyAgainTitle')} className="pg-defer py-10 sm:py-14">
            <div className={WRAP}>
              <Deferred fallback={<SliderSkeleton />}>
                <ProductSlider
                  title={t('buyAgainTitle')} subtitle={t('buyAgainSub')}
                  products={purchased} darkMode={darkMode} isRTL={isRTL} saved={saved} onSave={toggleSaved} onAddToCart={handleAddToCart} onOpen={openProduct}
                  t={t} num={num} currency={currency} catKey={catKey}
                />
              </Deferred>
            </div>
          </section>
        )}
      </main>

      {showTop && (
        <div className="pg-fade fixed bottom-5 end-5 z-40">
          <button type="button" onClick={scrollToTop} aria-label={t('backToTop')} className={`${BTN} ${BTN_ON} !min-h-0 h-12 w-12 !px-0`}><FiArrowUp aria-hidden="true" className="h-5 w-5" /></button>
        </div>
      )}

      <LazyMotion features={domAnimation}>
        <MotionConfig reducedMotion="user">
          <AnimatePresence>
            {isSidebarOpen && (
              <div className="fixed inset-0 z-[1050]" role="dialog" aria-modal="true" aria-label={t('filters')}>
                <m.div {...BACKDROP_MOTION} className="absolute inset-0 bg-black/60" onClick={closeSidebar} aria-hidden="true" />
                <m.div {...drawerMotion(isRTL)} style={GPU}
                  className="absolute inset-y-0 start-0 flex w-[22rem] min-w-0 max-w-[90vw] transform-gpu flex-col border-e-[3px] border-solid border-[color:var(--bd)] bg-[color:var(--bg)] text-[color:var(--tx)] md:w-96">
                  <div className="flex items-center justify-between px-4 pb-2 pt-4">
                    <h3 className="text-lg font-bold">{t('filters')}</h3>
                    <button type="button" onClick={closeSidebar} aria-label={t('closeFilters')} className={`${BTN} !min-h-10 !w-10 !px-0`}><FiX aria-hidden="true" className="h-5 w-5" /></button>
                  </div>
                  <div data-lenis-prevent className="pg-sb min-w-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4">
                    {isLoading ? <FilterSkeleton /> : <FilterPanel {...filterPanelProps} />}
                  </div>
                  <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                    <button type="button" onClick={() => { closeSidebar(); scrollToGrid(); }} className={`${BTN} ${BTN_ON} w-full`}>{t('showItems', { count: num(filteredProducts.length) })}</button>
                  </div>
                </m.div>
              </div>
            )}
          </AnimatePresence>
        </MotionConfig>
      </LazyMotion>

      <Suspense fallback={null}><Footer darkMode={darkMode} /></Suspense>
    </div>
  );
}

export { queryClient };
export default function CategoryProducts(props) {
  return (
    <QueryClientProvider client={queryClient}>
      <CategoryProductsContent {...props} />
    </QueryClientProvider>
  );
}