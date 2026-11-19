import React, {
  useState, useRef, useEffect, useLayoutEffect, useCallback, memo, useMemo, useId, Suspense, lazy,
} from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  FiArrowRight, FiMapPin, FiPhone, FiPlus, FiCheck, FiArrowUp, FiAlertCircle,
  FiTool, FiTag, FiHeart, FiAlertTriangle, FiRefreshCw, FiWifiOff,
  FiShoppingBag, FiChevronLeft, FiChevronRight,
} from 'react-icons/fi';
import {
  RiStarFill, RiCookieLine, RiStore2Line, RiShoppingBag3Fill, RiToolsFill,
} from 'react-icons/ri';
import { useQuery, QueryClientProvider } from '@tanstack/react-query';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import '@fontsource/poppins/latin-400.css';
import '@fontsource/poppins/latin-500.css';
import '@fontsource/poppins/latin-600.css';
import '@fontsource/poppins/latin-700.css';
import '@fontsource/poppins/latin-800.css';
import poppins400 from '@fontsource/poppins/files/poppins-latin-400-normal.woff2';
import poppins700 from '@fontsource/poppins/files/poppins-latin-700-normal.woff2';
import '../common/styles/style.css';
import api from '../common/api/api';
import {
  resolveImageSrc, useResolvedImage, resolveLogoSources, rawLogoOf, rememberLogoSource,
} from '../common/utils/productutils';
import queryClient from '../common/utils/queryClient';
import useAuthStore from '../common/store/Auth';
import { recoverGoogleSession } from '../common/utils/googleSession';
import { redirectFor } from '../common/utils/authSession';
import { warmImages, readLogoEntry, writeLogo, LOGO_STALE_MS } from '../common/utils/imageCache';
import { money } from '../components/user/Device3D';
import { StorefrontIllustration, loadSwal, clean, useBackToTop } from '../components/user/ListingKit';
import { EXTRAS_CSS, Toaster, toast } from '../components/user/UiExtras';
import enTranslations from '../locales/en/translation.json';
import arTranslations from '../locales/ar/translation.json';
import frTranslations from '../locales/fr/translation.json';
import { useAppLanguage, languageDirection } from '../common/utils/useAppLanguage';
import HeroShowcase from '../components/user/Hero';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

if (typeof document !== 'undefined') {
  [poppins400, poppins700].forEach((href) => {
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

const loadService = () => import('../components/user/Service');
const loadComponents = () => import('../components');
const makeOffersSlider = () => lazy(() => loadComponents().then((m) => ({ default: m.OffersSlider })));

const prefersReduced = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
  && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let lenisInstance = null;

const scrollToTop = () => {
  if (lenisInstance) {
    lenisInstance.scrollTo(0, { duration: 1.2 });
    return;
  }
  window.scrollTo({ top: 0, behavior: prefersReduced() ? 'auto' : 'smooth' });
};

const useLenis = () => {
  useEffect(() => {
    if (prefersReduced()) return undefined;
    const lenis = new Lenis({
      duration: 1.1,
      easing: (t) => Math.min(1, 1.001 - 2 ** (-10 * t)),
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

const HOMEPAGE_TRANSLATIONS = {
  en: enTranslations.homepage,
  ar: arTranslations.homepage || arTranslations.hero?.homepage,
  fr: frTranslations.homepage || frTranslations.hero?.homepage,
};

const LOCAL_TEXT = {
  en: {
    noAddress: 'No address',
    youSave: 'Save {{value}}', originalPrice: 'Original price', discountedPrice: 'Price after discount',
    onlyLeft: 'Only {{count}} left in stock', off: 'off',
    save: 'Save product', saved: 'Saved', noProductDescription: 'No description available',
    prevImage: 'Previous image', nextImage: 'Next image', imageOf: 'Image {{i}} of {{n}}',
    imageUnavailable: 'Image unavailable',
    slidePrev: 'Previous', slideNext: 'Next',
    homeCategoriesTitle: 'Shop by category', homeCategoriesSub: 'Pick a category to see every device in it',
    homeItemSingular: 'item', homeItemPlural: 'items',
    topRatedTitle: 'Our top rated shops', topRatedSub: 'The shops customers rate highest, ranked by rating',
    reviewsCount: '{{count}} reviews', outOf: '/ 5', rankLabel: 'Rank {{n}}',
    statOrders: 'Orders', statRepairs: 'Repairs', viewAllShops: 'View all shops',
    dealsTitle: 'Hot deals', dealsSub: 'Devices with the biggest discounts right now',
    viewAll: 'View all',
    tabsTitle: 'Latest devices', tabsSub: 'Fresh listings and customer favorites in one place',
    shopsTrustTitle: 'Shops we work with', shopsTrustSub: 'Verified shops you can buy from and repair with',
    condNew: 'New', condUsed: 'Used', condRefurb: 'Refurbished',
    emptyProductsText: 'New devices are on the way. Check back soon.',
    emptyShopsText: 'Shops are joining every day. Explore the shops page to see who is available.',
    exploreShops: 'Explore shops',
    retry: 'Try again', loadFailedTitle: 'We could not load this section',
    loadFailedText: 'Something went wrong on our side. Please try again in a moment.',
    offlineTitle: 'You are offline', offlineText: 'Check your connection. We will refresh as soon as you are back online.',
    backOnline: 'Back online',
  },
  ar: {
    noAddress: 'لا يوجد عنوان',
    youSave: 'وفّر {{value}}', originalPrice: 'السعر الأصلي', discountedPrice: 'السعر بعد الخصم',
    onlyLeft: 'متبقي {{count}} فقط في المخزون', off: 'خصم',
    save: 'حفظ المنتج', saved: 'تم الحفظ', noProductDescription: 'لا يوجد وصف متاح',
    prevImage: 'الصورة السابقة', nextImage: 'الصورة التالية', imageOf: 'الصورة {{i}} من {{n}}',
    imageUnavailable: 'الصورة غير متاحة',
    slidePrev: 'السابق', slideNext: 'التالي',
    homeCategoriesTitle: 'تسوّق حسب التصنيف', homeCategoriesSub: 'اختر تصنيفًا لعرض كل الأجهزة فيه',
    homeItemSingular: 'منتج', homeItemPlural: 'منتجات',
    topRatedTitle: 'متاجرنا الأعلى تقييمًا', topRatedSub: 'المتاجر التي يقيّمها العملاء الأعلى، مرتبة حسب التقييم',
    reviewsCount: '{{count}} تقييم', outOf: '/ 5', rankLabel: 'المركز {{n}}',
    statOrders: 'الطلبات', statRepairs: 'الإصلاحات', viewAllShops: 'عرض كل المتاجر',
    dealsTitle: 'أقوى العروض', dealsSub: 'الأجهزة ذات أكبر الخصومات الآن',
    viewAll: 'عرض الكل',
    tabsTitle: 'أحدث الأجهزة', tabsSub: 'أحدث المنتجات وأكثرها تفضيلًا في مكان واحد',
    shopsTrustTitle: 'متاجر نتعامل معها', shopsTrustSub: 'متاجر موثّقة يمكنك الشراء والإصلاح منها',
    condNew: 'جديد', condUsed: 'مستعمل', condRefurb: 'مجدّد',
    emptyProductsText: 'أجهزة جديدة في الطريق. عاود الزيارة قريبًا.',
    emptyShopsText: 'متاجر جديدة تنضم كل يوم. افتح صفحة المتاجر لتعرف من المتاح الآن.',
    exploreShops: 'استكشف المتاجر',
    retry: 'حاول مرة أخرى', loadFailedTitle: 'تعذّر تحميل هذا القسم',
    loadFailedText: 'حدث خطأ من جانبنا. حاول مرة أخرى بعد قليل.',
    offlineTitle: 'لا يوجد اتصال بالإنترنت', offlineText: 'تحقق من اتصالك. سنحدّث الصفحة تلقائيًا فور عودة الاتصال.',
    backOnline: 'عاد الاتصال',
  },
  fr: {
    noAddress: 'Aucune adresse',
    youSave: 'Économisez {{value}}', originalPrice: "Prix d'origine", discountedPrice: 'Prix après remise',
    onlyLeft: 'Plus que {{count}} en stock', off: 'de remise',
    save: 'Enregistrer le produit', saved: 'Enregistré', noProductDescription: 'Aucune description disponible',
    prevImage: 'Image précédente', nextImage: 'Image suivante', imageOf: 'Image {{i}} sur {{n}}',
    imageUnavailable: 'Image indisponible',
    slidePrev: 'Précédent', slideNext: 'Suivant',
    homeCategoriesTitle: 'Acheter par catégorie', homeCategoriesSub: 'Choisissez une catégorie pour voir tous ses appareils',
    homeItemSingular: 'article', homeItemPlural: 'articles',
    topRatedTitle: 'Nos boutiques les mieux notées', topRatedSub: 'Les boutiques les plus appréciées, classées par note',
    reviewsCount: '{{count}} avis', outOf: '/ 5', rankLabel: 'Rang {{n}}',
    statOrders: 'Commandes', statRepairs: 'Réparations', viewAllShops: 'Voir toutes les boutiques',
    dealsTitle: 'Bonnes affaires', dealsSub: 'Les appareils les plus remisés du moment',
    viewAll: 'Voir tout',
    tabsTitle: 'Derniers appareils', tabsSub: 'Nouveautés et coups de cœur des clients au même endroit',
    shopsTrustTitle: 'Boutiques partenaires', shopsTrustSub: 'Boutiques vérifiées pour acheter et réparer',
    condNew: 'Neuf', condUsed: 'Occasion', condRefurb: 'Reconditionné',
    emptyProductsText: 'De nouveaux appareils arrivent bientôt. Revenez vite.',
    emptyShopsText: 'De nouvelles boutiques nous rejoignent chaque jour. Découvrez celles disponibles.',
    exploreShops: 'Découvrir les boutiques',
    retry: 'Réessayer', loadFailedTitle: 'Impossible de charger cette section',
    loadFailedText: 'Un problème est survenu de notre côté. Veuillez réessayer dans un instant.',
    offlineTitle: 'Vous êtes hors ligne', offlineText: 'Vérifiez votre connexion. Nous actualiserons dès votre retour en ligne.',
    backOnline: 'De retour en ligne',
  },
};

const tr = (language, key, vars) => {
  let s =
    HOMEPAGE_TRANSLATIONS[language]?.[key] ||
    LOCAL_TEXT[language]?.[key] ||
    HOMEPAGE_TRANSLATIONS.en?.[key] ||
    LOCAL_TEXT.en[key] ||
    key;
  if (vars) for (const k in vars) s = s.split(`{{${k}}}`).join(vars[k]);
  return s;
};

const COOKIE_TEXT = {
  en: {
    title: 'We value your privacy',
    text: 'We use cookies to keep the site working, remember your preferences and understand how it is used. You can accept all, reject the optional ones, or choose what to allow.',
    acceptAll: 'Accept all', rejectAll: 'Reject optional', customize: 'Customize', back: 'Back', save: 'Save choices',
    necessary: 'Necessary', necessaryDesc: 'Required for sign-in, your cart and security. Always on.',
    analytics: 'Analytics', analyticsDesc: 'Helps us understand how the site is used so we can improve it.',
    marketing: 'Marketing', marketingDesc: 'Used to show you offers and content that match your interests.',
  },
  ar: {
    title: 'خصوصيتك تهمنا',
    text: 'نستخدم ملفات تعريف الارتباط لتشغيل الموقع وتذكّر تفضيلاتك وفهم كيفية استخدامه. يمكنك قبول الكل أو رفض الاختيارية أو تحديد ما تسمح به.',
    acceptAll: 'قبول الكل', rejectAll: 'رفض الاختيارية', customize: 'تخصيص', back: 'رجوع', save: 'حفظ الاختيارات',
    necessary: 'الضرورية', necessaryDesc: 'مطلوبة لتسجيل الدخول والسلة والأمان. مفعّلة دائمًا.',
    analytics: 'التحليلات', analyticsDesc: 'تساعدنا على فهم استخدام الموقع لتحسينه.',
    marketing: 'التسويق', marketingDesc: 'تُستخدم لعرض عروض ومحتوى يناسب اهتماماتك.',
  },
  fr: {
    title: 'Votre vie privée compte',
    text: "Nous utilisons des cookies pour faire fonctionner le site, mémoriser vos préférences et comprendre son utilisation. Vous pouvez tout accepter, refuser les cookies facultatifs ou choisir.",
    acceptAll: 'Tout accepter', rejectAll: 'Refuser les facultatifs', customize: 'Personnaliser', back: 'Retour', save: 'Enregistrer mes choix',
    necessary: 'Nécessaires', necessaryDesc: 'Indispensables à la connexion, au panier et à la sécurité. Toujours actifs.',
    analytics: 'Statistiques', analyticsDesc: "Nous aident à comprendre l'utilisation du site pour l'améliorer.",
    marketing: 'Marketing', marketingDesc: 'Servent à vous proposer des offres et contenus adaptés à vos intérêts.',
  },
};

const ctr = (language, key) => COOKIE_TEXT[language]?.[key] || COOKIE_TEXT.en[key] || key;

const CONSENT_KEY = 'cookieConsent';
const CONSENT_VERSION = 1;
const CONSENT_DELAY_MS = 1200;
const CONSENT_MAX_AGE = 60 * 60 * 24 * 730;

const parseConsent = (raw) => {
  if (!raw || typeof raw !== 'string' || raw.length > 2048) return null;
  try {
    const v = JSON.parse(raw);
    return v && v.v === CONSENT_VERSION && v.prefs && typeof v.prefs === 'object' ? v : null;
  } catch {
    return null;
  }
};

const readConsentCookie = () => {
  try {
    const prefix = `${CONSENT_KEY}=`;
    const hit = document.cookie.split('; ').find((c) => c.startsWith(prefix));
    return hit ? parseConsent(decodeURIComponent(hit.slice(prefix.length))) : null;
  } catch {
    return null;
  }
};

const readConsentStore = (key) => {
  try { return parseConsent(window.localStorage.getItem(key)); } catch { return null; }
};

const persistConsent = (record) => {
  try {
    const secure = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${CONSENT_KEY}=${encodeURIComponent(JSON.stringify(record))}; Max-Age=${CONSENT_MAX_AGE}; Path=/; SameSite=Lax${secure}`;
  } catch { }
  try { window.localStorage.setItem(CONSENT_KEY, JSON.stringify(record)); } catch { }
};

let consentCache = null;

const readConsent = (identity) => {
  if (consentCache) return consentCache;
  const found =
    readConsentCookie() ||
    readConsentStore(CONSENT_KEY) ||
    (identity ? readConsentStore(`${CONSENT_KEY}:${identity}`) : null);
  if (found) {
    consentCache = found;
    persistConsent(found);
  }
  return found;
};

const writeConsent = (prefs) => {
  const record = {
    v: CONSENT_VERSION,
    prefs: { necessary: true, analytics: !!prefs.analytics, marketing: !!prefs.marketing },
    at: Date.now(),
  };
  consentCache = record;
  persistConsent(record);
  try { window.dispatchEvent(new CustomEvent('cookie:consent', { detail: record })); } catch { }
  return record;
};

export const getCookieConsent = () => {
  if (typeof window === 'undefined') return null;
  const { accessToken, userId, email } = useAuthStore.getState();
  return accessToken ? readConsent(userId ?? email ?? 'user') : null;
};

const NUMBER_LOCALE = { en: 'en', fr: 'fr', ar: 'ar-EG' };
const numFormats = {};
const num = (language, n) => {
  const locale = NUMBER_LOCALE[language] || 'en';
  const fmt = (numFormats[locale] ||= new Intl.NumberFormat(locale));
  return fmt.format(n);
};

const phoneHref = (phone) => {
  const digits = String(phone || '').replace(/[^\d+]/g, '').slice(0, 20);
  return digits ? `tel:${digits}` : undefined;
};

const snippet = (text, max = 90) => {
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

const fold = (s) =>
  String(s ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f\u064B-\u065F\u0670\u0640]/g, '')
    .toLowerCase();

const safeId = (id) => {
  if (typeof id !== 'string' && typeof id !== 'number') return null;
  const s = String(id);
  return s && s.length <= 128 ? encodeURIComponent(s) : null;
};

const SAVED_KEY = 'nb_saved_products';
const SAVED_MAX = 500;

const readSaved = () => {
  try {
    const v = JSON.parse(window.localStorage.getItem(SAVED_KEY) || '[]');
    if (!Array.isArray(v)) return [];
    return v.filter((x) => (typeof x === 'string' && x.length <= 64) || Number.isFinite(x)).slice(-SAVED_MAX);
  } catch {
    return [];
  }
};

const useSavedProducts = () => {
  const [ids, setIds] = useState(readSaved);
  const toggle = useCallback((id) => {
    if ((typeof id !== 'string' || id.length > 64) && !Number.isFinite(id)) return;
    setIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id].slice(-SAVED_MAX);
      try { window.localStorage.setItem(SAVED_KEY, JSON.stringify(next)); } catch { }
      return next;
    });
  }, []);
  const set = useMemo(() => new Set(ids), [ids]);
  return [set, toggle];
};

const useOnline = () => {
  const [online, setOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine !== false);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on, { passive: true });
    window.addEventListener('offline', off, { passive: true });
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);
  return online;
};

const RAIL_LIMIT = 10;
const CATEGORY_LIMIT = 20;
const LOW_STOCK_LIMIT = 5;
const TOP_LIMIT = 4;
const LATEST_SHOPS_LIMIT = 8;
const DEAL_LIMIT = 5;
const SHOPS_FETCH_SIZE = 100;
const STATS_STALE = 5 * 60 * 1000;
const IMAGES_STALE = 5 * 60 * 1000;
const WARM_LIMIT = 10;
const CARD_GALLERY_MAX = 6;
const CARD_IMG_SIZE = 480;
const SWIPE_MIN = 40;
const LOGO_RETRIES = 3;
const EMPTY_LIST = [];
const EMPTY_OBJECT = {};
const COUNT_FORMAT = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
const round2 = (n) => Math.round(n * 100) / 100;
const retryPolicy = (count, err) => count < 2 && ![400, 401, 403, 404].includes(err?.response?.status);

const STATS_SOURCES = {
  orders: ['/api/users/orders'],
  repairs: ['/api/users/repair-request'],
};
const STATS_DONE = { orders: 'DELIVERED', repairs: 'DEVICE_DELIVERED' };
const STATS_PAGE_SIZE = 1000;

const PRODUCT_GRID = 'grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5 md:gap-3 lg:gap-4';
const SHOP_GRID = 'grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4';
const TILE_ROW = 'nb-hs -mx-4 flex snap-x justify-start gap-4 overflow-x-auto px-4 pb-5 pt-1 sm:-mx-6 sm:px-6 lg:mx-0 lg:flex-wrap lg:gap-x-6 lg:gap-y-6 lg:overflow-visible lg:px-0';
const SLIDER_ROW = 'nb-hs -mx-4 flex snap-x justify-start gap-4 overflow-x-auto px-4 pb-6 pt-2 sm:-mx-6 sm:gap-5 sm:px-6 lg:-mx-2 lg:px-2';

const COND_KEYS = {
  NEW: 'condNew', USED: 'condUsed', REFURBISHED: 'condRefurb', REFURB: 'condRefurb', RENEWED: 'condRefurb',
};

const toCount = (v) => {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

const computeFinal = (price, type, value) => {
  if (!(price > 0) || !(value > 0) || !type) return price;
  if (type === 'PERCENTAGE') return value < 100 ? round2(price - (price * value) / 100) : price;
  return value < price ? round2(price - value) : price;
};

const UNSAFE_SCHEME = /^\s*(javascript|data|blob|vbscript|file):/i;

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
  if (!s || s.length > 2048) return '';
  if (/^https?%3A/i.test(s)) {
    try { s = decodeURIComponent(s); } catch { }
  }
  s = s.replace(/(https?:)\/+(?=[^/])/i, '$1//');
  const at = s.search(/https?:\/\//i);
  if (at > 0) s = s.slice(at);
  else if (s.startsWith('//')) s = `https:${s}`;
  return UNSAFE_SCHEME.test(s) ? '' : s;
};

const COVER_KEYS = [
  'imageUrl', 'imagePath', 'image', 'imageName', 'imageFileName', 'image_url', 'imageURL',
  'mainImage', 'primaryImage', 'coverImage', 'cover', 'thumbnail', 'thumbnailUrl', 'thumb', 'photo', 'picture', 'img',
];
const LIST_KEYS = ['images', 'imageUrls', 'gallery', 'photos', 'pictures', 'imagePaths'];
const IMAGE_KEY = /(image|img|photo|picture|thumb|cover)/i;
const SKIP_KEY = /(count|size|width|height|type|alt|ratio|index|enabled|has|logo)/i;

const firstFromList = (list) => {
  if (!Array.isArray(list)) return '';
  for (const item of list) {
    const v = cleanImage(item);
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
  for (const k of Object.keys(p)) {
    if (!IMAGE_KEY.test(k) || SKIP_KEY.test(k)) continue;
    const raw = p[k];
    const v = Array.isArray(raw) ? firstFromList(raw) : cleanImage(raw);
    if (v) return v;
  }
  return '';
};

const galleryOf = (p, max = CARD_GALLERY_MAX) => {
  if (!p || typeof p !== 'object') return EMPTY_LIST;
  const cover = pickCover(p);
  const source = [p.images, p.imageUrls, p.gallery, p.photos, p.pictures].find(Array.isArray) || EMPTY_LIST;
  const seen = new Set(cover ? [cover] : []);
  const out = cover ? [cover] : [];
  for (const item of source) {
    if (out.length >= max) break;
    const v = cleanImage(item);
    if (v && !seen.has(v)) {
      seen.add(v);
      out.push(v);
    }
  }
  return out;
};

const homeImagesKey = (id) => ['homeProductImages', String(id)];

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
  const legacy = Math.min(Math.max(Number(p.discount) || 0, 0), 100);
  const apiFinal = Number(p.finalPrice);
  const discountValue = Number(p.discountValue) || 0;
  const apiType = p.discountType || null;
  let finalPrice = price;
  if (apiFinal > 0 && apiFinal < price) finalPrice = apiFinal;
  else if (discountValue > 0 && apiType) finalPrice = computeFinal(price, apiType, discountValue);
  else if (legacy) finalPrice = round2(price * (1 - legacy / 100));
  const saving = round2(Math.max(0, price - finalPrice));
  const rating = Math.min(Math.max(Number(p.rating ?? p.averageRating) || 0, 0), 5);
  const reviews = Math.max(0, Number(p.reviewCount ?? p.ratingCount ?? p.reviewsCount) || 0);
  const cover = pickCover(p);
  const images = cover ? [cover] : EMPTY_LIST;
  return {
    ...p,
    price,
    finalPrice,
    saving,
    rating,
    reviews,
    discount: price > 0 ? (saving / price) * 100 : 0,
    discountType: saving > 0 ? (apiType || 'PERCENTAGE') : null,
    discountValue: saving > 0 && discountValue > 0 ? discountValue : 0,
    imageUrl: cover,
    _images: images,
    _ts: Date.parse(p.createdAt || p.created_at) || 0,
    _cond: String(p.condition ?? p.productCondition ?? '').trim().toUpperCase(),
    _snippet: snippet(p.description, 140),
  };
};

const newestFirst = (list, limit) => {
  const timed = list.some((p) => p._ts > 0);
  return (timed ? [...list].sort((a, b) => b._ts - a._ts) : [...list].reverse()).slice(0, limit);
};

const latestOf = (catalog) => newestFirst(catalog, RAIL_LIMIT);
const latestShopsOf = (shops) => newestFirst(shops, LATEST_SHOPS_LIMIT);

const dealsOf = (catalog) =>
  catalog
    .filter((p) => p.saving > 0 && p.stock !== 0)
    .sort((a, b) => b.discount - a.discount || a.finalPrice - b.finalPrice)
    .slice(0, DEAL_LIMIT);

const topShopsOf = (shops) =>
  shops
    .filter((s) => s.rating > 0)
    .sort((a, b) => b.rating - a.rating || b.reviews - a.reviews)
    .slice(0, TOP_LIMIT);

const safeImgSrc = (value) => {
  if (typeof value !== 'string') return '';
  const s = value.trim();
  if (!s || s.startsWith('//')) return '';
  if (s.startsWith('blob:')) return s;
  if (/^data:image\/(png|jpe?g|webp);base64,/i.test(s)) return s;
  try {
    const u = new URL(s, window.location.origin);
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

const normalizeShop = (s) => ({
  ...s,
  services: s.services || [],
  rating: Number(s.rating ?? s.averageRating) || 0,
  reviews: Number(s.reviewCount ?? s.ratingCount ?? s.reviewsCount) || 0,
  _ts: Date.parse(s.createdAt || s.created_at) || 0,
  _orders: toCount(s.completedOrders ?? s.completedOrdersCount ?? s.ordersCompleted),
  _repairs: toCount(s.completedRepairs ?? s.completedRepairsCount ?? s.repairsCompleted),
  _snippet: snippet(s.description),
  _address: [s.shopAddress?.street, s.shopAddress?.city].filter((x) => typeof x === 'string' && x.trim()).join(', '),
});

const nameKey = (v) => `n:${fold(v).trim()}`;

const shopKeysOf = (entity) => {
  const keys = new Set();
  const add = (id, name) => {
    if (id != null && id !== '') keys.add(`i:${id}`);
    else if (typeof name === 'string' && name.trim()) keys.add(nameKey(name));
  };
  add(entity.shopId ?? entity.shop?.id, entity.shopName ?? entity.shop?.name);
  if (Array.isArray(entity.orderItems)) {
    for (const it of entity.orderItems) add(it?.shopId ?? it?.shop?.id, it?.shopName ?? it?.shop?.name);
  }
  return keys;
};

const tally = (list, doneStatus) => {
  if (!Array.isArray(list)) return null;
  const map = {};
  for (const x of list) {
    if (!x || String(x.status || '').toUpperCase() !== doneStatus) continue;
    for (const k of shopKeysOf(x)) map[k] = (map[k] || 0) + 1;
  }
  return map;
};

const fetchList = async (paths, signal) => {
  for (const path of paths) {
    try {
      const res = await api.get(path, { params: { page: 0, size: STATS_PAGE_SIZE }, signal });
      const raw = res.data?.content ?? res.data;
      if (Array.isArray(raw)) return raw;
    } catch (e) {
      if (signal?.aborted) throw e;
    }
  }
  return null;
};

const fetchShopStats = async (signal) => {
  const [orders, repairs] = await Promise.all([
    fetchList(STATS_SOURCES.orders, signal),
    fetchList(STATS_SOURCES.repairs, signal),
  ]);
  return {
    orders: tally(orders, STATS_DONE.orders),
    repairs: tally(repairs, STATS_DONE.repairs),
  };
};

const CategoryArt = memo(({ className = '' }) => (
  <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false" className={`nb-art nb-cat-art ${className}`}>
    <rect x="6" y="12" width="40" height="28" rx="4" />
    <rect x="11" y="17" width="30" height="18" rx="1.5" className="na" />
    <path d="M2 44h48l-3.500 7H5.500z" />
    <rect x="40" y="24" width="18" height="32" rx="5" />
    <rect x="43.500" y="29" width="11" height="20" rx="1.5" className="na" />
    <path d="M47 53h4" className="nn" />
  </svg>
));

const RepairArt = memo(({ className = '' }) => (
  <svg viewBox="0 0 96 96" aria-hidden="true" focusable="false" className={`nb-art ${className}`}>
    <ellipse cx="48" cy="91" rx="32" ry="4" className="nk" stroke="none" opacity=".15" />
    <rect x="22" y="6" width="40" height="76" rx="10" />
    <rect x="27" y="13" width="30" height="54" rx="3.500" className="na" />
    <path d="M36 20l8 14-6 6 9 15" className="nn" strokeWidth="2" />
    <path d="M37 74h10" className="nn" />
    <g transform="rotate(25 70 62)">
      <rect x="64" y="42" width="13" height="32" rx="5.500" className="na" />
      <rect x="66" y="32" width="9" height="11" rx="2" />
      <rect x="68.500" y="8" width="4" height="25" rx="2" className="nk" />
    </g>
    <circle cx="20" cy="74" r="15" className="nn" strokeWidth="8" strokeDasharray="5.890 5.890" />
    <circle cx="20" cy="74" r="12" />
    <circle cx="20" cy="74" r="4.500" className="na" />
  </svg>
));

const OffersArt = memo(({ className = '' }) => (
  <svg viewBox="0 0 96 96" aria-hidden="true" focusable="false" className={`nb-art ${className}`}>
    <ellipse cx="48" cy="91" rx="32" ry="4" className="nk" stroke="none" opacity=".15" />
    <g transform="rotate(-12 48 50)">
      <rect x="12" y="24" width="68" height="48" rx="12" />
      <circle cx="25" cy="48" r="4.500" className="na" />
      <circle cx="42" cy="42" r="6" className="na" />
      <circle cx="66" cy="56" r="6" className="na" />
      <path d="M68 36L40 62" className="nn" strokeWidth="3.500" />
    </g>
    <path d="M80 8l3.500 9 9 3.500-9 3.500-3.500 9-3.500-9-9-3.500 9-3.500z" className="na" strokeWidth="2" />
    <path d="M12 14l2.500 6 6 2.500-6 2.500-2.500 6-2.500-6-6-2.500 6-2.500z" className="na" strokeWidth="2" />
    <circle cx="84" cy="76" r="4.500" className="na" />
  </svg>
));

const makeObserveOnce = (options) => {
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
    }, options);
    callbacks.set(el, cb);
    io.observe(el);
    return () => { io.unobserve(el); callbacks.delete(el); };
  };
};

const observeOnce = makeObserveOnce({ rootMargin: '200px' });
const observeNear = makeObserveOnce({ rootMargin: '600px 0px' });

const useInView = (observe) => {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (seen || !ref.current) return undefined;
    return observe(ref.current, () => setSeen(true));
  }, [seen, observe]);
  return [ref, seen];
};

const useShopLogo = (shop) => {
  const [ref, seen] = useInView(observeOnce);
  const id = shop.id;
  const listRaw = rawLogoOf(shop) || '';
  const entry = useMemo(() => (listRaw ? undefined : readLogoEntry(id)), [id, listRaw]);
  const q = useQuery({
    queryKey: ['shopLogoRaw', String(id)],
    queryFn: async ({ signal }) => {
      const res = await api.get(`/api/shops/${encodeURIComponent(id)}`, { signal });
      const found = rawLogoOf(res.data) || '';
      writeLogo(id, found || null);
      return found;
    },
    initialData: entry ? (entry.u || '') : undefined,
    initialDataUpdatedAt: entry ? entry.t : undefined,
    enabled: seen && !listRaw && id != null,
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
    rememberLogoSource(raw, sources[idx]);
  }, [src, raw, sources, idx]);

  return [ref, src, onError, onLoad];
};

const THEMES = {
  light: { '--hs-bg': '#ffffff', '--hs-card': '#ffffff', '--hs-ink': '#052e1e', '--hs-muted': '#4b5563', '--hs-soft': '#f3f4f6', '--hs-line': '#000000', '--hs-sh': '#000000', '--hs-accent': '#059669' },
  dark: { '--hs-bg': '#141414', '--hs-card': '#1c1c1e', '--hs-ink': '#ffffff', '--hs-muted': '#d1d5db', '--hs-soft': '#262628', '--hs-line': 'rgba(255,255,255,.22)', '--hs-sh': '#0b4a35', '--hs-accent': '#39ff88' },
};

const FONT_STACK = "'Poppins','Cairo',ui-sans-serif,system-ui,-apple-system,'Segoe UI',sans-serif";

const NB_CSS = `
html.lenis,html.lenis body{height:auto}
.lenis.lenis-smooth{scroll-behavior:auto!important}
.lenis.lenis-smooth [data-lenis-prevent]{overscroll-behavior:contain}
.lenis.lenis-stopped{overflow:hidden}
.lenis.lenis-smooth iframe{pointer-events:none}
.nb{--dx:1;font-family:${FONT_STACK};-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
.nb[dir=rtl]{--dx:-1}
.nb[lang=ar] *{letter-spacing:0!important}
.nb button,.nb input,.nb select,.nb textarea{font-family:inherit}
.nb-lazy{content-visibility:auto;contain-intrinsic-size:auto 640px}
.nb-sk{position:relative;overflow:hidden;background:color-mix(in srgb,var(--hs-ink) 10%,transparent)}
.nb-sk::after{content:"";position:absolute;inset:0;transform:translateX(-100%);background:linear-gradient(90deg,transparent,color-mix(in srgb,var(--hs-card) 70%,transparent),transparent);animation:nbShimmer 1.3s ease-in-out infinite}
.nb[dir=rtl] .nb-sk::after{animation-direction:reverse}
@keyframes nbShimmer{to{transform:translateX(100%)}}
@keyframes nbIn{from{opacity:0;transform:translate3d(0,10px,0)}to{opacity:1;transform:none}}
.nb-in{animation:nbIn .4s cubic-bezier(.22,1,.36,1) both}
@keyframes nbPop{0%{transform:scale(.3);opacity:0}60%{transform:scale(1.25);opacity:1}100%{transform:scale(1)}}
.nb-pop{animation:nbPop .35s cubic-bezier(.34,1.56,.64,1) both}
@keyframes nbFloat{0%,100%{transform:translate3d(0,0,0)}50%{transform:translate3d(0,-7px,0)}}
@keyframes nbTwinkle{0%,100%{opacity:1}50%{opacity:.35}}
.nb-float{animation:nbFloat 4.2s ease-in-out infinite;will-change:transform}
.nb-float-b{animation:nbFloat 5.2s ease-in-out -1.8s infinite;will-change:transform}
.nb-twinkle{animation:nbTwinkle 2.6s ease-in-out infinite}
.nb-hs{scrollbar-width:none;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch}
.nb-hs::-webkit-scrollbar{display:none}
.nb-dots-g{background-color:#39ff88;background-image:radial-gradient(rgba(5,46,30,.16) 2px,transparent 2.5px);background-size:18px 18px}
.nb-stripes-a{background-color:#fbbf24;background-image:repeating-linear-gradient(135deg,rgba(120,53,15,.16) 0 2px,transparent 2px 14px)}
.nb-grid-w{background-color:#ecfdf5;background-image:linear-gradient(rgba(5,46,30,.08) 1px,transparent 1px),linear-gradient(90deg,rgba(5,46,30,.08) 1px,transparent 1px);background-size:22px 22px}
.nb-dots-w{background-color:#ffffff;background-image:radial-gradient(rgba(5,46,30,.12) 1.5px,transparent 2px);background-size:16px 16px}
.nb-dark .nb-grid-w{background-color:#12231b;background-image:linear-gradient(rgba(57,255,136,.1) 1px,transparent 1px),linear-gradient(90deg,rgba(57,255,136,.1) 1px,transparent 1px)}
.nb-dark .nb-dots-w{background-color:#1c1c1e;background-image:radial-gradient(rgba(255,255,255,.12) 1.5px,transparent 2px)}
.nb-art{fill:#fff;stroke:#000;stroke-width:2.5;stroke-linecap:round;stroke-linejoin:round;overflow:visible}
.nb-art.nb-cat-art{fill:var(--hs-card);stroke:var(--hs-ink)}
.nb-art .na{fill:var(--ac,#39ff88)}
.nb-art .nn{fill:none}
.nb-art .nk{fill:#000}
@media (prefers-reduced-motion:reduce){.nb-sk::after,.nb-in,.nb-pop,.nb-float,.nb-float-b,.nb-twinkle{animation:none}}
`;

let stylesInjected = false;
const injectStylesOnce = () => {
  if (stylesInjected || typeof document === 'undefined') return;
  const existing = document.querySelector('style[data-home-styles]');
  const tag = existing || document.createElement('style');
  tag.setAttribute('data-home-styles', 'true');
  if (tag.textContent !== NB_CSS) tag.textContent = NB_CSS;
  if (!existing) document.head.appendChild(tag);
  stylesInjected = true;
};
injectStylesOnce();

const FOCUS = 'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#39ff88]';
const CARD = 'rounded-2xl border-[3px] border-[var(--hs-line)] bg-[var(--hs-card)] [box-shadow:calc(var(--dx)*4px)_4px_0_0_var(--hs-sh)]';
const LIFT = 'transition-[transform,box-shadow] duration-200 motion-reduce:transition-none [@media(hover:hover)]:hover:-translate-y-1 [@media(hover:hover)]:hover:[box-shadow:calc(var(--dx)*6px)_6px_0_0_var(--hs-sh)]';
const BTN = `inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border-[3px] border-black px-4 py-2.5 text-sm font-extrabold text-emerald-950 outline-none transition-transform [box-shadow:calc(var(--dx)*3px)_3px_0_0_#000] active:translate-y-0.5 motion-reduce:transition-none [@media(hover:hover)]:hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS}`;
const btnCls = (primary) => `${BTN} ${primary ? 'bg-[#39ff88]' : 'bg-white'}`;
const CHIP = 'inline-flex items-center justify-center flex-none border-2 border-black bg-[#39ff88] text-emerald-950 [box-shadow:calc(var(--dx)*2px)_2px_0_0_#000]';
const RING = 'grid h-20 w-20 place-items-center overflow-hidden rounded-full border-[3px] border-[var(--hs-line)] bg-transparent transition-[transform,border-color] duration-300 motion-reduce:transition-none sm:h-24 sm:w-24 [@media(hover:hover)]:group-hover:-translate-y-1 [@media(hover:hover)]:group-hover:border-[var(--hs-accent)]';
const CAT_TILE = 'grid h-24 w-24 place-items-center rounded-2xl border-[3px] border-[var(--hs-line)] bg-[var(--hs-card)] p-4 transition-[transform,border-color] duration-200 [box-shadow:calc(var(--dx)*4px)_4px_0_0_var(--hs-sh)] motion-reduce:transition-none sm:h-28 sm:w-28 sm:p-5 [@media(hover:hover)]:group-hover:-translate-y-1 [@media(hover:hover)]:group-hover:border-[var(--hs-accent)]';
const ARROW = `absolute top-1/2 z-10 hidden h-8 w-8 -translate-y-1/2 place-items-center rounded-full border-2 border-black bg-white text-emerald-950 opacity-0 transition-opacity duration-200 [box-shadow:calc(var(--dx)*2px)_2px_0_0_#000] active:scale-95 motion-reduce:transition-none group-focus-within:opacity-100 [@media(hover:hover)]:grid [@media(hover:hover)]:group-hover:opacity-100 ${FOCUS}`;
const SLIDE_ARROW = `absolute top-[calc(50%-0.75rem)] z-10 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full border-[3px] border-black bg-[#39ff88] text-emerald-950 transition-opacity duration-200 [box-shadow:calc(var(--dx)*3px)_3px_0_0_#000] active:scale-95 motion-reduce:transition-none disabled:pointer-events-none disabled:opacity-0 [@media(hover:hover)]:grid ${FOCUS}`;

const Sk = memo(({ className = '' }) => <div aria-hidden="true" className={`nb-sk ${className}`} />);

const ProductCardSkeleton = memo(() => (
  <div aria-hidden="true" className={`${CARD} flex h-full flex-col overflow-hidden`}>
    <Sk className="aspect-square w-full" />
    <div className="flex flex-col gap-2.5 p-3.5">
      <Sk className="h-3 w-1/4" />
      <Sk className="h-3.5 w-full" />
      <Sk className="h-3.5 w-3/4" />
      <Sk className="h-5 w-1/3" />
      <Sk className="h-10 w-full rounded-xl" />
    </div>
  </div>
));

const ShopCardSkeleton = memo(() => (
  <div aria-hidden="true" className={`${CARD} flex h-full flex-col overflow-hidden`}>
    <Sk className="aspect-[16/10] w-full" />
    <div className="flex flex-col gap-3 p-3 sm:p-4">
      <Sk className="h-4 w-2/3" />
      <Sk className="h-3 w-4/5" />
      <Sk className="h-3 w-full" />
      <Sk className="h-10 w-full rounded-xl" />
    </div>
  </div>
));

const SkeletonGrid = memo(({ count, variant = 'product', grid = PRODUCT_GRID }) => {
  const Card = variant === 'shop' ? ShopCardSkeleton : ProductCardSkeleton;
  return (
    <div className={grid} role="status" aria-busy="true">
      {Array.from({ length: count }, (_, i) => <Card key={i} />)}
    </div>
  );
});

const TILE_SKELETONS = Array.from({ length: 10 }, (_, i) => i);

const TileRowSkeleton = memo(({ square = false }) => (
  <div
    className={`flex justify-start gap-4 overflow-hidden py-2 ${square ? 'sm:gap-5' : 'lg:flex-wrap lg:gap-x-6'}`}
    role="status"
    aria-busy="true"
  >
    {TILE_SKELETONS.map((i) => (
      <div key={i} className="flex w-24 shrink-0 flex-col items-center gap-2.5 sm:w-28">
        <Sk className={square ? 'h-24 w-24 rounded-2xl sm:h-28 sm:w-28' : 'h-20 w-20 rounded-full sm:h-24 sm:w-24'} />
        <Sk className="h-3 w-16 rounded" />
      </div>
    ))}
  </div>
));

const Band = memo(({ label, className = '', children }) => (
  <section aria-label={label} className={`nb-lazy py-10 sm:py-16 ${className}`}>
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">{children}</div>
  </section>
));

const StoreHead = memo(({ title, subtitle, to, ctaLabel }) => {
  const ref = useStagger('head');
  return (
    <div ref={ref} className="mb-7 flex flex-wrap items-end justify-between gap-4 sm:mb-9">
      <div className="min-w-0 max-w-2xl">
        <h2 className="text-2xl font-extrabold leading-snug [text-wrap:balance] sm:text-4xl">{title}</h2>
        {subtitle && <p className="mt-2 text-sm leading-relaxed text-[var(--hs-muted)] sm:text-base">{subtitle}</p>}
      </div>
      {to && (
        <Link to={to} className={`${btnCls(true)} flex-shrink-0`}>
          {ctaLabel}<FiArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
        </Link>
      )}
    </div>
  );
});

const Slider = memo(({ children, staggerKey, prevLabel, nextLabel, rtl }) => {
  const trackRef = useStagger(staggerKey);
  const frame = useRef(0);
  const [edge, setEdge] = useState({ start: true, end: true });

  const measure = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const pos = Math.abs(el.scrollLeft);
    const next = { start: pos <= 2, end: max - pos <= 2 };
    setEdge((p) => (p.start === next.start && p.end === next.end ? p : next));
  }, [trackRef]);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return undefined;
    const schedule = () => {
      cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(measure);
    };
    schedule();
    el.addEventListener('scroll', schedule, { passive: true });
    let ro;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(schedule);
      ro.observe(el);
    } else {
      window.addEventListener('resize', schedule, { passive: true });
    }
    return () => {
      cancelAnimationFrame(frame.current);
      el.removeEventListener('scroll', schedule);
      if (ro) ro.disconnect();
      else window.removeEventListener('resize', schedule);
    };
  }, [measure, staggerKey, trackRef]);

  const slide = useCallback((dir) => {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(160, el.clientWidth * 0.8) * dir * (rtl ? -1 : 1);
    el.scrollBy({ left: step, behavior: prefersReduced() ? 'auto' : 'smooth' });
  }, [rtl, trackRef]);

  const goPrev = useCallback(() => slide(-1), [slide]);
  const goNext = useCallback(() => slide(1), [slide]);

  return (
    <div className="group relative">
      <button type="button" onClick={goPrev} disabled={edge.start} aria-label={prevLabel} className={`${SLIDE_ARROW} start-1 lg:-start-3`}>
        <FiChevronLeft aria-hidden="true" className="h-5 w-5 rtl:rotate-180" strokeWidth={3} />
      </button>
      <div ref={trackRef} className={SLIDER_ROW}>{children}</div>
      <button type="button" onClick={goNext} disabled={edge.end} aria-label={nextLabel} className={`${SLIDE_ARROW} end-1 lg:-end-3`}>
        <FiChevronRight aria-hidden="true" className="h-5 w-5 rtl:rotate-180" strokeWidth={3} />
      </button>
    </div>
  );
});

const ErrorState = memo(({ language, onRetry, retrying, compact }) => {
  const online = useOnline();
  const Icon = online ? FiAlertTriangle : FiWifiOff;
  return (
    <div role="alert" className={`nb-in flex flex-col items-center gap-3 rounded-2xl border-[3px] border-dashed border-[var(--hs-line)] px-5 text-center ${compact ? 'py-6' : 'py-10 sm:py-12'}`}>
      <span aria-hidden="true" className="inline-flex h-14 w-14 items-center justify-center rounded-full border-2 border-black bg-rose-400 text-black">
        <Icon className="h-7 w-7" />
      </span>
      <h3 className="max-w-md text-lg font-bold [text-wrap:balance]">{tr(language, online ? 'loadFailedTitle' : 'offlineTitle')}</h3>
      <p className="max-w-md text-sm leading-relaxed text-[var(--hs-muted)]">{tr(language, online ? 'loadFailedText' : 'offlineText')}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} disabled={retrying} aria-busy={retrying} className={`${btnCls(true)} mt-1`}>
          <FiRefreshCw aria-hidden="true" className={`h-4 w-4 ${retrying ? 'animate-spin motion-reduce:animate-none' : ''}`} />
          {tr(language, 'retry')}
        </button>
      )}
    </div>
  );
});

class SectionBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
    this.reset = this.reset.bind(this);
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  reset() {
    if (this.props.onRetry) this.props.onRetry();
    this.setState({ failed: false });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    if (this.props.silent) return null;
    return (
      <Band className="!py-8">
        <ErrorState language={this.props.language} onRetry={this.reset} compact />
      </Band>
    );
  }
}

const LazyMount = memo(({ children, minHeight = 360, onShow }) => {
  const [ref, seen] = useInView(observeNear);
  useEffect(() => {
    if (!seen) return;
    onShow?.();
    const id = requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => cancelAnimationFrame(id);
  }, [seen, onShow]);
  return (
    <div ref={ref} style={seen ? undefined : { minHeight }}>
      {seen ? <div className="nb-in">{children}</div> : null}
    </div>
  );
});

const ConnectionBanner = memo(({ language }) => {
  const online = useOnline();
  const [showBack, setShowBack] = useState(false);
  const wasOffline = useRef(false);
  useEffect(() => {
    if (!online) { wasOffline.current = true; setShowBack(false); return undefined; }
    if (!wasOffline.current) return undefined;
    wasOffline.current = false;
    setShowBack(true);
    const id = setTimeout(() => setShowBack(false), 2600);
    return () => clearTimeout(id);
  }, [online]);
  if (online && !showBack) return null;
  const Icon = online ? FiCheck : FiWifiOff;
  return (
    <div
      role="status"
      aria-live="polite"
      className={`${CARD} nb-in fixed left-1/2 top-[max(0.75rem,env(safe-area-inset-top))] z-[1090] flex max-w-[92vw] -translate-x-1/2 items-center gap-2.5 px-4 py-2.5 text-sm font-bold`}
    >
      <Icon aria-hidden="true" className={`h-4 w-4 flex-shrink-0 ${online ? 'text-emerald-600' : 'text-rose-500'}`} />
      <span className="truncate">{tr(language, online ? 'backOnline' : 'offlineTitle')}</span>
    </div>
  );
});

const NoProductsIllustration = memo(({ className = '' }) => (
  <svg
    viewBox="0 0 320 240"
    role="presentation"
    aria-hidden="true"
    focusable="false"
    className={`pointer-events-none select-none ${className}`}
  >
    <ellipse cx="160" cy="216" rx="108" ry="10" fill="#000" opacity=".12" />
    <circle cx="160" cy="112" r="88" fill="#39ff88" opacity=".22" />
    <circle cx="160" cy="112" r="100" fill="none" stroke="#39ff88" strokeWidth="3" strokeDasharray="1 11" strokeLinecap="round" />

    <g className="nb-twinkle">
      <path d="M262 62l4 11 11 4-11 4-4 11-4-11-11-4 11-4z" fill="#fbbf24" stroke="#000" strokeWidth="2" strokeLinejoin="round" />
    </g>
    <g className="nb-twinkle" style={{ animationDelay: '-1.2s' }}>
      <path d="M58 70l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="#39ff88" stroke="#000" strokeWidth="2" strokeLinejoin="round" />
    </g>
    <circle cx="282" cy="140" r="4" fill="#39ff88" stroke="#000" strokeWidth="2" />
    <circle cx="40" cy="150" r="3.5" fill="#fbbf24" stroke="#000" strokeWidth="2" />

    <g>
      <rect x="86" y="84" width="124" height="80" rx="9" fill="#000" />
      <rect x="80" y="78" width="124" height="80" rx="9" fill="#fff" stroke="#000" strokeWidth="3" />
      <rect x="90" y="88" width="104" height="60" rx="5" fill="#ecfdf5" stroke="#000" strokeWidth="2" />
      <rect x="100" y="98" width="46" height="6" rx="3" fill="#000" opacity=".16" />
      <rect x="100" y="110" width="30" height="6" rx="3" fill="#000" opacity=".1" />
      <rect x="146" y="112" width="38" height="28" rx="6" fill="none" stroke="#059669" strokeWidth="2.5" strokeDasharray="5 5" strokeLinecap="round" />
      <path d="M165 119v14M158 126h14" stroke="#059669" strokeWidth="3" strokeLinecap="round" />
      <path d="M70 158h144l-6 11a8 8 0 0 1-7 4H83a8 8 0 0 1-7-4z" fill="#39ff88" stroke="#000" strokeWidth="3" strokeLinejoin="round" />
      <rect x="127" y="158" width="30" height="5" rx="2.5" fill="#000" opacity=".25" />
    </g>

    <g className="nb-float">
      <rect x="208" y="104" width="52" height="94" rx="11" fill="#000" />
      <rect x="202" y="98" width="52" height="94" rx="11" fill="#fbbf24" stroke="#000" strokeWidth="3" />
      <rect x="208" y="109" width="40" height="72" rx="5" fill="#fff" stroke="#000" strokeWidth="2" />
      <rect x="219" y="102" width="18" height="3.5" rx="1.75" fill="#000" />
      <circle cx="228" cy="132" r="11" fill="#39ff88" stroke="#000" strokeWidth="2.5" />
      <path d="M223 132l4 4 7-8" fill="none" stroke="#000" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="214" y="152" width="28" height="5" rx="2.5" fill="#000" opacity=".16" />
      <rect x="219" y="162" width="18" height="5" rx="2.5" fill="#000" opacity=".1" />
    </g>

    <g className="nb-float-b">
      <path d="M112 186l22 22" stroke="#000" strokeWidth="9" strokeLinecap="round" />
      <path d="M112 186l22 22" stroke="#fbbf24" strokeWidth="4" strokeLinecap="round" />
      <circle cx="96" cy="172" r="22" fill="#fff" fillOpacity=".92" stroke="#000" strokeWidth="3.5" />
      <path d="M84 164a15 15 0 0 1 9-7" fill="none" stroke="#39ff88" strokeWidth="3" strokeLinecap="round" />
      <path d="M87 173h18" stroke="#000" strokeWidth="3.5" strokeLinecap="round" />
    </g>
  </svg>
));

const ImageFallback = memo(({ label, compact = false }) => (
  <div
    role="img"
    aria-label={label}
    className="nb-in absolute inset-0 flex flex-col items-center justify-center gap-1 overflow-hidden bg-[var(--hs-soft)] [contain:layout_paint]"
  >
    <span
      aria-hidden="true"
      className="absolute inset-0 opacity-[.14] [background-image:radial-gradient(var(--hs-line)_1px,transparent_1.6px)] [background-size:14px_14px]"
    />
    <span
      aria-hidden="true"
      className="absolute left-1/2 top-1/2 aspect-square w-3/4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-300/30 blur-2xl"
    />
    <svg
      viewBox="0 0 160 130"
      aria-hidden="true"
      focusable="false"
      className={`nb-float relative w-auto ${compact ? 'h-3/4' : 'h-3/5 max-h-56'}`}
    >
      <ellipse cx="80" cy="121" rx="46" ry="5" className="fill-black/15" />
      <rect x="40" y="30" width="96" height="78" rx="14" className="[fill:var(--hs-sh)]" />
      <rect x="32" y="22" width="96" height="78" rx="14" className="[fill:var(--hs-card)] [stroke-width:3] [stroke:var(--hs-line)]" />
      <rect x="43" y="33" width="28" height="6" rx="3" className="fill-slate-400/50" />
      <rect x="75" y="33" width="14" height="6" rx="3" className="fill-slate-400/30" />
      <circle cx="106" cy="48" r="9" className="fill-[#fbbf24] stroke-black [stroke-width:3]" />
      <path d="M37 93 L65 62 L83 80 L97 66 L123 93 Z" className="fill-[#39ff88] stroke-black [stroke-linejoin:round] [stroke-width:3]" />
      <path d="M65 62 L72 70 L65 74 L58 70 Z" className="fill-white/60" />
      <circle cx="127" cy="97" r="15" className="fill-white stroke-black [stroke-width:3]" />
      <path d="M120 104 L134 90" fill="none" className="stroke-rose-500 [stroke-linecap:round] [stroke-width:3.5]" />
      <path d="M18 40 L20.5 46.5 L27 49 L20.5 51.5 L18 58 L15.5 51.5 L9 49 L15.5 46.5 Z" className="nb-twinkle fill-[#39ff88] stroke-black [stroke-linejoin:round] [stroke-width:2]" />
      <path d="M142 14 L144 19 L149 21 L144 23 L142 28 L140 23 L135 21 L140 19 Z" className="nb-twinkle fill-[#fbbf24] stroke-black [stroke-linejoin:round] [stroke-width:1.5]" />
    </svg>
    {!compact && (
      <span aria-hidden="true" className="relative max-w-[90%] truncate text-[10px] font-bold uppercase tracking-wider text-[var(--hs-muted)] rtl:tracking-normal">
        {label}
      </span>
    )}
  </div>
));

const ProductImage = memo(({ raw, alt, label, eager = false, grayscale = false }) => {
  const { src, failed, onError } = useResolvedImage(raw);
  const imgRef = useRef(null);
  const [loaded, setLoaded] = useState(false);
  const handleLoad = useCallback(() => setLoaded(true), []);
  useEffect(() => {
    setLoaded(false);
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) setLoaded(true);
  }, [src]);
  if (!src || failed) return <ImageFallback label={label} />;
  return (
    <>
      {!loaded && <span aria-hidden="true" className="nb-sk absolute inset-0" />}
      <img
        key={src}
        ref={imgRef}
        src={src}
        alt={alt}
        width={CARD_IMG_SIZE}
        height={CARD_IMG_SIZE}
        decoding="async"
        referrerPolicy="no-referrer"
        draggable={false}
        loading={eager ? 'eager' : 'lazy'}
        fetchPriority={eager ? 'high' : 'low'}
        onLoad={handleLoad}
        onError={onError}
        className={`absolute inset-0 m-auto block h-full w-full select-none object-contain object-center p-3 transition-[opacity,transform] duration-500 motion-reduce:transition-none sm:p-4 [@media(hover:hover)]:group-hover:scale-105 ${loaded ? 'opacity-100' : 'opacity-0'} ${grayscale ? 'grayscale' : ''}`}
      />
    </>
  );
});

const EmptyState = memo(({ icon: Icon, illustration: Art, title, text, ctaLabel, to }) => (
  <div className="nb-in flex flex-col items-center gap-3 rounded-2xl border-[3px] border-dashed border-[var(--hs-line)] px-5 py-8 text-center sm:py-12">
    {Art ? (
      <Art className="h-44 w-auto max-w-full sm:h-56" />
    ) : (
      <span aria-hidden="true" className={`${CHIP} h-20 w-20 rounded-3xl`}><Icon className="h-10 w-10" /></span>
    )}
    <h3 className="max-w-md text-lg font-bold [text-wrap:balance] sm:text-2xl">{title}</h3>
    <p className="max-w-md text-sm leading-relaxed text-[var(--hs-muted)] sm:text-base">{text}</p>
    {to && (
      <Link to={to} className={`${btnCls(true)} mt-2`}>
        {ctaLabel}<FiArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
      </Link>
    )}
  </div>
));

const CookieSwitch = memo(({ checked, onChange, disabled, label }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    disabled={disabled}
    onClick={onChange}
    className={`relative h-7 w-12 flex-shrink-0 cursor-pointer rounded-full border-2 border-black transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-60 ${FOCUS} ${checked ? 'bg-[#39ff88]' : 'bg-gray-200'}`}
  >
    <span
      aria-hidden="true"
      className={`absolute start-0.5 top-0.5 h-5 w-5 rounded-full border-2 border-black bg-white transition-transform duration-200 motion-reduce:transition-none ${checked ? 'ltr:translate-x-5 rtl:-translate-x-5' : ''}`}
    />
  </button>
));

const COOKIE_OPTIONS = [
  ['necessary', 'necessary', 'necessaryDesc', true],
  ['analytics', 'analytics', 'analyticsDesc', false],
  ['marketing', 'marketing', 'marketingDesc', false],
];

const INITIAL_PREFS = { analytics: false, marketing: false };

const CookieConsent = memo(({ language }) => {
  const identity = useAuthStore((s) => (s.accessToken ? s.userId ?? s.email ?? 'user' : null));
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState(false);
  const [prefs, setPrefs] = useState(INITIAL_PREFS);
  const dialogRef = useRef(null);
  const primaryRef = useRef(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    if (!identity || readConsent(identity)) {
      setOpen(false);
      return undefined;
    }
    const id = setTimeout(() => {
      if (readConsent(identity)) return;
      setCustom(false);
      setPrefs(INITIAL_PREFS);
      setOpen(true);
    }, CONSENT_DELAY_MS);
    return () => clearTimeout(id);
  }, [identity]);

  useEffect(() => {
    if (!open) return undefined;
    const prevFocus = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    lenisInstance?.stop();
    primaryRef.current?.focus();
    const onKey = (e) => {
      if (e.key !== 'Tab') return;
      const nodes = dialogRef.current?.querySelectorAll('button:not([disabled])');
      if (!nodes || !nodes.length) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      lenisInstance?.start();
      if (prevFocus && typeof prevFocus.focus === 'function') prevFocus.focus();
    };
  }, [open]);

  const decide = useCallback((choice) => {
    writeConsent(choice);
    setOpen(false);
  }, []);

  const acceptAll = useCallback(() => decide({ analytics: true, marketing: true }), [decide]);
  const rejectAll = useCallback(() => decide({ analytics: false, marketing: false }), [decide]);
  const saveChoices = useCallback(() => decide(prefs), [decide, prefs]);
  const toggleCustom = useCallback(() => setCustom((c) => !c), []);
  const togglePref = useCallback((key) => setPrefs((p) => ({ ...p, [key]: !p[key] })), []);

  if (!open) return null;

  return (
    <div className="nb-in fixed inset-0 z-[1100] flex items-end justify-center bg-black/60 p-4 sm:items-center">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        data-lenis-prevent
        className={`${CARD} max-h-[90vh] w-full max-w-lg overflow-y-auto overscroll-contain p-5 sm:p-6`}
      >
        <div className="flex items-center gap-3">
          <span aria-hidden="true" className={`${CHIP} h-11 w-11 rounded-xl`}>
            <RiCookieLine className="h-6 w-6" />
          </span>
          <h2 id={titleId} className="text-xl font-extrabold sm:text-2xl">{ctr(language, 'title')}</h2>
        </div>

        <p id={descId} className="mt-4 text-sm leading-relaxed text-[var(--hs-muted)] sm:text-base">{ctr(language, 'text')}</p>

        {custom && (
          <ul className="mt-5 space-y-3">
            {COOKIE_OPTIONS.map(([key, labelKey, descKey, locked]) => (
              <li key={key} className="nb-in flex items-start justify-between gap-4 rounded-xl border-2 border-[var(--hs-line)] bg-[var(--hs-soft)] p-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold">{ctr(language, labelKey)}</p>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--hs-muted)]">{ctr(language, descKey)}</p>
                </div>
                <CookieSwitch
                  label={ctr(language, labelKey)}
                  disabled={locked}
                  checked={locked ? true : prefs[key]}
                  onChange={() => togglePref(key)}
                />
              </li>
            ))}
          </ul>
        )}

        <div className="mt-6 grid gap-3">
          {custom ? (
            <>
              <button ref={primaryRef} type="button" onClick={saveChoices} className={btnCls(true)}>{ctr(language, 'save')}</button>
              <button type="button" onClick={rejectAll} className={btnCls(false)}>{ctr(language, 'rejectAll')}</button>
              <button type="button" onClick={toggleCustom} className={btnCls(false)}>{ctr(language, 'back')}</button>
            </>
          ) : (
            <>
              <button ref={primaryRef} type="button" onClick={acceptAll} className={btnCls(true)}>{ctr(language, 'acceptAll')}</button>
              <button type="button" onClick={rejectAll} className={btnCls(false)}>{ctr(language, 'rejectAll')}</button>
              <button type="button" onClick={toggleCustom} className={btnCls(false)}>{ctr(language, 'customize')}</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
});

const CategoryTile = memo(({ category, count, showCount, language }) => {
  const id = safeId(category.id);
  if (!id) return null;
  return (
    <Link
      to={`/products/category/${id}`}
      aria-label={category.name}
      className={`group flex w-24 shrink-0 snap-start flex-col items-center gap-2.5 rounded-2xl text-center outline-none sm:w-28 ${FOCUS}`}
    >
      <span style={{ '--ac': '#39ff88' }} className={CAT_TILE}>
        <CategoryArt className="h-full w-full transition-transform duration-300 motion-reduce:transition-none [@media(hover:hover)]:group-hover:scale-110" />
      </span>
      <span className="line-clamp-1 w-full text-xs font-bold sm:text-sm">{category.name}</span>
      {showCount && (
        <span className="-mt-1.5 text-[10px] font-semibold text-[var(--hs-muted)]">
          <span dir="ltr" className="tabular-nums">{count}</span> {tr(language, count === 1 ? 'homeItemSingular' : 'homeItemPlural')}
        </span>
      )}
    </Link>
  );
});

const CategorySection = memo(({ categories, counts, showCount, loading, failed, onRetry, retrying, language }) => {
  const top = useMemo(
    () => [...categories].sort((a, b) => (counts[String(b.id)] || 0) - (counts[String(a.id)] || 0)).slice(0, CATEGORY_LIMIT),
    [categories, counts],
  );
  if (!loading && !failed && top.length === 0) return null;
  return (
    <Band label={tr(language, 'homeCategoriesTitle')} className="!py-8 sm:!py-12">
      <StoreHead title={tr(language, 'homeCategoriesTitle')} subtitle={tr(language, 'homeCategoriesSub')} />
      {loading ? (
        <TileRowSkeleton square />
      ) : failed && top.length === 0 ? (
        <ErrorState language={language} onRetry={onRetry} retrying={retrying} compact />
      ) : (
        <Slider
          staggerKey={`${top.length}:${showCount}`}
          prevLabel={tr(language, 'slidePrev')}
          nextLabel={tr(language, 'slideNext')}
          rtl={languageDirection(language) === 'rtl'}
        >
          {top.map((c) => (
            <CategoryTile
              key={c.id} category={c} count={counts[String(c.id)] || 0} showCount={showCount}
              language={language}
            />
          ))}
        </Slider>
      )}
    </Band>
  );
});

const PromoBanner = memo(({ to, title, text, cta, tone, btnTone, Icon, Art, accent }) => (
  <Link
    to={to}
    className={`${CARD} ${LIFT} group relative flex h-full min-h-[240px] items-center justify-between gap-4 overflow-hidden !rounded-3xl p-6 outline-none sm:min-h-[280px] sm:p-9 ${tone} ${FOCUS}`}
  >
    <div className="relative z-[1] min-w-0 max-w-[60%]">
      <Icon aria-hidden="true" className="mb-4 h-8 w-8 text-emerald-950" strokeWidth={2.5} />
      <h3 className="text-2xl font-black leading-tight text-emerald-950 [text-wrap:balance] sm:text-4xl">{title}</h3>
      <p className="mt-3 line-clamp-3 text-sm font-semibold leading-relaxed text-emerald-950/80 sm:text-base">{text}</p>
      <span className={`${BTN} mt-5 px-5 ${btnTone}`}>
        {cta}<FiArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
      </span>
    </div>
    <div aria-hidden="true" style={{ '--ac': accent }} className="relative z-[1] grid w-[40%] max-w-[210px] shrink-0 place-items-center">
      <Art className="h-auto w-full transition-transform duration-300 motion-reduce:transition-none [@media(hover:hover)]:group-hover:-rotate-6 [@media(hover:hover)]:group-hover:scale-105" />
    </div>
  </Link>
));

const BannerSection = memo(({ language }) => {
  const ref = useStagger('banners');
  return (
    <Band label={tr(language, 'todayPrompt')} className="!py-8 sm:!py-12">
      <div ref={ref} className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:gap-8">
        <PromoBanner
          to="/repair" tone="nb-dots-g" btnTone="bg-white" Icon={FiTool} Art={RepairArt} accent="#fbbf24"
          title={tr(language, 'repairDevice')} text={tr(language, 'repairDescription')} cta={tr(language, 'bookRepair')}
        />
        <PromoBanner
          to="/offers" tone="nb-stripes-a" btnTone="bg-white" Icon={FiTag} Art={OffersArt} accent="#39ff88"
          title={tr(language, 'latestOffers')} text={tr(language, 'offersDescription')} cta={tr(language, 'viewOffers')}
        />
      </div>
    </Band>
  );
});

const CardDots = memo(({ count, active, lifted, onSelect, language }) => (
  <div className={`pointer-events-none absolute inset-x-0 z-10 flex justify-center ${lifted ? 'bottom-9' : 'bottom-2'}`}>
    <div role="group" className="pointer-events-auto flex items-center rounded-full bg-black/40 px-1">
      {Array.from({ length: count }, (_, i) => (
        <button
          key={i}
          type="button"
          aria-label={tr(language, 'imageOf', { i: i + 1, n: count })}
          aria-current={i === active ? 'true' : undefined}
          onPointerEnter={(e) => { if (e.pointerType === 'mouse') onSelect(i); }}
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); onSelect(i); }}
          onKeyDown={(e) => e.stopPropagation()}
          className={`flex h-6 cursor-pointer items-center px-[3px] outline-none ${FOCUS}`}
        >
          <span className={`block h-2 rounded-full border border-black transition-[width,background-color] duration-300 motion-reduce:transition-none ${i === active ? 'w-5 bg-[#39ff88]' : 'w-2 bg-white/90'}`} />
        </button>
      ))}
    </div>
  </div>
));

const ProductCard = memo(({ product, language, isSaved, onSave, onAddToCart, priority = false }) => {
  const [cardRef, near] = useInView(observeOnce);
  const [warm, setWarm] = useState(false);
  const [active, setActive] = useState(0);
  const [btn, setBtn] = useState('idle');
  const timer = useRef();
  const mounted = useRef(true);
  const touch = useRef(null);
  const swiped = useRef(false);

  useEffect(() => { mounted.current = true; return () => { mounted.current = false; clearTimeout(timer.current); }; }, []);

  const { data: fetched, isLoading: detailLoading } = useQuery({
    queryKey: homeImagesKey(product.id),
    queryFn: ({ signal }) => fetchProductImages(product.id, signal),
    enabled: product.id != null && ((near && product._images.length === 0) || (warm && product._images.length < 2)),
    staleTime: IMAGES_STALE,
    retry: false,
    refetchOnWindowFocus: false,
  });

  const gallery = fetched && fetched.length > product._images.length ? fetched : product._images;
  const count = gallery.length;
  const idx = Math.min(active, Math.max(0, count - 1));
  const raw = gallery[idx] || '';
  const multi = count > 1;
  const isRTL = languageDirection(language) === 'rtl';

  const warmList = useMemo(
    () => (warm && count > 1 ? gallery.slice(1).map((g) => resolveImageSrc(g)).filter(Boolean) : EMPTY_LIST),
    [warm, gallery, count],
  );
  useEffect(() => {
    if (!warmList.length) return undefined;
    return warmImages(warmList);
  }, [warmList]);

  const id = safeId(product.id);
  const name = clean(product.name, 120) || tr(language, 'product');
  const category = clean(product.categoryName, 40);
  const shopName = clean(product.shopName, 40);
  const condKey = COND_KEYS[product._cond];
  const out = typeof product.stock === 'number' && product.stock <= 0;
  const low = typeof product.stock === 'number' && product.stock > 0 && product.stock <= LOW_STOCK_LIMIT;
  const hasDiscount = product.saving > 0;
  const percent = Math.round(product.discount);
  const hasRating = product.rating > 0;

  const arm = useCallback(() => setWarm(true), []);

  const go = useCallback((d) => {
    if (count > 1) setActive((idx + d + count) % count);
  }, [idx, count]);

  const goBack = useCallback(() => go(-1), [go]);
  const goForward = useCallback(() => go(1), [go]);

  const onTouchStart = useCallback((e) => {
    const t = e.touches[0];
    touch.current = { x: t.clientX, y: t.clientY };
    swiped.current = false;
    setWarm(true);
  }, []);

  const onTouchEnd = useCallback((e) => {
    const start = touch.current;
    touch.current = null;
    if (!start || count < 2) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) >= SWIPE_MIN && Math.abs(dx) > Math.abs(dy)) {
      swiped.current = true;
      go((dx < 0) !== isRTL ? 1 : -1);
    }
  }, [count, go, isRTL]);

  const onKeyDown = useCallback((e) => {
    if (count < 2) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); go(isRTL ? -1 : 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(isRTL ? 1 : -1); }
  }, [count, go, isRTL]);

  const handleLink = useCallback((e) => {
    if (swiped.current) {
      e.preventDefault();
      swiped.current = false;
    }
  }, []);

  const handleSave = useCallback(() => onSave(product.id), [onSave, product.id]);
  const handleCart = useCallback(async () => {
    if (out || btn === 'adding') return;
    setBtn('adding');
    const ok = await onAddToCart(product);
    if (!mounted.current) return;
    setBtn(ok ? 'added' : 'idle');
    if (ok) {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => mounted.current && setBtn('idle'), 1400);
    }
  }, [out, btn, onAddToCart, product]);

  const saveLabel = tr(language, isSaved ? 'saved' : 'save');
  const carouselProps = multi ? { role: 'group', 'aria-roledescription': 'carousel', 'aria-label': name } : undefined;

  return (
    <article ref={cardRef} aria-label={name} className={`${CARD} ${LIFT} group relative flex h-full min-w-0 flex-col overflow-hidden`}>
      <div
        {...carouselProps}
        onPointerEnter={arm}
        onFocus={arm}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        onKeyDown={onKeyDown}
        className="relative z-[2] aspect-square w-full flex-shrink-0 touch-pan-y overflow-hidden border-b-[3px] border-[var(--hs-line)] bg-white [contain:layout_paint]"
      >
        {!raw && detailLoading ? (
          <span aria-hidden="true" className="nb-sk absolute inset-0" />
        ) : (
          <ProductImage
            key={raw || 'none'}
            raw={raw}
            alt={name}
            label={tr(language, 'imageUnavailable')}
            eager={priority}
            grayscale={out}
          />
        )}
        {id && (
          <Link
            to={`/device/${id}`}
            tabIndex={-1}
            aria-hidden="true"
            draggable={false}
            onClick={handleLink}
            className="absolute inset-0 z-[1]"
          />
        )}

        {((hasDiscount && percent >= 1) || condKey) && (
          <div className="pointer-events-none absolute start-2 top-2 z-10 flex flex-col items-start gap-1.5" dir="ltr">
            {hasDiscount && percent >= 1 && (
              <span className="inline-flex h-6 items-center rounded-md border-2 border-black bg-[#fbbf24] px-2 text-[11px] font-extrabold leading-none tabular-nums text-amber-950">
                -{percent}%
              </span>
            )}
            {condKey && (
              <span className="inline-flex h-6 items-center rounded-md border-2 border-black bg-[#39ff88] px-2 text-[11px] font-extrabold leading-none text-emerald-950">
                {tr(language, condKey)}
              </span>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={handleSave}
          aria-pressed={isSaved}
          aria-label={saveLabel}
          title={saveLabel}
          className={`absolute end-2 top-2 z-10 grid h-9 w-9 place-items-center rounded-full border-2 border-black bg-white text-emerald-950 [box-shadow:calc(var(--dx)*2px)_2px_0_0_#000] active:scale-95 ${FOCUS}`}
        >
          <FiHeart key={String(isSaved)} aria-hidden="true" className={`h-4 w-4 ${isSaved ? 'nb-pop text-rose-500' : ''}`} fill={isSaved ? 'currentColor' : 'none'} />
        </button>

        {multi && (
          <>
            <button type="button" onClick={goBack} aria-label={tr(language, 'prevImage')} className={`${ARROW} start-2`}>
              <FiChevronLeft aria-hidden="true" className="h-4 w-4 rtl:rotate-180" />
            </button>
            <button type="button" onClick={goForward} aria-label={tr(language, 'nextImage')} className={`${ARROW} end-2`}>
              <FiChevronRight aria-hidden="true" className="h-4 w-4 rtl:rotate-180" />
            </button>
            <CardDots count={count} active={idx} lifted={out} onSelect={setActive} language={language} />
            <span className="sr-only" aria-live="polite">{tr(language, 'imageOf', { i: idx + 1, n: count })}</span>
          </>
        )}

        {out && (
          <span className="absolute inset-x-0 bottom-0 z-10 bg-black/75 py-1.5 text-center text-xs font-bold text-white">
            {tr(language, 'outOfStock')}
          </span>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-3 sm:p-3.5">
        {(category || shopName) && (
          <p className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--hs-muted)]">
            {category && <span className="line-clamp-1 font-bold text-emerald-700">{category}</span>}
            {category && shopName && <span aria-hidden="true">•</span>}
            {shopName && <span className="line-clamp-1">{shopName}</span>}
          </p>
        )}

        <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-bold leading-snug" title={name}>
          {id ? <Link to={`/device/${id}`} className={`outline-none after:absolute after:inset-0 after:z-[1] ${FOCUS}`}>{name}</Link> : name}
        </h3>

        {hasRating ? (
          <p className="flex items-center gap-1 text-xs font-bold">
            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-1.5 py-0.5 text-white" dir="ltr">
              <span className="tabular-nums">{product.rating.toFixed(1)}</span>
              <RiStarFill className="h-3 w-3" aria-hidden="true" />
            </span>
            {product.reviews > 0 && <span dir="ltr" className="font-medium tabular-nums text-[var(--hs-muted)]">({COUNT_FORMAT.format(product.reviews)})</span>}
          </p>
        ) : (
          <p className="line-clamp-1 text-xs text-[var(--hs-muted)]">{product._snippet || tr(language, 'noProductDescription')}</p>
        )}

        <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5" dir="ltr">
          <p className="text-lg font-extrabold leading-tight tabular-nums">
            <span className="sr-only">{hasDiscount ? `${tr(language, 'discountedPrice')}: ` : ''}</span>{money(product.finalPrice)}
          </p>
          {hasDiscount && (
            <>
              <p className="text-xs tabular-nums text-[var(--hs-muted)] line-through">
                <span className="sr-only">{tr(language, 'originalPrice')}: </span>{money(product.price)}
              </p>
              {percent >= 1 && <p className="text-xs font-extrabold tabular-nums text-emerald-600">{percent}% {tr(language, 'off')}</p>}
            </>
          )}
        </div>

        {hasDiscount && (
          <p className="text-xs font-semibold text-emerald-700">{tr(language, 'youSave', { value: money(product.saving) })}</p>
        )}

        {low && (
          <p className="flex items-center gap-1.5 text-xs font-bold text-orange-600">
            <FiAlertCircle className="h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
            <span>{tr(language, 'onlyLeft', { count: product.stock })}</span>
          </p>
        )}

        <button
          type="button"
          onClick={handleCart}
          disabled={out || btn === 'adding'}
          aria-label={tr(language, 'addToCart')}
          className={`${btnCls(true)} relative z-[2] mt-auto w-full !min-h-10 !py-2`}
        >
          {btn === 'adding' ? <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" />
            : btn === 'added' ? <FiCheck aria-hidden="true" className="nb-pop h-4 w-4" strokeWidth={3} /> : <FiPlus aria-hidden="true" className="h-4 w-4" strokeWidth={3} />}
          <span className="truncate">{tr(language, 'addToCart')}</span>
        </button>
      </div>
    </article>
  );
});

const ShopMedia = memo(({ shop }) => {
  const imgRef = useRef(null);
  const [mediaRef, logo, onError, onLoad] = useShopLogo(shop);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setLoaded(false);
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) setLoaded(true);
  }, [logo]);

  const handleLoad = useCallback((e) => { setLoaded(true); onLoad(e); }, [onLoad]);

  return (
    <div ref={mediaRef} className="nb-grid-w relative flex aspect-[16/10] w-full flex-shrink-0 items-center justify-center overflow-hidden border-b-[3px] border-[var(--hs-line)] [contain:layout_paint]">
      {logo ? (
        <>
          {!loaded && <span aria-hidden="true" className="nb-sk absolute inset-0" />}
          <img
            key={logo}
            ref={imgRef}
            src={logo}
            alt={shop.name || ''}
            width={480}
            height={300}
            loading="lazy"
            decoding="async"
            fetchPriority="low"
            referrerPolicy="no-referrer"
            onLoad={handleLoad}
            onError={onError}
            className={`absolute inset-0 m-auto h-full w-full bg-white object-contain object-center p-2 transition-[opacity,transform] duration-500 motion-reduce:transition-none [@media(hover:hover)]:group-hover:scale-105 ${loaded ? 'opacity-100' : 'opacity-0'}`}
          />
        </>
      ) : (
        <div className="flex h-full w-full items-end justify-center px-4 pt-4">
          <StorefrontIllustration className="pointer-events-none h-full w-auto max-w-full" />
        </div>
      )}
    </div>
  );
});

const STAT_ITEMS = Object.freeze([
  { key: 'statOrders', field: 'orders', Icon: RiShoppingBag3Fill, bg: 'bg-[#39ff88]' },
  { key: 'statRepairs', field: 'repairs', Icon: RiToolsFill, bg: 'bg-[#fbbf24]' },
]);

const formatStat = (value) => (value > 0 ? `${COUNT_FORMAT.format(value)}+` : COUNT_FORMAT.format(value));

const ShopStats = memo(({ orders, repairs, loading, language }) => {
  const values = { orders, repairs };
  return (
    <dl className="grid grid-cols-2 gap-2">
      {STAT_ITEMS.map(({ key, field, Icon, bg }) => {
        const value = values[field];
        return (
          <div
            key={key}
            className="flex min-w-0 flex-col items-center gap-1.5 rounded-xl border-2 border-[var(--hs-line)] bg-[var(--hs-soft)] px-1.5 py-2 text-center sm:flex-row sm:gap-2.5 sm:p-2 sm:text-start"
          >
            <span
              aria-hidden="true"
              className={`grid h-8 w-8 flex-none place-items-center rounded-lg border-2 border-black text-emerald-950 [box-shadow:calc(var(--dx)*2px)_2px_0_0_#000] sm:h-10 sm:w-10 sm:rounded-xl ${bg}`}
            >
              <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
            </span>
            <div className="flex min-w-0 max-w-full flex-col-reverse leading-tight">
              <dt className="truncate text-[10px] font-bold uppercase tracking-wide text-[var(--hs-muted)] rtl:tracking-normal sm:text-[11px]">
                {tr(language, key)}
              </dt>
              <dd dir="ltr" className="text-sm font-extrabold tabular-nums sm:text-lg sm:rtl:text-end">
                {value == null && loading
                  ? <span className="nb-sk inline-block h-4 w-8 rounded" />
                  : value == null ? '—' : formatStat(value)}
              </dd>
            </div>
          </div>
        );
      })}
    </dl>
  );
});

const statOf = (shop, stats, key) => {
  if (shop[`_${key}`] != null) return shop[`_${key}`];
  const map = stats?.[key];
  if (!map) return null;
  return map[`i:${shop.id}`] ?? map[nameKey(shop.name)] ?? 0;
};

const ShopCard = memo(({ shop, rank, stats, statsLoading, language, onOpen }) => {
  const open = useCallback(() => onOpen(shop), [onOpen, shop]);
  const handleKey = useCallback((e) => { if (e.key === 'Enter' && e.target === e.currentTarget) open(); }, [open]);
  const hasRating = shop.rating > 0;
  const tel = phoneHref(shop.phone);
  return (
    <article
      onClick={open}
      onKeyDown={handleKey}
      tabIndex={0}
      aria-label={rank ? `${tr(language, 'rankLabel', { n: rank })}: ${shop.name || ''}` : shop.name}
      className={`${CARD} ${LIFT} group relative flex h-full min-w-0 cursor-pointer flex-col overflow-hidden outline-none ${FOCUS}`}
    >
      {rank ? (
        <span aria-hidden="true" className={`${CHIP} absolute start-2 top-2 z-[2] h-7 min-w-[1.75rem] rounded-lg px-1.5 text-xs font-extrabold leading-none tabular-nums sm:start-2.5 sm:top-2.5 sm:h-8 sm:min-w-[2rem] sm:px-2 sm:text-sm`}>
          <span dir="ltr">#{num(language, rank)}</span>
        </span>
      ) : null}
      <ShopMedia shop={shop} />

      <div className="flex min-w-0 flex-1 flex-col gap-2 p-3 sm:gap-2.5 sm:p-4">
        <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
          <h3 className="min-w-0 flex-1 basis-24 text-sm font-extrabold leading-snug sm:text-base">
            <span className="line-clamp-1">{shop.name || tr(language, 'unnamedShop')}</span>
          </h3>
          {hasRating && (
            <span className="flex flex-shrink-0 items-center gap-1 rounded-md bg-emerald-600 px-1.5 py-0.5 text-xs font-bold text-white" dir="ltr">
              <span className="tabular-nums">{shop.rating.toFixed(1)}</span>
              <RiStarFill className="h-3 w-3" aria-hidden="true" />
              {shop.reviews > 0 && <span className="hidden font-medium tabular-nums opacity-90 sm:inline">({COUNT_FORMAT.format(shop.reviews)})</span>}
            </span>
          )}
        </div>
        {shop._address ? (
          <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--hs-muted)]">
            <FiMapPin className="h-3.5 w-3.5 flex-shrink-0 text-emerald-700" aria-hidden="true" />
            <span className="line-clamp-1">{shop._address}</span>
          </p>
        ) : (
          <p className="flex items-center gap-1.5 text-xs font-bold text-orange-600">
            <FiMapPin className="h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />{tr(language, 'noAddress')}
          </p>
        )}
        {tel && (
          <a href={tel} onClick={(e) => e.stopPropagation()} className={`relative z-[2] flex min-h-6 min-w-0 items-center gap-1.5 text-xs font-bold outline-none hover:text-emerald-700 ${FOCUS}`}>
            <FiPhone className="h-3.5 w-3.5 flex-shrink-0 text-emerald-700" aria-hidden="true" /><span className="truncate" dir="ltr">{shop.phone}</span>
          </a>
        )}
        <p className="line-clamp-2 min-h-[2.25rem] text-xs leading-relaxed text-[var(--hs-muted)]">{shop._snippet || tr(language, 'shopDescription')}</p>
        <ShopStats
          orders={statOf(shop, stats, 'orders')} repairs={statOf(shop, stats, 'repairs')}
          loading={statsLoading} language={language}
        />
        <span className={`${btnCls(true)} mt-auto w-full !px-2 text-xs sm:!px-4 sm:text-sm`}>
          <FiShoppingBag className="hidden h-4 w-4 sm:block" aria-hidden="true" />
          <span className="truncate">{tr(language, 'visitShop')}</span>
          <FiArrowRight className="h-4 w-4 flex-shrink-0 rtl:rotate-180" aria-hidden="true" />
        </span>
      </div>
    </article>
  );
});

const ShopBadge = memo(({ shop }) => {
  const [ref, logo, onError, onLoad] = useShopLogo(shop);
  const id = safeId(shop.id);
  if (!id) return null;
  const initial = String(shop.name || '?').trim().charAt(0).toUpperCase();
  return (
    <Link
      ref={ref}
      to={`/shops/${id}`}
      aria-label={shop.name}
      className={`group flex w-24 shrink-0 snap-start flex-col items-center gap-2.5 rounded-2xl text-center outline-none sm:w-28 ${FOCUS}`}
    >
      <span className={RING}>
        {logo ? (
          <img
            key={logo}
            src={logo}
            alt=""
            width={96}
            height={96}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={onError}
            onLoad={onLoad}
            className="h-full w-full rounded-full object-cover object-center"
          />
        ) : (
          <span aria-hidden="true" className="text-3xl font-extrabold text-[var(--hs-accent)]">{initial}</span>
        )}
      </span>
      <span className="line-clamp-1 w-full text-xs font-bold sm:text-sm">{shop.name}</span>
    </Link>
  );
});

const ShopsTrustSection = memo(({ shops, loading, failed, language }) => {
  const rowRef = useStagger(`${loading}:${shops.length}`);
  if (failed || (!loading && shops.length === 0)) return null;
  return (
    <Band label={tr(language, 'shopsTrustTitle')}>
      <StoreHead
        title={tr(language, 'shopsTrustTitle')} subtitle={tr(language, 'shopsTrustSub')}
        to="/shops" ctaLabel={tr(language, 'viewAllShops')}
      />
      {loading ? (
        <TileRowSkeleton />
      ) : (
        <div ref={rowRef} className={TILE_ROW}>
          {shops.map((s) => <ShopBadge key={s.id} shop={s} />)}
        </div>
      )}
    </Band>
  );
});

const TopRatedSection = memo(({ shops, stats, statsLoading, loading, failed, language, onOpen }) => {
  const listRef = useStagger(`${loading}:${shops.length}`);
  if (failed || (!loading && shops.length === 0)) return null;
  return (
    <Band label={tr(language, 'topRatedTitle')} className="border-y-[3px] border-[var(--hs-line)] bg-[var(--hs-card)]">
      <StoreHead title={tr(language, 'topRatedTitle')} subtitle={tr(language, 'topRatedSub')} />
      {loading ? <SkeletonGrid count={TOP_LIMIT} variant="shop" grid={SHOP_GRID} /> : (
        <ol ref={listRef} className={SHOP_GRID}>
          {shops.map((s, i) => (
            <li key={s.id} className="h-full min-w-0">
              <ShopCard shop={s} rank={i + 1} stats={stats} statsLoading={statsLoading} language={language} onOpen={onOpen} />
            </li>
          ))}
        </ol>
      )}
    </Band>
  );
});

const ShopsSection = memo(({ shops, stats, statsLoading, loading, failed, onRetry, retrying, language, onOpen }) => {
  const listRef = useStagger(`${loading}:${failed}:${shops.length}`);
  return (
    <Band label={tr(language, 'topShops')}>
      <StoreHead
        title={tr(language, 'topShops')} subtitle={tr(language, 'shopsSubtitle')}
        to="/shops" ctaLabel={tr(language, 'viewAllShops')}
      />
      {loading ? <SkeletonGrid count={LATEST_SHOPS_LIMIT} variant="shop" grid={SHOP_GRID} />
        : failed ? <ErrorState language={language} onRetry={onRetry} retrying={retrying} />
        : shops.length === 0 ? (
          <EmptyState
            icon={RiStore2Line}
            title={tr(language, 'noShops')} text={tr(language, 'emptyShopsText')}
            to="/shops" ctaLabel={tr(language, 'exploreShops')}
          />
        )
        : (
          <ul ref={listRef} className={SHOP_GRID}>
            {shops.map((s) => (
              <li key={s.id} className="h-full min-w-0">
                <ShopCard shop={s} stats={stats} statsLoading={statsLoading} language={language} onOpen={onOpen} />
              </li>
            ))}
          </ul>
        )}
    </Band>
  );
});

const ProductSection = memo(({
  title, subtitle, products, loading, failed, errorHost, onRetry, retrying, cta, emptyLabel, skeletonCount = 5,
  language, saved, onSave, onAddToCart, className = '', priority = false,
}) => {
  const listRef = useStagger(`${loading}:${failed}:${products.length}:${products[0]?.id ?? ''}`);
  if (failed && products.length === 0) {
    if (!errorHost) return null;
    return (
      <Band label={title} className={className}>
        <StoreHead title={title} subtitle={subtitle} to={cta?.to} ctaLabel={cta?.label} />
        <ErrorState language={language} onRetry={onRetry} retrying={retrying} />
      </Band>
    );
  }
  if (!loading && products.length === 0 && !emptyLabel) return null;
  return (
    <Band label={title} className={className}>
      <StoreHead title={title} subtitle={subtitle} to={cta?.to} ctaLabel={cta?.label} />
      {loading ? <SkeletonGrid count={skeletonCount} />
        : products.length === 0 ? (
          <EmptyState
            illustration={NoProductsIllustration}
            title={emptyLabel} text={tr(language, 'emptyProductsText')}
          />
        )
        : (
          <ul ref={listRef} className={PRODUCT_GRID}>
            {products.map((p, i) => (
              <li key={p.id} className="h-full min-w-0">
                <ProductCard
                  product={p} language={language} isSaved={saved.has(p.id)} onSave={onSave} onAddToCart={onAddToCart}
                  priority={priority && i < 5}
                />
              </li>
            ))}
          </ul>
        )}
    </Band>
  );
});

const OffersLoader = memo(({ darkMode, language }) => {
  const [attempt, setAttempt] = useState(0);
  const Offers = useMemo(() => makeOffersSlider(), [attempt]);
  const retry = useCallback(() => setAttempt((a) => a + 1), []);
  return (
    <SectionBoundary key={attempt} language={language} onRetry={retry}>
      <Suspense fallback={<div aria-hidden="true" className="nb-sk h-64 w-full" />}>
        <Offers darkMode={darkMode} />
      </Suspense>
    </SectionBoundary>
  );
});

const HomepageContent = memo(({ darkMode }) => {
  const language = useAppLanguage();
  const navigate = useNavigate();

  useLenis();

  const accessToken = useAuthStore((s) => s.accessToken);
  const userId = useAuthStore((s) => s.userId);
  const [saved, toggleSaved] = useSavedProducts();
  const [lowerSeen, setLowerSeen] = useState(false);
  const markLowerSeen = useCallback(() => setLowerSeen(true), []);

  useEffect(() => { document.title = tr(language, 'pageTitle'); }, [language]);

  useEffect(() => {
    const el = document.documentElement;
    el.dataset.hpTheme = darkMode ? 'dark' : 'light';
    return () => { delete el.dataset.hpTheme; };
  }, [darkMode]);

  useEffect(() => {
    const warm = () => { loadService().catch(() => { }); loadComponents().catch(() => { }); };
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(warm, { timeout: 3000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = setTimeout(warm, 1500);
    return () => clearTimeout(id);
  }, []);

  const recoveredRef = useRef(false);
  useEffect(() => {
    if (recoveredRef.current || useAuthStore.getState().accessToken) return;
    recoveredRef.current = true;
    recoverGoogleSession().then((session) => {
      if (!session) return;
      const to = redirectFor(session.roles, '/');
      if (to !== '/') navigate(to, { replace: true });
    }).catch(() => { });
  }, [navigate]);

  const {
    data, isLoading: queryLoading, isError: homeError, isFetching: homeFetching, refetch: refetchHome,
  } = useQuery({
    queryKey: ['homeData', userId ?? 'anon'],
    enabled: !!accessToken,
    queryFn: async ({ signal }) => {
      const [shopRes, productRes] = await Promise.allSettled([
        api.get('/api/users/shops/all', { params: { page: 0, size: SHOPS_FETCH_SIZE }, signal }),
        api.get('/api/products', { signal }),
      ]);
      const shopsFailed = shopRes.status === 'rejected';
      const productsFailed = productRes.status === 'rejected';
      if (shopsFailed && productsFailed) throw shopRes.reason;
      const list = productsFailed ? [] : (productRes.value.data?.content || productRes.value.data || []);
      const catalog = (Array.isArray(list) ? list : []).filter((p) => p && !p.deleted).map(normalizeProduct);
      const rawShops = shopsFailed ? [] : (shopRes.value.data?.content || (Array.isArray(shopRes.value.data) ? shopRes.value.data : []));
      const shops = rawShops.filter(Boolean).map(normalizeShop);
      const counts = {};
      for (const p of catalog) if (p.categoryId != null) counts[String(p.categoryId)] = (counts[String(p.categoryId)] || 0) + 1;
      return {
        counts,
        productsFailed,
        shopsFailed,
        latestProducts: latestOf(catalog),
        dealProducts: dealsOf(catalog),
        topShops: topShopsOf(shops),
        latestShops: latestShopsOf(shops),
      };
    },
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: retryPolicy,
  });
  const isLoading = !!accessToken && queryLoading;

  const {
    data: categories = EMPTY_LIST, isLoading: categoriesLoading, isError: categoriesError,
    isFetching: categoriesFetching, refetch: refetchCategories,
  } = useQuery({
    queryKey: ['homeCategories'],
    queryFn: async ({ signal }) => {
      const res = await api.get('/api/categories', { signal });
      const raw = res.data?.content || res.data || [];
      const out = [];
      if (Array.isArray(raw)) {
        for (const c of raw) {
          if (c && c.id != null) out.push({ id: c.id, name: clean(String(c.name || c.id), 60) });
        }
      }
      return out;
    },
    staleTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: retryPolicy,
  });

  const categoryCounts = data?.counts || EMPTY_OBJECT;
  const products = data?.latestProducts || EMPTY_LIST;
  const deals = data?.dealProducts || EMPTY_LIST;
  const topShops = data?.topShops || EMPTY_LIST;
  const latestShops = data?.latestShops || EMPTY_LIST;
  const productsFailed = homeError || !!data?.productsFailed;
  const shopsFailed = homeError || !!data?.shopsFailed;

  useEffect(() => {
    const urls = new Set();
    for (const p of deals) if (p.imageUrl) urls.add(resolveImageSrc(p.imageUrl));
    for (const p of products) if (p.imageUrl) urls.add(resolveImageSrc(p.imageUrl));
    urls.delete('');
    urls.delete(undefined);
    urls.delete(null);
    if (!urls.size) return undefined;
    return warmImages([...urls].slice(0, WARM_LIMIT));
  }, [products, deals]);

  useEffect(() => {
    if (!data) return undefined;
    const id = requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => cancelAnimationFrame(id);
  }, [data, categories]);

  const needsStats = useMemo(
    () => topShops.some((s) => s._orders == null || s._repairs == null) || latestShops.some((s) => s._orders == null || s._repairs == null),
    [topShops, latestShops],
  );

  const { data: shopStats = EMPTY_OBJECT, isLoading: statsQueryLoading } = useQuery({
    queryKey: ['homeShopStats', userId ?? 'anon'],
    enabled: !!accessToken && needsStats && lowerSeen,
    queryFn: ({ signal }) => fetchShopStats(signal),
    staleTime: STATS_STALE,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const statsLoading = needsStats && lowerSeen && statsQueryLoading;

  const showTop = useBackToTop();

  const retryHome = useCallback(() => { refetchHome(); }, [refetchHome]);
  const retryCategories = useCallback(() => { refetchCategories(); }, [refetchCategories]);

  const handleAddToCart = useCallback(async (product) => {
    if (product?.id == null) return false;
    if (!useAuthStore.getState().accessToken) {
      const Swal = await loadSwal();
      const r = await Swal.fire({
        title: tr(language, 'loginRequiredTitle'), text: tr(language, 'loginRequiredText'), icon: 'info',
        showCancelButton: true, confirmButtonText: tr(language, 'goToLogin'),
      });
      if (r.isConfirmed) navigate('/login');
      return false;
    }
    try {
      const res = await api.post('/api/cart/items', { productId: product.id, quantity: 1 });
      if (res.status < 200 || res.status >= 300) throw new Error('Unexpected response');
      window.dispatchEvent(new Event('cart:updated'));
      toast({
        icon: 'success', title: tr(language, 'addedTitle'),
        text: tr(language, 'addedToCart', { name: clean(product.name, 60) }), timer: 2800,
      });
      return true;
    } catch (err) {
      const serverMsg = clean(err?.response?.data?.message, 120);
      toast({ icon: 'error', title: tr(language, 'errorTitle'), text: serverMsg || tr(language, 'addToCartFailed'), timer: 3500 });
      return false;
    }
  }, [navigate, language]);

  const openShop = useCallback((s) => {
    const id = safeId(s.id);
    if (id) navigate(`/shops/${id}`);
  }, [navigate]);

  const rootStyle = useMemo(
    () => ({ ...(darkMode ? THEMES.dark : THEMES.light), backgroundColor: 'var(--hs-bg)', color: 'var(--hs-ink)', fontFamily: FONT_STACK }),
    [darkMode],
  );

  const guard = useMemo(() => ({ language }), [language]);

  return (
    <div
      dir={languageDirection(language)}
      lang={language}
      style={rootStyle}
      className={`nb ${darkMode ? 'nb-dark' : ''} min-h-screen overflow-x-clip`}
    >
      <style>{EXTRAS_CSS}</style>
      <Toaster darkMode={darkMode} />
      <ConnectionBanner language={language} />

      <SectionBoundary silent {...guard}>
        <HeroShowcase darkMode={darkMode} />
      </SectionBoundary>

      <SectionBoundary {...guard}>
        <CategorySection
          categories={categories} counts={categoryCounts} showCount={!!data}
          loading={categoriesLoading} failed={categoriesError} onRetry={retryCategories} retrying={categoriesFetching}
          language={language}
        />
      </SectionBoundary>

      <SectionBoundary {...guard}>
        <BannerSection language={language} />
      </SectionBoundary>

      <SectionBoundary {...guard}>
        <ProductSection
          priority
          skeletonCount={DEAL_LIMIT}
          title={tr(language, 'dealsTitle')} subtitle={tr(language, 'dealsSub')}
          products={deals} loading={isLoading} failed={productsFailed} errorHost onRetry={retryHome} retrying={homeFetching}
          cta={{ to: '/offers', label: tr(language, 'viewOffers') }}
          language={language} saved={saved} onSave={toggleSaved} onAddToCart={handleAddToCart}
        />
      </SectionBoundary>

      <SectionBoundary {...guard}>
        <ProductSection
          skeletonCount={RAIL_LIMIT}
          title={tr(language, 'tabsTitle')} subtitle={tr(language, 'tabsSub')}
          products={products} loading={isLoading} failed={productsFailed} emptyLabel={tr(language, 'noProducts')}
          language={language} saved={saved} onSave={toggleSaved} onAddToCart={handleAddToCart}
        />
      </SectionBoundary>

      <LazyMount minHeight={320}>
        <SectionBoundary {...guard}>
          <ShopsTrustSection shops={latestShops} loading={isLoading} failed={shopsFailed} language={language} />
        </SectionBoundary>
      </LazyMount>

      <LazyMount minHeight={520} onShow={markLowerSeen}>
        <SectionBoundary {...guard}>
          <TopRatedSection
            shops={topShops} stats={shopStats} statsLoading={statsLoading}
            loading={isLoading} failed={shopsFailed} language={language} onOpen={openShop}
          />
        </SectionBoundary>
      </LazyMount>

      <LazyMount minHeight={520}>
        <SectionBoundary {...guard}>
          <ShopsSection
            shops={latestShops} stats={shopStats} statsLoading={statsLoading}
            loading={isLoading} failed={shopsFailed} onRetry={retryHome} retrying={homeFetching}
            language={language} onOpen={openShop}
          />
        </SectionBoundary>
      </LazyMount>

      <LazyMount minHeight={260}>
        <OffersLoader darkMode={darkMode} language={language} />
      </LazyMount>

      <div
        className={`fixed bottom-5 end-5 z-40 transition-[opacity,transform,visibility] duration-300 motion-reduce:transition-none ${
          showTop ? 'visible translate-y-0 scale-100 opacity-100' : 'invisible translate-y-4 scale-90 opacity-0'
        }`}
      >
        <button type="button" onClick={scrollToTop} aria-label={tr(language, 'backToTop')} className={`${btnCls(true)} !h-12 !w-12 !rounded-full !p-0`}>
          <FiArrowUp aria-hidden="true" className="h-5 w-5" strokeWidth={3} />
        </button>
      </div>

      <CookieConsent language={language} />
    </div>
  );
});

const Homepage = memo((props) => (
  <QueryClientProvider client={queryClient}>
    <HomepageContent {...props} />
  </QueryClientProvider>
));

export { queryClient };
export default Homepage;