import React, {
  useState, useRef, useEffect, useLayoutEffect, useCallback, memo, useMemo, useId,
} from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  FiArrowRight, FiCheck, FiArrowUp, FiWifiOff, FiRefreshCw,
} from 'react-icons/fi';
import { useQuery, QueryClientProvider } from '@tanstack/react-query';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import api from '../common/api/api';
import { resolveImageSrc } from '../common/utils/productutils';
import queryClient from '../common/utils/queryClient';
import useAuthStore from '../common/store/Auth';
import { recoverGoogleSession } from '../common/utils/googleSession';
import { redirectFor } from '../common/utils/authSession';
import { warmImages } from '../common/utils/imageCache';
import { loadSwal, clean, useBackToTop } from '../components/user/ListingKit';
import { EXTRAS_CSS, Toaster, toast } from '../components/user/UiExtras';
import enTranslations from '../locales/en/translation.json';
import arTranslations from '../locales/ar/translation.json';
import frTranslations from '../locales/fr/translation.json';
import { useAppLanguage, languageDirection } from '../common/utils/useAppLanguage';
import HeroShowcase from '../components/user/Hero';
import {
  ProductCard, ProductCardSkeleton, ID_RE, EMPTY_LIST, CLEAR_PROPS, DS, T, FOCUS, PANEL,
  btnCls, Sk, validId, routeId, safeImgSrc, prefersReduced, useInView, observeNear, pickCover,
} from '../components/user/ProductCard';
import { ShopCard, ShopCardSkeleton, ShopBadge } from '../components/user/ShopCard';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });
}

const FONT_URL = 'https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&family=Cairo:wght@400;600;700;800&display=swap';
const LENIS_KEY = '__trLenis';
const EMPTY_OBJECT = Object.freeze({});
const NO_ACTIONS = Object.freeze({});

const RAIL_LIMIT = 10;
const DEAL_LIMIT = 5;
const CATEGORY_LIMIT = 12;
const TOP_LIMIT = 4;
const LATEST_SHOPS_LIMIT = 8;
const TRUST_LIMIT = 7;
const SHOPS_FETCH_SIZE = 100;
const MAX_ITEMS = 2000;
const STATS_STALE = 5 * 60 * 1000;
const WARM_LIMIT = 10;
const SAVED_KEY = 'nb_saved_products';
const SAVED_MAX = 500;
const SAFE_PATH_RE = /^\/(?![/\\])/;
const STATS_PAGE_SIZE = 1000;
const STATS_SOURCES = { orders: ['/api/users/orders'], repairs: ['/api/users/repair-request'] };
const STATS_DONE = { orders: 'DELIVERED', repairs: 'DEVICE_DELIVERED' };

const SH4 = '[box-shadow:calc(var(--dx)*4px)_4px_0_0_var(--shd)]';
const CARD = `ct-solid rounded-2xl border-[3px] border-solid border-[color:var(--card)] bg-[color:var(--card)] text-[color:var(--txt)] ${SH4}`;

const CAT_CARD = 'ct-solid rounded-2xl border border-solid border-[color:var(--line)] bg-[color:var(--card)] text-[color:var(--txt)] transition-[transform,border-color,background-color] duration-300 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none [@media(hover:hover)]:hover:-translate-y-0.5 [@media(hover:hover)]:hover:border-[color:var(--bd)]';

const retryPolicy = (count, err) => count < 2 && ![400, 401, 403, 404].includes(err?.response?.status);
const round2 = (n) => Math.round(n * 100) / 100;
const clamp = (n, min, max) => Math.min(Math.max(n, min), max);
const num = (v, min, max) => {
  const n = Number(v);
  return Number.isFinite(n) ? clamp(n, min, max) : 0;
};

const HOMEPAGE_TRANSLATIONS = {
  en: enTranslations.homepage,
  ar: arTranslations.homepage || arTranslations.hero?.homepage,
  fr: frTranslations.homepage || frTranslations.hero?.homepage,
};

const LOCAL_TEXT = {
  en: {
    noAddress: 'No address', youSave: 'Save {{value}}', off: 'off', save: 'Save product', saved: 'Saved', noProductDescription: 'No description available', prevImage: 'Previous image', nextImage: 'Next image', imageOf: 'Image {{i}} of {{n}}', originalPrice: 'Original price', discountedPrice: 'Price after discount',
    onlyLeft: 'Only {{count}} left in stock', imageUnavailable: 'Image unavailable',
    homeCategoriesTitle: 'Shop by category', homeCategoriesSub: 'Pick a category to see every device in it',
    homeItemSingular: '{{count}} item', homeItemPlural: '{{count}} items',
    topRatedTitle: 'Our top rated shops', topRatedSub: 'The shops customers rate highest, ranked by rating',
    rankLabel: 'Rank {{n}}', statOrders: 'Orders', statRepairs: 'Repairs', viewAllShops: 'View all shops',
    dealsTitle: 'Hot deals', dealsSub: 'Devices with the biggest discounts right now',
    tabsTitle: 'Latest devices', tabsSub: 'Fresh listings and customer favorites in one place',
    shopsTrustTitle: 'Shops we work with', shopsTrustSub: 'Verified shops you can buy from and repair with',
    condNew: 'New', condUsed: 'Used', condRefurb: 'Refurbished',
    emptyProductsText: 'New devices are on the way. Check back soon.',
    emptyShopsText: 'Shops are joining every day. Open the shops page to see who is available.',
    exploreShops: 'Explore shops', retry: 'Try again', loadFailedTitle: 'We could not load this section',
    loadFailedText: 'Something went wrong on our side. Try again in a moment.',
    offlineTitle: 'You are offline', offlineText: 'Check your connection. We will refresh as soon as you are back online.',
    backOnline: 'Back online',
  },
  ar: {
    noAddress: 'لا يوجد عنوان', youSave: 'وفّر {{value}}', off: 'خصم', save: 'حفظ المنتج', saved: 'تم الحفظ', noProductDescription: 'لا يوجد وصف متاح', prevImage: 'الصورة السابقة', nextImage: 'الصورة التالية', imageOf: 'الصورة {{i}} من {{n}}', originalPrice: 'السعر الأصلي', discountedPrice: 'السعر بعد الخصم',
    onlyLeft: 'متبقي {{count}} فقط في المخزون', imageUnavailable: 'الصورة غير متاحة',
    homeCategoriesTitle: 'تسوّق حسب التصنيف', homeCategoriesSub: 'اختر تصنيفًا لعرض كل الأجهزة فيه',
    homeItemSingular: '{{count}} منتج', homeItemPlural: '{{count}} منتجات',
    topRatedTitle: 'متاجرنا الأعلى تقييمًا', topRatedSub: 'المتاجر التي يقيّمها العملاء الأعلى، مرتبة حسب التقييم',
    rankLabel: 'المركز {{n}}', statOrders: 'الطلبات', statRepairs: 'الإصلاحات', viewAllShops: 'عرض كل المتاجر',
    dealsTitle: 'أقوى العروض', dealsSub: 'الأجهزة ذات أكبر الخصومات الآن',
    tabsTitle: 'أحدث الأجهزة', tabsSub: 'أحدث المنتجات وأكثرها تفضيلًا في مكان واحد',
    shopsTrustTitle: 'متاجر نتعامل معها', shopsTrustSub: 'متاجر موثّقة يمكنك الشراء والإصلاح منها',
    condNew: 'جديد', condUsed: 'مستعمل', condRefurb: 'مجدّد',
    emptyProductsText: 'أجهزة جديدة في الطريق. عاود الزيارة قريبًا.',
    emptyShopsText: 'متاجر جديدة تنضم كل يوم. افتح صفحة المتاجر لتعرف من المتاح الآن.',
    exploreShops: 'استكشف المتاجر', retry: 'حاول مرة أخرى', loadFailedTitle: 'تعذّر تحميل هذا القسم',
    loadFailedText: 'حدث خطأ من جانبنا. حاول مرة أخرى بعد قليل.',
    offlineTitle: 'لا يوجد اتصال بالإنترنت', offlineText: 'تحقق من اتصالك. سنحدّث الصفحة تلقائيًا فور عودة الاتصال.',
    backOnline: 'عاد الاتصال',
  },
  fr: {
    noAddress: 'Aucune adresse', youSave: 'Économisez {{value}}', off: 'de remise', save: 'Enregistrer le produit', saved: 'Enregistré', noProductDescription: 'Aucune description disponible', prevImage: 'Image précédente', nextImage: 'Image suivante', imageOf: 'Image {{i}} sur {{n}}', originalPrice: "Prix d'origine", discountedPrice: 'Prix après remise',
    onlyLeft: 'Plus que {{count}} en stock', imageUnavailable: 'Image indisponible',
    homeCategoriesTitle: 'Acheter par catégorie', homeCategoriesSub: 'Choisissez une catégorie pour voir tous ses appareils',
    homeItemSingular: '{{count}} article', homeItemPlural: '{{count}} articles',
    topRatedTitle: 'Nos boutiques les mieux notées', topRatedSub: 'Les boutiques les plus appréciées, classées par note',
    rankLabel: 'Rang {{n}}', statOrders: 'Commandes', statRepairs: 'Réparations', viewAllShops: 'Voir toutes les boutiques',
    dealsTitle: 'Bonnes affaires', dealsSub: 'Les appareils les plus remisés du moment',
    tabsTitle: 'Derniers appareils', tabsSub: 'Nouveautés et coups de cœur des clients au même endroit',
    shopsTrustTitle: 'Boutiques partenaires', shopsTrustSub: 'Boutiques vérifiées pour acheter et réparer',
    condNew: 'Neuf', condUsed: 'Occasion', condRefurb: 'Reconditionné',
    emptyProductsText: 'De nouveaux appareils arrivent bientôt. Revenez vite.',
    emptyShopsText: 'De nouvelles boutiques nous rejoignent chaque jour. Découvrez celles disponibles.',
    exploreShops: 'Découvrir les boutiques', retry: 'Réessayer', loadFailedTitle: 'Impossible de charger cette section',
    loadFailedText: 'Un problème est survenu de notre côté. Réessayez dans un instant.',
    offlineTitle: 'Vous êtes hors ligne', offlineText: 'Vérifiez votre connexion. Nous actualiserons dès votre retour en ligne.',
    backOnline: 'De retour en ligne',
  },
};

const tr = (language, key, vars) => {
  let s = HOMEPAGE_TRANSLATIONS[language]?.[key]
    || LOCAL_TEXT[language]?.[key]
    || HOMEPAGE_TRANSLATIONS.en?.[key]
    || LOCAL_TEXT.en[key]
    || key;
  if (typeof s !== 'string') return key;
  if (vars) for (const k in vars) s = s.split(`{{${k}}}`).join(String(vars[k]));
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
    text: 'Nous utilisons des cookies pour faire fonctionner le site, mémoriser vos préférences et comprendre son utilisation. Vous pouvez tout accepter, refuser les cookies facultatifs ou choisir.',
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
  const found = readConsentCookie()
    || readConsentStore(CONSENT_KEY)
    || (identity ? readConsentStore(`${CONSENT_KEY}:${identity}`) : null);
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

const CSS = `
@font-face{font-family:'Poppins Fallback';src:local('Arial'),local('Helvetica');size-adjust:112.6%;ascent-override:93.4%;descent-override:35.2%;line-gap-override:7.4%}
html.lenis,html.lenis body{height:auto}
.lenis.lenis-smooth{scroll-behavior:auto!important}
.lenis.lenis-smooth [data-lenis-prevent]{overscroll-behavior:contain}
.lenis.lenis-stopped{overflow:clip}
.ct{--dx:1;--nb:#e5e7eb;--nbh:#d5d8de;--nba:#c4c8d0;--nbt:#052e1e;--pg:#f4f5f7;--pgtx:#052e1e;--pgmu:rgba(5,46,30,.74);--card:#ffffff;--menu:#ffffff;--txt:#052e1e;--mut:rgba(5,46,30,.74);--line:#e5e7eb;--bd:#d1d5db;--ink:#052e1e;--shd:#e5e7eb;--soft:#f3f4f6;--hover:#e5e7eb;--acc:#059669;--ring:#047857;--good:#047857;--warn:#b45309;--bad:#be123c;--sale:#c2410c;--bone-a:rgba(17,24,39,.06);--bone-b:rgba(17,24,39,.12);--imgbg:#f3f4f6;background:var(--pg);color:var(--pgtx);color-scheme:light;font-family:'Poppins','Poppins Fallback',ui-sans-serif,system-ui,-apple-system,'Segoe UI','Cairo',sans-serif;font-kerning:normal;font-synthesis:none;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;-webkit-text-size-adjust:100%;text-size-adjust:100%;text-rendering:optimizeLegibility;-webkit-tap-highlight-color:transparent;text-align:start}
.ct[dir=rtl]{--dx:-1}
.ct-dark{--nb:#2a2a2a;--nbh:#303030;--nba:#3a3a3a;--nbt:#ffffff;--pg:#141414;--pgtx:#ffffff;--pgmu:#a3b3ab;--card:#1c1c1c;--menu:#262626;--txt:#e5ece7;--mut:#a3b3ab;--line:rgba(255,255,255,.12);--bd:rgba(255,255,255,.18);--shd:#0f0f0f;--soft:#262626;--hover:#303030;--imgbg:#262626;--acc:#39ff88;--ring:#39ff88;--good:#39ff88;--warn:#fbbf24;--bad:#fb7185;--sale:#fdba74;--bone-a:rgba(255,255,255,.08);--bone-b:rgba(255,255,255,.16);color-scheme:dark}
.ct[lang=ar]{font-family:'Cairo','Poppins',ui-sans-serif,system-ui,sans-serif}
.ct[lang=ar] *{letter-spacing:0!important}
.ct[lang=ar] :is(h1,h2,h3){line-height:1.45}
.ct[lang=ar] :is(p,dt,dd){line-height:1.7}
.ct :is(h1,h2,h3){text-wrap:balance}
.ct :is(p,dd,summary){text-wrap:pretty}
.ct button,.ct input{font-family:inherit}
.ct-cv{content-visibility:auto;contain-intrinsic-size:auto 520px}
.ct-blend{mix-blend-mode:multiply}
.ct-dark .ct-blend{mix-blend-mode:normal}
.ct-solid{background-color:var(--card,#fff);color:var(--txt,#052e1e)}
.ct-sb{scrollbar-width:thin;scrollbar-color:var(--acc) var(--soft)}
@keyframes ctShimmer{from{background-position:160% 0}to{background-position:-60% 0}}
@keyframes ctFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
@keyframes ctTwinkle{0%,100%{opacity:1}50%{opacity:.3}}
@keyframes ctOrbit{to{stroke-dashoffset:-44}}
@keyframes ctIn{from{opacity:0;transform:translate3d(0,10px,0)}to{opacity:1;transform:none}}
.ct-float{animation:ctFloat 3.2s ease-in-out infinite}
.ct-twinkle{animation:ctTwinkle 2s ease-in-out infinite}
.ct-orbit{animation:ctOrbit 6s linear infinite}
.ct-in{animation:ctIn .28s cubic-bezier(.22,1,.36,1) both}
@media (prefers-reduced-motion:reduce){.ct-float,.ct-twinkle,.ct-orbit,.ct-in{animation:none}}
`;

const addPreconnect = (href, withCors) => {
  if (document.head.querySelector(`link[rel="preconnect"][href="${href}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'preconnect';
  link.href = href;
  if (withCors) link.crossOrigin = 'anonymous';
  document.head.appendChild(link);
};

let stylesInjected = false;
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
  if (!document.querySelector('style[data-home-styles]')) {
    const tag = document.createElement('style');
    tag.setAttribute('data-home-styles', 'true');
    tag.textContent = CSS;
    document.head.appendChild(tag);
  }
  if (EXTRAS_CSS && !document.querySelector('style[data-home-extras]')) {
    const extra = document.createElement('style');
    extra.setAttribute('data-home-extras', 'true');
    extra.textContent = EXTRAS_CSS;
    document.head.appendChild(extra);
  }
  stylesInjected = true;
};
injectStylesOnce();

const PRODUCT_GRID = 'grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5 lg:gap-4';
const SHOP_GRID = 'grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-4';
const SHOPS_SECTION_GRID = 'grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4';
const CATEGORY_GRID = 'grid grid-cols-3 gap-3 sm:grid-cols-4 sm:gap-4 lg:grid-cols-6';
const BADGE_GRID = 'grid grid-cols-4 gap-x-3 gap-y-5 lg:grid-cols-7';

const getLenis = () => (typeof window === 'undefined' ? null : window[LENIS_KEY] || null);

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
        syncTouch: false,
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

const useStagger = (key) => {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || prefersReduced()) return undefined;
    const items = Array.from(el.children);
    if (!items.length) return undefined;
    const ctx = gsap.context(() => {
      gsap.set(items, { autoAlpha: 0, y: 14 });
      ScrollTrigger.batch(items, {
        start: 'top 94%',
        once: true,
        batchMax: 12,
        onEnter: (batch) => gsap.to(batch, {
          autoAlpha: 1,
          y: 0,
          duration: DS.dur,
          stagger: Math.min(DS.stagger, 0.48 / Math.max(1, batch.length)),
          ease: DS.ease,
          overwrite: true,
          clearProps: CLEAR_PROPS,
        }),
      });
    }, el);
    return () => ctx.revert();
  }, [key]);
  return ref;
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

const fold = (s) => String(s ?? '')
  .normalize('NFKD')
  .replace(/[\u0300-\u036f\u064B-\u065F\u0670\u0640]/g, '')
  .toLowerCase();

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

const normalizeProduct = (p) => {
  if (!p || typeof p !== 'object' || Array.isArray(p) || p.deleted || !validId(p.id)) return null;
  const price = num(p.price, 0, 1e9);
  const legacy = num(p.discount, 0, 100);
  const apiFinal = num(p.finalPrice, 0, 1e9);
  const discountValue = num(p.discountValue, 0, 1e9);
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
    rating: num(p.rating ?? p.averageRating, 0, 5),
    reviews: num(p.reviewCount ?? p.ratingCount ?? p.reviewsCount, 0, 1e9),
    discount: price > 0 ? (saving / price) * 100 : 0,
    imageUrl: cover,
    _images: cover ? [cover] : EMPTY_LIST,
    _snippet: snippetOf(p.description, 140),
    _ts: Date.parse(p.createdAt || p.created_at) || 0,
    _cond: String(p.condition ?? p.productCondition ?? '').trim().toUpperCase().slice(0, 20),
  };
};

const normalizeShop = (s) => {
  if (!s || typeof s !== 'object' || Array.isArray(s) || !validId(s.id)) return null;
  return {
    ...s,
    name: clean(s.name, 80),
    phone: clean(String(s.phone ?? ''), 24),
    rating: num(s.rating ?? s.averageRating, 0, 5),
    reviews: num(s.reviewCount ?? s.ratingCount ?? s.reviewsCount, 0, 1e9),
    _ts: Date.parse(s.createdAt || s.created_at) || 0,
    _orders: toCount(s.completedOrders ?? s.completedOrdersCount ?? s.ordersCompleted),
    _repairs: toCount(s.completedRepairs ?? s.completedRepairsCount ?? s.repairsCompleted),
    _snippet: snippetOf(s.description),
    _address: [s.shopAddress?.street, s.shopAddress?.city].map((x) => clean(x, 80)).filter(Boolean).join(', '),
  };
};

const newestFirst = (list, limit) => {
  const timed = list.some((p) => p._ts > 0);
  return (timed ? [...list].sort((a, b) => b._ts - a._ts) : [...list].reverse()).slice(0, limit);
};

const dealsOf = (catalog) => catalog
  .filter((p) => p.saving > 0 && p.stock !== 0)
  .sort((a, b) => b.discount - a.discount || a.finalPrice - b.finalPrice)
  .slice(0, DEAL_LIMIT);

const topShopsOf = (shops) => shops
  .filter((s) => s.rating > 0)
  .sort((a, b) => b.rating - a.rating || b.reviews - a.reviews)
  .slice(0, TOP_LIMIT);

const nameKey = (v) => `n:${fold(v).trim()}`;

const shopKeysOf = (entity) => {
  const keys = new Set();
  const add = (id, name) => {
    if (id != null && id !== '') keys.add(`i:${id}`);
    else if (typeof name === 'string' && name.trim()) keys.add(nameKey(name));
  };
  add(entity.shopId ?? entity.shop?.id, entity.shopName ?? entity.shop?.name);
  if (Array.isArray(entity.orderItems)) {
    for (const it of entity.orderItems.slice(0, 50)) add(it?.shopId ?? it?.shop?.id, it?.shopName ?? it?.shop?.name);
  }
  return keys;
};

const tally = (list, doneStatus) => {
  if (!Array.isArray(list)) return null;
  const map = {};
  for (const x of list.slice(0, MAX_ITEMS)) {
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
  return { orders: tally(orders, STATS_DONE.orders), repairs: tally(repairs, STATS_DONE.repairs) };
};

const statOf = (shop, stats, key) => {
  if (shop[`_${key}`] != null) return shop[`_${key}`];
  const map = stats?.[key];
  if (!map) return null;
  return map[`i:${shop.id}`] ?? map[nameKey(shop.name)] ?? 0;
};

const ILLO = {
  box: (
    <>
      <path d="M12 14l4-6h16l4 6Z" fill="var(--soft)" />
      <rect x="8" y="14" width="32" height="27" rx="4" fill="var(--card)" />
      <path d="M19 14h10v11H19Z" fill="#39ff88" />
    </>
  ),
  phone: (
    <>
      <rect x="13" y="4" width="22" height="38" rx="6" fill="var(--card)" />
      <rect x="17" y="10" width="14" height="22" rx="2" fill="#39ff88" stroke="none" />
      <path d="M21 37h6" />
    </>
  ),
  laptop: (
    <>
      <rect x="9" y="9" width="30" height="21" rx="3" fill="var(--card)" />
      <rect x="13" y="13" width="22" height="13" rx="1" fill="#39ff88" stroke="none" />
      <path d="M4 36h40l-3 5H7Z" fill="var(--soft)" />
    </>
  ),
  tablet: (
    <>
      <rect x="8" y="6" width="32" height="36" rx="5" fill="var(--card)" />
      <rect x="12" y="10" width="24" height="26" rx="2" fill="#39ff88" stroke="none" />
      <path d="M22 39h4" />
    </>
  ),
  watch: (
    <>
      <path d="M17 4h14l2 9H15Z" fill="var(--soft)" />
      <path d="M15 35h18l-2 9H17Z" fill="var(--soft)" />
      <rect x="11" y="12" width="26" height="24" rx="8" fill="var(--card)" />
      <rect x="15" y="16" width="18" height="16" rx="5" fill="#39ff88" stroke="none" />
      <path d="M24 19v5l3 2" />
    </>
  ),
  headset: (
    <>
      <path d="M8 28v-5a16 16 0 0 1 32 0v5" />
      <rect x="5" y="26" width="10" height="15" rx="4" fill="#39ff88" />
      <rect x="33" y="26" width="10" height="15" rx="4" fill="#39ff88" />
    </>
  ),
  gamepad: (
    <>
      <path d="M14 15h20a9 9 0 0 1 9 9l1 8a5 5 0 0 1-9 3l-3-5H16l-3 5a5 5 0 0 1-9-3l1-8a9 9 0 0 1 9-9Z" fill="var(--card)" />
      <path d="M15 21v8M11 25h8" />
      <circle cx="32" cy="22" r="2" fill="#39ff88" />
      <circle cx="37" cy="27" r="2" fill="#39ff88" />
    </>
  ),
  camera: (
    <>
      <path d="M6 17a3 3 0 0 1 3-3h6l3-4h12l3 4h6a3 3 0 0 1 3 3v20a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3Z" fill="var(--card)" />
      <circle cx="24" cy="26" r="8" fill="#39ff88" />
      <circle cx="24" cy="26" r="2.5" fill="var(--txt)" stroke="none" />
    </>
  ),
  plug: (
    <>
      <path d="M17 4v10M31 4v10" />
      <path d="M12 14h24v8a12 12 0 0 1-24 0Z" fill="#39ff88" />
      <path d="M24 34v10" />
    </>
  ),
  tv: (
    <>
      <rect x="5" y="9" width="38" height="26" rx="4" fill="var(--card)" />
      <rect x="9" y="13" width="30" height="18" rx="1.5" fill="#39ff88" stroke="none" />
      <path d="M16 41h16M24 35v6" />
    </>
  ),
  tag: (
    <>
      <path d="M6 8a2 2 0 0 1 2-2h15l19 19a3 3 0 0 1 0 4L29 41a3 3 0 0 1-4 0L6 23Z" fill="#39ff88" />
      <circle cx="15" cy="15" r="3" fill="var(--card)" />
    </>
  ),
  store: (
    <>
      <path d="M7 20h34v21H7Z" fill="var(--card)" />
      <path d="M5 9h38l3 11H2Z" fill="#39ff88" />
      <path d="M20 41V29h8v12" fill="var(--soft)" />
    </>
  ),
  star: <path d="M24 5l5.500 11.500 12.500 1.500-9.200 8.600 2.400 12.400L24 32.800 12.800 39l2.400-12.400L6 18l12.500-1.500Z" fill="#fbbf24" />,
  cookie: (
    <>
      <path d="M24 6a18 18 0 1 0 18 18 8 8 0 0 1-9-7 8 8 0 0 1-9-11Z" fill="var(--card)" />
      <circle cx="17" cy="22" r="2" fill="#39ff88" />
      <circle cx="23" cy="32" r="2" fill="#39ff88" />
      <circle cx="32" cy="30" r="2" fill="#39ff88" />
    </>
  ),
};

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

const CATEGORY_RULES = [
  ['watch', /watch|wearable|ساع|montre/],
  ['tablet', /tablet|ipad|تابلت|لوح|tablette/],
  ['laptop', /laptop|notebook|computer|\bpc\b|macbook|لاب|كمبيوتر|حاسوب|ordinateur/],
  ['gamepad', /game|gaming|console|playstation|xbox|ألعاب|لعب|jeu|manette/],
  ['camera', /camera|photo|كاميرا|caméra|camera/],
  ['headset', /headphone|headset|earbud|earphone|audio|sound|speaker|سماع|صوت|ecouteur|casque|enceinte/],
  ['tv', /\btv\b|television|screen|monitor|display|تلفزيون|شاشة|ecran|télé|tele/],
  ['plug', /access|charger|cable|power|adapter|battery|شاحن|كابل|اكسسوار|إكسسوار|accessoire|chargeur|batterie/],
  ['phone', /phone|mobile|iphone|android|هاتف|هواتف|موبايل|جوال|telephone|portable/],
];
const CATEGORY_FALLBACK = ['phone', 'laptop', 'tablet', 'watch', 'headset', 'gamepad'];

const illoForCategory = (name, index) => {
  const f = fold(name);
  for (const [art, re] of CATEGORY_RULES) if (re.test(f)) return art;
  return CATEGORY_FALLBACK[index % CATEGORY_FALLBACK.length];
};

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
  <svg viewBox="0 0 240 200" className="h-40 w-auto max-w-full sm:h-48" aria-hidden="true" focusable="false" fill="none">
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
    {variant === 'store' && (
      <g className="ct-float" stroke="var(--txt)" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
        <path d="M70 92h100v62H70Z" fill="var(--card)" />
        <path d="M64 62h112l8 30H56Z" fill="#39ff88" />
        <path d="M108 154v-34h24v34" fill="var(--soft)" />
      </g>
    )}
    {variant === 'error' && (
      <g className="ct-float">
        <path d="M120 48 L176 146 H64 Z" fill="var(--card)" stroke="var(--txt)" strokeWidth="4" strokeLinejoin="round" />
        <path d="M120 68 L162 140 H78 Z" fill="#39ff88" opacity=".45" />
        <path d="M120 88 V114" stroke="var(--txt)" strokeWidth="7" strokeLinecap="round" />
        <circle cx="120" cy="128" r="4.500" fill="var(--txt)" />
        <path d="M48 100 a14 14 0 0 1 14 -14 M42 110 a24 24 0 0 1 20 -24" stroke="#fb7185" strokeWidth="3" strokeLinecap="round" opacity=".85" />
        <path d="M192 100 a14 14 0 0 0 -14 -14 M198 110 a24 24 0 0 0 -20 -24" stroke="#fb7185" strokeWidth="3" strokeLinecap="round" opacity=".85" />
      </g>
    )}
  </svg>
));

const CategoryCardSkeleton = memo(() => (
  <div aria-hidden="true" className={`${CAT_CARD} flex flex-col items-center gap-2 p-2.5 sm:p-4`}>
    <Sk className="mx-auto h-16 w-16 !rounded-2xl sm:h-20 sm:w-20" />
    <Sk className="h-3 w-3/4" />
    <Sk className="h-3 w-1/2" />
  </div>
));

const BadgeSkeleton = memo(() => (
  <div aria-hidden="true" className="flex flex-col items-center gap-2">
    <Sk className="h-16 w-16 !rounded-2xl sm:h-20 sm:w-20" />
    <Sk className="h-3 w-14" />
  </div>
));

const SkeletonGrid = memo(({ count, Card, grid }) => (
  <div className={grid} role="status" aria-busy="true">
    {Array.from({ length: count }, (_, i) => <Card key={i} />)}
  </div>
));

const Band = memo(({ label, className = '', children }) => (
  <section aria-label={label} className={`ct-cv py-8 sm:py-12 ${className}`}>
    <div className="w-full px-4 text-start sm:px-6 lg:px-8">{children}</div>
  </section>
));

const StoreHead = memo(({ title, subtitle, art, to, ctaLabel }) => {
  const ref = useStagger('head');
  return (
    <div ref={ref} className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="flex min-w-0 max-w-2xl items-center gap-3">
        {art && <IconTile name={art} className="h-11 w-11 sm:h-12 sm:w-12" />}
        <div className="min-w-0">
          <h2 className={T.h2}>{title}</h2>
          {subtitle && <p className={`mt-0.5 max-w-md ${T.body} text-[color:var(--mut)]`}>{subtitle}</p>}
        </div>
      </div>
      {to && (
        <Link to={to} className={`${btnCls(true)} flex-shrink-0`}>
          {ctaLabel}<FiArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
        </Link>
      )}
    </div>
  );
});

const ErrorState = memo(({ language, onRetry, retrying }) => {
  const online = useOnline();
  return (
    <div role="alert" className={`ct-in flex flex-col items-start gap-3 px-5 py-8 text-start sm:py-10 ${CARD}`}>
      {online ? <StateArt variant="error" /> : (
        <span aria-hidden="true" className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-solid border-[#e11d48] bg-[#e11d48] text-white">
          <FiWifiOff className="h-7 w-7" />
        </span>
      )}
      <h3 className={T.h2}>{tr(language, online ? 'loadFailedTitle' : 'offlineTitle')}</h3>
      <p className={`max-w-sm ${T.body} text-[color:var(--mut)]`}>{tr(language, online ? 'loadFailedText' : 'offlineText')}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} disabled={retrying} aria-busy={retrying} className={`${btnCls(true, true)} mt-1`}>
          <FiRefreshCw aria-hidden="true" className={`h-4 w-4 ${retrying ? 'animate-spin motion-reduce:animate-none' : ''}`} />
          {tr(language, 'retry')}
        </button>
      )}
    </div>
  );
});

const EmptyState = memo(({ variant, title, text, ctaLabel, to }) => (
  <div className={`ct-in flex flex-col items-start gap-3 px-5 py-8 text-start sm:py-10 ${CARD}`}>
    <StateArt variant={variant} />
    <h3 className={T.h2}>{title}</h3>
    <p className={`max-w-sm ${T.body} text-[color:var(--mut)]`}>{text}</p>
    {to && (
      <Link to={to} className={`${btnCls(true)} mt-1`}>
        {ctaLabel}<FiArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
      </Link>
    )}
  </div>
));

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
      <Band label="error">
        <ErrorState language={this.props.language} onRetry={this.reset} />
      </Band>
    );
  }
}

const LazyMount = memo(({ children, minHeight = 360, onShow }) => {
  const [ref, seen] = useInView(observeNear);
  useEffect(() => {
    if (!seen) return undefined;
    onShow?.();
    const id = requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => cancelAnimationFrame(id);
  }, [seen, onShow]);
  return (
    <div ref={ref} style={seen ? undefined : { minHeight }}>
      {seen ? <div className="ct-in">{children}</div> : null}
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
      className={`${CARD} ct-in fixed left-1/2 top-[max(0.75rem,env(safe-area-inset-top))] z-[1090] flex max-w-[92vw] -translate-x-1/2 items-center gap-2.5 px-4 py-2.5 ${T.strong}`}
    >
      <Icon aria-hidden="true" className={`h-4 w-4 flex-shrink-0 ${online ? 'text-[color:var(--good)]' : 'text-[color:var(--bad)]'}`} />
      <span className="truncate">{tr(language, online ? 'backOnline' : 'offlineTitle')}</span>
    </div>
  );
});

const CategoryTile = memo(({ category, index, count, showCount, language }) => {
  const id = routeId(category.id);
  const art = useMemo(() => illoForCategory(category.name, index), [category.name, index]);
  const iconRef = useRef(null);
  const haloRef = useRef(null);

  const enter = useCallback((e) => {
    if (e?.pointerType && e.pointerType !== 'mouse') return;
    const icon = iconRef.current;
    const halo = haloRef.current;
    if (!icon || prefersReduced()) return;
    gsap.killTweensOf([icon, halo]);
    gsap.timeline()
      .to(icon, { y: -6, scale: 1.18, rotate: -8, duration: 0.38, ease: 'back.out(2.4)' })
      .to(icon, { rotate: 6, duration: 0.55, ease: 'sine.inOut', yoyo: true, repeat: -1 });
    if (halo) gsap.to(halo, { scale: 1.12, autoAlpha: 1, duration: 0.4, ease: 'power3.out' });
  }, []);

  const leave = useCallback(() => {
    const icon = iconRef.current;
    const halo = haloRef.current;
    if (!icon) return;
    gsap.killTweensOf([icon, halo]);
    gsap.to(icon, { y: 0, scale: 1, rotate: 0, duration: 0.45, ease: 'elastic.out(1,0.5)' });
    if (halo) gsap.to(halo, { scale: 1, autoAlpha: 0, duration: 0.3, ease: 'power2.out' });
  }, []);

  useEffect(() => () => {
    gsap.killTweensOf([iconRef.current, haloRef.current]);
  }, []);

  if (!id) return null;
  return (
    <Link
      to={`/products/category/${id}`}
      aria-label={category.name}
      onPointerEnter={enter}
      onPointerLeave={leave}
      onFocus={enter}
      onBlur={leave}
      className={`${CAT_CARD} group flex h-full min-w-0 flex-col items-center gap-2 p-2.5 text-center outline-none active:scale-[0.98] sm:p-4 ${FOCUS}`}
    >
      <span className="relative flex h-16 w-16 items-center justify-center sm:h-20 sm:w-20">
        <span
          ref={haloRef}
          aria-hidden="true"
          className="invisible absolute inset-0 rounded-2xl bg-[#39ff88]/20 opacity-0"
        />
        <span ref={iconRef} className="relative inline-flex will-change-transform">
          <Illo name={art} className="h-10 w-10 sm:h-12 sm:w-12" />
        </span>
      </span>
      <span className={`line-clamp-1 w-full ${T.caption}`}>{category.name}</span>
      {showCount && (
        <span dir="auto" className={`-mt-1 ${T.micro} tabular-nums text-[color:var(--mut)]`}>
          {tr(language, count === 1 ? 'homeItemSingular' : 'homeItemPlural', { count })}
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
  const listRef = useStagger(`${loading}:${top.length}`);
  if (!loading && !failed && top.length === 0) return null;
  return (
    <Band label={tr(language, 'homeCategoriesTitle')}>
      <StoreHead art="box" title={tr(language, 'homeCategoriesTitle')} subtitle={tr(language, 'homeCategoriesSub')} />
      {loading ? (
        <SkeletonGrid count={CATEGORY_LIMIT} Card={CategoryCardSkeleton} grid={CATEGORY_GRID} />
      ) : failed && top.length === 0 ? (
        <ErrorState language={language} onRetry={onRetry} retrying={retrying} />
      ) : (
        <ul ref={listRef} className={CATEGORY_GRID}>
          {top.map((c, i) => (
            <li key={c.id} className="h-full min-w-0">
              <CategoryTile category={c} index={i} count={counts[String(c.id)] || 0} showCount={showCount} language={language} />
            </li>
          ))}
        </ul>
      )}
    </Band>
  );
});

const ShopsTrustSection = memo(({ shops, loading, failed, language, actions = NO_ACTIONS }) => {
  const rowRef = useStagger(`${loading}:${shops.length}`);
  if (failed || (!loading && shops.length === 0)) return null;
  return (
    <Band label={tr(language, 'shopsTrustTitle')}>
      <StoreHead
        art="store" title={tr(language, 'shopsTrustTitle')} subtitle={tr(language, 'shopsTrustSub')}
        to="/shops" ctaLabel={tr(language, 'viewAllShops')}
      />
      {loading ? (
        <SkeletonGrid count={TRUST_LIMIT} Card={BadgeSkeleton} grid={BADGE_GRID} />
      ) : (
        <ul ref={rowRef} className={BADGE_GRID}>
          {shops.map((s) => <li key={s.id} className="min-w-0"><ShopBadge shop={s} actions={actions} /></li>)}
        </ul>
      )}
    </Band>
  );
});

const TopRatedSection = memo(({ shops, stats, statsLoading, loading, failed, language, t, actions = NO_ACTIONS }) => {
  const listRef = useStagger(`${loading}:${shops.length}`);
  if (failed || (!loading && shops.length === 0)) return null;
  return (
    <Band label={tr(language, 'topRatedTitle')}>
      <StoreHead art="star" title={tr(language, 'topRatedTitle')} subtitle={tr(language, 'topRatedSub')} />
      {loading ? <SkeletonGrid count={TOP_LIMIT} Card={ShopCardSkeleton} grid={SHOP_GRID} /> : (
        <ol ref={listRef} className={SHOP_GRID}>
          {shops.map((s, i) => (
            <li key={s.id} className="h-full min-w-0">
              <ShopCard
                shop={s} rank={i + 1} orders={statOf(s, stats, 'orders')} repairs={statOf(s, stats, 'repairs')}
                statsLoading={statsLoading} t={t} language={language} actions={actions}
              />
            </li>
          ))}
        </ol>
      )}
    </Band>
  );
});

const ShopsSection = memo(({ shops, stats, statsLoading, loading, failed, onRetry, retrying, language, t, actions = NO_ACTIONS }) => {
  const listRef = useStagger(`${loading}:${failed}:${shops.length}`);
  return (
    <Band label={tr(language, 'topShops')}>
      <StoreHead
        art="store" title={tr(language, 'topShops')} subtitle={tr(language, 'shopsSubtitle')}
        to="/shops" ctaLabel={tr(language, 'viewAllShops')}
      />
      {loading ? <SkeletonGrid count={LATEST_SHOPS_LIMIT} Card={ShopCardSkeleton} grid={SHOPS_SECTION_GRID} />
        : failed ? <ErrorState language={language} onRetry={onRetry} retrying={retrying} />
        : shops.length === 0 ? (
          <EmptyState
            variant="store" title={tr(language, 'noShops')} text={tr(language, 'emptyShopsText')}
            to="/shops" ctaLabel={tr(language, 'exploreShops')}
          />
        ) : (
          <ul ref={listRef} className={SHOPS_SECTION_GRID}>
            {shops.map((s) => (
              <li key={s.id} className="h-full min-w-0">
                <ShopCard
                  shop={s} orders={statOf(s, stats, 'orders')} repairs={statOf(s, stats, 'repairs')}
                  statsLoading={statsLoading} t={t} language={language} actions={actions}
                />
              </li>
            ))}
          </ul>
        )}
    </Band>
  );
});

const ProductSection = memo(({
  title, subtitle, art, products, loading, failed, errorHost, onRetry, retrying, cta, emptyLabel, skeletonCount,
  language, t, isRTL, saved, onSave, onAddToCart, priority = false,
}) => {
  const listRef = useStagger(`${loading}:${failed}:${products.length}:${products[0]?.id ?? ''}`);
  if (failed && products.length === 0) {
    if (!errorHost) return null;
    return (
      <Band label={title}>
        <StoreHead art={art} title={title} subtitle={subtitle} to={cta?.to} ctaLabel={cta?.label} />
        <ErrorState language={language} onRetry={onRetry} retrying={retrying} />
      </Band>
    );
  }
  if (!loading && products.length === 0 && !emptyLabel) return null;
  return (
    <Band label={title}>
      <StoreHead art={art} title={title} subtitle={subtitle} to={cta?.to} ctaLabel={cta?.label} />
      {loading ? <SkeletonGrid count={skeletonCount} Card={ProductCardSkeleton} grid={PRODUCT_GRID} />
        : products.length === 0 ? (
          <EmptyState variant="empty" title={emptyLabel} text={tr(language, 'emptyProductsText')} />
        ) : (
          <ul ref={listRef} className={PRODUCT_GRID}>
            {products.map((p, i) => (
              <li key={p.id} className="h-full min-w-0">
                <ProductCard
                  product={p} t={t} isRTL={isRTL} isSaved={saved.has(p.id)} onSave={onSave} onAddToCart={onAddToCart}
                  priority={priority && i < 5}
                />
              </li>
            ))}
          </ul>
        )}
    </Band>
  );
});

const CookieSwitch = memo(({ checked, onChange, disabled, label }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    disabled={disabled}
    onClick={onChange}
    className={`relative h-7 w-12 flex-shrink-0 cursor-pointer rounded-full border-2 border-solid transition-[background-color,border-color] duration-300 ease-[cubic-bezier(.22,1,.36,1)] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none [@media(hover:hover)]:hover:border-[color:var(--acc)] ${FOCUS} ${checked ? 'border-[#39ff88] bg-[#39ff88]' : 'border-[color:var(--nb)] bg-[color:var(--nb)]'}`}
  >
    <span
      aria-hidden="true"
      className={`absolute start-0.5 top-0.5 h-5 w-5 rounded-full border-2 border-solid border-white bg-white transition-transform duration-300 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none ${checked ? 'ltr:translate-x-5 rtl:-translate-x-5' : ''}`}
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
    getLenis()?.stop();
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
      getLenis()?.start();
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
    <div className="ct-in fixed inset-0 z-[1100] flex items-end justify-center bg-black/60 p-4 sm:items-center">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        data-lenis-prevent=""
        className={`${CARD} ct-sb max-h-[90vh] w-full max-w-lg overflow-y-auto overscroll-contain p-4 sm:p-6`}
      >
        <div className="flex items-center gap-3">
          <IconTile name="cookie" className="h-12 w-12" />
          <h2 id={titleId} className={T.h2}>{ctr(language, 'title')}</h2>
        </div>

        <p id={descId} className={`mt-4 ${T.body} text-[color:var(--mut)]`}>{ctr(language, 'text')}</p>

        {custom && (
          <ul className="mt-5 space-y-3">
            {COOKIE_OPTIONS.map(([key, labelKey, descKey, locked]) => (
              <li key={key} className={`ct-in flex items-start justify-between gap-4 p-3 ${PANEL}`}>
                <div className="min-w-0">
                  <p className={T.strong}>{ctr(language, labelKey)}</p>
                  <p className={`mt-1 ${T.caption} font-medium text-[color:var(--mut)]`}>{ctr(language, descKey)}</p>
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

const loadService = () => import('../components/user/Service');

const toList = (payload) => {
  const raw = payload?.content ?? payload;
  return Array.isArray(raw) ? raw.slice(0, MAX_ITEMS) : EMPTY_LIST;
};

const HomepageContent = memo(({ darkMode }) => {
  const language = useAppLanguage();
  const navigate = useNavigate();
  const isRTL = languageDirection(language) === 'rtl';
  const t = useCallback((key, vars) => tr(language, key, vars), [language]);

  useLenis();

  const accessToken = useAuthStore((s) => s.accessToken);
  const userId = useAuthStore((s) => s.userId);
  const [saved, toggleSaved] = useSavedProducts();
  const [lowerSeen, setLowerSeen] = useState(false);
  const markLowerSeen = useCallback(() => setLowerSeen(true), []);

  const shopActions = useMemo(() => {
    const open = (shop) => {
      const id = routeId(shop && typeof shop === 'object' ? shop.id : shop);
      if (id) navigate(`/shops/${id}`);
    };
    return Object.freeze({ onDetails: open, onVisit: open, onOpen: open });
  }, [navigate]);

  useEffect(() => { document.title = tr(language, 'pageTitle'); }, [language]);

  useEffect(() => {
    const warm = () => { loadService().catch(() => { }); };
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
      if (typeof to === 'string' && to !== '/' && SAFE_PATH_RE.test(to)) navigate(to, { replace: true });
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
      const list = productsFailed ? EMPTY_LIST : toList(productRes.value.data);
      const catalog = [];
      for (const item of list) {
        const p = normalizeProduct(item);
        if (p) catalog.push(p);
      }
      const rawShops = shopsFailed ? EMPTY_LIST : toList(shopRes.value.data);
      const shops = [];
      for (const item of rawShops) {
        const s = normalizeShop(item);
        if (s) shops.push(s);
      }
      const counts = {};
      for (const p of catalog) if (p.categoryId != null) counts[String(p.categoryId)] = (counts[String(p.categoryId)] || 0) + 1;
      return {
        counts,
        productsFailed,
        shopsFailed,
        latestProducts: newestFirst(catalog, RAIL_LIMIT),
        dealProducts: dealsOf(catalog),
        topShops: topShopsOf(shops),
        trustShops: newestFirst(shops, TRUST_LIMIT),
        latestShops: newestFirst(shops, LATEST_SHOPS_LIMIT),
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
      const out = [];
      for (const c of toList(res.data)) {
        if (c && validId(c.id)) out.push({ id: c.id, name: clean(String(c.name || c.id), 60) });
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
  const trustShops = data?.trustShops || EMPTY_LIST;
  const latestShops = data?.latestShops || EMPTY_LIST;
  const productsFailed = homeError || !!data?.productsFailed;
  const shopsFailed = homeError || !!data?.shopsFailed;

  useEffect(() => {
    const urls = new Set();
    for (const p of deals) if (p.imageUrl) urls.add(safeImgSrc(String(resolveImageSrc(p.imageUrl) || '')));
    for (const p of products) if (p.imageUrl) urls.add(safeImgSrc(String(resolveImageSrc(p.imageUrl) || '')));
    urls.delete('');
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

  const pendingCartRef = useRef(new Set());

  const handleAddToCart = useCallback(async (product) => {
    if (product?.id == null || !validId(product.id)) return false;
    if (pendingCartRef.current.has(product.id)) return false;
    pendingCartRef.current.add(product.id);
    try {
      if (!useAuthStore.getState().accessToken) {
        const Swal = await loadSwal();
        const r = await Swal.fire({
          title: tr(language, 'loginRequiredTitle'), text: tr(language, 'loginRequiredText'), icon: 'info',
          showCancelButton: true, confirmButtonText: tr(language, 'goToLogin'),
        });
        if (r.isConfirmed) navigate('/login');
        return false;
      }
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
    } finally {
      pendingCartRef.current.delete(product.id);
    }
  }, [navigate, language]);

  const guard = useMemo(() => ({ language }), [language]);

  return (
    <div
      dir={languageDirection(language)}
      lang={language}
      className={`ct ${darkMode ? 'ct-dark' : ''} min-h-screen text-start [overflow-x:clip]`}
    >
      <Toaster darkMode={darkMode} />
      <ConnectionBanner language={language} />

      <main className="w-full">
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
          <ProductSection
            priority art="tag"
            skeletonCount={DEAL_LIMIT}
            title={tr(language, 'dealsTitle')} subtitle={tr(language, 'dealsSub')}
            products={deals} loading={isLoading} failed={productsFailed} errorHost onRetry={retryHome} retrying={homeFetching}
            cta={{ to: '/offers', label: tr(language, 'viewOffers') }}
            language={language} t={t} isRTL={isRTL} saved={saved} onSave={toggleSaved} onAddToCart={handleAddToCart}
          />
        </SectionBoundary>

        <SectionBoundary {...guard}>
          <ProductSection
            art="phone"
            skeletonCount={RAIL_LIMIT}
            title={tr(language, 'tabsTitle')} subtitle={tr(language, 'tabsSub')}
            products={products} loading={isLoading} failed={productsFailed} emptyLabel={tr(language, 'noProducts')}
            language={language} t={t} isRTL={isRTL} saved={saved} onSave={toggleSaved} onAddToCart={handleAddToCart}
          />
        </SectionBoundary>

        <LazyMount minHeight={320}>
          <SectionBoundary {...guard}>
            <ShopsTrustSection shops={trustShops} loading={isLoading} failed={shopsFailed} language={language} actions={shopActions} />
          </SectionBoundary>
        </LazyMount>

        <LazyMount minHeight={520} onShow={markLowerSeen}>
          <SectionBoundary {...guard}>
            <TopRatedSection
              shops={topShops} stats={shopStats} statsLoading={statsLoading}
              loading={isLoading} failed={shopsFailed} language={language} t={t} actions={shopActions}
            />
          </SectionBoundary>
        </LazyMount>

        <LazyMount minHeight={520}>
          <SectionBoundary {...guard}>
            <ShopsSection
              shops={latestShops} stats={shopStats} statsLoading={statsLoading}
              loading={isLoading} failed={shopsFailed} onRetry={retryHome} retrying={homeFetching}
              language={language} t={t} actions={shopActions}
            />
          </SectionBoundary>
        </LazyMount>
      </main>

      <div
        className={`fixed bottom-5 end-5 z-40 transition-[opacity,transform,visibility] duration-300 motion-reduce:transition-none ${
          showTop ? 'visible translate-y-0 opacity-100' : 'invisible translate-y-4 opacity-0'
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
    <HomepageContent darkMode={!!props.darkMode} />
  </QueryClientProvider>
));

export { queryClient };
export default Homepage;