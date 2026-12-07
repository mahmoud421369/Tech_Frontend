import React, {
  useEffect, useLayoutEffect, useState, useRef, useMemo, useCallback, memo, lazy, Suspense, useDeferredValue, useId,
} from "react";
import { Link, useNavigate, useNavigationType, useParams } from "react-router-dom";
import {
  FiTrash2, FiEdit3, FiMessageCircle, FiShoppingCart, FiSliders, FiX,
  FiChevronLeft, FiChevronRight, FiArrowUp, FiCornerDownRight,
} from "react-icons/fi";
import { RiStarFill, RiVerifiedBadgeLine } from "react-icons/ri";
import { LazyMotion, MotionConfig, domAnimation, m, AnimatePresence } from "framer-motion";
import gsap from "gsap";
import Lenis from "lenis";
import { useQuery, useQueryClient, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import api from "../common/api/api";
import useAuthStore from "../common/store/Auth";
import { parseAccessToken } from "../common/utils/authSession";
import { recoverGoogleSession } from "../common/utils/googleSession";
import {
  resolveImageSrc, resolveLogoSources, rawLogoOf, rememberLogoSource,
} from "../common/utils/productutils";
import { writeLogo } from "../common/utils/imageCache";
import { useAppLanguage, languageDirection } from "../common/utils/useAppLanguage";
import { EXTRAS_CSS, Toaster, toast } from "../components/user/UiExtras";
import { ProductCard, ProductCardSkeleton } from "../components/user/ProductCard";
import ShopBackdrop from "../components/user/ShopBackdrop";
import {
  CONDITIONS, priceStep, clamp, clean, loadSwal,
  useBackToTop, useModalLock, useHScroll,
} from "../components/user/ListingKit";
import {
  SearchField, Dropdown, Pill, Chip, CountBadge, Pager, ProductFilters, ProductFilterGroups, FilterToolbar,
  useIsDesktop, useLenisPause, fold,
} from "../components/user/FilterKit";
import enTranslations from "../locales/en/translation.json";
import arTranslations from "../locales/ar/translation.json";
import frTranslations from "../locales/fr/translation.json";

const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: false, retry: false, gcTime: 10 * 60 * 1000 } },
});

const FONT_URL = "https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&family=Cairo:wght@400;600;700;800&display=swap";
const LENIS_KEY = "__trLenis";
const SAVED_KEY = "nb_saved_products";
const SAVED_MAX = 500;
const PER_PAGE = 20;
const PRODUCTS_PAGE = 100;
const PRODUCTS_PAGES_MAX = 30;
const SHOP_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const ID_RE = /^[\w-]{1,64}$/;
const SCROLL_OFFSET = 24;
const GALLERY_MAX = 9;
const PRIORITY_IMAGES = 5;
const MAX_PRECONNECT = 3;
const LOGO_RETRIES = 3;
const LOGO_LOADED_MAX = 200;
const BRAND_MAX = 200;
const SEARCH_MAX = 80;
const EMPTY_LIST = [];
const HIDE_FILTERS = ["sort", "freeShipping", "shops", "places"];
const ACTIVITY_SOURCES = { orders: "/api/users/orders", repairs: "/api/users/repair-request" };
const ACTIVITY_DONE = { orders: "DELIVERED", repairs: "DEVICE_DELIVERED" };
const ACTIVITY_PAGE_SIZE = 1000;
const ACTIVITY_LIST_MAX = 5000;
const ACTIVITY_KEY_MAX = 128;
const ACTIVITY_ITEMS_MAX = 50;
const ACTIVITY_STALE = 5 * 60 * 1000;
const ACTIVITY_ID_RE = /^[\w-]{1,64}$/;
const DS = { ease: "power3.out", dur: 0.28 };
const CLEAR_PROPS = "transform,opacity,visibility";
const SHEET_IN = 0.42;
const SHEET_OUT = 0.28;
const SHEET_DRAG_CLOSE = 110;
const SHEET_VELOCITY_CLOSE = 0.6;
const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

const SH_CSS = `
${EXTRAS_CSS}
@font-face{font-family:'Poppins Fallback';src:local('Arial'),local('Helvetica');size-adjust:112.6%;ascent-override:93.4%;descent-override:35.2%;line-gap-override:7.4%}
.sh{--dx:1;--nb:#eef0f3;--nbh:#e3e6ea;--nba:#d5d9de;--nbt:#052e1e;--pg:#f6f7f9;--sf:#ffffff;--sf2:#f3f4f6;--tx:#052e1e;--mu:rgba(5,46,30,.74);--ln:#e5e7eb;--bd:#d1d5db;--shd:transparent;--acc:#059669;--ring:#047857;--good:#047857;--pos:#047857;--warn:#b45309;--wr:#b45309;--sale:#c2410c;--scrim:rgba(0,0,0,.55);--bone-a:rgba(17,24,39,.06);--bone-b:rgba(17,24,39,.12);--hero-a:#ecfdf5;--hero-b:#a7f3d0;--hero-dot:rgba(5,150,105,.16);--hero-tx:#052e1e;--card:var(--sf);--soft:var(--sf2);--txt:var(--tx);--mut:var(--mu);--line:var(--ln);background:var(--pg);color:var(--tx);color-scheme:light;line-height:1.55;font-family:'Poppins','Poppins Fallback',ui-sans-serif,system-ui,-apple-system,'Segoe UI','Cairo',sans-serif;font-kerning:normal;font-synthesis:none;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;-webkit-text-size-adjust:100%;text-size-adjust:100%;text-rendering:optimizeLegibility;-webkit-tap-highlight-color:transparent}
.sh[dir=rtl]{--dx:-1}
.sh-dark{--nb:#1f2f26;--nbh:#2a3b32;--nba:#35493e;--nbt:#f2fbf6;--pg:#0a120e;--sf:#111d17;--sf2:#1a2b22;--tx:#f2fbf6;--mu:rgba(242,251,246,.72);--ln:#26372e;--bd:#3a4d42;--acc:#39ff88;--ring:#39ff88;--good:#39ff88;--pos:#39ff88;--warn:#fbbf24;--wr:#fbbf24;--sale:#fdba74;--scrim:rgba(0,0,0,.72);--bone-a:rgba(242,251,246,.07);--bone-b:rgba(242,251,246,.16);--hero-a:#163a29;--hero-b:#0a120e;--hero-dot:rgba(57,255,136,.12);--hero-tx:#f2fbf6;color-scheme:dark}
.sh[lang=ar]{font-family:'Cairo','Poppins',ui-sans-serif,system-ui,sans-serif}
.sh[lang=ar] *{letter-spacing:0!important}
.sh[lang=ar] :is(h1,h2,h3){line-height:1.45}
.sh :is(h1,h2,h3){text-wrap:balance}
.sh :is(p,dd){text-wrap:pretty}
.sh button,.sh input,.sh textarea,.sh select{font-family:inherit}
html.lenis,html.lenis body{height:auto}
.lenis.lenis-smooth{scroll-behavior:auto!important}
.lenis.lenis-smooth [data-lenis-prevent]{overscroll-behavior:contain}
.lenis.lenis-stopped{overflow:clip}
@keyframes shShimmer{from{background-position:160% 0}to{background-position:-60% 0}}
.sh-sk{background-color:var(--bone-a);background-image:linear-gradient(100deg,var(--bone-a) 30%,var(--bone-b) 50%,var(--bone-a) 70%);background-size:220% 100%;animation:shShimmer 1.1s linear infinite}
@keyframes ctShimmer{from{background-position:160% 0}to{background-position:-60% 0}}
@keyframes ctPop{0%{transform:scale(.3);opacity:0}60%{transform:scale(1.25);opacity:1}100%{transform:scale(1)}}
@keyframes ctIn{from{opacity:0}to{opacity:1}}
.ct-pop{animation:ctPop .35s cubic-bezier(.34,1.56,.64,1) both}
.ct-in{animation:ctIn .25s ease both}
.ct-solid{background-color:var(--card)}
@keyframes shRise{from{opacity:0;transform:translate3d(0,14px,0)}to{opacity:1;transform:none}}
.sh-rise{animation:shRise .28s cubic-bezier(.22,1,.36,1) both;animation-delay:calc(var(--i,0)*40ms)}
.sh-in{animation:shRise .28s cubic-bezier(.22,1,.36,1) both}
@keyframes shPop{from{opacity:0;transform:translate3d(0,-6px,0) scale(.98)}to{opacity:1;transform:none}}
.sh-pop{animation:shPop .18s cubic-bezier(.22,1,.36,1) both;transform-origin:top}
@keyframes shFade{from{opacity:0}to{opacity:1}}
.sh-fade{animation:shFade .25s ease both}
@keyframes shBounce{0%{transform:scale(.3);opacity:0}60%{transform:scale(1.25);opacity:1}100%{transform:scale(1)}}
.sh-bounce{animation:shBounce .35s cubic-bezier(.34,1.56,.64,1) both}
@keyframes shFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
@keyframes shTwinkle{0%,100%{opacity:1}50%{opacity:.3}}
@keyframes shOrbit{to{stroke-dashoffset:-44}}
.sh-float{animation:shFloat 3.2s ease-in-out infinite}
.sh-twinkle{animation:shTwinkle 2s ease-in-out infinite}
.sh-orbit{animation:shOrbit 6s linear infinite}
.sh-progress{position:fixed;top:0;inset-inline:0;height:3px;z-index:1200;pointer-events:none;transform-origin:left center;transform:scaleX(0);background:#39ff88;will-change:transform}
.sh[dir=rtl] .sh-progress{transform-origin:right center}
.sh-nosb{scrollbar-width:none}
.sh-nosb::-webkit-scrollbar{display:none}
.sh-sb{scrollbar-width:thin;scrollbar-color:var(--bd) transparent}
.sh-sb::-webkit-scrollbar{width:8px;height:8px}
.sh-sb::-webkit-scrollbar-thumb{background:var(--bd);border-radius:999px}
.sh-sb::-webkit-scrollbar-track{background:transparent}
.sh-lazy{content-visibility:auto;contain-intrinsic-size:auto 520px}
.sh-pat-hero{background-color:var(--hero-a);background-image:radial-gradient(var(--hero-dot) 1.5px,transparent 2px),linear-gradient(135deg,var(--hero-a),var(--hero-b));background-size:22px 22px,auto;color:var(--hero-tx)}
.sh-layer{will-change:opacity;contain:layout paint style}
.sh-sheet{will-change:transform;contain:layout paint;backface-visibility:hidden;padding-bottom:env(safe-area-inset-bottom)}
.sh-sheet-head{touch-action:none;-webkit-user-select:none;user-select:none}
@media (prefers-reduced-motion:reduce){.sh-sk,.sh-rise,.sh-in,.sh-pop,.sh-fade,.sh-bounce,.sh-float,.sh-twinkle,.sh-orbit,.ct-pop,.ct-in{animation:none!important}.sh-progress{display:none}}
`;

let stylesInjected = false;
const injectStyles = () => {
  if (stylesInjected || typeof document === "undefined") return;
  if (!document.getElementById("cart-fonts")) {
    [["https://fonts.googleapis.com", false], ["https://fonts.gstatic.com", true]].forEach(([href, cors]) => {
      if (document.head.querySelector(`link[rel="preconnect"][href="${href}"]`)) return;
      const link = document.createElement("link");
      link.rel = "preconnect";
      link.href = href;
      if (cors) link.crossOrigin = "anonymous";
      document.head.appendChild(link);
    });
    const font = document.createElement("link");
    font.id = "cart-fonts";
    font.rel = "stylesheet";
    font.href = FONT_URL;
    font.crossOrigin = "anonymous";
    font.referrerPolicy = "no-referrer";
    document.head.appendChild(font);
  }
  const existing = document.getElementById("shop-page-styles");
  if (existing) {
    if (existing.textContent !== SH_CSS) existing.textContent = SH_CSS;
  } else {
    const tag = document.createElement("style");
    tag.id = "shop-page-styles";
    tag.textContent = SH_CSS;
    document.head.appendChild(tag);
  }
  stylesInjected = true;
};
injectStyles();

const T = {
  micro: "text-[11px] leading-4 font-medium tracking-[0.01em] rtl:tracking-normal",
  caption: "text-xs leading-[1.125rem] font-semibold",
  body: "text-sm leading-[1.375rem] font-medium",
  strong: "text-sm leading-5 font-semibold",
  title: "text-base leading-6 font-bold tracking-[-0.01em] rtl:tracking-normal",
  h2: "text-lg leading-7 font-bold tracking-[-0.01em] rtl:tracking-normal sm:text-xl sm:leading-7",
  h1: "text-2xl leading-8 font-bold tracking-[-0.02em] rtl:tracking-normal sm:text-3xl sm:leading-9 lg:text-4xl lg:leading-[2.75rem]",
};

const FOCUS = "focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ring)]";
const PRESS = "transition-[transform,background-color,color,border-color] duration-150 active:scale-[0.98] motion-reduce:transition-none";
const HOVER_OK = "[@media(hover:hover)]";
const CARD = "rounded-2xl border border-solid border-[color:var(--ln)] bg-[color:var(--sf)] text-[color:var(--tx)]";
const CHIP = "border border-solid border-[#39ff88] bg-[#39ff88] text-[#052e1e]";
const CHIP_SOFT = "border border-solid border-[color:var(--ln)] bg-[color:var(--sf2)] text-[color:var(--tx)]";
const PANEL = `rounded-xl ${CHIP_SOFT}`;
const BTN_BASE = `inline-flex min-h-11 cursor-pointer select-none items-center justify-center gap-2 rounded-xl border border-solid px-5 py-2.5 text-sm font-bold ${PRESS} ${FOCUS} disabled:cursor-not-allowed disabled:opacity-50`;
const BTN_PRIMARY = `${BTN_BASE} border-[#39ff88] bg-[#39ff88] text-[#052e1e] active:bg-[#22e676] ${HOVER_OK}:hover:border-[#7dffb0] ${HOVER_OK}:hover:bg-[#7dffb0]`;
const BTN_SECONDARY = `${BTN_BASE} border-[color:var(--ln)] bg-[color:var(--sf)] text-[color:var(--tx)] active:bg-[color:var(--nb)] ${HOVER_OK}:hover:border-[color:var(--bd)] ${HOVER_OK}:hover:bg-[color:var(--sf2)]`;
const BTN_SM = "!min-h-9 !px-3.5 !text-xs";
const ICON_RND = `inline-flex h-10 w-10 flex-shrink-0 cursor-pointer select-none items-center justify-center rounded-full border border-solid border-[color:var(--ln)] bg-[color:var(--sf)] text-[color:var(--tx)] ${PRESS} ${FOCUS} ${HOVER_OK}:hover:border-[#39ff88] ${HOVER_OK}:hover:bg-[#39ff88] ${HOVER_OK}:hover:text-[#052e1e] disabled:cursor-not-allowed disabled:opacity-40`;
const ICON_SM = `${ICON_RND} !h-8 !w-8`;
const FIELD = "rounded-xl border border-solid border-[color:var(--ln)] bg-[color:var(--sf)] text-[color:var(--tx)]";
const MODAL = "rounded-t-3xl border border-solid border-[color:var(--ln)] bg-[color:var(--sf)] text-[color:var(--tx)] sm:rounded-3xl";
const WRAP = "mx-auto max-w-7xl px-4 sm:px-6 lg:px-8";
const GRID = "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-4";
const MUTED = "text-[color:var(--mu)]";
const ACC = "text-[color:var(--acc)]";
const NAV_GAP = "mt-0";

const ABSOLUTE_SRC = /^https?:\/\//i;
const UNSAFE_SCHEME = /^\s*(javascript|data|blob|vbscript|file):/i;

const safeImgSrc = (value) => {
  if (typeof value !== "string") return "";
  const s = value.trim();
  if (!s || s.startsWith("//") || s.length > 4096) return "";
  if (s.startsWith("blob:")) return s;
  if (/^data:image\/(png|jpe?g|webp);base64,/i.test(s)) return s;
  try {
    const u = new URL(s, window.location.origin);
    if (u.username || u.password) return "";
    if (u.protocol === "https:") return s;
    if (u.protocol !== "http:") return "";
    const local = u.hostname === "localhost" || u.hostname === "127.0.0.1" || u.hostname === "[::1]";
    if (window.location.protocol === "https:" && !local) return u.href.replace(/^http:/, "https:");
    return s;
  } catch {
    return "";
  }
};

const withVersion = (src, v) => {
  if (!src || !v || src.startsWith("blob:") || src.startsWith("data:")) return src;
  const hash = src.indexOf("#");
  const base = hash === -1 ? src : src.slice(0, hash);
  return base.includes("?") ? `${base}#v=${v}` : `${base}?v=${v}`;
};

const loadedLogos = new Set();
const markLogoLoaded = (src) => {
  if (!src) return;
  if (loadedLogos.size >= LOGO_LOADED_MAX) loadedLogos.clear();
  loadedLogos.add(src);
};

const useLogoSource = (raw) => {
  const sources = useMemo(() => resolveLogoSources(raw), [raw]);
  const [idx, setIdx] = useState(0);
  const [ver, setVer] = useState(0);
  const [broken, setBroken] = useState(false);
  const retries = useRef(0);
  const timer = useRef(null);
  const lastFailed = useRef("");

  useEffect(() => {
    clearTimeout(timer.current);
    timer.current = null;
    retries.current = 0;
    lastFailed.current = "";
    setIdx(0);
    setBroken(false);
  }, [raw]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const src = useMemo(
    () => (broken ? "" : withVersion(safeImgSrc(sources[idx] || ""), ver)),
    [broken, sources, idx, ver],
  );

  const onError = useCallback((e) => {
    const failed = e?.currentTarget?.getAttribute("src") || "";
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
    const loaded = e?.currentTarget?.getAttribute("src") || "";
    if (!loaded || loaded !== src) return;
    retries.current = 0;
    markLogoLoaded(src);
    rememberLogoSource(raw, sources[idx]);
  }, [src, raw, sources, idx]);

  return [src, onError, onLoad];
};

const SHOP_TRANSLATIONS = {
  en: enTranslations.shop,
  ar: arTranslations.shop || arTranslations.hero?.shopPage,
  fr: frTranslations.shop || frTranslations.hero?.shopPage,
};
const EXTRA = {
  en: {
    crumbHome: "Home", crumbBreadcrumb: "Breadcrumb", shopBadge: "Shop profile",
    statOrders: "Orders", statRepairs: "Repairs",
    prevPage: "Previous page", nextPage: "Next page", pageN: "Page {n}", pagination: "Pagination", productsPagination: "Products pagination",
    imageUnavailable: "Image unavailable", noAddress: "No address listed",
    addressLabel: "Address", phoneLabel: "Phone", shopReply: "Shop reply",
    shopDeals: "Discounted products", shopDealsSubtitle: "Products on sale from this shop",
    save: "Save product", saved: "Saved", savedOnly: "Saved only",
    all: "All", moreFilters: "More filters", minPriceAria: "Minimum price", maxPriceAria: "Maximum price",
    availability: "Availability", brand: "Brand", ratingSuffix: "& up", searchBrands: "Search brands",
    showMore: "Show more", showLess: "Show less", noResultsShort: "No results",
    youSave: "Save {{value}}", originalPrice: "Original price", discountedPrice: "Price after discount",
    onlyLeft: "Only {{count}} left in stock", scrollBack: "Scroll back", scrollForward: "Scroll forward",
    off: "off", prevImage: "Previous image", nextImage: "Next image", imageOf: "Image {{i}} of {{n}}",
    condNew: "New", condUsed: "Used", condRefurb: "Refurbished",
  },
  ar: {
    crumbHome: "الرئيسية", crumbBreadcrumb: "مسار التنقل", shopBadge: "ملف المتجر",
    statOrders: "الطلبات", statRepairs: "الإصلاحات",
    prevPage: "الصفحة السابقة", nextPage: "الصفحة التالية", pageN: "صفحة {n}", pagination: "التنقل بين الصفحات", productsPagination: "التنقل بين صفحات المنتجات",
    imageUnavailable: "الصورة غير متاحة", noAddress: "لا يوجد عنوان مسجل",
    addressLabel: "العنوان", phoneLabel: "الهاتف", shopReply: "رد المتجر",
    shopDeals: "منتجات عليها خصم", shopDealsSubtitle: "منتجات مخفضة من هذا المتجر",
    save: "حفظ المنتج", saved: "تم الحفظ", savedOnly: "المحفوظة فقط",
    all: "الكل", moreFilters: "فلاتر إضافية", minPriceAria: "السعر الأدنى", maxPriceAria: "السعر الأقصى",
    availability: "التوفر", brand: "العلامة التجارية", ratingSuffix: "فأكثر", searchBrands: "ابحث في العلامات",
    showMore: "عرض المزيد", showLess: "عرض أقل", noResultsShort: "لا توجد نتائج",
    youSave: "وفّر {{value}}", originalPrice: "السعر الأصلي", discountedPrice: "السعر بعد الخصم",
    onlyLeft: "متبقي {{count}} فقط في المخزون", scrollBack: "السابق", scrollForward: "التالي",
    off: "خصم", prevImage: "الصورة السابقة", nextImage: "الصورة التالية", imageOf: "الصورة {{i}} من {{n}}",
    condNew: "جديد", condUsed: "مستعمل", condRefurb: "مجدّد",
  },
  fr: {
    crumbHome: "Accueil", crumbBreadcrumb: "Fil d'Ariane", shopBadge: "Profil de la boutique",
    statOrders: "Commandes", statRepairs: "Réparations",
    prevPage: "Page précédente", nextPage: "Page suivante", pageN: "Page {n}", pagination: "Pagination", productsPagination: "Pagination des produits",
    imageUnavailable: "Image indisponible", noAddress: "Aucune adresse indiquée",
    addressLabel: "Adresse", phoneLabel: "Téléphone", shopReply: "Réponse de la boutique",
    shopDeals: "Produits en promotion", shopDealsSubtitle: "Produits en promotion de cette boutique",
    save: "Enregistrer le produit", saved: "Enregistré", savedOnly: "Enregistrés uniquement",
    all: "Tous", moreFilters: "Plus de filtres", minPriceAria: "Prix minimum", maxPriceAria: "Prix maximum",
    availability: "Disponibilité", brand: "Marque", ratingSuffix: "et plus", searchBrands: "Rechercher une marque",
    showMore: "Afficher plus", showLess: "Afficher moins", noResultsShort: "Aucun résultat",
    youSave: "Économisez {{value}}", originalPrice: "Prix d'origine", discountedPrice: "Prix après remise",
    onlyLeft: "Plus que {{count}} en stock", scrollBack: "Précédent", scrollForward: "Suivant",
    off: "de remise", prevImage: "Image précédente", nextImage: "Image suivante", imageOf: "Image {{i}} sur {{n}}",
    condNew: "Neuf", condUsed: "Occasion", condRefurb: "Reconditionné",
  },
};
const getShopTranslation = (language, key, fallbackOrParams) => {
  const fallback = typeof fallbackOrParams === "string" ? fallbackOrParams : undefined;
  const raw = SHOP_TRANSLATIONS[language]?.[key] || EXTRA[language]?.[key] || SHOP_TRANSLATIONS.en?.[key] || EXTRA.en[key] || fallback || key;
  if (fallbackOrParams && typeof fallbackOrParams === "object" && typeof raw === "string") {
    return raw.replace(/\{\{(\w+)\}\}/g, (_, k) => (fallbackOrParams[k] !== undefined ? fallbackOrParams[k] : ""));
  }
  return raw;
};

const LOCALE_MAP = { en: "en-GB", ar: "ar-EG", fr: "fr-FR" };

const ChatModal = lazy(() => import("../components/user/UserChatModal"));
const prefetchChatModal = () => import("../components/user/UserChatModal");

const conditionLabel = (t, value) => (value ? t(`condition${value}`, String(value)) : t("conditionUnknown"));

const NUMBER_FORMAT = new Intl.NumberFormat(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const COMPACT_FORMAT = new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 });
const money = (n, currency) => `${currency} ${NUMBER_FORMAT.format(Number(n) || 0)}`;
const round2 = (n) => Math.round(n * 100) / 100;
const validId = (v) => (typeof v === "string" || typeof v === "number") && ID_RE.test(String(v));

const computeFinal = (price, type, value) => {
  if (!(price > 0) || !(value > 0) || !type) return price;
  if (type === "PERCENTAGE") return value < 100 ? round2(price - (price * value) / 100) : price;
  return value < price ? round2(price - value) : price;
};

const imageValue = (i) => {
  if (typeof i === "string") return i;
  if (!i || typeof i !== "object") return "";
  const v = i.url || i.imageUrl || i.path || i.src || i.location || i.fileName || i.name || "";
  return typeof v === "string" ? v : "";
};

const cleanImage = (v) => {
  let s = imageValue(v);
  if (typeof s !== "string") return "";
  s = s.trim().replace(/^["']+|["']+$/g, "");
  if (!s || s.length > 2048 || /[\u0000-\u001f\u007f<>`\\]/.test(s)) return "";
  if (/^https?%3A/i.test(s)) {
    try { s = decodeURIComponent(s); } catch { return ""; }
  }
  s = s.replace(/(https?:)\/+(?=[^/])/i, "$1//");
  const at = s.search(/https?:\/\//i);
  if (at > 0) s = s.slice(at);
  else if (s.startsWith("//")) s = `https:${s}`;
  return UNSAFE_SCHEME.test(s) ? "" : s;
};

const COVER_KEYS = [
  "imageUrl", "imagePath", "image", "imageName", "imageFileName", "image_url", "imageURL",
  "mainImage", "primaryImage", "coverImage", "cover", "thumbnail", "thumbnailUrl", "thumb", "photo", "picture", "img",
];
const LIST_KEYS = ["images", "imageUrls", "gallery", "photos", "pictures", "imagePaths"];
const IMAGE_KEY = /(image|img|photo|picture|thumb|cover)/i;
const SKIP_KEY = /(count|size|width|height|type|alt|ratio|index|enabled|has|logo)/i;

const firstFromList = (list) => {
  if (!Array.isArray(list)) return "";
  const max = Math.min(list.length, 12);
  for (let i = 0; i < max; i += 1) {
    const v = cleanImage(list[i]);
    if (v) return v;
  }
  return "";
};

const pickCover = (p) => {
  if (!p || typeof p !== "object") return "";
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
  return "";
};

const galleryOf = (p) => {
  if (!p || typeof p !== "object") return EMPTY_LIST;
  const cover = pickCover(p);
  const source = [p.images, p.imageUrls, p.gallery, p.photos, p.pictures].find(Array.isArray) || EMPTY_LIST;
  const seen = new Set(cover ? [cover] : []);
  const out = cover ? [cover] : [];
  const cap = Math.min(source.length, 24);
  for (let i = 0; i < cap && out.length < GALLERY_MAX; i += 1) {
    const v = cleanImage(source[i]);
    if (v && !seen.has(v)) {
      seen.add(v);
      out.push(v);
    }
  }
  return out;
};

const fetchShopProducts = async (shopId, signal) => {
  const base = `/api/products/shop/${encodeURIComponent(shopId)}`;
  const seen = new Map();
  for (let page = 0; page < PRODUCTS_PAGES_MAX; page += 1) {
    let data;
    try {
      ({ data } = await api.get(base, { params: { page, size: PRODUCTS_PAGE }, signal }));
    } catch {
      if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
      break;
    }
    const paged = !!data && typeof data === "object" && !Array.isArray(data);
    const list = Array.isArray(data) ? data : paged && Array.isArray(data.content) ? data.content : [];
    const before = seen.size;
    for (const item of list) {
      if (!item || typeof item !== "object") continue;
      const key = item.id != null ? String(item.id) : `i${seen.size}`;
      if (!seen.has(key)) seen.set(key, item);
    }
    const totalPages = paged ? Number(data.totalPages) : NaN;
    const known = Number.isFinite(totalPages);
    const last = paged && (data.last === true || (known && page + 1 >= totalPages));
    if (!paged || last || list.length === 0 || seen.size === before || (!known && list.length < PRODUCTS_PAGE)) break;
  }
  return [...seen.values()];
};

const normalizeProduct = (p) => {
  if (!p || typeof p !== "object" || p.deleted || !validId(p.id)) return null;
  const price = clamp(Number(p.price) || 0, 0, 1e9);
  const legacy = clamp(Number(p.discount) || 0, 0, 100);
  const apiFinal = Number(p.finalPrice);
  const discountValue = clamp(Number(p.discountValue) || 0, 0, 1e9);
  const apiType = p.discountType === "PERCENTAGE" || p.discountType === "FIXED" ? p.discountType : null;
  let finalPrice = price;
  if (apiFinal > 0 && apiFinal < price) finalPrice = apiFinal;
  else if (discountValue > 0 && apiType) finalPrice = computeFinal(price, apiType, discountValue);
  else if (legacy) finalPrice = round2(price * (1 - legacy / 100));
  const saving = round2(Math.max(0, price - finalPrice));
  const discount = price > 0 ? (saving / price) * 100 : 0;
  const images = galleryOf(p);
  const rating = clamp(Number(p.rating ?? p.averageRating) || 0, 0, 5);
  const reviews = clamp(Number(p.reviewCount ?? p.reviewsCount ?? p.ratingCount) || 0, 0, 1e9);
  const catName = clean(p.categoryName || (typeof p.category === "string" ? p.category : p.category?.name), 60);
  const brand = typeof p.brand === "string" ? clean(p.brand, 40) : "";
  return {
    ...p,
    name: clean(p.name, 120),
    categoryName: catName.slice(0, 40),
    shopName: clean(p.shopName, 40),
    stock: typeof p.stock === "number" && Number.isFinite(p.stock) ? clamp(p.stock, 0, 999999) : undefined,
    price,
    finalPrice,
    saving,
    discount,
    discountType: saving > 0 ? (apiType || "PERCENTAGE") : null,
    discountValue: saving > 0 && discountValue > 0 ? discountValue : 0,
    images,
    imageUrl: images[0] || "",
    rating,
    reviews,
    _images: images,
    _snippet: clean(p.description, 140),
    _cond: String(p.condition ?? p.productCondition ?? "").trim().toUpperCase().slice(0, 20),
    _final: finalPrice,
    _text: fold(`${p.name || ""} ${p.description || ""} ${brand} ${catName}`),
    _cat: catName,
    _brand: brand,
    _ts: Date.parse(p.createdAt) || 0,
  };
};

const optCount = (...vals) => {
  for (const v of vals) {
    if (v === undefined || v === null || v === "") continue;
    const n = Number(v);
    if (Number.isFinite(n) && n >= 0) return Math.floor(n);
  }
  return null;
};

const shopActivityDirect = (s) => ({
  orders: optCount(s?.completedOrders, s?.completedOrdersCount, s?.ordersCompleted),
  repairs: optCount(s?.completedRepairs, s?.completedRepairsCount, s?.repairsCompleted),
});

const activityId = (id) => {
  if (typeof id !== "string" && typeof id !== "number") return "";
  const s = String(id);
  return ACTIVITY_ID_RE.test(s) ? s : "";
};

const activityNameKey = (v) => {
  const k = fold(clean(v, 120)).trim();
  return k ? `n:${k}` : "";
};

const activityKeysOf = (entity) => {
  const keys = new Set();
  const add = (id, name) => {
    const sid = activityId(id);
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
      if (it && typeof it === "object") add(it.shopId ?? it.shop?.id, it.shopName ?? it.shop?.name);
    }
  }
  return keys;
};

const tallyActivity = (list, doneStatus) => {
  if (!Array.isArray(list)) return null;
  const map = new Map();
  const capped = list.length > ACTIVITY_LIST_MAX ? list.slice(0, ACTIVITY_LIST_MAX) : list;
  for (const x of capped) {
    if (!x || typeof x !== "object" || String(x.status || "").toUpperCase() !== doneStatus) continue;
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
  const m2 = map?.[key];
  if (!m2) return null;
  return m2.get(`i:${shop.id}`) ?? m2.get(activityNameKey(shop.name)) ?? 0;
};

const formatStat = (value) => (value > 0 ? `${COMPACT_FORMAT.format(value)}+` : COMPACT_FORMAT.format(0));

const useShopActivity = (shop, enabled, userKey) => {
  const direct = useMemo(() => shopActivityDirect(shop), [shop]);
  const needsFetch = !!shop && (direct.orders == null || direct.repairs == null);
  const q = useQuery({
    queryKey: ["shopsActivityStats", userKey],
    queryFn: ({ signal }) => fetchActivityStats(signal),
    enabled: enabled && needsFetch,
    staleTime: ACTIVITY_STALE,
    retry: false,
    refetchOnWindowFocus: false,
  });
  return useMemo(() => ({
    orders: shop ? activityOf(direct, q.data, shop, "orders") : null,
    repairs: shop ? activityOf(direct, q.data, shop, "repairs") : null,
    loading: needsFetch && q.isLoading,
  }), [direct, q.data, q.isLoading, needsFetch, shop]);
};

const originsOf = (srcs) => {
  const out = new Set();
  if (typeof window === "undefined") return [];
  for (const s of srcs) {
    if (out.size >= MAX_PRECONNECT) break;
    if (typeof s !== "string" || !ABSOLUTE_SRC.test(s)) continue;
    try {
      const o = new URL(s).origin;
      if (o !== window.location.origin) out.add(o);
    } catch { }
  }
  return [...out];
};

const usePreconnect = (srcs) => {
  const key = useMemo(() => originsOf(srcs).join("|"), [srcs]);
  useEffect(() => {
    if (!key) return undefined;
    const links = key.split("|").map((href) => {
      const link = document.createElement("link");
      link.rel = "preconnect";
      link.href = href;
      document.head.appendChild(link);
      return link;
    });
    return () => links.forEach((l) => l.remove());
  }, [key]);
};

const REVIEWS_PER_PAGE = 6;
const TOAST_MS = 2800;
const STARS = [1, 2, 3, 4, 5];
const RATING_BARS = [5, 4, 3, 2, 1];
const DEALS_SHOWN = 12;
const STAGGER = Array.from({ length: 12 }, (_, i) => ({ "--i": i }));

const normalizeReview = (r) => {
  if (!r || typeof r !== "object" || !validId(r.id)) return null;
  return { ...r, rating: Math.round(clamp(Number(r.rating) || 0, 0, 5)) };
};

const readSaved = () => {
  try {
    const v = JSON.parse(localStorage.getItem(SAVED_KEY) || "[]");
    if (!Array.isArray(v)) return [];
    return v.filter((x) => (typeof x === "string" && ID_RE.test(x)) || Number.isFinite(x)).slice(-SAVED_MAX);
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
      try { localStorage.setItem(SAVED_KEY, JSON.stringify(next)); } catch { }
      return next;
    });
  }, []);
  useEffect(() => {
    const onStorage = (e) => { if (e.key === SAVED_KEY) setIds(readSaved()); };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  const set = useMemo(() => new Set(ids), [ids]);
  return [set, toggle];
};

const EASE = [0.22, 1, 0.36, 1];
const BACKDROP_MOTION = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.22, ease: "easeOut" } },
  exit: { opacity: 0, transition: { duration: 0.16, ease: "easeIn" } },
};
const PANEL_MOTION = {
  initial: { opacity: 0, y: 24, scale: 0.97 },
  animate: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.28, ease: EASE } },
  exit: { opacity: 0, y: 14, scale: 0.98, transition: { duration: 0.16, ease: "easeIn" } },
};
const GPU = { willChange: "transform, opacity" };

const prefersReducedMotion = () => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const getLenis = () => (typeof window === "undefined" ? null : window[LENIS_KEY] || null);
const saveDataOn = () => typeof navigator !== "undefined" && navigator.connection?.saveData === true;

const scrollToId = (id, offset = -SCROLL_OFFSET) => {
  const el = document.getElementById(id);
  if (!el) return;
  const top = el.getBoundingClientRect().top + window.scrollY + offset;
  const lenis = getLenis();
  if (lenis) lenis.scrollTo(Math.max(0, top), { duration: 1 });
  else window.scrollTo({ top: Math.max(0, top), behavior: prefersReducedMotion() ? "auto" : "smooth" });
};
const scrollToTopSmooth = () => {
  const lenis = getLenis();
  if (lenis) lenis.scrollTo(0, { duration: 1.2 });
  else window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
};

const useLenis = () => {
  useEffect(() => {
    if (prefersReducedMotion() || getLenis()) return undefined;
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

const useOverlay = (active, onClose) => {
  useModalLock(active, onClose);
  useLenisPause(active);
};

const useScrollProgress = (ready) => {
  useEffect(() => {
    if (!ready || prefersReducedMotion()) return undefined;
    const bar = document.querySelector("[data-progress]");
    if (!bar) return undefined;
    let raf = 0;
    const update = () => {
      raf = 0;
      const el = document.documentElement;
      const limit = el.scrollHeight - el.clientHeight;
      bar.style.transform = `scaleX(${limit > 0 ? Math.min(1, Math.max(0, window.scrollY / limit)) : 0})`;
    };
    const schedule = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (raf) cancelAnimationFrame(raf);
      bar.style.transform = "scaleX(0)";
    };
  }, [ready]);
};

const useScrollTopOnEnter = (key) => {
  const navType = useNavigationType();
  useLayoutEffect(() => {
    if (navType === "POP") return;
    getLenis()?.scrollTo(0, { immediate: true, force: true });
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [key]);
};

const makeObserveOnce = (options) => {
  let io;
  const callbacks = new WeakMap();
  return (el, cb) => {
    if (typeof IntersectionObserver === "undefined") { cb(); return undefined; }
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
const observeReveal = makeObserveOnce({ rootMargin: "0px 0px -8% 0px", threshold: 0.01 });

const Reveal = memo(({ as: Tag = "div", className = "", children, ...rest }) => {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return undefined;
    gsap.set(el, { autoAlpha: 0, y: 18 });
    const stop = observeReveal(el, () => {
      gsap.to(el, { autoAlpha: 1, y: 0, duration: 0.5, ease: DS.ease, clearProps: CLEAR_PROPS });
    });
    return () => {
      stop?.();
      gsap.killTweensOf(el);
      gsap.set(el, { clearProps: CLEAR_PROPS });
    };
  }, []);
  return <Tag ref={ref} className={className} {...rest}>{children}</Tag>;
});

const DeferredBackdrop = memo(({ rows = 4 }) => {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (saveDataOn()) return undefined;
    const run = () => setReady(true);
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(run, { timeout: 1200 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(run, 400);
    return () => window.clearTimeout(id);
  }, []);
  return ready ? <ShopBackdrop contained compact rows={rows} /> : null;
});

const telHref = (phone) => `tel:${String(phone).replace(/[^\d+]/g, "").slice(0, 20)}`;

const isDuplicateReview = (err) => {
  const status = err?.response?.status;
  const data = err?.response?.data || {};
  const text = `${data.message || ""} ${data.error_code || data.code || ""}`;
  return status === 409 || /already (submitted|reviewed)|duplicate/i.test(text);
};

const reviewError = (err, fallback, ctx, t) => {
  const status = err?.response?.status;
  const data = err?.response?.data || {};
  const raw = String(data.message || "");
  const code = String(data.error_code || data.code || "");
  if (isDuplicateReview(err)) return t("alreadyReviewed");
  if (/only review a shop after delivery/i.test(raw)) return t("reviewAfterDelivery");
  if (/value too long|varying\(255\)/i.test(raw)) return t("commentSaveTooLong");
  if (/shop not found/i.test(raw)) return t("shopNotFoundRefresh");
  if (/only (update|delete) your review/i.test(raw)) return t("onlyOwnReviews");
  if (status === 403) return ctx === "create" ? t("reviewAfterDelivery") : t("onlyOwnReviews");
  if (status === 404) return t("reviewNotFoundRefresh");
  if (/intCompact|rating/i.test(raw)) return t("selectRatingFirst");
  if (status >= 500 || /RUNTIME_ERROR|RT_001/i.test(`${raw} ${code}`) || !raw) return fallback;
  return clean(raw, 200) || fallback;
};

const ILLO = {
  box: (
    <>
      <path d="M12 14l4-6h16l4 6Z" fill="var(--soft)" />
      <rect x="8" y="14" width="32" height="27" rx="4" fill="var(--card)" />
      <path d="M19 14h10v11H19Z" fill="#39ff88" />
    </>
  ),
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
  star: <path d="M24 5l5.500 11.500 12.500 1.500-9.200 8.600 2.400 12.400L24 32.800 12.800 39l2.400-12.400L6 18l12.500-1.500Z" fill="#fbbf24" />,
  chat: (
    <>
      <path d="M8 12a4 4 0 0 1 4-4h24a4 4 0 0 1 4 4v18a4 4 0 0 1-4 4H22l-9 8v-8h-1a4 4 0 0 1-4-4Z" fill="var(--card)" />
      <circle cx="17" cy="21" r="2" fill="#39ff88" />
      <circle cx="24" cy="21" r="2" fill="#39ff88" />
      <circle cx="31" cy="21" r="2" fill="#39ff88" />
    </>
  ),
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
  price: (
    <>
      <path d="M6 10a4 4 0 0 1 4-4h14l18 18a4 4 0 0 1 0 6L30 42a4 4 0 0 1-6 0L6 24Z" fill="#39ff88" />
      <circle cx="15" cy="15" r="3" fill="var(--card)" />
      <path d="M27 21v14M32 24c-1.500-2-9-2-9 2s9 2.500 9 6.500-8 4-10 1.500" fill="none" />
    </>
  ),
};

const Illo = memo(({ name, className = "h-6 w-6" }) => (
  <svg
    viewBox="0 0 48 48" className={className} aria-hidden="true" focusable="false" fill="none"
    stroke="var(--tx)" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round"
  >
    <ellipse cx="24" cy="45" rx="13" ry="1.6" fill="var(--tx)" stroke="none" opacity=".1" />
    {ILLO[name] || ILLO.box}
  </svg>
));

const IconTile = memo(({ name, className = "h-10 w-10" }) => (
  <span aria-hidden="true" className={`flex flex-shrink-0 items-center justify-center ${className}`}>
    <Illo name={name} className="h-full w-full" />
  </span>
));

const Sparkle = ({ x, y, s = 1, delay = 0, fill = "#39ff88" }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path
      className="sh-twinkle" style={{ animationDelay: `${delay}s` }}
      d="M0 -9 C1 -3 3 -1 9 0 C3 1 1 3 0 9 C-1 3 -3 1 -9 0 C-3 -1 -1 -3 0 -9 Z"
      fill={fill} stroke="var(--tx)" strokeWidth="1.6" strokeLinejoin="round"
    />
  </g>
);

const StateArt = memo(({ variant }) => (
  <svg viewBox="0 0 240 200" className="h-40 w-auto max-w-full sm:h-48" aria-hidden="true" focusable="false" fill="none">
    <circle cx="120" cy="96" r="80" fill="var(--soft)" />
    <circle className="sh-orbit" cx="120" cy="96" r="58" stroke="var(--acc)" strokeOpacity=".5" strokeWidth="2" strokeDasharray="4 7" />
    <ellipse cx="120" cy="178" rx="58" ry="7" fill="var(--tx)" opacity=".12" />
    <Sparkle x={44} y={62} />
    <Sparkle x={198} y={48} s={0.7} delay={0.8} fill="var(--card)" />
    <Sparkle x={204} y={134} s={0.9} delay={1.4} />
    <circle cx="38" cy="130" r="5" fill="var(--card)" stroke="var(--tx)" strokeWidth="2" />
    {variant === "store" ? (
      <g className="sh-float" stroke="var(--tx)" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
        <path d="M70 92h100v62H70Z" fill="var(--card)" />
        <path d="M64 62h112l8 30H56Z" fill="#39ff88" />
        <path d="M108 154v-34h24v34" fill="var(--soft)" />
      </g>
    ) : variant === "reviews" ? (
      <g className="sh-float" stroke="var(--tx)" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
        <path d="M62 64a12 12 0 0 1 12-12h92a12 12 0 0 1 12 12v56a12 12 0 0 1-12 12h-52l-30 24v-24h-10a12 12 0 0 1-12-12Z" fill="var(--card)" />
        <path d="M94 90l6 12 13-2-9 10 3 13-12-6-12 6 3-13-9-10 13 2Z" transform="translate(32 -22) scale(.8)" fill="#fbbf24" strokeWidth="5" />
        <path d="M82 112h76" strokeWidth="5" />
      </g>
    ) : (
      <g className="sh-float" stroke="var(--tx)" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
        <path d="M72 88 L120 66 L168 88 V138 L120 160 L72 138 Z" fill="var(--card)" />
        <path d="M72 88 L120 110 L168 88" fill="var(--soft)" />
        <path d="M120 110 V160" />
        <path d="M96 77 L144 99" stroke="#39ff88" strokeWidth="8" strokeLinecap="butt" />
      </g>
    )}
  </svg>
));

const Sk = ({ className = "" }) => <div aria-hidden="true" className={`sh-sk rounded-xl ${className}`} />;

const SectionTitle = memo(({ title, subtitle, art, children }) => (
  <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 sm:mb-6">
    <div className="flex min-w-0 max-w-3xl items-center gap-3">
      {art && <IconTile name={art} className="h-11 w-11 sm:h-12 sm:w-12" />}
      <div className="min-w-0">
        <h2 className={T.h2}>{title}</h2>
        {subtitle && <p className={`mt-0.5 max-w-2xl ${T.body} ${MUTED}`}>{subtitle}</p>}
      </div>
    </div>
    {children}
  </div>
));

const ProductGridSkeleton = memo(({ count = 10, label }) => (
  <div className={GRID} role="status" aria-busy="true" aria-label={label}>
    {Array.from({ length: count }).map((_, i) => <ProductCardSkeleton key={i} />)}
  </div>
));

const ReviewSkeleton = memo(() => (
  <div aria-hidden="true" className={`space-y-2.5 p-3 ${CARD}`}>
    <div className="flex items-center gap-2.5">
      <Sk className="h-8 w-8 !rounded-full" />
      <div className="flex-1 space-y-1.5"><Sk className="h-3 w-1/2" /><Sk className="h-2.5 w-1/3" /></div>
    </div>
    <Sk className="h-3 w-full" />
    <Sk className="h-3 w-4/5" />
  </div>
));

const Frame = ({ darkMode, dir, language, children }) => (
  <div dir={dir} lang={language} className={`sh ${darkMode ? "sh-dark" : ""} min-h-screen [overflow-x:clip]`}>
    {children}
  </div>
);

const PageSkeleton = memo(({ darkMode, dir, language, label }) => (
  <Frame darkMode={darkMode} dir={dir} language={language}>
    <div role="status" aria-busy="true" aria-label={label}>
      <div className={`${NAV_GAP} sh-pat-hero h-44 sm:h-60`} />
      <div className={`${WRAP} relative z-10 -mt-16 sm:-mt-20`}>
        <div className={`space-y-5 p-4 sm:p-6 ${CARD}`}>
          <div className="flex items-start gap-4">
            <Sk className="-mt-12 h-24 w-24 flex-shrink-0 !rounded-2xl sm:-mt-16 sm:h-28 sm:w-28" />
            <div className="min-w-0 flex-1 space-y-3 pt-1"><Sk className="h-7 w-2/3" /><Sk className="h-3 w-1/3" /></div>
          </div>
          <Sk className="h-3 w-full" />
          <Sk className="h-3 w-4/5" />
          <div className="grid grid-cols-3 gap-4 pt-2"><Sk className="h-14" /><Sk className="h-14" /><Sk className="h-14" /></div>
        </div>
      </div>
      <div className={`${WRAP} space-y-6 py-8`}>
        <ProductGridSkeleton count={8} label={label} />
      </div>
    </div>
  </Frame>
));

const ShopLogo = memo(({ raw, name, children }) => {
  const [src, onError, onLogoLoad] = useLogoSource(raw);
  const [loaded, setLoaded] = useState(() => loadedLogos.has(src));
  const imgRef = useRef(null);

  useEffect(() => {
    setLoaded(loadedLogos.has(src));
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      markLogoLoaded(src);
      setLoaded(true);
    }
  }, [src]);

  const onLoad = useCallback((e) => {
    setLoaded(true);
    onLogoLoad(e);
  }, [onLogoLoad]);

  if (!src) return children;
  return (
    <>
      {!loaded && <div aria-hidden="true" className="sh-sk absolute inset-0 !rounded-none" />}
      <img
        key={src} ref={imgRef} src={src} alt={name || ""} width={200} height={200}
        decoding="async" fetchPriority="high" referrerPolicy="no-referrer" onLoad={onLoad} onError={onError}
        className={`absolute inset-0 h-full w-full bg-white object-contain p-2 transition-opacity duration-500 motion-reduce:transition-none ${loaded ? "opacity-100" : "opacity-0"}`}
      />
    </>
  );
});

const ContactTile = memo(({ art, label, href, children }) => {
  const cls = `flex w-full min-w-0 items-center gap-3 px-3 py-2.5 text-start ${PANEL}`;
  const body = (
    <>
      <IconTile name={art} className="h-10 w-10" />
      <span className="min-w-0 flex-1">
        <span className={`block ${T.micro} ${MUTED}`}>{label}</span>
        <span className={`block ${T.strong}`}>{children}</span>
      </span>
    </>
  );
  return href
    ? <a href={href} className={`${cls} ${PRESS} ${HOVER_OK}:hover:border-[color:var(--bd)] ${FOCUS}`}>{body}</a>
    : <div className={cls}>{body}</div>;
});

const ShopHeader = memo(({ shop, logo, title, stats, avgRating, reviewCount, onViewProducts, onChat, t }) => {
  const cardRef = useRef(null);
  const address = clean(shop?.shopAddress?.fullAddress || [shop?.shopAddress?.street, shop?.shopAddress?.city].filter(Boolean).join(", "), 200);
  const phone = shop?.phone ? clean(String(shop.phone), 30) : "";
  const type = clean(shop?.shopType, 60);
  const hasReviews = reviewCount > 0 && avgRating !== "–";

  useLayoutEffect(() => {
    if (prefersReducedMotion() || !cardRef.current) return undefined;
    const ctx = gsap.context(() => {
      gsap.from("[data-h]", { autoAlpha: 0, y: 16, duration: 0.5, stagger: 0.07, ease: DS.ease, clearProps: CLEAR_PROPS });
    }, cardRef);
    return () => ctx.revert();
  }, []);

  return (
    <header className="relative">
      <div className={`${NAV_GAP} sh-pat-hero relative h-44 overflow-hidden border-b border-solid border-[color:var(--ln)] sm:h-60`}>
        <DeferredBackdrop rows={4} />
        <div className={`${WRAP} relative z-10 pt-5 sm:pt-6`}>
          <nav aria-label={t("crumbBreadcrumb")} className={`flex flex-wrap items-center gap-1.5 ${T.caption}`}>
            <Link to="/" className={`rounded-md underline decoration-2 underline-offset-4 hover:no-underline ${FOCUS}`}>{t("crumbHome")}</Link>
            <FiChevronRight aria-hidden="true" className="h-3 w-3 flex-shrink-0 rtl:rotate-180" />
            <span className="max-w-[14rem] truncate opacity-80" aria-current="page">{title}</span>
          </nav>
        </div>
      </div>

      <div className={`${WRAP} relative z-10 -mt-16 sm:-mt-20`}>
        <div ref={cardRef} className={`p-4 sm:p-6 ${CARD}`}>
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div data-h="" className="flex min-w-0 flex-1 items-start gap-4">
              <span className="relative -mt-12 flex h-24 w-24 flex-shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-solid border-[color:var(--ln)] bg-white sm:-mt-16 sm:h-32 sm:w-32">
                <ShopLogo raw={logo} name={shop?.name}>
                  <Illo name="store" className="h-16 w-16 sm:h-24 sm:w-24" />
                </ShopLogo>
              </span>
              <div className="min-w-0 flex-1">
                <h1 className={`flex min-w-0 items-center gap-2 break-words ${T.h1}`}>
                  <span className="min-w-0 break-words">{title}</span>
                  {shop?.verified && (
                    <span className="inline-flex flex-shrink-0" title={t("verified")}>
                      <RiVerifiedBadgeLine aria-hidden="true" className={`h-6 w-6 sm:h-7 sm:w-7 ${ACC}`} />
                      <span className="sr-only">{t("verified")}</span>
                    </span>
                  )}
                </h1>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {hasReviews && (
                    <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 ${T.caption} ${CHIP}`}>
                      <RiStarFill aria-hidden="true" className="h-3.5 w-3.5 text-[#b45309]" />
                      <span dir="ltr" className="tabular-nums">{avgRating}</span>
                      <span dir="ltr" className="font-medium tabular-nums opacity-70">({COMPACT_FORMAT.format(reviewCount)})</span>
                    </span>
                  )}
                  {type && <span className={`inline-flex items-center rounded-full px-3 py-1 ${T.caption} ${CHIP_SOFT}`}>{type}</span>}
                  <span className={`inline-flex items-center rounded-full px-3 py-1 ${T.caption} ${CHIP_SOFT}`}>{t("shopBadge")}</span>
                </div>
                <p className={`mt-3 max-w-2xl ${T.body} ${MUTED}`}>{clean(shop?.description, 600) || t("shopDescription")}</p>
              </div>
            </div>

            <div data-h="" className="grid w-full items-start gap-3 sm:grid-cols-2 lg:w-[24rem] lg:grid-cols-1">
              <ContactTile art="pin" label={t("addressLabel")}>
                {address ? <span className="line-clamp-2 break-words">{address}</span> : <span className={MUTED}>{t("noAddress")}</span>}
              </ContactTile>
              {phone && (
                <ContactTile art="phone" label={t("phoneLabel")} href={telHref(phone)}>
                  <span dir="ltr" className="block truncate text-start">{phone}</span>
                </ContactTile>
              )}
            </div>
          </div>

          <div data-h="" className="mt-5 flex flex-wrap items-center gap-3">
            <button type="button" onClick={onViewProducts} className={BTN_PRIMARY}>
              <FiShoppingCart aria-hidden="true" className="h-4 w-4" />{t("viewProducts")}
            </button>
            <button type="button" onClick={onChat} onMouseEnter={prefetchChatModal} onFocus={prefetchChatModal} className={BTN_SECONDARY}>
              <FiMessageCircle aria-hidden="true" className="h-4 w-4" />{t("chatWithShop")}
            </button>
          </div>

          <dl data-h="" className="mt-5 grid grid-cols-6 gap-2 border-t border-solid border-[color:var(--ln)] pt-4 sm:gap-3 lg:grid-cols-5">
            {stats.map((s, i) => (
              <div key={s.label} className={`flex min-w-0 flex-col items-center gap-1 px-1 py-3 text-center ${i < 3 ? "col-span-2" : "col-span-3"} lg:col-span-1 ${PANEL}`}>
                <IconTile name={s.art} className="h-8 w-8" />
                <div className="flex min-w-0 max-w-full flex-col-reverse leading-tight">
                  <dt className={`truncate px-1 ${T.micro} ${MUTED}`}>{s.label}</dt>
                  <dd dir="ltr" className="text-lg font-bold tabular-nums sm:text-2xl">{s.value}</dd>
                </div>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </header>
  );
});

const HRail = memo(({ title, subtitle, count, onViewAll, viewAllLabel, itemCount, isRTL, t, art, contained = false, children }) => {
  const { ref, edge, scroll } = useHScroll(itemCount, isRTL);
  const BackIcon = isRTL ? FiChevronRight : FiChevronLeft;
  const ForwardIcon = isRTL ? FiChevronLeft : FiChevronRight;
  return (
    <div>
      <div className="mb-3 flex items-end justify-between gap-3 sm:mb-4">
        <div className="flex min-w-0 items-center gap-3">
          {art && <IconTile name={art} className="h-11 w-11 flex-none sm:h-12 sm:w-12" />}
          <div className="min-w-0">
            <h3 className={`truncate ${T.h2}`}>
              {title}
              {count != null && <span dir="ltr" className={`ms-2 ${T.caption} tabular-nums ${MUTED}`}>({count})</span>}
            </h3>
            {subtitle && <p className={`mt-0.5 line-clamp-1 ${T.caption} font-medium ${MUTED}`}>{subtitle}</p>}
          </div>
        </div>
        <div className="flex flex-shrink-0 items-center gap-2">
          {onViewAll && (
            <button type="button" onClick={onViewAll} className={`${BTN_SECONDARY} ${BTN_SM}`}>
              {viewAllLabel}<FiChevronRight aria-hidden="true" className="h-4 w-4 rtl:rotate-180" />
            </button>
          )}
          <button type="button" onClick={() => scroll("back")} disabled={!edge.l} aria-label={t("scrollBack")} className={`${ICON_RND} hidden sm:inline-flex`}><BackIcon aria-hidden="true" className="h-4 w-4" /></button>
          <button type="button" onClick={() => scroll("forward")} disabled={!edge.r} aria-label={t("scrollForward")} className={`${ICON_RND} hidden sm:inline-flex`}><ForwardIcon aria-hidden="true" className="h-4 w-4" /></button>
        </div>
      </div>
      <div
        ref={ref}
        data-lenis-prevent-wheel=""
        className={`sh-nosb flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain scroll-smooth pb-3 pt-1 motion-reduce:scroll-auto sm:gap-4 ${contained ? "-mx-1 px-1" : "-mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8"}`}
      >
        {children}
      </div>
    </div>
  );
});

const StarRating = memo(({ value, onChange, size = "h-8 w-8 sm:h-9 sm:w-9", t }) => (
  <div className="flex gap-1 sm:gap-2" role="radiogroup" aria-label={t("rating")}>
    {STARS.map((star) => (
      <button key={star} type="button" role="radio" aria-checked={value === star} onClick={() => onChange(star)}
        aria-label={t("rateStars").replace("{star}", star)}
        className={`rounded-md transition-transform duration-200 ease-[cubic-bezier(.22,1,.36,1)] active:scale-95 motion-reduce:transition-none ${HOVER_OK}:hover:scale-110 ${FOCUS}`}>
        <RiStarFill className={`${size} transition-colors duration-200 ${value >= star ? "text-amber-500" : "text-[color:var(--mu)] opacity-35"}`} />
      </button>
    ))}
  </div>
));

const ReviewForm = memo(({ t, hasReview, onSubmit }) => {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [sending, setSending] = useState(false);
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);

  const send = async () => {
    if (sending) return;
    setSending(true);
    const ok = await onSubmit({ rating, comment });
    if (!mounted.current) return;
    setSending(false);
    if (ok) { setRating(0); setComment(""); }
  };

  return (
    <div className={`p-4 sm:p-6 ${CARD}`}>
      <h3 className={`mb-4 flex items-center gap-3 ${T.h2}`}>
        <IconTile name="chat" className="h-10 w-10" />{t("shareYourExperience")}
      </h3>
      {hasReview && <p role="status" className={`mb-3 rounded-xl px-3 py-2 ${T.caption} ${CHIP_SOFT}`}>{t("alreadyReviewedNote")}</p>}
      <StarRating value={rating} onChange={setRating} t={t} />
      <textarea value={comment} onChange={(e) => setComment(e.target.value)}
        placeholder={t("reviewPlaceholder")} maxLength={1000} rows={3} aria-label={t("shareYourExperience")}
        className={`mt-4 w-full resize-none p-3 ${T.body} outline-none placeholder:opacity-60 sm:p-4 ${FIELD} ${FOCUS}`} />
      <div className="mt-2 flex items-center justify-between gap-3">
        <span className={`${T.micro} ${MUTED}`} dir="ltr">{comment.length}/1000</span>
      </div>
      <div className="mt-3">
        <button type="button" onClick={send} disabled={!comment.trim() || rating === 0 || hasReview || sending} aria-busy={sending} className={`${BTN_PRIMARY} w-full`}>{t("submitReview")}</button>
      </div>
    </div>
  );
});

const EditReviewModal = memo(({ review, t, onClose, onSave }) => {
  const [rating, setRating] = useState(review.rating);
  const [comment, setComment] = useState(review.comment || "");
  useOverlay(true, onClose);
  return (
    <div className="fixed inset-0 z-[1100] flex items-end justify-center p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={t("editReview")}>
      <m.div {...BACKDROP_MOTION} className="absolute inset-0 bg-[color:var(--scrim)]" onClick={onClose} />
      <m.div {...PANEL_MOTION} style={GPU} className={`relative w-full max-w-lg transform-gpu p-5 sm:p-8 ${MODAL}`}>
        <h3 className={`mb-5 ${T.h2}`}>{t("editReview")}</h3>
        <StarRating value={rating} onChange={setRating} t={t} />
        <textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} rows={4} aria-label={t("editReview")}
          className={`mt-4 w-full resize-none p-3 ${T.body} outline-none sm:p-4 ${FIELD} ${FOCUS}`} />
        <div className="mt-5 flex justify-end gap-3">
          <button type="button" onClick={onClose} className={BTN_SECONDARY}>{t("cancel")}</button>
          <button type="button" onClick={() => onSave({ ...review, rating, comment })} className={BTN_PRIMARY}>{t("update")}</button>
        </div>
      </m.div>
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
    if (!panel || !backdrop || prefersReducedMotion()) return undefined;
    gsap.set(panel, { yPercent: 100 });
    gsap.set(backdrop, { opacity: 0 });
    const tl = gsap.timeline();
    tl.to(backdrop, { opacity: 1, duration: 0.3, ease: "power1.out" }, 0)
      .to(panel, { yPercent: 0, duration: SHEET_IN, ease: "power4.out", clearProps: "transform" }, 0);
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
    if (!panel || !backdrop || prefersReducedMotion()) { onClose(); return; }
    gsap.killTweensOf([panel, backdrop]);
    gsap.to(backdrop, { opacity: 0, duration: SHEET_OUT, ease: "power1.in" });
    gsap.to(panel, { yPercent: 100, duration: SHEET_OUT, ease: "power3.in", onComplete: onClose });
  }, [onClose]);

  useOverlay(true, close);

  const onPointerDown = useCallback((e) => {
    if (closingRef.current || (e.pointerType === "mouse" && e.button !== 0)) return;
    if (e.target instanceof Element && e.target.closest("button")) return;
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
    gsap.to(panel, { y: 0, duration: 0.3, ease: "power3.out", clearProps: "transform" });
    gsap.to(backdrop, { opacity: 1, duration: 0.3, ease: "power1.out" });
  }, [close]);

  const onKeyDown = useCallback((e) => {
    if (e.key !== "Tab") return;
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
      <div ref={backdropRef} className="sh-layer absolute inset-0 bg-[color:var(--scrim)]" onClick={close} aria-hidden="true" />
      <div
        ref={panelRef} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} onKeyDown={onKeyDown}
        className="sh-sheet relative flex max-h-[88vh] w-full flex-col overflow-hidden rounded-t-3xl border border-b-0 border-solid border-[color:var(--ln)] bg-[color:var(--sf)] text-[color:var(--tx)] outline-none sm:max-w-lg"
      >
        <div
          onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd}
          className="sh-sheet-head flex-shrink-0 cursor-grab border-b border-solid border-[color:var(--ln)] bg-[color:var(--sf2)] active:cursor-grabbing"
        >
          <div className="flex justify-center pt-2.5">
            <span aria-hidden="true" className="h-1.5 w-12 rounded-full bg-[color:var(--bd)]" />
          </div>
          <div className="flex items-center gap-3 px-4 pb-3 pt-2">
            {icon}
            <h2 id={titleId} className={`min-w-0 flex-1 truncate ${T.title}`}>{title}</h2>
            <button type="button" onClick={close} aria-label={closeLabel} className={ICON_RND}>
              <FiX aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div data-lenis-prevent="" className="sh-sb min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
          {children}
        </div>

        <footer className={`grid flex-shrink-0 gap-3 border-t border-solid border-[color:var(--ln)] bg-[color:var(--sf)] p-3 ${hasFilters ? "grid-cols-[auto_1fr]" : "grid-cols-1"}`}>
          {hasFilters && (
            <button type="button" onClick={onClear} className={BTN_SECONDARY}>{clearLabel}</button>
          )}
          <button type="button" onClick={close} className={BTN_PRIMARY}>{applyLabel}</button>
        </footer>
      </div>
    </div>
  );
});

const ProductRail = memo(({ items, saved, onSave, onAddToCart, t, isRTL }) => items.map((p, i) => (
  <div key={p.id} className="sh-rise w-[170px] flex-shrink-0 snap-start pb-2 sm:w-[210px]" style={STAGGER[i % 12]}>
    <ProductCard product={p} t={t} isRTL={isRTL} isSaved={saved.has(p.id)} onSave={onSave} onAddToCart={onAddToCart} />
  </div>
)));

const CategorySlider = memo(({ category, items, saved, onSave, onAddToCart, t, isRTL }) => {
  const navigate = useNavigate();
  const goToCategory = useCallback(() => navigate(`/products/category/${encodeURIComponent(category.id)}`), [navigate, category.id]);
  if (!items.length) return null;
  return (
    <Reveal className="sh-lazy">
      <HRail
        contained title={category.name} count={items.length} onViewAll={goToCategory} viewAllLabel={t("viewAll")}
        itemCount={items.length} isRTL={isRTL} t={t}
      >
        <ProductRail items={items} saved={saved} onSave={onSave} onAddToCart={onAddToCart} t={t} isRTL={isRTL} />
      </HRail>
    </Reveal>
  );
});

const ChatCTABanner = memo(({ onOpenChat, t }) => (
  <Reveal as="section" aria-label={t("chatBannerTitle")} className="sh-lazy py-8 sm:py-12">
    <div className={WRAP}>
      <div onMouseEnter={prefetchChatModal} className="sh-pat-hero relative flex flex-col items-center gap-5 overflow-hidden rounded-2xl border border-solid border-[color:var(--ln)] p-6 text-center sm:flex-row sm:gap-8 sm:p-10 sm:text-start">
        <DeferredBackdrop rows={4} />
        <span aria-hidden="true" className="relative z-10 flex h-20 w-20 flex-shrink-0 items-center justify-center sm:h-24 sm:w-24">
          <svg viewBox="0 0 96 96" className="sh-float h-full w-full" fill="none" stroke="var(--hero-tx)" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round">
            <path d="M14 22a8 8 0 0 1 8-8h52a8 8 0 0 1 8 8v36a8 8 0 0 1-8 8H44l-18 16V66h-4a8 8 0 0 1-8-8Z" fill="#ffffff" />
            <circle cx="34" cy="40" r="4" fill="#39ff88" />
            <circle cx="48" cy="40" r="4" fill="#fbbf24" />
            <circle cx="62" cy="40" r="4" fill="#39ff88" />
          </svg>
        </span>
        <div className="relative z-10 min-w-0 flex-1">
          <h3 className="text-xl font-extrabold leading-snug sm:text-3xl">{t("chatBannerTitle")}</h3>
          <p className="mt-3 text-sm font-medium opacity-85 sm:text-base">{t("chatBannerDescription")}</p>
        </div>
        <button type="button" onClick={onOpenChat} className={`${BTN_PRIMARY} relative z-10 w-full flex-shrink-0 sm:w-auto`}>
          <FiMessageCircle aria-hidden="true" className="h-4 w-4" />{t("startChat")}
        </button>
      </div>
    </div>
  </Reveal>
));

const EmptyState = memo(({ variant, title, text, children, compact = false }) => (
  <div className={`sh-in flex flex-col items-center gap-3 px-4 text-center ${CARD} ${compact ? "py-8 sm:py-10" : "py-12 sm:py-16"}`}>
    <StateArt variant={variant} />
    <h3 className={T.h2}>{title}</h3>
    {text && <p className={`max-w-md ${T.body} ${MUTED}`}>{text}</p>}
    {children}
  </div>
));

const ReviewCard = memo(({ review: r, mine, dateLocale, shopName, t, onEdit, onDelete }) => {
  const when = Date.parse(r.createdAt);
  const name = clean(r.userName, 60);
  const comment = clean(r.comment, 1000);
  const reply = r.reply ? clean(r.reply, 1000) : "";
  const replyWhen = Date.parse(r.repliedAt);
  return (
    <article className={`flex h-full min-w-0 flex-col gap-2 p-3 ${CARD}`}>
      <div className="flex items-center gap-2.5">
        <div aria-hidden="true" className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-sm font-bold ${CHIP}`}>
          {name?.[0]?.toUpperCase() || "?"}
        </div>
        <div className="min-w-0 flex-1 leading-tight">
          <p className={`truncate ${T.strong}`}>{name || t("anonymous")}</p>
          {Number.isFinite(when) && (
            <p className={`${T.micro} ${MUTED}`} dir="ltr">
              {new Date(when).toLocaleDateString(dateLocale, { day: "numeric", month: "short", year: "numeric" })}
            </p>
          )}
        </div>
        <div className="flex flex-shrink-0" role="img" aria-label={`${r.rating} / 5`}>
          {STARS.map((n) => <RiStarFill key={n} className={`h-3.5 w-3.5 ${n <= r.rating ? "text-amber-500" : "text-[color:var(--mu)] opacity-35"}`} />)}
        </div>
      </div>
      <p className="line-clamp-4 flex-1 break-words text-[13px] font-medium leading-5" title={comment}>{comment}</p>
      {reply && (
        <div role="note" aria-label={t("shopReply")} className={`flex min-w-0 flex-col gap-1 p-2 ${PANEL}`}>
          <div className={`flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 ${T.micro} !font-bold`}>
            <FiCornerDownRight aria-hidden="true" className="h-3.5 w-3.5 flex-shrink-0 text-[color:var(--pos)] rtl:-scale-x-100" />
            <span>{t("shopReply")}</span>
            {shopName && <span className={`min-w-0 max-w-full truncate ${MUTED}`}>{shopName}</span>}
            {Number.isFinite(replyWhen) && (
              <span className={MUTED} dir="ltr">
                {new Date(replyWhen).toLocaleDateString(dateLocale, { day: "numeric", month: "short", year: "numeric" })}
              </span>
            )}
          </div>
          <p className="line-clamp-3 break-words text-xs font-medium leading-[1.125rem]" title={reply}>{reply}</p>
        </div>
      )}
      {mine && (
        <div className="mt-auto flex flex-shrink-0 justify-end gap-1.5">
          <button type="button" onClick={() => onEdit(r)} aria-label={t("editReview")} title={t("editReview")} className={ICON_SM}><FiEdit3 aria-hidden="true" className="h-3.5 w-3.5" /></button>
          <button type="button" onClick={() => onDelete(r.id)} aria-label={t("deleteReview")} title={t("deleteReview")} className={`${ICON_SM} !text-red-500 ${HOVER_OK}:hover:!border-red-500 ${HOVER_OK}:hover:!bg-red-500 ${HOVER_OK}:hover:!text-white`}><FiTrash2 aria-hidden="true" className="h-3.5 w-3.5" /></button>
        </div>
      )}
    </article>
  );
});

const ShopContent = ({ darkMode, addToCart }) => {
  const language = useAppLanguage();
  const t = useCallback((key, fallback) => getShopTranslation(language, key, fallback), [language]);
  const { shopId: routeShopId } = useParams();
  const shopId = useMemo(() => (SHOP_ID_PATTERN.test(routeShopId || "") ? routeShopId : ""), [routeShopId]);

  const accessToken = useAuthStore((s) => s.accessToken);
  const storeUserId = useAuthStore((s) => s.userId);
  const tokenClaims = useMemo(() => parseAccessToken(accessToken, { checkExpiry: false }), [accessToken]);
  const knownUserId = storeUserId ?? tokenClaims?.id ?? null;
  const { data: profileIdentity } = useQuery({
    queryKey: ["me", accessToken],
    queryFn: async ({ signal }) => {
      try { return (await api.get("/api/users/profile", { signal })).data; } catch { return null; }
    },
    enabled: !!accessToken && knownUserId == null,
    staleTime: Infinity,
  });
  const userId = knownUserId ?? (profileIdentity?.id != null ? profileIdentity.id : null);
  const isAuthenticated = !!accessToken;
  const navigate = useNavigate();
  const isDesktop = useIsDesktop();
  useScrollTopOnEnter(shopId);
  useLenis();

  const dir = languageDirection(language);
  const isRTL = dir === "rtl";
  const dateLocale = LOCALE_MAP[language] || "en-GB";

  const [saved, toggleSaved] = useSavedProducts();
  const [search, setSearch] = useState("");
  const [conditions, setConditions] = useState([]);
  const [brands, setBrands] = useState([]);
  const [minRating, setMinRating] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [priceRange, setPriceRangeState] = useState(null);
  const [onSaleOnly, setOnSaleOnly] = useState(false);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [sortBy, setSortBy] = useState("relevance");
  const [productPage, setProductPage] = useState(1);
  const [reviewPage, setReviewPage] = useState(1);
  const [editingReview, setEditingReview] = useState(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [openChat, setOpenChat] = useState(false);
  const queryClientLocal = useQueryClient();
  const reviewBusyRef = useRef(false);
  const gridRef = useRef(null);

  const showTop = useBackToTop();
  const closeSidebar = useCallback(() => setIsSidebarOpen(false), []);
  const openSidebar = useCallback(() => setIsSidebarOpen(true), []);
  const drawerActive = isSidebarOpen && !isDesktop;
  useEffect(() => { if (isDesktop) setIsSidebarOpen(false); }, [isDesktop]);
  useEffect(() => {
    if (!useAuthStore.getState().accessToken) recoverGoogleSession();
  }, []);

  const filters = useMemo(
    () => ({ search, conditions, brands, minRating, selectedCategory, priceRange, onSaleOnly, inStockOnly, savedOnly, sortBy }),
    [search, conditions, brands, minRating, selectedCategory, priceRange, onSaleOnly, inStockOnly, savedOnly, sortBy]
  );
  const deferred = useDeferredValue(filters);
  const isStale = deferred !== filters;
  const {
    search: dSearch, conditions: dConds, brands: dBrands, minRating: dRating, selectedCategory: dCat, priceRange: dPrice,
    onSaleOnly: dSale, inStockOnly: dStock, savedOnly: dSaved, sortBy: dSort,
  } = deferred;

  useEffect(() => {
    const run = () => prefetchChatModal();
    const id = "requestIdleCallback" in window ? window.requestIdleCallback(run) : setTimeout(run, 1500);
    return () => { if ("cancelIdleCallback" in window) window.cancelIdleCallback(id); else clearTimeout(id); };
  }, []);

  const closeChat = useCallback(() => setOpenChat(false), []);
  const closeEdit = useCallback(() => setEditingReview(null), []);

  const askLogin = useCallback(async () => {
    const Swal = await loadSwal();
    Swal.fire({ title: t("loginRequiredTitle"), text: t("loginRequiredText"), icon: "warning", confirmButtonText: t("loginButton") })
      .then((r) => { if (r.isConfirmed) navigate("/login"); });
  }, [navigate, t]);

  const handleOpenChat = useCallback(() => {
    if (!useAuthStore.getState().accessToken) { askLogin(); return; }
    setOpenChat(true);
  }, [askLogin]);

  const { data: shopData, isLoading: shopLoading } = useQuery({
    queryKey: ["shop", shopId],
    queryFn: async ({ signal }) => {
      try {
        const { data } = await api.get(`/api/shops/${encodeURIComponent(shopId)}`, { signal });
        if (data && typeof data === "object" && !Array.isArray(data)) return data;
      } catch {
        if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
      }
      try {
        const { data } = await api.get("/api/users/shops/all", { signal });
        const list = Array.isArray(data?.content) ? data.content : Array.isArray(data) ? data : [];
        return list.find((x) => x && x.id != null && String(x.id) === String(shopId)) || null;
      } catch {
        if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
        return null;
      }
    },
    enabled: !!shopId,
    staleTime: 5 * 60 * 1000,
  });

  const { data: categories = EMPTY_LIST } = useQuery({
    queryKey: ["categories"],
    queryFn: async ({ signal }) => {
      try {
        const { data } = await api.get("/api/categories", { signal });
        return (data.content || data || []).filter((c) => c && validId(c.id)).map((c) => ({ id: c.id, name: clean(String(c.name || c.id), 60) }));
      } catch { return []; }
    },
    staleTime: 10 * 60 * 1000,
  });

  const { data: products = EMPTY_LIST, isLoading: productsLoading } = useQuery({
    queryKey: ["products", shopId],
    queryFn: async ({ signal }) => (await fetchShopProducts(shopId, signal)).map(normalizeProduct).filter(Boolean),
    enabled: !!shopId,
    staleTime: 5 * 60 * 1000,
  });

  const shop = useMemo(() => {
    if (shopData) return shopData;
    if (!shopId || productsLoading || products.length === 0) return null;
    const first = products.find((x) => x && (x.shopName || x.shop?.name)) || products[0];
    return { id: shopId, name: clean(first.shopName || first.shop?.name || "", 120), verified: false };
  }, [shopData, shopId, productsLoading, products]);

  const logo = useMemo(() => rawLogoOf(shop) || "", [shop]);
  const shopTitle = useMemo(() => clean(shop?.name, 120), [shop?.name]);
  const activity = useShopActivity(shop, isAuthenticated, userId ?? "anon");

  useEffect(() => {
    if (shopData && shopId) writeLogo(shopId, logo || null);
  }, [shopData, shopId, logo]);

  const { data: reviews = EMPTY_LIST, isLoading: reviewsLoading } = useQuery({
    queryKey: ["reviews", shopId],
    queryFn: async ({ signal }) => {
      try {
        const { data } = await api.get(`/api/reviews/${encodeURIComponent(shopId)}/reviews`, { signal });
        const list = data.content || data || [];
        return Array.isArray(list) ? list.map(normalizeReview).filter(Boolean) : [];
      } catch { return []; }
    },
    enabled: !!shopId,
    staleTime: 60 * 1000,
  });

  const myReview = useMemo(
    () => (userId != null ? reviews.find((r) => String(r.userId) === String(userId)) || null : null),
    [reviews, userId]
  );

  useEffect(() => {
    document.title = shop?.name ? `${clean(shop.name, 80)} | Tech-Restore` : t("loadingShop");
  }, [shop?.name, t]);

  const handleAddToCart = useCallback(async (product) => {
    if (!useAuthStore.getState().accessToken) {
      askLogin();
      return false;
    }
    try {
      await api.post("/api/cart/items", { productId: product.id, quantity: 1 });
      addToCart?.({ ...product, price: product.finalPrice, quantity: 1 });
      window.dispatchEvent(new Event("cart:updated"));
      toast({ icon: "success", title: t("addedToCartToast"), text: clean(product.name, 60), timer: TOAST_MS });
      return true;
    } catch (err) {
      toast({ icon: "error", title: t("errorTitle"), text: clean(err?.response?.data?.message, 160) || t("addToCartFailed"), timer: 3500 });
      return false;
    }
  }, [addToCart, askLogin, t]);

  const submitReview = useCallback(async ({ rating: rawRating, comment: rawComment }) => {
    if (!shop || reviewBusyRef.current) return false;
    if (!useAuthStore.getState().accessToken) {
      askLogin();
      return false;
    }
    if (myReview) {
      const Swal = await loadSwal();
      Swal.fire({ icon: "info", title: t("errorTitle"), text: t("alreadyReviewed") });
      return false;
    }
    const comment = clean(rawComment, 1001);
    const rating = Number(rawRating);
    if (!comment || !Number.isInteger(rating) || rating < 1 || rating > 5) {
      const Swal = await loadSwal();
      Swal.fire({ icon: "warning", title: t("incompleteTitle"), text: t("provideRatingComment") });
      return false;
    }
    if (comment.length > 1000) {
      const Swal = await loadSwal();
      Swal.fire({ icon: "warning", title: t("tooLongTitle"), text: t("commentTooLong") });
      return false;
    }
    reviewBusyRef.current = true;
    try {
      await api.post(`/api/reviews/${encodeURIComponent(shopId)}`, { rating: clamp(rating, 1, 5), comment });
      queryClientLocal.invalidateQueries({ queryKey: ["reviews", shopId] });
      toast({ icon: "success", title: t("reviewAddedToast"), timer: TOAST_MS });
      return true;
    } catch (err) {
      const Swal = await loadSwal();
      const duplicate = isDuplicateReview(err);
      Swal.fire({ icon: duplicate ? "info" : "error", title: t("errorTitle"), text: reviewError(err, t("submitReviewFailed"), "create", t) });
      if (duplicate) queryClientLocal.invalidateQueries({ queryKey: ["reviews", shopId] });
      return false;
    } finally {
      reviewBusyRef.current = false;
    }
  }, [shop, myReview, shopId, queryClientLocal, askLogin, t]);

  const updateReview = useCallback(async (draft) => {
    const comment = clean(draft?.comment, 1001);
    if (!comment || !draft?.rating) return;
    if (reviewBusyRef.current) return;
    if (userId == null || String(draft.userId) !== String(userId)) {
      const Swal = await loadSwal();
      Swal.fire({ icon: "error", title: t("errorTitle"), text: t("onlyOwnReviews") });
      setEditingReview(null);
      return;
    }
    if (comment.length > 1000) {
      const Swal = await loadSwal();
      Swal.fire({ icon: "warning", title: t("tooLongTitle"), text: t("commentTooLong") });
      return;
    }
    reviewBusyRef.current = true;
    try {
      await api.put(`/api/reviews/${encodeURIComponent(draft.id)}`, { rating: clamp(Number(draft.rating), 1, 5), comment });
      setEditingReview(null);
      queryClientLocal.invalidateQueries({ queryKey: ["reviews", shopId] });
      toast({ icon: "success", title: t("reviewUpdatedToast"), timer: TOAST_MS });
    } catch (err) {
      const Swal = await loadSwal();
      Swal.fire(t("errorTitle"), reviewError(err, t("updateReviewFailed"), "update", t), "error");
    } finally {
      reviewBusyRef.current = false;
    }
  }, [userId, queryClientLocal, shopId, t]);

  const deleteReview = useCallback(async (reviewId) => {
    if (reviewBusyRef.current) return;
    const Swal = await loadSwal();
    const target = reviews.find((r) => r.id === reviewId);
    if (!target || userId == null || String(target.userId) !== String(userId)) {
      Swal.fire(t("errorTitle"), t("onlyOwnReviews"), "error");
      return;
    }
    const result = await Swal.fire({ title: t("deleteReviewTitle"), text: t("deleteReviewText"), icon: "warning", showCancelButton: true, cancelButtonText: t("cancel"), confirmButtonColor: "#ef4444", confirmButtonText: t("deleteConfirmButton") });
    if (!result.isConfirmed) return;
    reviewBusyRef.current = true;
    try {
      await api.delete(`/api/reviews/cancel/${encodeURIComponent(reviewId)}`);
      queryClientLocal.invalidateQueries({ queryKey: ["reviews", shopId] });
      toast({ icon: "success", title: t("reviewRemovedToast"), timer: TOAST_MS });
    } catch (err) {
      Swal.fire(t("errorTitle"), reviewError(err, t("deleteReviewFailed"), "delete", t), "error");
    } finally {
      reviewBusyRef.current = false;
    }
  }, [reviews, userId, queryClientLocal, shopId, t]);

  const toggleCondition = useCallback((c) => setConditions((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c])), []);

  const clearFilters = useCallback(() => {
    setSearch(""); setConditions([]); setBrands([]); setMinRating(null); setSelectedCategory("all"); setPriceRangeState(null);
    setOnSaleOnly(false); setInStockOnly(false); setSavedOnly(false); setSortBy("relevance"); setProductPage(1);
  }, []);
  useEffect(() => { clearFilters(); }, [shopId, clearFilters]);
  useEffect(() => { setReviewPage(1); }, [shopId]);

  const priceBounds = useMemo(() => {
    const top = products.reduce((mx, p) => Math.max(mx, p._final), 0);
    if (!top) return { max: 0, step: 1 };
    const step = priceStep(top) || 1;
    return { max: Math.max(step * 10, Math.ceil(top / step) * step), step };
  }, [products]);
  const priceValue = useMemo(() => {
    if (!priceRange) return [0, priceBounds.max];
    const hi = clamp(Number(priceRange[1]) || 0, 0, priceBounds.max);
    const lo = Math.min(clamp(Number(priceRange[0]) || 0, 0, priceBounds.max), hi);
    return [lo, hi];
  }, [priceRange, priceBounds.max]);
  const setPriceRange = useCallback((r) => {
    if (!Array.isArray(r)) { setPriceRangeState(null); return; }
    const hi = clamp(Number(r[1]) || 0, 0, priceBounds.max);
    const lo = Math.min(clamp(Number(r[0]) || 0, 0, priceBounds.max), hi);
    setPriceRangeState(lo <= 0 && hi >= priceBounds.max ? null : [lo, hi]);
  }, [priceBounds.max]);

  const onFilterChange = useCallback((patch) => {
    if (!patch || typeof patch !== "object") return;
    if ("category" in patch) setSelectedCategory(typeof patch.category === "string" && patch.category ? patch.category.slice(0, 60) : "all");
    if ("price" in patch) setPriceRange(patch.price);
    if ("conditions" in patch) setConditions(Array.isArray(patch.conditions) ? patch.conditions.filter((c) => CONDITIONS.includes(c)) : []);
    if ("brands" in patch) setBrands(Array.isArray(patch.brands) ? patch.brands.filter((b) => typeof b === "string").slice(0, BRAND_MAX) : []);
    if ("rating" in patch) setMinRating(Number.isInteger(patch.rating) && patch.rating >= 1 && patch.rating <= 5 ? patch.rating : null);
    if ("inStock" in patch) setInStockOnly(!!patch.inStock);
    if ("hasDiscount" in patch) setOnSaleOnly(!!patch.hasDiscount);
  }, [setPriceRange]);

  const { categoryOptions, productsByCategory, brandOptions } = useMemo(() => {
    const cats = new Map();
    const brandMap = new Map();
    const byCat = new Map();
    for (const p of products) {
      if (p._cat) cats.set(p._cat, (cats.get(p._cat) || 0) + 1);
      if (p._brand) brandMap.set(p._brand, (brandMap.get(p._brand) || 0) + 1);
      const catId = p.categoryId ?? p.category?.id ?? p.category;
      if (catId != null) {
        const key = String(catId);
        if (!byCat.has(key)) byCat.set(key, []);
        byCat.get(key).push(p);
      }
    }
    return {
      categoryOptions: [...cats.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
      brandOptions: [...brandMap.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, BRAND_MAX)
        .map(([name, count]) => ({ value: name, label: name, count })),
      productsByCategory: byCat,
    };
  }, [products]);

  const categorySections = useMemo(() => categories
    .map((cat) => ({ category: cat, items: (productsByCategory.get(String(cat.id)) || []).slice(0, 10) }))
    .filter((s) => s.items.length > 0)
    .slice(0, 6), [categories, productsByCategory]);

  const dealProducts = useMemo(
    () => products.filter((p) => p.saving > 0).sort((a, b) => b.discount - a.discount).slice(0, DEALS_SHOWN),
    [products]
  );

  const baseFiltered = useMemo(() => {
    const term = fold(dSearch).trim();
    return products.filter((p) => {
      if (dCat !== "all" && p._cat !== dCat) return false;
      if (dSale && !(p.saving > 0)) return false;
      if (dStock && p.stock != null && p.stock <= 0) return false;
      if (dSaved && !saved.has(p.id)) return false;
      if (dRating && p.rating < dRating) return false;
      if (dBrands.length && !dBrands.includes(p._brand)) return false;
      if (term && !p._text.includes(term)) return false;
      return true;
    });
  }, [products, saved, dSearch, dCat, dSale, dStock, dSaved, dRating, dBrands]);

  const panelVisible = isDesktop || isSidebarOpen;

  const conditionCounts = useMemo(() => {
    const c = {};
    if (!panelVisible) return c;
    for (const p of baseFiltered) if (p.condition) c[p.condition] = (c[p.condition] || 0) + 1;
    return c;
  }, [baseFiltered, panelVisible]);

  const filteredProducts = useMemo(() => {
    const lo = dPrice ? dPrice[0] : 0;
    const hi = dPrice ? dPrice[1] : Infinity;
    const result = baseFiltered.filter((p) => p._final >= lo && p._final <= hi && (!dConds.length || dConds.includes(p.condition)));
    if (dSort === "priceLowToHigh") result.sort((a, b) => a._final - b._final);
    else if (dSort === "priceHighToLow") result.sort((a, b) => b._final - a._final);
    else if (dSort === "nameAsc") result.sort((a, b) => (a.name || "").localeCompare(b.name || "", language));
    else if (dSort === "discount") result.sort((a, b) => b.discount - a.discount);
    else if (dSort === "newest") result.sort((a, b) => b._ts - a._ts);
    return result;
  }, [baseFiltered, dPrice, dConds, dSort, language]);

  const sortOptions = useMemo(() => [
    { value: "relevance", label: t("sortRelevance") },
    { value: "priceLowToHigh", label: t("sortPriceLow") },
    { value: "priceHighToLow", label: t("sortPriceHigh") },
    { value: "nameAsc", label: t("sortNameAsc") },
    { value: "discount", label: t("sortDiscount") },
    { value: "newest", label: t("sortNewest") },
  ], [t]);

  useEffect(() => { setProductPage(1); }, [deferred]);
  const productPages = Math.max(1, Math.ceil(filteredProducts.length / PER_PAGE));
  const safeProductPage = Math.min(productPage, productPages);
  const visibleProducts = useMemo(
    () => filteredProducts.slice((safeProductPage - 1) * PER_PAGE, safeProductPage * PER_PAGE),
    [filteredProducts, safeProductPage]
  );
  const pageKey = useMemo(() => `${safeProductPage}:${visibleProducts.map((p) => p.id).join(",")}`, [safeProductPage, visibleProducts]);
  const pageSrcs = useMemo(
    () => visibleProducts.slice(0, PRIORITY_IMAGES).map((p) => resolveImageSrc(p.imageUrl) || ""),
    [visibleProducts]
  );
  usePreconnect(pageSrcs);
  const rangeStart = filteredProducts.length ? (safeProductPage - 1) * PER_PAGE + 1 : 0;
  const rangeEnd = Math.min(safeProductPage * PER_PAGE, filteredProducts.length);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid || prefersReducedMotion()) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo("[data-card]", { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: DS.dur, ease: DS.ease, stagger: 0.035, clearProps: CLEAR_PROPS });
    }, grid);
    return () => ctx.revert();
  }, [pageKey]);

  const reviewPages = Math.max(1, Math.ceil(reviews.length / REVIEWS_PER_PAGE));
  const safeReviewPage = Math.min(reviewPage, reviewPages);
  const pagedReviews = useMemo(
    () => reviews.slice((safeReviewPage - 1) * REVIEWS_PER_PAGE, safeReviewPage * REVIEWS_PER_PAGE),
    [reviews, safeReviewPage]
  );

  const activeFiltersCount = (search ? 1 : 0) + conditions.length + brands.length + (minRating ? 1 : 0) + (selectedCategory !== "all" ? 1 : 0) + (priceRange ? 1 : 0) + (onSaleOnly ? 1 : 0) + (inStockOnly ? 1 : 0) + (savedOnly ? 1 : 0);
  const hasFilters = activeFiltersCount > 0;
  const browsing = !hasFilters && sortBy === "relevance";

  const scrollToProducts = useCallback(() => scrollToId("shop-products"), []);
  const scrollToTop = useCallback(() => scrollToTopSmooth(), []);
  const goToProductPage = useCallback((pg) => {
    setProductPage(pg);
    scrollToId("shop-products");
  }, []);
  const goToReviewPage = useCallback((pg) => {
    setReviewPage(pg);
    scrollToId("shop-reviews-list", -96);
  }, []);
  const showDeals = useCallback(() => {
    setOnSaleOnly(true);
    scrollToId("shop-products");
  }, []);
  const toggleSavedOnly = useCallback(() => setSavedOnly((v) => !v), []);

  const { avgRating, ratingCounts } = useMemo(() => {
    const c = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let sum = 0;
    for (const r of reviews) {
      sum += r.rating;
      if (c[r.rating] !== undefined) c[r.rating]++;
    }
    return { avgRating: reviews.length ? (sum / reviews.length).toFixed(1) : "–", ratingCounts: c };
  }, [reviews]);
  const reviewWord = useCallback((count) => (count === 1 ? t("reviewSingular") : t("reviewPlural")), [t]);

  const stats = useMemo(() => [
    { value: String(products.length), label: t("products"), art: "box" },
    { value: avgRating === "–" ? "–" : `${avgRating}★`, label: t("avgRating"), art: "star" },
    { value: String(reviews.length), label: reviewWord(reviews.length), art: "chat" },
    { value: activity.orders == null ? "–" : formatStat(activity.orders), label: t("statOrders"), art: "package" },
    { value: activity.repairs == null ? "–" : formatStat(activity.repairs), label: t("statRepairs"), art: "wrench" },
  ], [products.length, avgRating, reviews.length, reviewWord, activity.orders, activity.repairs, t]);

  const currency = t("currency");

  const filterLabels = useMemo(() => ({
    title: t("filters"),
    category: t("category"),
    allCategories: t("all"),
    price: `${t("priceRange")} (${currency})`,
    minPrice: t("minPriceAria"),
    maxPrice: t("maxPriceAria"),
    condition: t("condition"),
    availability: t("availability"),
    inStock: t("inStockOnly"),
    hasDiscount: t("onSaleOnly"),
    brand: t("brand"),
    rating: t("rating"),
    ratingSuffix: t("ratingSuffix"),
    searchBrands: t("searchBrands"),
    showMore: t("showMore"),
    showLess: t("showLess"),
    empty: t("noResultsShort"),
    clear: t("clear"),
  }), [t, currency]);

  const filterValues = useMemo(() => ({
    category: selectedCategory, price: priceRange, conditions, brands, rating: minRating, inStock: inStockOnly, hasDiscount: onSaleOnly,
  }), [selectedCategory, priceRange, conditions, brands, minRating, inStockOnly, onSaleOnly]);

  const filterFacets = useMemo(() => (panelVisible ? {
    categories: categoryOptions.map(({ name, count }) => ({ value: name, label: name, count })),
    conditions: CONDITIONS.map((c) => ({ value: c, label: conditionLabel(t, c), count: conditionCounts[c] || 0 })),
    brands: brandOptions,
  } : null), [panelVisible, categoryOptions, conditionCounts, brandOptions, t]);

  const kitBounds = useMemo(() => [0, priceBounds.max || 1], [priceBounds.max]);

  const kitProps = useMemo(() => (filterFacets ? {
    filters: filterValues, onChange: onFilterChange, facets: filterFacets, labels: filterLabels,
    priceBounds: kitBounds, priceStep: priceBounds.step, locale: dateLocale, hide: HIDE_FILTERS,
  } : null), [filterValues, onFilterChange, filterFacets, filterLabels, kitBounds, priceBounds.step, dateLocale]);

  useScrollProgress(!!shop && !shopLoading);

  const frameProps = { darkMode, dir, language };

  if (shopId && (shopLoading || (!shopData && productsLoading))) return <PageSkeleton {...frameProps} label={t("loading")} />;

  if (!shop) return (
    <Frame {...frameProps}>
      <div className="flex min-h-screen items-center justify-center px-4 pt-6">
        <EmptyState variant="store" title={t("shopNotFound")} />
      </div>
    </Frame>
  );

  const showSidebar = isDesktop && !!kitProps;

  const activeChips = hasFilters ? (
    <>
      {selectedCategory !== "all" && <Chip active onClick={() => setSelectedCategory("all")}>{selectedCategory}</Chip>}
      {conditions.map((c) => <Chip key={c} active onClick={() => toggleCondition(c)}>{conditionLabel(t, c)}</Chip>)}
      {brands.map((b) => <Chip key={b} active onClick={() => setBrands((p) => p.filter((x) => x !== b))}>{b}</Chip>)}
      {minRating && <Chip active onClick={() => setMinRating(null)}>{`${minRating}★ ${t("ratingSuffix")}`}</Chip>}
      {priceRange && <Chip active onClick={() => setPriceRangeState(null)}>{`${money(priceValue[0], currency)} – ${money(priceValue[1], currency)}`}</Chip>}
      {onSaleOnly && <Chip active onClick={() => setOnSaleOnly(false)}>{t("onSaleOnly")}</Chip>}
      {inStockOnly && <Chip active onClick={() => setInStockOnly(false)}>{t("inStockOnly")}</Chip>}
      {savedOnly && <Chip active onClick={() => setSavedOnly(false)}>{t("savedOnly")}</Chip>}
      {search && <Chip active onClick={() => setSearch("")}>{`“${search.slice(0, 20)}”`}</Chip>}
    </>
  ) : null;

  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">
        <Frame {...frameProps}>
          <Toaster darkMode={darkMode} />
          <div data-progress aria-hidden="true" className="sh-progress" />

          <main>
            <ShopHeader
              shop={shop} logo={logo} title={shopTitle || t("shopFallback")} stats={stats}
              avgRating={avgRating} reviewCount={reviews.length} onViewProducts={scrollToProducts} onChat={handleOpenChat} t={t}
            />

            {dealProducts.length > 0 && (
              <Reveal as="section" id="shop-deals" aria-label={t("shopDeals")} className={`sh-lazy ${WRAP} pt-8 sm:pt-10`}>
                <HRail
                  art="price" title={t("shopDeals")} subtitle={t("shopDealsSubtitle")} count={dealProducts.length}
                  onViewAll={showDeals} viewAllLabel={t("viewAll")} itemCount={dealProducts.length} isRTL={isRTL} t={t}
                >
                  <ProductRail items={dealProducts} saved={saved} onSave={toggleSaved} onAddToCart={handleAddToCart} t={t} isRTL={isRTL} />
                </HRail>
              </Reveal>
            )}

            {browsing && !productsLoading && categorySections.length > 0 && (
              <div className={`${WRAP} space-y-6 pt-8 sm:space-y-8 sm:pt-10`}>
                {categorySections.map(({ category, items }) => (
                  <CategorySlider key={category.id} category={category} items={items} saved={saved} onSave={toggleSaved} onAddToCart={handleAddToCart} t={t} isRTL={isRTL} />
                ))}
              </div>
            )}

            <section id="shop-products" aria-label={t("allProducts")} className="scroll-mt-6">
              <div className={`${WRAP} pb-10 pt-8`}>
                <div className={`grid gap-x-8 gap-y-4 ${showSidebar ? "lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start" : ""}`}>
                  {showSidebar && (
                    <div className="sticky top-6 self-start">
                      <div data-lenis-prevent="" className="fk-scroll max-h-[calc(100vh-3rem)] overflow-y-auto overscroll-contain rounded-3xl">
                        <ProductFilters {...kitProps} bodyClassName="p-5" />
                      </div>
                    </div>
                  )}

                  <div className="min-w-0">
                    <FilterToolbar
                      count={filteredProducts.length}
                      countLabel={t("productsFound")}
                      hasFilters={hasFilters}
                      onClearAll={clearFilters}
                      clearAllLabel={t("clearAllFilters")}
                      below={activeChips}
                    >
                      <div className="flex w-full flex-wrap items-center gap-3 lg:flex-nowrap">
                        <SearchField
                          tall value={search} onChange={setSearch} placeholder={t("searchProducts")} ariaLabel={t("searchProducts")}
                          clearLabel={t("clear")} max={SEARCH_MAX}
                        />
                        <Dropdown
                          tall value={sortBy} onChange={setSortBy} options={sortOptions} label={t("sortBy")}
                          className="min-w-0 flex-1 lg:w-64 lg:flex-none"
                        />
                      </div>
                      {(!isDesktop || saved.size > 0 || savedOnly) && (
                        <div className="flex w-full flex-wrap items-center gap-3">
                          {!isDesktop && (
                            <Pill
                              ariaHaspopup="dialog" active={hasFilters} onClick={openSidebar}
                              icon={<FiSliders aria-hidden="true" className="h-4 w-4" />}
                            >
                              {t("filters")}
                              {hasFilters && <> <CountBadge count={activeFiltersCount} /></>}
                            </Pill>
                          )}
                          {(saved.size > 0 || savedOnly) && (
                            <Pill pressed={savedOnly} active={savedOnly} onClick={toggleSavedOnly}>{t("savedOnly")}</Pill>
                          )}
                        </div>
                      )}
                    </FilterToolbar>

                    <div aria-busy={isStale} className={`transition-opacity duration-300 ease-out motion-reduce:transition-none ${isStale ? "opacity-70" : "opacity-100"}`}>
                      {productsLoading ? (
                        <ProductGridSkeleton count={8} label={t("loading")} />
                      ) : filteredProducts.length > 0 ? (
                        <>
                          <ul ref={gridRef} className={GRID}>
                            {visibleProducts.map((product, i) => (
                              <li key={product.id} data-card="" className="h-full min-w-0">
                                <ProductCard product={product} t={t} isRTL={isRTL} priority={i < PRIORITY_IMAGES} isSaved={saved.has(product.id)} onSave={toggleSaved} onAddToCart={handleAddToCart} />
                              </li>
                            ))}
                          </ul>
                          {filteredProducts.length > PER_PAGE && (
                            <div className="flex flex-col items-center gap-3 pt-8">
                              <Pager
                                page={safeProductPage} totalPages={productPages} onChange={goToProductPage} pending={isStale}
                                navLabel={t("productsPagination")} prevLabel={t("prevPage")} nextLabel={t("nextPage")}
                              />
                              <p className={`${T.caption} font-medium ${MUTED}`}>
                                <span dir="ltr">{rangeStart}–{rangeEnd}</span> / <span dir="ltr">{filteredProducts.length}</span> {t("productsFound")}
                              </p>
                            </div>
                          )}
                        </>
                      ) : (
                        <EmptyState variant="empty" title={t("noProducts")} text={t("adjustFilters")}>
                          {hasFilters && <button type="button" onClick={clearFilters} className={BTN_PRIMARY}>{t("clearFilters")}</button>}
                        </EmptyState>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <ChatCTABanner onOpenChat={handleOpenChat} t={t} />

            <Reveal as="section" id="shop-reviews" aria-label={t("customerReviews")} className="sh-lazy pb-16 pt-4 sm:pb-24">
              <div className={WRAP}>
                <SectionTitle
                  art="star"
                  title={t("customerReviews")}
                  subtitle={<><span dir="ltr">{reviews.length}</span> {reviewWord(reviews.length)}{reviews.length > 0 && <> · {t("avgLabel")} <span dir="ltr">{avgRating}</span> ★</>}</>}
                />

                <div className="grid items-start gap-5 lg:grid-cols-[20rem_1fr] lg:gap-6 xl:grid-cols-[22rem_1fr]">
                  <aside className={`p-5 sm:p-6 ${CARD}`}>
                    <div className="flex flex-col items-center text-center">
                      <div className="flex items-center gap-3 lg:flex-col">
                        <IconTile name="star" className="h-14 w-14 sm:h-16 sm:w-16" />
                        <div>
                          <p className="text-3xl font-bold tabular-nums sm:text-4xl" dir="ltr">{avgRating} / 5</p>
                          <p className={T.strong}>{reviews.length > 0 ? t("lovedByCustomers") : t("noReviewsYet")}</p>
                          <p className={`${T.caption} font-medium ${MUTED}`}>{t("basedOn")} <span dir="ltr">{reviews.length}</span> {reviewWord(reviews.length)}</p>
                        </div>
                      </div>
                      <div className="mt-5 w-full space-y-2">
                        {RATING_BARS.map((n) => {
                          const pct = reviews.length ? (ratingCounts[n] / reviews.length) * 100 : 0;
                          return (
                            <div key={n} className="flex items-center gap-2" dir="ltr">
                              <span className={`w-3 ${T.caption}`}>{n}</span>
                              <RiStarFill className="h-3 w-3 flex-shrink-0 text-amber-500" aria-hidden="true" />
                              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[color:var(--sf2)]">
                                <div className="h-full rounded-full bg-[#39ff88] transition-[width] duration-700 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none" style={{ width: `${pct}%` }} />
                              </div>
                              <span className={`w-6 text-end ${T.micro} tabular-nums`}>{ratingCounts[n]}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </aside>

                  <ReviewForm t={t} hasReview={!!myReview} onSubmit={submitReview} />
                </div>

                <div id="shop-reviews-list" className="mt-8 scroll-mt-24">
                  {reviewsLoading ? (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3" role="status" aria-busy="true" aria-label={t("loading")}>
                      {Array.from({ length: 3 }).map((_, i) => <ReviewSkeleton key={i} />)}
                    </div>
                  ) : reviews.length > 0 ? (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                      {pagedReviews.map((r, i) => (
                        <div key={r.id} className="sh-rise min-w-0" style={STAGGER[i % 12]}>
                          <ReviewCard review={r} mine={userId != null && String(r.userId) === String(userId)}
                            dateLocale={dateLocale} shopName={clean(shop?.name, 80)} t={t} onEdit={setEditingReview} onDelete={deleteReview} />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <EmptyState compact variant="reviews" title={t("noReviewsYet")} text={t("beFirstReview")} />
                  )}
                </div>

                {!reviewsLoading && reviews.length > REVIEWS_PER_PAGE && (
                  <div className="flex flex-col items-center gap-3 pt-8">
                    <Pager
                      page={safeReviewPage} totalPages={reviewPages} onChange={goToReviewPage}
                      navLabel={t("reviewsPagination")} prevLabel={t("prevPage")} nextLabel={t("nextPage")}
                    />
                    <p className={`${T.caption} font-medium ${MUTED}`}>
                      <span dir="ltr">{(safeReviewPage - 1) * REVIEWS_PER_PAGE + 1}–{Math.min(safeReviewPage * REVIEWS_PER_PAGE, reviews.length)}</span> / <span dir="ltr">{reviews.length}</span> {reviewWord(reviews.length)}
                    </p>
                  </div>
                )}
              </div>
            </Reveal>
          </main>

          {drawerActive && kitProps && (
            <FilterSheet
              onClose={closeSidebar}
              title={t("filters")}
              icon={<FiSliders aria-hidden="true" className={`h-5 w-5 flex-shrink-0 ${ACC}`} />}
              closeLabel={t("closeFilters")}
              clearLabel={t("clearFilters")}
              applyLabel={t("showProducts").replace("{count}", filteredProducts.length)}
              hasFilters={hasFilters}
              onClear={clearFilters}
            >
              <ProductFilterGroups {...kitProps} />
            </FilterSheet>
          )}

          <div className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] end-4 z-40 flex flex-col gap-3 sm:bottom-6 sm:end-6 lg:bottom-8 lg:end-8">
            {showTop && <button type="button" onClick={scrollToTop} aria-label={t("backToTop")} title={t("backToTop")} className={`sh-pop ${ICON_RND} !h-11 !w-11`}><FiArrowUp aria-hidden="true" className="h-5 w-5" /></button>}
            <button type="button" onClick={handleOpenChat} onMouseEnter={prefetchChatModal} aria-label={t("chatWithShop")} title={t("chatWithShop")} className={`${ICON_RND} !h-12 !w-12 !border-[#39ff88] !bg-[#39ff88] !text-[#052e1e] sm:!h-14 sm:!w-14`}><FiMessageCircle aria-hidden="true" className="h-5 w-5 sm:h-6 sm:w-6" /></button>
          </div>

          <AnimatePresence>
            {editingReview && <EditReviewModal key={editingReview.id} review={editingReview} t={t} onClose={closeEdit} onSave={updateReview} />}
          </AnimatePresence>

          <Suspense fallback={null}>
            <AnimatePresence>
              {openChat && isAuthenticated && <ChatModal shopId={shopId} shopName={shop?.name} open={openChat} onClose={closeChat} darkMode={darkMode} />}
            </AnimatePresence>
          </Suspense>
        </Frame>
      </MotionConfig>
    </LazyMotion>
  );
};

const Shop = memo((props) => (
  <QueryClientProvider client={queryClient}>
    <ShopContent {...props} />
  </QueryClientProvider>
));

Shop.displayName = "Shop";
export { queryClient };
export default Shop;