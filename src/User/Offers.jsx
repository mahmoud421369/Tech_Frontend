import React, {
  useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef, useId, memo, useTransition,
} from 'react';
import { Link, useNavigate, useNavigationType } from 'react-router-dom';
import { useQuery, QueryClientProvider } from '@tanstack/react-query';
import {
  FiSliders, FiArrowUp, FiRefreshCw, FiList, FiX,
} from 'react-icons/fi';
import { gsap } from 'gsap';
import Lenis from 'lenis';
import api from '../common/api/api';
import queryClient from '../common/utils/queryClient';
import useAuthStore from '../common/store/Auth';
import { clean, loadSwal, useBackToTop, useModalLock } from '../components/user/ListingKit';
import { EXTRAS_CSS, Toaster, toast } from '../components/user/UiExtras';
import { ProductCard, ProductCardSkeleton, pickCover, validId, EMPTY_LIST } from '../components/user/ProductCard';
import { CARD, BTN_PRIMARY, TEXT_LINK } from '../components/user/ShopCard';
import {
  FilterSidebar, FilterGroup, FilterOptionList, SortList, FilterSwitch, FilterToolbar,
  SearchField, Dropdown, Chip, ChipRail, CountBadge, Pager, useIsDesktop, useLenisPause, prefersReduced, fold,
} from '../components/user/FilterKit';
import { authHeaders, expireSession, isUnauthorized, useAuthGuard } from '../common/utils/auth';
import enTranslations from '../locales/en/translation.json';
import arTranslations from '../locales/ar/translation.json';
import frTranslations from '../locales/fr/translation.json';
import { useAppLanguage, languageDirection } from '../common/utils/useAppLanguage';

const OFFER_TRANSLATIONS = {
  en: enTranslations.offersPage,
  ar: arTranslations.offersPage || arTranslations.hero?.offersPage,
  fr: frTranslations.offersPage || frTranslations.hero?.offersPage,
};

const HOMEPAGE_TRANSLATIONS = {
  en: enTranslations.homepage,
  ar: arTranslations.homepage || arTranslations.hero?.homepage,
  fr: frTranslations.homepage || frTranslations.hero?.homepage,
};

const LOCAL_TEXT = {
  en: {
    filterAll: 'All offers', filterPercent: 'Percentage', filterFixed: 'Fixed amount', filterSoon: 'Ending soon',
    tryAgain: 'Try again', loadFail: "We couldn't load offers right now.", noMatch: 'No offers match your search', tryRemoveFilter: 'Try removing a filter or changing your search.',
    pagination: 'Pagination', prevPage: 'Previous page', nextPage: 'Next page', page: 'Page', loading: 'Loading',
    search: 'Search offers', clearAll: 'Clear filters', clearSearch: 'Clear search', clearGroup: 'Clear', results: 'results', off: 'OFF',
    topDeals: 'Hot deals', topDealsHint: 'Discounted devices in stock right now',
    ticketsTitle: 'Offer coupons', pageSub: 'Exclusive discounts from trusted repair and device shops.', coupon: 'Coupon',
    filters: 'Filters', closeFilters: 'Close filters', showOffers: 'Show {{count}} offers', sortBy: 'Sort by',
    sortRelevance: 'Relevance', sortBest: 'Biggest discount', sortEnding: 'Ending soon', sortName: 'Name A–Z', offerType: 'Offer type', shopsGroup: 'Shops',
    availability: 'Availability', activeOnly: 'Active only', backToTop: 'Back to top', scrollPrev: 'Show previous filters', scrollNext: 'Show more filters',
    validUntil: 'Valid until', validFrom: 'Starts', noEndDate: 'No end date', validPeriod: 'Valid period',
    searchShops: 'Search shops', showMore: 'Show more', showLess: 'Show less', noResultsShort: 'No results',
    scrollBack: 'Scroll back', scrollForward: 'Scroll forward',
    illoTitle: 'Make every offer count', illoText: 'Pick a coupon, check its dates, then use it at the shop before it ends.',
    tipPick: 'Pick a coupon', tipPickText: 'Filter by type or shop to find the right discount.',
    tipValid: 'Check the dates', tipValidText: 'Each ticket shows when the offer starts and ends.',
    tipSave: 'Save at the shop', tipSaveText: 'Visit the shop and enjoy the discount on your order or repair.',
  },
  ar: {
    filterAll: 'كل العروض', filterPercent: 'نسبة مئوية', filterFixed: 'مبلغ ثابت', filterSoon: 'تنتهي قريبًا',
    tryAgain: 'حاول مرة أخرى', loadFail: 'تعذّر تحميل العروض حاليًا.', noMatch: 'لا توجد عروض مطابقة لبحثك', tryRemoveFilter: 'جرّب إزالة فلتر أو تغيير البحث.',
    pagination: 'الصفحات', prevPage: 'الصفحة السابقة', nextPage: 'الصفحة التالية', page: 'صفحة', loading: 'جارٍ التحميل',
    search: 'ابحث في العروض', clearAll: 'مسح التصفية', clearSearch: 'مسح البحث', clearGroup: 'مسح', results: 'نتيجة', off: 'خصم',
    topDeals: 'عروض ساخنة', topDealsHint: 'أجهزة بخصم متوفرة الآن',
    ticketsTitle: 'كوبونات العروض', pageSub: 'خصومات حصرية من متاجر صيانة وأجهزة موثوقة.', coupon: 'كوبون',
    filters: 'التصفية', closeFilters: 'إغلاق التصفية', showOffers: 'عرض {{count}} عرض', sortBy: 'ترتيب حسب',
    sortRelevance: 'الأكثر صلة', sortBest: 'أكبر خصم', sortEnding: 'تنتهي قريبًا', sortName: 'الاسم أ–ي', offerType: 'نوع العرض', shopsGroup: 'المتاجر',
    availability: 'التوفر', activeOnly: 'النشطة فقط', backToTop: 'العودة للأعلى', scrollPrev: 'عرض الفلاتر السابقة', scrollNext: 'عرض المزيد من الفلاتر',
    validUntil: 'ساري حتى', validFrom: 'يبدأ في', noEndDate: 'بدون تاريخ انتهاء', validPeriod: 'فترة الصلاحية',
    searchShops: 'ابحث في المتاجر', showMore: 'عرض المزيد', showLess: 'عرض أقل', noResultsShort: 'لا توجد نتائج',
    scrollBack: 'السابق', scrollForward: 'التالي',
    illoTitle: 'استفد من كل عرض', illoText: 'اختر كوبونًا وتحقق من تواريخه ثم استخدمه في المتجر قبل انتهائه.',
    tipPick: 'اختر كوبونًا', tipPickText: 'صفِّ حسب النوع أو المتجر لتجد الخصم المناسب.',
    tipValid: 'راجع التواريخ', tipValidText: 'تعرض كل تذكرة موعد بدء العرض وانتهائه.',
    tipSave: 'وفّر في المتجر', tipSaveText: 'زر المتجر واستمتع بالخصم على طلبك أو إصلاحك.',
  },
  fr: {
    filterAll: 'Toutes les offres', filterPercent: 'Pourcentage', filterFixed: 'Montant fixe', filterSoon: 'Bientôt terminées',
    tryAgain: 'Réessayer', loadFail: 'Impossible de charger les offres pour le moment.', noMatch: 'Aucune offre ne correspond à votre recherche', tryRemoveFilter: 'Essayez de retirer un filtre ou de modifier la recherche.',
    pagination: 'Pagination', prevPage: 'Page précédente', nextPage: 'Page suivante', page: 'Page', loading: 'Chargement',
    search: 'Rechercher une offre', clearAll: 'Effacer les filtres', clearSearch: 'Effacer la recherche', clearGroup: 'Effacer', results: 'résultats', off: 'DE REMISE',
    topDeals: 'Bonnes affaires', topDealsHint: 'Appareils remisés en stock',
    ticketsTitle: 'Coupons d’offres', pageSub: 'Remises exclusives de boutiques de confiance.', coupon: 'Coupon',
    filters: 'Filtres', closeFilters: 'Fermer les filtres', showOffers: 'Voir {{count}} offres', sortBy: 'Trier par',
    sortRelevance: 'Pertinence', sortBest: 'Plus forte remise', sortEnding: 'Bientôt terminées', sortName: 'Nom A–Z', offerType: 'Type d’offre', shopsGroup: 'Boutiques',
    availability: 'Disponibilité', activeOnly: 'Actives uniquement', backToTop: 'Retour en haut', scrollPrev: 'Afficher les filtres précédents', scrollNext: 'Afficher plus de filtres',
    validUntil: 'Valable jusqu’au', validFrom: 'Début le', noEndDate: 'Sans date de fin', validPeriod: 'Période de validité',
    searchShops: 'Rechercher une boutique', showMore: 'Afficher plus', showLess: 'Afficher moins', noResultsShort: 'Aucun résultat',
    scrollBack: 'Précédent', scrollForward: 'Suivant',
    illoTitle: 'Profitez de chaque offre', illoText: 'Choisissez un coupon, vérifiez ses dates, puis utilisez-le en boutique avant la fin.',
    tipPick: 'Choisissez un coupon', tipPickText: 'Filtrez par type ou boutique pour trouver la bonne remise.',
    tipValid: 'Vérifiez les dates', tipValidText: 'Chaque ticket indique le début et la fin de l’offre.',
    tipSave: 'Économisez en boutique', tipSaveText: 'Rendez-vous en boutique et profitez de la remise sur votre commande ou réparation.',
  },
};

const CARD_TEXT = {
  en: {
    originalPrice: 'Original price', discountedPrice: 'Price after discount', onlyLeft: 'Only {{count}} left in stock',
    imageUnavailable: 'Image unavailable', youSave: 'Save {{value}}', off: 'off', save: 'Save product', saved: 'Saved',
    noProductDescription: 'No description available', prevImage: 'Previous image', nextImage: 'Next image', imageOf: 'Image {{i}} of {{n}}',
    condNew: 'New', condUsed: 'Used', condRefurb: 'Refurbished',
  },
  ar: {
    originalPrice: 'السعر الأصلي', discountedPrice: 'السعر بعد الخصم', onlyLeft: 'متبقي {{count}} فقط في المخزون',
    imageUnavailable: 'الصورة غير متاحة', youSave: 'وفّر {{value}}', off: 'خصم', save: 'حفظ المنتج', saved: 'تم الحفظ',
    noProductDescription: 'لا يوجد وصف متاح', prevImage: 'الصورة السابقة', nextImage: 'الصورة التالية', imageOf: 'الصورة {{i}} من {{n}}',
    condNew: 'جديد', condUsed: 'مستعمل', condRefurb: 'مجدّد',
  },
  fr: {
    originalPrice: "Prix d'origine", discountedPrice: 'Prix après remise', onlyLeft: 'Plus que {{count}} en stock',
    imageUnavailable: 'Image indisponible', youSave: 'Économisez {{value}}', off: 'de remise', save: 'Enregistrer le produit', saved: 'Enregistré',
    noProductDescription: 'Aucune description disponible', prevImage: 'Image précédente', nextImage: 'Image suivante', imageOf: 'Image {{i}} sur {{n}}',
    condNew: 'Neuf', condUsed: 'Occasion', condRefurb: 'Reconditionné',
  },
};

const fill = (s, vars) => {
  if (typeof s !== 'string') return '';
  if (!vars) return s;
  let out = s;
  for (const k in vars) out = out.split(`{{${k}}}`).join(String(vars[k]));
  return out;
};

const tr = (language, key, vars) => fill(
  OFFER_TRANSLATIONS[language]?.[key] || LOCAL_TEXT[language]?.[key] || OFFER_TRANSLATIONS.en?.[key] || LOCAL_TEXT.en[key] || key,
  vars,
);

const cardTr = (language, key, vars) => fill(
  HOMEPAGE_TRANSLATIONS[language]?.[key] || CARD_TEXT[language]?.[key] || HOMEPAGE_TRANSLATIONS.en?.[key] || CARD_TEXT.en[key] || key,
  vars,
);

const PAGE_CSS = `
${EXTRAS_CSS}
@font-face{font-family:'Poppins Fallback';src:local('Arial'),local('Helvetica');size-adjust:112.6%;ascent-override:93.4%;descent-override:35.2%;line-gap-override:7.4%}
html.lenis,html.lenis body{height:auto}
.lenis.lenis-smooth{scroll-behavior:auto!important}
.lenis.lenis-smooth [data-lenis-prevent]{overscroll-behavior:contain}
.lenis.lenis-stopped{overflow:clip}
.of{--dx:1;--nb:#e5e7eb;--nbh:#c4c9d0;--nba:#b6bcc4;--nbt:#052e1e;--pg:#f1f3f5;--sk:#e6e9ed;--sf:#ffffff;--sf2:#f3f4f6;--tx:#052e1e;--mu:rgba(5,46,30,.72);--ln:#dde1e6;--bd:#cbd0d6;--shd:#e5e7eb;--acc:#059669;--ring:#047857;--good:#047857;--hi:rgba(255,255,255,.8);--scrim:rgba(0,0,0,.6);--warn:#c2410c;--sale:#c2410c;--bone-a:#eceef1;--bone-b:#f8f9fb;--card:var(--sf);--soft:var(--sf2);--txt:var(--tx);--mut:var(--mu);--line:var(--ln);background:var(--pg);color:var(--tx);color-scheme:light;font-family:'Poppins','Poppins Fallback',ui-sans-serif,system-ui,-apple-system,'Segoe UI','Cairo',sans-serif;font-kerning:normal;font-synthesis:none;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;-webkit-text-size-adjust:100%;text-size-adjust:100%;text-rendering:optimizeLegibility;-webkit-tap-highlight-color:transparent}
.of[dir=rtl]{--dx:-1}
.of-dark{--nb:#2a3b32;--nbh:#35493e;--nba:#415a4c;--nbt:#f2fbf6;--pg:#0a120e;--sk:#1a2b22;--sf:#111d17;--sf2:#1a2b22;--tx:#f2fbf6;--mu:rgba(242,251,246,.72);--ln:#26372e;--bd:#3a4d42;--shd:#0c1f17;--acc:#39ff88;--ring:#39ff88;--good:#39ff88;--hi:rgba(255,255,255,.08);--scrim:rgba(0,0,0,.72);--warn:#fdba74;--sale:#fdba74;--bone-a:#16251d;--bone-b:#21352a;color-scheme:dark}
.of[lang=ar]{font-family:'Cairo','Poppins',ui-sans-serif,system-ui,sans-serif}
.of[lang=ar] *{letter-spacing:0!important}
.of[lang=ar] :is(h1,h2,h3){line-height:1.45}
.of :is(h1,h2,h3){text-wrap:balance}
.of :is(p,dd){text-wrap:pretty}
.of button,.of input{font-family:inherit}
@keyframes ofShimmer{from{transform:translateX(-100%)}to{transform:translateX(100%)}}
.of-sk{position:relative;overflow:hidden;border-radius:8px;background:var(--sk)}
.of-sk.absolute{position:absolute}
.of-sk::after{content:"";position:absolute;inset:0;transform:translateX(-100%);background:linear-gradient(90deg,transparent,var(--hi),transparent);animation:ofShimmer 1.3s ease-in-out infinite}
.of[dir=rtl] .of-sk::after{animation-direction:reverse}
@keyframes ofFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
@keyframes ofTwinkle{0%,100%{opacity:1}50%{opacity:.3}}
@keyframes ofOrbit{to{stroke-dashoffset:-44}}
.of-float{animation:ofFloat 3.2s ease-in-out infinite}
.of-twinkle{animation:ofTwinkle 2s ease-in-out infinite}
.of-orbit{animation:ofOrbit 6s linear infinite}
.of-grid{padding:10px;margin:-10px}
.of-scroll-x{scrollbar-width:none;-ms-overflow-style:none}
.of-scroll-x::-webkit-scrollbar{display:none}
.of-ticket{transition:transform .2s cubic-bezier(.22,1,.36,1),box-shadow .2s}
@media (hover:hover){.of-ticket:hover{transform:translate3d(0,-3px,0);box-shadow:0 10px 24px -12px rgba(5,46,30,.35)}}
@media (prefers-reduced-motion:reduce){.of-float,.of-twinkle,.of-orbit,.of-sk::after{animation:none!important}.of-ticket{transition:none!important}.of-ticket:hover{transform:none!important}}
`;

if (typeof document !== 'undefined') {
  const existing = document.querySelector('style[data-offers-styles]');
  if (!existing) {
    const tag = document.createElement('style');
    tag.setAttribute('data-offers-styles', 'true');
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
  css.href = 'https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&display=swap';
  css.referrerPolicy = 'no-referrer';
  document.head.append(pre1, pre2, css);
};

const LENIS_KEY = '__trLenis';
const SAVED_KEY = 'nb_saved_products';
const SAVED_MAX = 500;
const PAGE_SIZE = 12;
const SOON_DAYS = 3;
const DEALS_LIMIT = 48;
const DEALS_PER_PAGE = 8;
const OFFERS_CAP = 500;
const PRODUCTS_CAP = 500;
const QUERY_MAX = 80;
const SEARCH_DEBOUNCE = 300;
const SHOPS_LIST_MAX = 100;
const SHOP_CHIPS = 4;
const LOCALES = { en: 'en-GB', ar: 'ar-EG', fr: 'fr-FR' };
const ID_RE = /^[\w-]{1,64}$/;
const DS = { dur: 0.28, ease: 'power3.out' };
const TICKETS_GRID = 'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3';
const QUERY_OPTS = { retry: false, refetchOnWindowFocus: false };
const SORTS = ['relevance', 'best', 'ending', 'name'];
const SKELETON_ITEMS = [0, 1, 2, 3, 4, 5];
const DEAL_SKELETONS = [0, 1, 2, 3, 4, 5, 6, 7];
const DEALS_GRID = 'grid grid-cols-2 gap-3 md:grid-cols-4 lg:gap-4';
const CLEAR_PROPS = 'opacity,visibility,transform';

const PALETTES = {
  red: '#d10a0a', orange: '#ff6a13', yellow: '#ffc20e', pink: '#ff5fa2', blue: '#05598a', teal: '#0a93b5', cyan: '#2ee0ff',
};

const paletteOf = (o) => {
  const v = o.discountValue;
  if (o.discountType === 'PERCENTAGE') return v >= 50 ? PALETTES.red : v >= 25 ? PALETTES.orange : v >= 10 ? PALETTES.yellow : PALETTES.pink;
  if (o.discountType === 'FIXED_AMOUNT') return v >= 500 ? PALETTES.blue : v >= 100 ? PALETTES.teal : PALETTES.cyan;
  return PALETTES.pink;
};

const COND_NORMAL = (s) => String(s ?? '').trim().toUpperCase().slice(0, 20);

const getLenis = () => (typeof window === 'undefined' ? null : window[LENIS_KEY] || null);

const scrollToEl = (el, offset = -24) => {
  if (!el) return;
  const lenis = getLenis();
  if (lenis) lenis.scrollTo(el, { offset, duration: 1 });
  else el.scrollIntoView({ block: 'start', behavior: prefersReduced() ? 'auto' : 'smooth' });
};

const scrollToTop = () => {
  const lenis = getLenis();
  if (lenis) lenis.scrollTo(0, { duration: 1.2 });
  else window.scrollTo({ top: 0, behavior: prefersReduced() ? 'auto' : 'smooth' });
};

const useLenis = () => {
  useEffect(() => {
    if (prefersReduced() || getLenis()) return undefined;
    let lenis;
    try {
      lenis = new Lenis({
        duration: 1.1, easing: (x) => Math.min(1, 1.001 - 2 ** (-10 * x)), smoothWheel: true, touchMultiplier: 1.4, autoRaf: false,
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

const numCache = {};
const plainNum = (n, language) => {
  const loc = LOCALES[language] || 'en-GB';
  numCache[loc] ||= new Intl.NumberFormat(loc, { maximumFractionDigits: 2 });
  return numCache[loc].format(n);
};

const rtfCache = {};
const rtf = (language) => {
  const loc = LOCALES[language] || 'en-GB';
  rtfCache[loc] ||= new Intl.RelativeTimeFormat(loc, { numeric: 'auto' });
  return rtfCache[loc];
};

const dtfCache = {};
const fmtDate = (iso, language) => {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const loc = LOCALES[language] || 'en-GB';
  dtfCache[loc] ||= new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'short', year: 'numeric' });
  return dtfCache[loc].format(d);
};

const toDate = (v) => {
  if (v == null || v === '' || typeof v === 'object' || typeof v === 'boolean') return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};

const daysLeftNum = (end) => {
  const e = toDate(end);
  if (!e) return null;
  const diff = Math.ceil((e - new Date()) / 86400000);
  return diff < 0 ? null : diff;
};

const normType = (t) => {
  const s = String(t ?? '').toUpperCase();
  if (s === 'PERCENTAGE' || s === 'PERCENT') return 'PERCENTAGE';
  if (s === 'FIXED_AMOUNT' || s === 'FIXED_VALUE' || s === 'FIXED') return 'FIXED_AMOUNT';
  return '';
};

const safeId = (v) => {
  if (typeof v !== 'string' && typeof v !== 'number') return '';
  const s = String(v);
  return ID_RE.test(s) ? s : '';
};

const safeStr = (v, max) => (typeof v === 'string' || typeof v === 'number' ? clean(String(v), max) : '');
const round2 = (n) => Math.round(n * 100) / 100;
const clamp = (n, min, max) => Math.min(Math.max(n, min), max);
const numOf = (v, min, max) => {
  const n = Number(v);
  return Number.isFinite(n) ? clamp(n, min, max) : 0;
};
const shopPath = (id) => `/shops/${encodeURIComponent(id)}`;
const listOf = (res) => {
  const d = res?.data?.content ?? res?.data ?? [];
  return Array.isArray(d) ? d : EMPTY_LIST;
};

const snippetOf = (text, max = 140) => {
  const s = String(text ?? '').replace(/<[^>]*>/g, ' ').replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim();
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
  const cover = pickCover(p);
  return {
    id: p.id,
    name: clean(p.name, 120),
    categoryId: validId(p.categoryId) ? p.categoryId : null,
    categoryName: clean(p.categoryName, 40),
    shopName: clean(p.shopName, 40),
    stock: typeof p.stock === 'number' && Number.isFinite(p.stock) ? clamp(p.stock, 0, 999999) : undefined,
    price,
    finalPrice,
    saving,
    rating: numOf(p.rating ?? p.averageRating, 0, 5),
    reviews: numOf(p.reviewCount ?? p.ratingCount ?? p.reviewsCount, 0, 1e9),
    discount: price > 0 ? (saving / price) * 100 : 0,
    imageUrl: cover,
    _images: cover ? [cover] : EMPTY_LIST,
    _snippet: snippetOf(p.description),
    _ts: Date.parse(p.createdAt || p.created_at) || 0,
    _cond: COND_NORMAL(p.condition ?? p.productCondition),
  };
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
  useEffect(() => {
    const onStorage = (e) => { if (e.key === SAVED_KEY) setIds(readSaved()); };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
  const set = useMemo(() => new Set(ids), [ids]);
  return [set, toggle];
};

const normalizeOffer = (o) => {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const id = safeId(o.id);
  if (!id) return null;
  const type = normType(o.discountType);
  const raw = Math.max(0, Number(o.discountValue) || 0);
  const value = Number.isFinite(raw) ? raw : 0;
  const start = toDate(o.startDate);
  const end = toDate(o.endDate);
  return {
    id,
    name: safeStr(o.name, 120),
    description: safeStr(o.description, 600),
    discountType: type,
    discountValue: type === 'PERCENTAGE' ? Math.min(value, 100) : Math.min(value, 1e9),
    startDate: start ? start.toISOString() : null,
    endDate: end ? end.toISOString() : null,
    status: o.status === 'ACTIVE' ? 'ACTIVE' : 'INACTIVE',
    shopId: safeId(o.shopId),
    shopName: safeStr(o.shopName, 80),
  };
};

const isSoon = (o) => o.status === 'ACTIVE' && o.days !== null && o.days <= SOON_DAYS;

const FILTERS = [
  ['all', 'filterAll', () => true],
  ['percent', 'filterPercent', (o) => o.discountType === 'PERCENTAGE'],
  ['fixed', 'filterFixed', (o) => o.discountType === 'FIXED_AMOUNT'],
  ['soon', 'filterSoon', isSoon],
];
const FILTER_FN = Object.freeze(Object.fromEntries(FILTERS.map(([key, , fn]) => [key, fn])));

const SORT_FN = {
  relevance: null,
  best: (a, b) => (b.discountType === 'PERCENTAGE' ? b.discountValue : 0) - (a.discountType === 'PERCENTAGE' ? a.discountValue : 0) || b.discountValue - a.discountValue,
  ending: (a, b) => (a.days ?? 1e9) - (b.days ?? 1e9),
  name: (a, b) => a.name.localeCompare(b.name),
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
  x: (
    <>
      <circle cx="24" cy="24" r="17" fill="#fb7185" />
      <path d="M17.5 17.5l13 13M30.5 17.5l-13 13" stroke="#fff" strokeWidth="3.2" />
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
  shield: (
    <>
      <path d="M24 5l15 6v11c0 10-6 17-15 21C15 39 9 32 9 22V11Z" fill="var(--card)" />
      <path d="M24 5l15 6v11c0 10-6 17-15 21Z" fill="#39ff88" />
      <path d="M17 24l5 5 9-10" />
    </>
  ),
  tag: (
    <>
      <path d="M6 24V9a3 3 0 0 1 3-3h15l18 18-18 18Z" fill="var(--card)" />
      <path d="M24 6l18 18-9 9L15 15V6Z" fill="#39ff88" />
      <circle cx="15" cy="15" r="3" fill="var(--txt)" />
    </>
  ),
  store: (
    <>
      <path d="M8 20h32v21H8Z" fill="var(--card)" />
      <path d="M6 12h36l3 8H3Z" fill="#39ff88" />
      <path d="M20 41V30h8v11" />
    </>
  ),
  filter: (
    <>
      <path d="M6 10h36L28 26v14l-8 4V26Z" fill="#39ff88" />
    </>
  ),
  percent: (
    <>
      <circle cx="24" cy="24" r="17" fill="#39ff88" />
      <path d="M17 31l14-14" />
      <circle cx="18" cy="18" r="2.6" fill="var(--txt)" />
      <circle cx="30" cy="30" r="2.6" fill="var(--txt)" />
    </>
  ),
  coin: (
    <>
      <circle cx="24" cy="24" r="17" fill="#fcd34d" />
      <path d="M24 14v20M29 19c-1-2.5-8-3-9 1s9 3 9 7-8 4-10 1" />
    </>
  ),
  star: <path d="M24 6l5.5 11.5 12.5 1.7-9.2 8.7 2.3 12.4L24 34.2 12.9 40.3l2.3-12.4L6 19.2l12.5-1.7Z" fill="#fcd34d" />,
};

const Illo = memo(({ name, className = 'h-6 w-6' }) => (
  <svg
    viewBox="0 0 48 48" className={className} aria-hidden="true" focusable="false" fill="none"
    stroke="var(--txt)" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round"
  >
    <ellipse cx="24" cy="45" rx="13" ry="1.6" fill="var(--txt)" stroke="none" opacity=".1" />
    {ILLO[name] || ILLO.package}
  </svg>
));

const Sk = memo(({ className = '' }) => <div aria-hidden="true" className={`of-sk ${className}`} />);

const TicketArt = memo(({ color, pct }) => (
  <svg
    viewBox="0 0 96 96" aria-hidden="true" focusable="false" fill="none"
    className="h-16 w-16 flex-none overflow-visible xl:h-20 xl:w-20" stroke="var(--tx)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"
  >
    <ellipse cx="48" cy="90" rx="32" ry="3.500" fill="var(--tx)" stroke="none" opacity=".12" />
    <g className="of-float">
      <path d="M32 16h56" strokeDasharray="3 5" strokeWidth="2.400" />
      <g strokeWidth="2.600">
        <circle cx="8" cy="9" r="4" fill="var(--card)" />
        <circle cx="8" cy="23" r="4" fill="var(--card)" />
        <path d="M11 11l17 10M11 21l17-10" />
      </g>
      <rect x="8" y="32" width="80" height="48" rx="12" fill="var(--card)" />
      <path
        d={pct ? 'M8 44a12 12 0 0 1 12-12h28v48H20A12 12 0 0 1 8 68Z' : 'M8 44a12 12 0 0 1 12-12h28v48H20A12 12 0 0 1 8 68Z'}
        fill={pct ? '#39ff88' : '#fcd34d'}
      />
      <circle cx="48" cy="32" r="6" fill="var(--sf)" />
      <circle cx="48" cy="80" r="6" fill="var(--sf)" />
      <path d="M48 40v32" strokeDasharray="3 5" strokeWidth="2.400" />
      {pct ? (
        <>
          <path d="M20 70l18-28" strokeWidth="4" />
          <circle cx="21" cy="47" r="5" fill="var(--tx)" stroke="none" />
          <circle cx="37" cy="65" r="5" fill="var(--tx)" stroke="none" />
        </>
      ) : (
        <>
          <circle cx="28" cy="56" r="14" fill="#fde68a" />
          <path d="M28 48v16M33 52c-1-3-10-3-10 1s10 2 10 6-9 4-10 1" strokeWidth="2.400" />
        </>
      )}
      <path d="M58 44v24M63 44v24M68 44v24M75 44v24M80 44v24" strokeWidth="2.600" />
      <circle cx="82" cy="30" r="11" fill={color} />
      <path d="M82 23l2 4.600 5 .5-3.800 3.400 1.100 4.900-4.300-2.600-4.300 2.600 1.100-4.900-3.800-3.400 5-.5Z" fill="#ffffff" strokeWidth="1.600" />
    </g>
    <path className="of-twinkle" d="M72 4l1.800 4.200 4.200 1.800-4.200 1.800L72 16l-1.800-4.200L66 10l4.200-1.800Z" fill="#39ff88" strokeWidth="2" />
  </svg>
));

const Sparkle = ({ x, y, s = 1, delay = 0, fill: f = '#39ff88' }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path
      className="of-twinkle" style={{ animationDelay: `${delay}s` }}
      d="M0 -9 C1 -3 3 -1 9 0 C3 1 1 3 0 9 C-1 3 -3 1 -9 0 C-3 -1 -1 -3 0 -9 Z"
      fill={f} stroke="var(--tx)" strokeWidth="1.6" strokeLinejoin="round"
    />
  </g>
);

const StateArt = memo(({ variant }) => (
  <svg viewBox="0 0 240 200" className="h-40 w-auto max-w-full sm:h-48" aria-hidden="true" focusable="false" fill="none">
    <circle cx="120" cy="96" r="80" fill="var(--soft)" />
    <circle className="of-orbit" cx="120" cy="96" r="58" stroke="var(--acc)" strokeOpacity=".5" strokeWidth="2" strokeDasharray="4 7" />
    <ellipse cx="120" cy="178" rx="58" ry="7" fill="var(--tx)" opacity=".12" />
    <Sparkle x={44} y={62} />
    <Sparkle x={198} y={48} s={0.7} delay={0.8} fill="var(--card)" />
    <Sparkle x={204} y={134} s={0.9} delay={1.4} />
    <circle cx="38" cy="130" r="5" fill="var(--card)" stroke="var(--tx)" strokeWidth="2" />
    {variant === 'search' && (
      <g className="of-float" stroke="var(--tx)" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
        <circle cx="112" cy="90" r="38" fill="var(--card)" />
        <circle cx="112" cy="90" r="26" fill="#39ff88" fillOpacity=".35" />
        <path d="M140 118l26 26" strokeWidth="9" />
        <path d="M98 90h28" />
      </g>
    )}
    {variant === 'error' && (
      <g className="of-float">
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

const Ticket = memo(({ offer, language, t }) => {
  const color = paletteOf(offer);
  const isPct = offer.discountType === 'PERCENTAGE';
  const isFixed = offer.discountType === 'FIXED_AMOUNT';
  const active = offer.status === 'ACTIVE';
  const has = offer.discountValue > 0;
  const remaining = offer.days === null ? null : rtf(language).format(offer.days, 'day');
  const urgent = isSoon(offer);
  const shopHref = offer.shopId ? shopPath(offer.shopId) : null;
  const start = fmtDate(offer.startDate, language);
  const end = fmtDate(offer.endDate, language);
  const period = start && end ? `${start} – ${end}` : end ? `${t('validUntil')} ${end}` : start ? `${t('validFrom')} ${start}` : t('noEndDate');
  return (
    <article data-card aria-label={offer.name} className={`of-ticket ${CARD} relative flex h-full min-w-0 flex-col overflow-hidden rounded-xl ${active ? '' : 'opacity-70'}`}>
      <div className="flex items-center gap-3 p-3 xl:gap-4 xl:p-4">
        <TicketArt color={color} pct={isPct} />
        <div className="min-w-0 flex-1">
          {has ? (
            <p dir="ltr" className="flex items-baseline gap-1 text-2xl font-black leading-none tabular-nums rtl:justify-end xl:text-3xl">
              {isFixed && <span className="text-base font-extrabold">EGP</span>}
              <span>{plainNum(offer.discountValue, language)}</span>
              {isPct && <span>%</span>}
            </p>
          ) : (
            <p className="text-xl font-black leading-none xl:text-2xl">{t('coupon')}</p>
          )}
          <p className="mt-1.5 text-xs font-bold uppercase tracking-wide text-[color:var(--mu)] rtl:tracking-normal">{has ? t('off') : t('ticketsTitle')}</p>
        </div>
        <span className={`inline-flex flex-none items-center self-start rounded-full border-2 border-solid px-2 py-0.5 text-[11px] font-bold ${active ? 'border-[#39ff88] bg-[#39ff88] text-[#052e1e]' : 'border-[#fb7185] bg-[#fb7185] text-[#4c0519]'}`}>
          {active ? t('active') : t('inactive')}
        </span>
      </div>

      <div aria-hidden="true" className="relative h-0">
        <span className="absolute -start-2.5 -top-2.5 h-5 w-5 rounded-full border border-solid border-[color:var(--ln)] bg-[color:var(--pg)]" />
        <span className="absolute -end-2.5 -top-2.5 h-5 w-5 rounded-full border border-solid border-[color:var(--ln)] bg-[color:var(--pg)]" />
        <div className="mx-5 border-t-2 border-dashed border-[color:var(--ln)]" />
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-2.5 p-3 xl:p-4">
        <h3 className="line-clamp-1 text-base font-bold leading-snug">{offer.name}</h3>
        <p className="line-clamp-2 min-h-[2.5rem] text-sm leading-5 text-[color:var(--mu)]">{offer.description || t('descriptionFallback')}</p>
        <div className="mt-auto flex items-center gap-2.5 rounded-lg border border-solid border-[color:var(--ln)] bg-[color:var(--sf2)] p-2">
          <Illo name="calendar" className="h-8 w-8 flex-none" />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold text-[color:var(--mu)]">{t('validPeriod')}</p>
            <p dir="auto" className="truncate text-xs font-bold tabular-nums">{period}</p>
          </div>
          {remaining && (
            <span className={`inline-flex flex-none items-center gap-1 text-xs font-bold ${urgent ? 'text-[color:var(--warn)]' : 'text-[color:var(--mu)]'}`}>
              <Illo name="clock" className="h-5 w-5" />{remaining}
            </span>
          )}
        </div>
        {offer.shopName && (
          shopHref ? (
            <Link to={shopHref} className={`${TEXT_LINK} flex min-w-0 items-center gap-2 text-xs font-bold`}>
              <Illo name="store" className="h-6 w-6 flex-none" /><span className="truncate">{offer.shopName}</span>
            </Link>
          ) : (
            <span className="flex min-w-0 items-center gap-2 text-xs font-bold">
              <Illo name="store" className="h-6 w-6 flex-none" /><span className="truncate">{offer.shopName}</span>
            </span>
          )
        )}
      </div>
    </article>
  );
});

const TicketSkeleton = memo(() => (
  <div aria-hidden="true" className={`${CARD} flex flex-col gap-3 rounded-xl p-4`}>
    <div className="flex items-center gap-3"><Sk className="h-16 w-16 !rounded-2xl xl:h-20 xl:w-20" /><div className="flex-1 space-y-2"><Sk className="h-7 w-24" /><Sk className="h-3 w-16" /></div></div>
    <Sk className="h-4 w-2/3" />
    <Sk className="h-3 w-full" />
    <Sk className="h-12 w-full" />
  </div>
));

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

const DealsGrid = memo(({
  items, total, pending, isRTL, t, ct, saved, onSave, onAddToCart, page, totalPages, onPage, busy,
}) => (
  <div>
    <div className="mb-3 flex items-end justify-between gap-3 sm:mb-4">
      <div className="flex min-w-0 items-center gap-3">
        <Illo name="percent" className="h-11 w-11 flex-none sm:h-12 sm:w-12" />
        <div className="min-w-0">
          <h2 className="truncate text-lg font-bold leading-7 tracking-[-0.01em] rtl:tracking-normal sm:text-xl">
            {t('topDeals')}
            {total > 0 && <span dir="ltr" className="ms-2 text-xs font-semibold tabular-nums text-[color:var(--mu)]">({total})</span>}
          </h2>
          <p className="mt-0.5 line-clamp-1 text-xs font-medium text-[color:var(--mu)]">{t('topDealsHint')}</p>
        </div>
      </div>
    </div>
    <div aria-busy={pending || busy} className={`${DEALS_GRID} transition-opacity duration-200 motion-reduce:transition-none ${busy ? 'opacity-60' : ''}`}>
      {pending && items.length === 0
        ? DEAL_SKELETONS.map((i) => <div key={i} aria-hidden="true" className="min-w-0"><ProductCardSkeleton /></div>)
        : items.map((p, i) => (
          <div key={p.id} data-reveal className="h-full min-w-0">
            <ProductCard
              product={p} t={ct} isRTL={isRTL} isSaved={saved.has(p.id)} onSave={onSave} onAddToCart={onAddToCart} priority={i < 4}
            />
          </div>
        ))}
    </div>
    {totalPages > 1 && (
      <div className="flex justify-center pt-6">
        <Pager
          page={page}
          totalPages={totalPages}
          onChange={onPage}
          pending={busy}
          navLabel={`${t('topDeals')} – ${t('pagination')}`}
          prevLabel={t('prevPage')}
          nextLabel={t('nextPage')}
        />
      </div>
    )}
  </div>
));

const FilterPanel = memo(({
  t, type, typeOptions, onType, onClearType, shopOptions, selectedShops, toggleShop, clearShops, activeOnly, setActiveOnly, onClearActive,
}) => {
  const clearLabel = t('clearGroup');
  return (
    <div className="w-full min-w-0 max-w-full">
      <FilterGroup
        art={<Illo name="tag" className="h-6 w-6 flex-none" />} title={t('offerType')}
        showClear={type !== 'all'} onClear={onClearType} clearLabel={clearLabel}
      >
        <SortList label={t('offerType')} value={type} onChange={onType} options={typeOptions} />
      </FilterGroup>
      {shopOptions.length > 0 && (
        <FilterGroup
          art={<Illo name="store" className="h-6 w-6 flex-none" />} title={t('shopsGroup')} count={selectedShops.length}
          showClear={selectedShops.length > 0} onClear={clearShops} clearLabel={clearLabel}
        >
          <FilterOptionList
            searchable
            searchPlaceholder={t('searchShops')}
            searchLabel={t('shopsGroup')}
            options={shopOptions}
            selected={selectedShops}
            onToggle={toggleShop}
            showMoreLabel={t('showMore')}
            showLessLabel={t('showLess')}
            emptyLabel={t('noResultsShort')}
          />
        </FilterGroup>
      )}
      <FilterGroup
        art={<Illo name="shield" className="h-6 w-6 flex-none" />} title={t('availability')} count={activeOnly ? 1 : 0}
        showClear={activeOnly} onClear={onClearActive} clearLabel={clearLabel}
      >
        <FilterSwitch label={t('activeOnly')} checked={activeOnly} onChange={setActiveOnly} />
      </FilterGroup>
    </div>
  );
});

const OFFER_TIPS = [
  { art: 'tag', title: 'tipPick', text: 'tipPickText' },
  { art: 'calendar', title: 'tipValid', text: 'tipValidText' },
  { art: 'coin', title: 'tipSave', text: 'tipSaveText' },
];

const OffersScene = memo(() => (
  <svg viewBox="0 0 480 300" className="h-auto max-h-72 w-full" aria-hidden="true" focusable="false" fill="none">
    <circle cx="240" cy="150" r="126" fill="var(--soft)" />
    <circle className="of-orbit" cx="240" cy="150" r="104" stroke="var(--acc)" strokeOpacity=".5" strokeWidth="2" strokeDasharray="4 7" />
    <ellipse cx="240" cy="276" rx="150" ry="9" fill="var(--tx)" opacity=".12" />
    <Sparkle x={70} y={70} />
    <Sparkle x={420} y={60} s={0.8} delay={0.7} fill="var(--card)" />
    <Sparkle x={440} y={190} s={0.9} delay={1.3} />
    <g stroke="var(--tx)" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
      <g className="of-float">
        <rect x="110" y="86" width="260" height="124" rx="18" fill="var(--card)" />
        <path d="M110 104a18 18 0 0 1 18-18h122v124H128a18 18 0 0 1-18-18Z" fill="#39ff88" />
        <circle cx="250" cy="86" r="12" fill="var(--soft)" />
        <circle cx="250" cy="210" r="12" fill="var(--soft)" />
        <path d="M250 104v88" strokeDasharray="5 7" strokeWidth="3" />
        <path d="M156 178l50-56" strokeWidth="6" />
        <circle cx="162" cy="130" r="8" fill="var(--tx)" />
        <circle cx="200" cy="170" r="8" fill="var(--tx)" />
        <rect x="274" y="112" width="72" height="12" rx="6" fill="var(--soft)" strokeWidth="3" />
        <rect x="274" y="134" width="48" height="10" rx="5" fill="var(--soft)" strokeWidth="3" />
        <path d="M276 166v26M286 166v26M294 166v26M306 166v26M314 166v26M326 166v26M340 166v26" strokeWidth="3" />
      </g>
      <g className="of-float" style={{ animationDelay: '.6s' }}>
        <path d="M338 214h70l6 58h-82Z" fill="#fcd34d" />
        <path d="M356 214v-12a16 16 0 0 1 32 0v12" />
        <circle cx="373" cy="244" r="8" fill="#39ff88" />
      </g>
      <g className="of-float" style={{ animationDelay: '1.2s' }}>
        <rect x="62" y="226" width="64" height="46" rx="6" fill="#fb7185" />
        <rect x="56" y="210" width="76" height="18" rx="6" fill="#39ff88" />
        <path d="M94 210v62" />
        <path d="M94 210c-14-18-30-6-18 0M94 210c14-18 30-6 18 0" />
      </g>
      <g className="of-float" style={{ animationDelay: '.3s' }}>
        <circle cx="404" cy="108" r="20" fill="#fcd34d" />
        <path d="M404 98v20M409 102c-1-3-10-3-10 1s10 3 10 7-9 4-11 1" strokeWidth="3" />
      </g>
      <circle cx="86" cy="140" r="12" fill="#fcd34d" />
    </g>
  </svg>
));

const OffersArt = memo(({ t }) => (
  <section aria-label={t('illoTitle')} className={`mt-16 overflow-hidden rounded-3xl ${CARD}`}>
    <div className="grid items-center gap-6 p-6 sm:p-10 lg:grid-cols-2">
      <div className="min-w-0 space-y-3">
        <h2 className="text-2xl font-bold leading-tight tracking-[-0.01em] rtl:tracking-normal sm:text-3xl">{t('illoTitle')}</h2>
        <p className="max-w-md text-sm font-medium leading-relaxed text-[color:var(--mu)] sm:text-base">{t('illoText')}</p>
      </div>
      <OffersScene />
    </div>
    <ul className="grid gap-3 border-t border-solid border-[color:var(--ln)] p-4 sm:grid-cols-3 sm:p-6">
      {OFFER_TIPS.map(({ art, title, text }) => (
        <li key={title} className="flex items-center gap-3 rounded-lg border border-solid border-[color:var(--ln)] bg-[color:var(--sf2)] p-3">
          <Illo name={art} className="h-11 w-11 flex-none" />
          <div className="min-w-0">
            <p className="text-sm font-bold">{t(title)}</p>
            <p className="mt-0.5 text-xs font-medium text-[color:var(--mu)]">{t(text)}</p>
          </div>
        </li>
      ))}
    </ul>
  </section>
));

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
            className="inline-flex h-10 w-10 flex-none cursor-pointer items-center justify-center rounded-full border border-solid border-[color:var(--ln)] bg-[color:var(--sf)] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ring)]"
          >
            <FiX aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>
        <div data-lenis-prevent data-sheet-body className="fk-scroll min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
        <div className="flex flex-none gap-3 border-t border-solid border-[color:var(--ln)] p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {hasFilters && (
            <button
              type="button" onClick={onClear}
              className="inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-xl border border-solid border-[color:var(--ln)] bg-[color:var(--sf)] px-4 text-sm font-bold focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ring)]"
            >
              {clearLabel}
            </button>
          )}
          <button type="button" onClick={requestClose} className={`${BTN_PRIMARY} flex-[2]`}>{applyLabel}</button>
        </div>
      </div>
    </div>
  );
});

const FilterSkeleton = memo(() => (
  <div aria-hidden="true" className="space-y-6 self-start rounded-3xl border border-solid border-[color:var(--ln)] bg-[color:var(--sf)] p-5">
    <Sk className="h-7 w-28" />
    {[0, 1, 2].map((g) => (
      <div key={g} className="space-y-2"><Sk className="h-5 w-24" />{[0, 1, 2].map((r) => <Sk key={r} className="h-9 w-full" />)}</div>
    ))}
  </div>
));

const ToolbarSkeleton = memo(() => (
  <div aria-hidden="true" className="mb-6 space-y-4">
    <div className="flex flex-wrap items-center gap-3"><Sk className="h-8 w-48" /><Sk className="h-14 min-w-0 flex-1 !rounded-full" /><Sk className="h-14 w-56 !rounded-full" /></div>
  </div>
));

const OffersContent = memo(({ darkMode }) => {
  const language = useAppLanguage();
  const dir = languageDirection(language);
  const isRTL = dir === 'rtl';
  const navigate = useNavigate();
  const t = useCallback((key, vars) => tr(language, key, vars), [language]);
  const ct = useCallback((key, vars) => cardTr(language, key, vars), [language]);
  const token = useAuthGuard();
  const isDesktop = useIsDesktop();
  const showTop = useBackToTop();
  const [isPending, startTransition] = useTransition();
  useScrollTopOnEnter();
  useLenis();

  const [saved, toggleSaved] = useSavedProducts();
  const [query, setQuery] = useState('');
  const [type, setType] = useState('all');
  const [selectedShops, setSelectedShops] = useState([]);
  const [activeOnly, setActiveOnly] = useState(false);
  const [sortBy, setSortBy] = useState('relevance');
  const [page, setPage] = useState(1);
  const [dealsPage, setDealsPage] = useState(1);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const rootRef = useRef(null);
  const listRef = useRef(null);
  const gridRef = useRef(null);
  const dealsRef = useRef(null);
  const barRef = useRef(null);
  const navOffset = useNavOffset(rootRef);

  useScrollProgress(barRef);
  useEffect(() => { if (language === 'ar') ensureCairo(); }, [language]);
  useEffect(() => { document.title = `${tr(language, 'activeOffers')} | Tech-Restore`; }, [language]);
  useEffect(() => { if (isDesktop) setDrawerOpen(false); }, [isDesktop]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || prefersReduced()) return undefined;
    const ctx = gsap.context(() => {
      gsap.from('[data-hero]', { opacity: 0, y: 12, duration: DS.dur, ease: DS.ease, clearProps: 'opacity,transform' });
    }, root);
    return () => ctx.revert();
  }, []);

  const { data: offers = EMPTY_LIST, isPending: offersPending, isError, isFetching, error, refetch } = useQuery({
    ...QUERY_OPTS,
    queryKey: ['offers'],
    queryFn: async ({ signal }) => {
      const res = await api.get('/api/users/offers', { headers: authHeaders(), signal });
      const seen = new Set();
      const out = [];
      for (const item of listOf(res)) {
        if (out.length >= OFFERS_CAP) break;
        const o = normalizeOffer(item);
        if (o && !seen.has(o.id)) { seen.add(o.id); out.push(o); }
      }
      return out;
    },
    enabled: !!token,
    staleTime: 2 * 60 * 1000,
  });

  const loading = !token || offersPending;

  const { data: deals = EMPTY_LIST, isPending: dealsPending } = useQuery({
    ...QUERY_OPTS,
    queryKey: ['dealProducts'],
    queryFn: async ({ signal }) => {
      const list = listOf(await api.get('/api/products', { signal }));
      const out = [];
      const max = Math.min(list.length, PRODUCTS_CAP);
      for (let i = 0; i < max; i += 1) {
        const p = list[i];
        if (!p || typeof p !== 'object' || p.deleted || (Number(p.stock) || 0) <= 0) continue;
        const d = normalizeProduct(p);
        if (d && d.name && d.saving > 0 && Math.round(d.discount) >= 1) out.push(d);
      }
      out.sort((a, b) => b.discount - a.discount || b._ts - a._ts);
      return out.slice(0, DEALS_LIMIT);
    },
    staleTime: 5 * 60 * 1000,
  });

  useEffect(() => {
    if (isError && isUnauthorized(error)) expireSession(navigate);
  }, [isError, error, navigate]);

  const handleAddToCart = useCallback(async (product) => {
    if (product?.id == null || !validId(product.id)) return false;
    if (!useAuthStore.getState().accessToken) {
      const Swal = await loadSwal();
      const r = await Swal.fire({
        title: ct('loginRequiredTitle'), text: ct('loginRequiredText'), icon: 'info', showCancelButton: true, confirmButtonText: ct('goToLogin'),
      });
      if (r.isConfirmed) navigate('/login');
      return false;
    }
    try {
      const res = await api.post('/api/cart/items', { productId: product.id, quantity: 1 });
      if (res.status < 200 || res.status >= 300) throw new Error('Unexpected response');
      window.dispatchEvent(new Event('cart:updated'));
      toast({ icon: 'success', title: ct('addedTitle'), text: ct('addedToCart', { name: clean(product.name, 60) }), timer: 2800 });
      return true;
    } catch (err) {
      const serverMsg = clean(err?.response?.data?.message, 120);
      toast({ icon: 'error', title: ct('errorTitle'), text: serverMsg || ct('addToCartFailed'), timer: 3500 });
      return false;
    }
  }, [navigate, ct]);

  const prepared = useMemo(
    () => offers.map((o) => ({ ...o, days: daysLeftNum(o.endDate), hay: fold(`${o.name} ${o.description} ${o.shopName}`) })),
    [offers],
  );

  const term = useMemo(() => fold(query).replace(/\s+/g, ' ').trim(), [query]);

  const shopList = useMemo(() => {
    const map = new Map();
    for (const o of prepared) {
      if (!o.shopId || !o.shopName) continue;
      const cur = map.get(o.shopId);
      if (cur) cur.count += 1;
      else map.set(o.shopId, { id: o.shopId, name: o.shopName, count: 1 });
    }
    return [...map.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, SHOPS_LIST_MAX);
  }, [prepared]);

  const shopOptions = useMemo(() => shopList.map((s) => ({ value: s.id, label: s.name, count: s.count })), [shopList]);
  const chipShops = useMemo(() => shopList.slice(0, SHOP_CHIPS), [shopList]);

  const searched = useMemo(() => {
    let list = term ? prepared.filter((o) => o.hay.includes(term)) : prepared;
    if (selectedShops.length) list = list.filter((o) => selectedShops.includes(o.shopId));
    if (activeOnly) list = list.filter((o) => o.status === 'ACTIVE');
    return list;
  }, [prepared, term, selectedShops, activeOnly]);

  const counts = useMemo(() => {
    const out = Object.create(null);
    for (const [key, , fn] of FILTERS) out[key] = searched.reduce((n, o) => n + (fn(o) ? 1 : 0), 0);
    return out;
  }, [searched]);

  const typeOptions = useMemo(
    () => FILTERS.map(([key, labelKey]) => ({ value: key, label: t(labelKey), count: counts[key] })),
    [counts, t],
  );

  const filtered = useMemo(() => {
    const list = searched.filter(FILTER_FN[type] || FILTER_FN.all);
    const fn = SORT_FN[sortBy];
    if (fn) list.sort(fn);
    return list;
  }, [searched, type, sortBy]);

  useEffect(() => { setPage(1); }, [term, type, selectedShops, activeOnly, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paged = useMemo(() => filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE), [filtered, safePage]);
  const pageKey = useMemo(() => `${safePage}:${paged.map((o) => o.id).join(',')}`, [safePage, paged]);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid || prefersReduced()) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo('[data-card]', { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: DS.dur, ease: DS.ease, stagger: 0.05, clearProps: 'opacity,transform' });
    }, grid);
    return () => ctx.revert();
  }, [pageKey]);

  const dealsPages = Math.max(1, Math.ceil(deals.length / DEALS_PER_PAGE));
  const safeDealsPage = Math.min(dealsPage, dealsPages);
  const pagedDeals = useMemo(
    () => deals.slice((safeDealsPage - 1) * DEALS_PER_PAGE, safeDealsPage * DEALS_PER_PAGE),
    [deals, safeDealsPage],
  );
  const dealsKey = pagedDeals.map((p) => p.id).join(',');
  useEffect(() => {
    const el = dealsRef.current;
    if (!el || !dealsKey || prefersReduced()) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo('[data-reveal]', { autoAlpha: 0, y: 14 }, {
        autoAlpha: 1, y: 0, duration: DS.dur, ease: DS.ease, stagger: 0.05, clearProps: CLEAR_PROPS,
      });
    }, el);
    return () => ctx.revert();
  }, [dealsKey]);

  const activeCount = (query ? 1 : 0) + (type !== 'all' ? 1 : 0) + selectedShops.length + (activeOnly ? 1 : 0);
  const hasFilters = activeCount > 0;
  const showError = isError && !isUnauthorized(error);
  const hasOffers = offers.length > 0;
  const showTools = !loading && !showError && hasOffers;
  const showSidebar = isDesktop && (loading || showTools);
  const showFilterButton = !isDesktop && showTools;
  const showDeals = dealsPending || deals.length > 0;
  const chipKey = `${chipShops.length}:${showFilterButton}:${selectedShops.length}`;

  const changePage = useCallback((p) => {
    startTransition(() => setPage(clamp(Math.floor(Number(p)) || 1, 1, totalPages)));
    scrollToEl(listRef.current);
  }, [totalPages]);
  const changeDealsPage = useCallback((p) => {
    startTransition(() => setDealsPage(clamp(Math.floor(Number(p)) || 1, 1, dealsPages)));
    scrollToEl(dealsRef.current);
  }, [dealsPages]);
  const changeType = useCallback((v) => setType(Object.prototype.hasOwnProperty.call(FILTER_FN, v) ? v : 'all'), []);
  const clearType = useCallback(() => setType('all'), []);
  const toggleShop = useCallback((id) => setSelectedShops((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id])), []);
  const clearShops = useCallback(() => setSelectedShops([]), []);
  const toggleActive = useCallback(() => setActiveOnly((v) => !v), []);
  const clearActive = useCallback(() => setActiveOnly(false), []);
  const clearAll = useCallback(() => { setQuery(''); setType('all'); setSelectedShops([]); setActiveOnly(false); setSortBy('relevance'); setPage(1); }, []);
  const onSort = useCallback((v) => setSortBy(SORTS.includes(v) ? v : 'relevance'), []);
  const openDrawer = useCallback(() => setDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  const sortOptions = useMemo(() => [
    { value: 'relevance', label: t('sortRelevance') },
    { value: 'best', label: t('sortBest') },
    { value: 'ending', label: t('sortEnding') },
    { value: 'name', label: t('sortName') },
  ], [t]);

  const panelProps = {
    t, type, typeOptions, onType: changeType, onClearType: clearType, shopOptions, selectedShops, toggleShop, clearShops,
    activeOnly, setActiveOnly, onClearActive: clearActive,
  };

  const railChips = showFilterButton ? (
    <div className="min-w-0 flex-1 basis-full">
      <ChipRail isRTL={isRTL} prevLabel={t('scrollPrev')} nextLabel={t('scrollNext')} depKey={chipKey}>
        <Chip onClick={openDrawer} ariaHaspopup="dialog" icon={<FiSliders aria-hidden="true" className="h-4 w-4" />}>
          {t('filters')}
          {activeCount > 0 && <CountBadge count={activeCount} />}
        </Chip>
        {FILTERS.slice(1).map(([key, labelKey]) => (
          <Chip key={key} active={type === key} onClick={() => changeType(type === key ? 'all' : key)}>{t(labelKey)}</Chip>
        ))}
        <Chip active={activeOnly} onClick={toggleActive}>{t('activeOnly')}</Chip>
        {chipShops.map((s) => (
          <Chip key={s.id} active={selectedShops.includes(s.id)} onClick={() => toggleShop(s.id)}>{s.name}</Chip>
        ))}
      </ChipRail>
    </div>
  ) : null;

  return (
    <div ref={rootRef} dir={dir} lang={language} className={`of ${darkMode ? 'of-dark' : ''} min-h-screen [overflow-x:clip]`}>
      <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-[1200] h-1">
        <div ref={barRef} className="h-full origin-left bg-[#39ff88] rtl:origin-right" style={{ transform: 'scaleX(0)' }} />
      </div>
      <Toaster darkMode={darkMode} />

      <main
        style={{ paddingTop: navOffset || undefined }}
        className="mx-auto max-w-[1680px] px-4 pb-28 sm:px-6 md:pb-16 lg:px-10"
        aria-busy={loading || isPending}
      >
        <h1 className="sr-only">{t('activeOffers')}</h1>

        <div data-hero className={`grid gap-x-8 gap-y-4 pt-4 sm:pt-6 ${showSidebar ? 'lg:grid-cols-[17rem_minmax(0,1fr)]' : ''}`}>
          {showSidebar && (
            <div className="self-start lg:sticky" style={{ top: navOffset + 16 }}>
              {loading ? <FilterSkeleton /> : (
                <div
                  data-lenis-prevent
                  className="fk-scroll overflow-y-auto rounded-3xl"
                  style={{ maxHeight: `calc(100vh - ${navOffset + 32}px)` }}
                >
                  <FilterSidebar
                    label={t('filters')}
                    title={t('filters')}
                    icon={<Illo name="filter" className="h-8 w-8 flex-none" />}
                    bodyClassName="p-5"
                  >
                    <FilterPanel {...panelProps} />
                  </FilterSidebar>
                </div>
              )}
            </div>
          )}

          <div className="min-w-0">
          {showDeals && (
            <section ref={dealsRef} className="mb-8" aria-label={t('topDeals')}>
              <DealsGrid
                items={pagedDeals} total={deals.length} pending={dealsPending} isRTL={isRTL} t={t} ct={ct}
                saved={saved} onSave={toggleSaved} onAddToCart={handleAddToCart}
                page={safeDealsPage} totalPages={dealsPages} onPage={changeDealsPage} busy={isPending}
              />
            </section>
          )}
          <section ref={listRef} className="scroll-mt-6" aria-label={t('ticketsTitle')}>
            {loading && <ToolbarSkeleton />}

            {showTools && (
              <FilterToolbar
                count={plainNum(filtered.length, language)}
                countLabel={t('results')}
                hasFilters={hasFilters}
                onClearAll={clearAll}
                clearAllLabel={t('clearAll')}
                lead={<Illo name="tag" className="h-10 w-10 flex-none" />}
                below={railChips}
              >
                <SearchField
                  value={query}
                  onChange={setQuery}
                  placeholder={t('search')}
                  ariaLabel={t('search')}
                  clearLabel={t('clearSearch')}
                  max={QUERY_MAX}
                  delay={SEARCH_DEBOUNCE}
                />
                <Dropdown
                  tall
                  value={sortBy}
                  onChange={onSort}
                  options={sortOptions}
                  label={t('sortBy')}
                  icon={<FiList aria-hidden="true" className="h-4 w-4 flex-shrink-0 text-[color:var(--mu)]" />}
                  className="min-w-0 flex-1 sm:w-64 sm:flex-none"
                />
              </FilterToolbar>
            )}

            <div id="of-panel" className={`transition-opacity duration-200 motion-reduce:transition-none ${isPending ? 'opacity-60' : ''}`}>
              {loading ? (
                <div className={TICKETS_GRID} role="status" aria-busy="true" aria-label={t('loading')}>
                  {SKELETON_ITEMS.map((i) => <TicketSkeleton key={i} />)}
                </div>
              ) : showError ? (
                <StateBox variant="error" label={t('loadFail')} onRetry={refetch} fetching={isFetching} retryLabel={t('tryAgain')} />
              ) : !hasOffers ? (
                <StateBox variant="search" label={t('noActive')} />
              ) : paged.length === 0 ? (
                <StateBox variant="search" label={t('noMatch')} hint={t('tryRemoveFilter')} onRetry={clearAll} retryLabel={t('clearAll')} />
              ) : (
                <>
                  <div ref={gridRef} className={`${TICKETS_GRID} of-grid`}>
                    {paged.map((o) => <Ticket key={o.id} offer={o} language={language} t={t} />)}
                  </div>
                  <div className="flex justify-center pt-8">
                    <Pager
                      page={safePage}
                      totalPages={totalPages}
                      onChange={changePage}
                      pending={isPending}
                      navLabel={t('pagination')}
                      prevLabel={t('prevPage')}
                      nextLabel={t('nextPage')}
                    />
                  </div>
                </>
              )}
            </div>
          </section>
          </div>
        </div>

        <OffersArt t={t} />
      </main>

      <div className={`fixed bottom-5 end-5 z-40 transition-[opacity,transform,visibility] duration-300 motion-reduce:transition-none ${showTop ? 'visible translate-y-0 opacity-100' : 'invisible translate-y-4 opacity-0'}`}>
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
          applyLabel={t('showOffers', { count: plainNum(filtered.length, language) })}
          hasFilters={hasFilters}
          onClear={clearAll}
        >
          <FilterPanel {...panelProps} />
        </FilterSheet>
      )}
    </div>
  );
});

export { queryClient };
export default function Offers(props) {
  return (
    <QueryClientProvider client={queryClient}>
      <OffersContent darkMode={!!props.darkMode} />
    </QueryClientProvider>
  );
}