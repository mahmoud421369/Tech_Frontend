import React, {
  useEffect, useLayoutEffect, useState, useCallback, useMemo, useRef, useId, memo, useSyncExternalStore, startTransition,
} from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { useQuery, useQueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LuX, LuBell, LuChevronDown, LuChevronRight, LuChevronLeft, LuMapPin, LuGlobe, LuCheck, LuPlus, LuMenu,
  LuSearch, LuPackage, LuUser, LuShoppingCart, LuStore, LuSun, LuMoon, LuTag, LuLogOut, LuLayoutGrid, LuLanguages,
} from 'react-icons/lu';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import api from '../../common/api/api';
import useAuthStore from '../../common/store/Auth';
import queryClient from '../../common/utils/queryClient';
import { clearClientCookie, clearGoogleMark } from '../../common/utils/googleSession';
import { useResolvedImage, resolveLogoSources, rawLogoOf } from '../../common/utils/productutils';
import { addressLine } from '../../common/utils/shopsutils';
import logo from '../../common/images/tech-restore-logo.webp';
import enTranslations from '../../locales/en/translation.json';
import arTranslations from '../../locales/ar/translation.json';
import { useAppLanguage, languageDirection } from '../../common/utils/useAppLanguage';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

const NAVBAR_TRANSLATIONS = Object.freeze({ en: enTranslations.navbar, ar: arTranslations.navbar });

const NAV_LOCAL = Object.freeze({
  en: Object.freeze({
    allCategories: 'All categories', categories: 'Categories', login: 'Login', signup: 'Sign up',
    repair: 'Repair', offers: 'Offers', browseCategories: 'Browse by category',
    deliverTo: 'Delivering to', chooseAddress: 'Choose delivery address', addAddress: 'Add a delivery address', manageAddresses: 'Manage addresses',
    noAddresses: 'No saved addresses yet', language: 'Language', switchLanguage: 'Switch language', orders: 'Orders', defaultTag: 'Default', addressLoading: 'Loading…', loading: 'Loading…',
    emptyNotifHint: 'New updates about your orders and repairs will show up here.',
    removeNotification: 'Remove notification', closeNotifications: 'Close notifications', primaryNav: 'Primary', mainNav: 'Main',
    menu: 'Menu', openMenu: 'Open menu', closeMenu: 'Close menu', darkMode: 'Dark mode', viewProfile: 'View your profile',
    hiCustomer: 'Hi, Customer', searchLabel: 'Search',
    searchProducts: 'Products', searchShops: 'Shops', searchOffers: 'Offers', searchNoResults: 'No results found', searchLoading: 'Searching…', searchAll: 'See all results for',
    searchPlaceholder: 'Search for products and shops', scrollNext: 'Scroll to see more', scrollPrev: 'Scroll back',
    clearSearch: 'Clear search', searchHint: 'Type at least 2 characters', openSearch: 'Open search', closeSearch: 'Close search', popular: 'Most popular', searchNoResultsHint: 'Try a different word or check the spelling',
  }),
  ar: Object.freeze({
    allCategories: 'كل الفئات', categories: 'الفئات', login: 'تسجيل الدخول', signup: 'إنشاء حساب',
    repair: 'إصلاح', offers: 'العروض', browseCategories: 'تصفح حسب الفئة',
    deliverTo: 'التوصيل إلى', chooseAddress: 'اختر عنوان التوصيل', addAddress: 'أضف عنوان توصيل', manageAddresses: 'إدارة العناوين',
    noAddresses: 'لا توجد عناوين محفوظة بعد', language: 'اللغة', switchLanguage: 'تبديل اللغة', orders: 'الطلبات', defaultTag: 'افتراضي', addressLoading: 'جارٍ التحميل…', loading: 'جارٍ التحميل…',
    emptyNotifHint: 'ستظهر هنا التحديثات الجديدة حول طلباتك وإصلاحاتك.',
    removeNotification: 'حذف الإشعار', closeNotifications: 'إغلاق الإشعارات', primaryNav: 'التنقل الرئيسي', mainNav: 'القائمة',
    menu: 'القائمة', openMenu: 'فتح القائمة', closeMenu: 'إغلاق القائمة', darkMode: 'الوضع الداكن', viewProfile: 'عرض ملفك الشخصي',
    hiCustomer: 'أهلًا، عميل', searchLabel: 'بحث',
    searchProducts: 'المنتجات', searchShops: 'المتاجر', searchOffers: 'العروض', searchNoResults: 'لا توجد نتائج', searchLoading: 'جارٍ البحث…', searchAll: 'عرض كل النتائج لـ',
    searchPlaceholder: 'ابحث عن المنتجات والمتاجر', scrollNext: 'مرّر لعرض المزيد', scrollPrev: 'الرجوع للخلف',
    clearSearch: 'مسح البحث', searchHint: 'اكتب حرفين على الأقل', openSearch: 'فتح البحث', closeSearch: 'إغلاق البحث', popular: 'الأكثر شيوعًا', searchNoResultsHint: 'جرّب كلمة أخرى أو تأكد من الإملاء',
  }),
});

const LANGUAGES = Object.freeze([['en', 'English'], ['ar', 'العربية']]);
const LANGUAGE_NAMES = Object.freeze(Object.fromEntries(LANGUAGES));
const hasOwn = (obj, key) => !!obj && Object.prototype.hasOwnProperty.call(obj, key);
const isSupportedLanguage = (lang) => typeof lang === 'string' && hasOwn(LANGUAGE_NAMES, lang);

const LOCAL_FIRST = Object.freeze(['searchPlaceholder']);

const getNavbarTranslation = (language, key) => {
  const lang = isSupportedLanguage(language) ? language : 'en';
  const k = typeof key === 'string' ? key : '';
  const sources = LOCAL_FIRST.includes(k)
    ? [NAV_LOCAL[lang], NAV_LOCAL.en]
    : [NAVBAR_TRANSLATIONS[lang], NAV_LOCAL[lang], NAVBAR_TRANSLATIONS.en, NAV_LOCAL.en];
  for (const src of sources) {
    if (hasOwn(src, k) && typeof src[k] === 'string' && src[k]) return src[k];
  }
  return k;
};

const categoryRoute = (id) => `/products/category/${encodeURIComponent(id)}`;
const CATEGORY_PATH = /^\/products\/category\/([^/]+)/;

const SEARCH_ROUTE = '/products';
const SEARCH_MAX = 100;

const EMPTY = Object.freeze([]);
const TOAST_STYLE = Object.freeze({ fontFamily: 'inherit', fontSize: 14, borderRadius: 12 });
const ADDRESSES_STATE = Object.freeze({ section: 'addresses' });

const ADDRESS_STALE = 60 * 1000;
const NOTIF_POLL = 60 * 1000;
const NOTIF_MAX = 100;
const ADDRESS_MAX = 50;
const CATEGORY_MAX = 100;
const CART_MAX = 99999;
const LOGOUT_TIMEOUT = 5000;
const REQUEST_TIMEOUT = 10000;
const DELIVER_KEY = 'deliveryAddressId';
const LENIS_KEY = '__trLenis';
const ID_PATTERN = /^[\w.-]{1,64}$/;
const TOKEN_PATTERN = /^[\w.~+/=-]{8,4096}$/;
const FOCUSABLE = 'a[href],button:not([disabled]),[tabindex]:not([tabindex="-1"])';
const FONT_URL = 'https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&family=Cairo:wght@400;500;600;700;800&display=swap';
const UNSAFE_SCHEME = /^\s*(javascript|data|blob|vbscript|file):/i;

const DS = Object.freeze({
  ease: 'power3.out',
  easeIn: 'power2.in',
  easeSoft: 'power2.out',
  spring: 'back.out(2.4)',
  dur: Object.freeze({ fast: 0.1, base: 0.2, slow: 0.28, theme: 0.18, lang: 0.2 }),
});

const T = Object.freeze({
  micro: 'text-[11px] leading-4 font-medium tracking-[0.01em] rtl:tracking-normal',
  caption: 'text-xs leading-[1.125rem] font-semibold',
  body: 'text-sm leading-5 font-semibold',
  strong: 'text-sm leading-5 font-bold',
  title: 'text-base leading-6 font-bold tracking-[-0.01em] rtl:tracking-normal',
});

const POP_FROM = Object.freeze({ autoAlpha: 0, y: -8, scale: 0.97, transformOrigin: 'top center' });
const POP_TO = Object.freeze({ autoAlpha: 1, y: 0, scale: 1, duration: DS.dur.base, ease: DS.ease });
const BADGE_FROM = Object.freeze({ scale: 0.4, autoAlpha: 0 });
const BADGE_TO = Object.freeze({ scale: 1, autoAlpha: 1, duration: DS.dur.base, ease: DS.spring });
const CLEAR_PROPS = 'transform,opacity,visibility';

const safeInternalPath = (path) => (
  typeof path === 'string' && path.startsWith('/') && !path.startsWith('//') && !/[\\\u0000-\u001f]/.test(path) ? path : '/'
);

const toNavAddress = (a) => ({
  id: String(a.id),
  street: String(a.street ?? '').trim().slice(0, 80),
  building: String(a.building ?? '').trim().slice(0, 40),
  city: String(a.city ?? '').trim().slice(0, 60),
  state: String(a.state ?? '').trim().slice(0, 60),
  isDefault: a.isDefault === true,
});

const cleanText = (v, max) => String(v ?? '')
  .slice(0, max * 4)
  .normalize('NFKC')
  .replace(/[\p{Cc}\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff<>]/gu, ' ')
  .replace(/\s+/g, ' ')
  .trim()
  .slice(0, max);

const toNavNotification = (n) => ({
  id: String(n.id),
  title: cleanText(n.title, 120),
  message: cleanText(n.message, 300),
  read: n.read === true,
  timestamp: typeof n.timestamp === 'string' || typeof n.timestamp === 'number' ? n.timestamp : null,
});

const readPickedAddress = () => {
  try {
    const v = window.localStorage.getItem(DELIVER_KEY);
    return v && ID_PATTERN.test(v) ? v : null;
  } catch { return null; }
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

const IMAGE_KEYS = Object.freeze([
  'imageUrl', 'imagePath', 'image', 'imageName', 'imageFileName', 'image_url', 'imageURL',
  'mainImage', 'primaryImage', 'coverImage', 'cover', 'thumbnail', 'thumbnailUrl', 'thumb', 'photo', 'picture', 'img',
  'logo', 'logoUrl', 'logoPath', 'avatar',
]);
const IMAGE_LISTS = Object.freeze(['images', 'imageUrls', 'gallery', 'photos', 'pictures', 'imagePaths']);

const pickImage = (o) => {
  if (!o || typeof o !== 'object') return '';
  for (const k of IMAGE_KEYS) {
    const v = cleanImage(o[k]);
    if (v) return v;
  }
  for (const k of IMAGE_LISTS) {
    const list = o[k];
    if (!Array.isArray(list)) continue;
    const max = Math.min(list.length, 6);
    for (let i = 0; i < max; i += 1) {
      const v = cleanImage(list[i]);
      if (v) return v;
    }
  }
  return '';
};

const THEME_LIGHT = Object.freeze({
  '--nb': '#e5e7eb',
  '--nbh': '#d5d8de',
  '--nba': '#c4c8d0',
  '--nbt': '#052e1e',
  '--pg': '#f4f5f7',
  '--card': '#ffffff',
  '--menu': '#ffffff',
  '--txt': '#052e1e',
  '--mut': 'rgba(5,46,30,.74)',
  '--line': '#e5e7eb',
  '--bd': '#d1d5db',
  '--shd': '#e5e7eb',
  '--soft': '#f3f4f6',
  '--hover': '#e5e7eb',
  '--acc': '#059669',
  '--ring': '#047857',
  '--good': '#047857',
  '--warn': '#b45309',
  '--bad': '#be123c',
  '--sale': '#c2410c',
  '--bone-a': 'rgba(17,24,39,.06)',
  '--bone-b': 'rgba(17,24,39,.12)',
  '--tab-bg': '#ffffff',
  '--tab-bd': '#cfd3da',
  '--tab-on': '#e5e7eb',
  '--tab-fg': '#052e1e',
  '--tab-mu': 'rgba(5,46,30,.74)',
  '--tab-hv': 'rgba(5,46,30,.06)',
});

const THEME_DARK = Object.freeze({
  '--nb': '#2a3b32',
  '--nbh': '#35493e',
  '--nba': '#415a4c',
  '--nbt': '#f2fbf6',
  '--pg': '#0a120e',
  '--card': '#111d17',
  '--menu': '#17291f',
  '--txt': '#f2fbf6',
  '--mut': 'rgba(242,251,246,.72)',
  '--line': '#26372e',
  '--bd': '#3a4d42',
  '--shd': '#0c1f17',
  '--soft': '#1a2b22',
  '--hover': '#244034',
  '--acc': '#39ff88',
  '--ring': '#39ff88',
  '--good': '#39ff88',
  '--warn': '#fbbf24',
  '--bad': '#fb7185',
  '--sale': '#fdba74',
  '--bone-a': 'rgba(242,251,246,.07)',
  '--bone-b': 'rgba(242,251,246,.16)',
  '--tab-bg': '#16261d',
  '--tab-bd': '#2f463a',
  '--tab-on': '#244034',
  '--tab-fg': '#ffffff',
  '--tab-mu': 'rgba(255,255,255,.76)',
  '--tab-hv': 'rgba(255,255,255,.08)',
});

const THEME_KEYS = Object.freeze(Object.keys(THEME_LIGHT).filter((k) => THEME_LIGHT[k] !== THEME_DARK[k]));
const THEME_CLEAR = THEME_KEYS.join(',');
const pickTheme = (map) => Object.fromEntries(THEME_KEYS.map((k) => [k, map[k]]));
const THEME_FROM_LIGHT = Object.freeze(pickTheme(THEME_LIGHT));
const THEME_FROM_DARK = Object.freeze(pickTheme(THEME_DARK));
const cssVars = (map) => Object.entries(map).map(([k, v]) => `${k}:${v}`).join(';');
const BAR_LIGHT = Object.freeze({
  '--brand': '#39ff88',
  '--brand-ink': '#052e1e',
  '--brand-hover': 'rgba(5,46,30,.12)',
  '--brand-press': 'rgba(5,46,30,.22)',
  '--brand-chip': 'rgba(5,46,30,.1)',
});
const BAR_DARK = Object.freeze({
  '--brand': '#16261d',
  '--brand-ink': '#f2fbf6',
  '--brand-hover': 'rgba(242,251,246,.12)',
  '--brand-press': 'rgba(242,251,246,.22)',
  '--brand-chip': 'rgba(242,251,246,.1)',
});
const BAR_CLEAR = Object.keys(BAR_LIGHT).join(',');

const NAV_CSS = `
@font-face{font-family:'Poppins Fallback';src:local('Arial'),local('Helvetica');size-adjust:112.6%;ascent-override:93.4%;descent-override:35.2%;line-gap-override:7.4%}
.nv{--dx:1;--brand:#39ff88;--brand-ink:#052e1e;--brand-hover:rgba(5,46,30,.12);--brand-press:rgba(5,46,30,.22);--brand-chip:rgba(5,46,30,.1);${cssVars(THEME_LIGHT)};--dw-bg:var(--card);--dw-fg:var(--txt);--dw-mu:var(--mut);--dw-it:var(--soft);--dw-hv:var(--hover);--dw-ln:var(--line);--dw-chip:var(--card);--dw-ring:var(--acc);color:var(--txt);color-scheme:light;font-family:'Poppins','Poppins Fallback',ui-sans-serif,system-ui,-apple-system,'Segoe UI','Cairo',sans-serif;font-kerning:normal;font-synthesis:none;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;-webkit-text-size-adjust:100%;text-size-adjust:100%;text-rendering:optimizeLegibility;-webkit-tap-highlight-color:transparent}
.nv[dir=rtl]{--dx:-1}
.nv-dark{${cssVars(THEME_DARK)};color-scheme:dark}
.nv :is(button,input,select,textarea){font-family:inherit}
.nv[lang=ar],.nv[lang=ar] *,.nv [lang=ar],.nv [lang=ar] *{font-family:'Cairo',ui-sans-serif,system-ui,sans-serif!important}
.nv-dark.nv-bar{${cssVars(BAR_DARK)}}
.nv[lang=ar] *{letter-spacing:0!important}
.nv[lang=ar] :is(p,span,a,button){line-height:1.7}
.nv input[type=search]{-webkit-appearance:none;appearance:none}
.nv input[type=search]::-webkit-search-cancel-button,.nv input[type=search]::-webkit-search-decoration{-webkit-appearance:none;appearance:none}
.nv-menu{isolation:isolate;box-shadow:calc(var(--dx)*4px) 6px 0 0 var(--shd),0 20px 44px -14px rgba(5,46,30,.45)}
.nav-scroll{scrollbar-width:thin;scrollbar-color:var(--acc) var(--soft);overscroll-behavior:contain}
.nv-hide{scrollbar-width:none}
.nv-hide::-webkit-scrollbar{display:none}
.nv-bone{background-image:linear-gradient(100deg,var(--bone-a) 30%,var(--bone-b) 50%,var(--bone-a) 70%);background-size:220% 100%;background-color:var(--bone-a);animation:navShimmer 1.1s linear infinite}
.nv[data-swap],.nv[data-swap] *,.nv[data-swap] *::before,.nv[data-swap] *::after{transition:none!important}
.tab-art .ac{opacity:0;transition:opacity .18s ease-out}
.tab-art.tab-on .ac,.tab-art.tab-keep .ac{opacity:1}
@keyframes navShimmer{from{background-position:160% 0}to{background-position:-60% 0}}
@keyframes navFloat{0%,100%{transform:translate3d(0,0,0)}50%{transform:translate3d(0,-6px,0)}}
@keyframes navTwinkle{0%,100%{opacity:1}50%{opacity:.3}}
@keyframes navOrbit{to{stroke-dashoffset:-44}}
.nav-float{animation:navFloat 3.2s ease-in-out infinite}
.nav-twinkle{animation:navTwinkle 2s ease-in-out infinite}
.nav-orbit{animation:navOrbit 6s linear infinite}
html.lenis,html.lenis body{height:auto}
.lenis.lenis-smooth{scroll-behavior:auto!important}
.lenis.lenis-smooth [data-lenis-prevent]{overscroll-behavior:contain}
.lenis.lenis-stopped{overflow:clip}
@media (prefers-reduced-motion:reduce){.nav-float,.nav-twinkle,.nav-orbit,.nv-bone,.tab-art .ac{animation:none!important;transition:none!important}}
`;

const addPreconnect = (href, withCors) => {
  if (document.head.querySelector(`link[rel="preconnect"][href="${href}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'preconnect';
  link.href = href;
  if (withCors) link.crossOrigin = 'anonymous';
  document.head.appendChild(link);
};

const injectNavAssets = () => {
  if (typeof document === 'undefined') return;
  const existing = document.getElementById('navbar-styles');
  if (!existing) {
    const tag = document.createElement('style');
    tag.id = 'navbar-styles';
    const nonce = document.querySelector('meta[name="csp-nonce"]')?.getAttribute('content');
    if (nonce) tag.setAttribute('nonce', nonce);
    tag.textContent = NAV_CSS;
    document.head.appendChild(tag);
  } else if (existing.textContent !== NAV_CSS) {
    existing.textContent = NAV_CSS;
  }
  const existingFont = document.getElementById('cart-fonts');
  if (existingFont && existingFont.getAttribute('href') !== FONT_URL) existingFont.setAttribute('href', FONT_URL);
  if (!existingFont) {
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
};
injectNavAssets();

const FOCUS = 'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ring)]';
const FOCUS_IN = 'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-[-3px] focus-visible:outline-[color:var(--ring)]';
const FOCUS_BRAND = 'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[color:var(--brand-ink)]';
const FOCUS_TAB = 'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-[-3px] focus-visible:outline-[color:var(--tab-fg)]';
const MOTION_SAFE = 'motion-reduce:transition-none motion-reduce:active:scale-100 motion-reduce:active:translate-y-0';
const SH3 = '[box-shadow:calc(var(--dx)*3px)_3px_0_0_var(--shd)]';
const HOVER_OK = '[@media(hover:hover)]';

const BTN = `inline-flex select-none items-center justify-center gap-2 rounded-xl border-2 border-solid px-4 text-sm font-bold leading-5 outline-none transition-[transform,box-shadow,background-color,border-color] duration-200 ease-out ${SH3} active:translate-y-0.5 active:[box-shadow:none] disabled:pointer-events-none disabled:opacity-50 aria-busy:pointer-events-none ${MOTION_SAFE} ${HOVER_OK}:hover:-translate-y-0.5 ${FOCUS}`;
const BTN_PRIMARY = `border-[#39ff88] bg-[#39ff88] text-[#052e1e] active:border-[#22e676] active:bg-[#22e676] ${HOVER_OK}:hover:border-[#7dffb0] ${HOVER_OK}:hover:bg-[#7dffb0]`;
const BTN_NEUTRAL = `border-[color:var(--nb)] bg-[color:var(--nb)] text-[color:var(--nbt)] active:border-[color:var(--nba)] active:bg-[color:var(--nba)] ${HOVER_OK}:hover:border-[color:var(--nbh)] ${HOVER_OK}:hover:bg-[color:var(--nbh)]`;
const btnCls = (primary) => `${BTN} ${primary ? BTN_PRIMARY : BTN_NEUTRAL} min-h-10`;

const ICON_BTN_SM = `inline-flex h-8 w-8 flex-none cursor-pointer select-none items-center justify-center rounded-lg text-[color:var(--txt)] transition-[background-color,transform] duration-150 ease-out hover:bg-[color:var(--hover)] active:scale-90 active:bg-[color:var(--nb)] ${MOTION_SAFE} ${FOCUS_IN}`;
const BAR_BTN = `relative inline-flex h-10 min-w-10 flex-none cursor-pointer select-none items-center justify-center gap-2 whitespace-nowrap rounded-xl border-2 border-solid border-transparent px-2.5 ${T.strong} text-[color:var(--txt)] outline-none transition-[background-color,border-color,transform] duration-150 ease-out hover:border-[color:var(--hover)] hover:bg-[color:var(--hover)] active:scale-[.96] active:border-[color:var(--nb)] active:bg-[color:var(--nb)] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-busy:pointer-events-none ${MOTION_SAFE} ${FOCUS}`;
const BRAND_BTN = `relative inline-flex h-10 min-w-10 flex-none cursor-pointer select-none items-center justify-center gap-2 whitespace-nowrap rounded-xl border-2 border-solid border-transparent px-2.5 text-sm font-semibold leading-5 text-[color:var(--brand-ink)] outline-none transition-[background-color,transform] duration-150 ease-out hover:bg-[color:var(--brand-hover)] active:scale-[.96] active:bg-[color:var(--brand-press)] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-busy:pointer-events-none ${MOTION_SAFE} ${FOCUS_BRAND}`;
const BRAND_ON = '!bg-[color:var(--brand-press)]';
const BRAND_CHIP = '!bg-[color:var(--brand-chip)]';
const BRAND_SOLID = '!bg-[color:var(--brand-ink)] !text-[color:var(--brand)] hover:!bg-[#0b3d2a] active:!bg-[#0b3d2a]';
const MAIN_LINK = `inline-flex h-9 flex-none select-none items-center whitespace-nowrap rounded-full border-2 border-solid border-transparent bg-[color:var(--soft)] px-4 text-[15px] font-bold leading-5 text-[color:var(--txt)] outline-none transition-[background-color,border-color,transform] duration-150 hover:bg-[color:var(--hover)] active:scale-[.96] ${MOTION_SAFE} ${FOCUS}`;
const MAIN_ACTIVE = '!border-[#39ff88] !bg-[#39ff88] !text-[#052e1e]';
const CAT_LINK = `inline-flex h-9 flex-none select-none items-center gap-2 whitespace-nowrap rounded-lg bg-transparent px-2.5 text-[13px] font-medium leading-5 text-[color:var(--mut)] outline-none transition-[background-color,color,transform] duration-150 hover:bg-[color:var(--soft)] hover:text-[color:var(--txt)] active:scale-[.96] ${MOTION_SAFE} ${FOCUS}`;
const CAT_ACTIVE = '!bg-[color:var(--soft)] !font-semibold !text-[color:var(--acc)]';
const POPUP = 'nv-menu z-50 overflow-hidden rounded-2xl border-[3px] border-solid border-[color:var(--menu)] bg-[color:var(--menu)] text-[color:var(--txt)]';
const POPUP_PLAIN = 'z-50 overflow-hidden rounded-xl border border-solid border-[color:var(--bd)] bg-[color:var(--menu)] text-[color:var(--txt)]';
const POPUP_LABEL = `${T.caption} border-b-2 border-solid border-[color:var(--line)] bg-[color:var(--soft)] px-4 py-3 text-[color:var(--mut)]`;
const POPUP_ROW = `flex w-full cursor-pointer select-none items-center text-start transition-colors duration-150 hover:bg-[color:var(--hover)] active:bg-[color:var(--nb)] ${MOTION_SAFE} ${FOCUS_IN}`;
const ACTIVE_PILL = 'border-[#39ff88] bg-[#39ff88] text-[#052e1e]';
const DRAWER_ROW = `flex min-h-12 w-full cursor-pointer select-none items-center gap-3 rounded-xl bg-[color:var(--dw-it)] px-3 text-start ${T.strong} text-[color:var(--dw-fg)] transition-[background-color,transform] duration-150 ease-out hover:bg-[color:var(--dw-hv)] active:scale-[.98] active:bg-[color:var(--dw-hv)] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-busy:pointer-events-none ${MOTION_SAFE} ${FOCUS}`;
const DRAWER_ROW_ON = '!bg-[color:var(--dw-hv)]';
const DRAWER_BOX = 'overflow-hidden rounded-xl bg-[color:var(--dw-it)]';
const LOGO_LINK = `flex-shrink-0 rounded-lg outline-none transition-transform duration-150 ease-out active:scale-95 ${MOTION_SAFE} ${FOCUS_BRAND}`;
const DOT = 'absolute end-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-[#e11d48] ring-2 ring-[color:var(--brand)]';
const SR_ONLY = 'sr-only';

const clearAccountCache = () => {
  try { Object.keys(window.sessionStorage).filter((k) => k.startsWith('acct:')).forEach((k) => window.sessionStorage.removeItem(k)); } catch { }
};

const LEGACY_AUTH_KEYS = Object.freeze(['authToken', 'refreshToken', 'id', DELIVER_KEY]);
const clearLegacyAuth = () => {
  try { LEGACY_AUTH_KEYS.forEach((k) => window.localStorage.removeItem(k)); } catch { }
};

const timeFormatter = typeof Intl !== 'undefined'
  ? new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
  : null;

const formatTime = (ts) => {
  if (ts == null || ts === '') return '';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  return timeFormatter ? timeFormatter.format(d) : d.toLocaleString();
};

const DESKTOP_MQ = '(min-width: 768px)';
const MOTION_MQ = '(prefers-reduced-motion: reduce)';
const hasMatchMedia = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function';
let mql = null;
const getMql = () => {
  if (!mql && hasMatchMedia()) mql = window.matchMedia(DESKTOP_MQ);
  return mql;
};
const prefersReducedMotion = () => hasMatchMedia() && window.matchMedia(MOTION_MQ).matches;
const subscribeMq = (cb) => {
  const m = getMql();
  if (!m) return () => { };
  m.addEventListener('change', cb);
  return () => m.removeEventListener('change', cb);
};
const getMq = () => getMql()?.matches ?? true;
const getMqServer = () => true;
const useIsDesktop = () => useSyncExternalStore(subscribeMq, getMq, getMqServer);

const getLenis = () => (typeof window === 'undefined' ? null : window[LENIS_KEY] || null);
let ownedLenis = null;
let lenisUsers = 0;
let lenisTick = null;

const acquireLenis = () => {
  if (typeof window === 'undefined' || prefersReducedMotion()) return;
  lenisUsers += 1;
  if (getLenis()) return;
  let instance;
  try {
    instance = new Lenis({
      duration: 1.1,
      easing: (t) => Math.min(1, 1.001 - 2 ** (-10 * t)),
      smoothWheel: true,
      wheelMultiplier: 1,
      touchMultiplier: 1.4,
      autoRaf: false,
    });
  } catch {
    return;
  }
  window[LENIS_KEY] = instance;
  ownedLenis = instance;
  instance.on('scroll', ScrollTrigger.update);
  lenisTick = (time) => { instance.raf(time * 1000); };
  gsap.ticker.add(lenisTick);
  gsap.ticker.lagSmoothing(0);
};

const releaseLenis = () => {
  lenisUsers = Math.max(0, lenisUsers - 1);
  if (!ownedLenis || lenisUsers > 0) return;
  gsap.ticker.remove(lenisTick);
  gsap.ticker.lagSmoothing(500, 33);
  ownedLenis.destroy();
  if (window[LENIS_KEY] === ownedLenis) delete window[LENIS_KEY];
  ownedLenis = null;
  lenisTick = null;
};

const useDebouncedValue = (value, delay) => {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    if (value === debounced) return undefined;
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay, debounced]);
  return debounced;
};

const useEnter = (ref, from, to) => {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return undefined;
    const tween = gsap.fromTo(el, from, { ...to, overwrite: 'auto', clearProps: CLEAR_PROPS });
    return () => { tween.kill(); };
  }, [ref, from, to]);
};

const useThemeSwap = (rootRef, darkMode) => {
  const previous = useRef(darkMode);
  const tweenRef = useRef(null);

  useLayoutEffect(() => {
    if (previous.current === darkMode) return;
    previous.current = darkMode;
    const root = rootRef.current;
    if (!root || prefersReducedMotion()) return;
    const all = Array.from(root.querySelectorAll('.nv:not(.nv-pin)'));
    if (!all.length) return;
    const bars = all.filter((n) => n.classList.contains('nv-bar'));
    const rest = all.filter((n) => !n.classList.contains('nv-bar'));
    if (tweenRef.current) tweenRef.current.kill();
    all.forEach((n) => n.setAttribute('data-swap', ''));
    const release = () => all.forEach((n) => n.removeAttribute('data-swap'));
    const from = darkMode ? THEME_FROM_LIGHT : THEME_FROM_DARK;
    const to = darkMode ? THEME_FROM_DARK : THEME_FROM_LIGHT;
    const barFrom = { ...from, ...(darkMode ? BAR_LIGHT : BAR_DARK) };
    const barTo = { ...to, ...(darkMode ? BAR_DARK : BAR_LIGHT) };
    const base = { duration: DS.dur.theme, ease: DS.easeSoft, overwrite: 'auto' };
    const tl = gsap.timeline({ onComplete: release, onInterrupt: release });
    if (rest.length) tl.fromTo(rest, from, { ...to, ...base, clearProps: THEME_CLEAR }, 0);
    if (bars.length) tl.fromTo(bars, barFrom, { ...barTo, ...base, clearProps: `${THEME_CLEAR},${BAR_CLEAR}` }, 0);
    tweenRef.current = tl;
  }, [darkMode, rootRef]);

  useEffect(() => () => {
    if (tweenRef.current) tweenRef.current.kill();
  }, []);
};

const useLangSwap = (rootRef, language, dir) => {
  const previous = useRef(language);
  const tweenRef = useRef(null);

  useLayoutEffect(() => {
    if (previous.current === language) return;
    previous.current = language;
    const root = rootRef.current;
    if (!root || prefersReducedMotion()) return;
    const nodes = Array.from(root.querySelectorAll('[data-nv-swap]'));
    if (!nodes.length) return;
    if (tweenRef.current) tweenRef.current.kill();
    tweenRef.current = gsap.fromTo(
      nodes,
      { autoAlpha: 0, y: 6 },
      {
        autoAlpha: 1, y: 0, duration: DS.dur.lang, ease: DS.ease, stagger: 0.02, overwrite: 'auto', force3D: true, clearProps: CLEAR_PROPS,
      },
    );
  }, [language, dir, rootRef]);

  useEffect(() => () => {
    if (tweenRef.current) tweenRef.current.kill();
  }, []);
};

const useDismiss = (open, close, ref, returnRef) => {
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) close(); };
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      close();
      returnRef?.current?.focus();
    };
    document.addEventListener('pointerdown', onDown, { passive: true });
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, close, ref, returnRef]);
};

const useScrollLock = () => {
  useEffect(() => {
    const { body } = document;
    const previous = body.style.overflow;
    body.style.overflow = 'hidden';
    getLenis()?.stop();
    return () => {
      body.style.overflow = previous;
      getLenis()?.start();
    };
  }, []);
};

const AUTH_ITEMS = Object.freeze([
  Object.freeze({ key: 'home', path: '/', art: 'home' }),
  Object.freeze({ key: 'shops', path: '/shops', art: 'shops' }),
  Object.freeze({ key: 'repair', path: '/repair', art: 'repair' }),
  Object.freeze({ key: 'offers', path: '/offers', art: 'offers' }),
  Object.freeze({ key: 'track', path: '/track', art: 'track' }),
  Object.freeze({ key: 'account', path: '/account', art: 'account' }),
]);
const GUEST_ITEMS = Object.freeze([
  Object.freeze({ key: 'login', path: '/login', art: 'login' }),
  Object.freeze({ key: 'signup', path: '/signup', art: 'signup' }),
]);

const FETCH_PRIORITY = Number.parseInt(React.version, 10) >= 19 ? { fetchPriority: 'high' } : { fetchpriority: 'high' };

const notifKeyFor = (userId) => ['notifications', userId ?? 'anon'];

const DUO = Object.freeze({ fill: 'currentColor', fillOpacity: 0.2 });

const ART = {
  home: (
    <>
      <path d="M8 22 24 9l16 13v17a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3Z" {...DUO} />
      <path d="M4 23 24 6l20 17" />
      <path d="M19 42V30a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v12" />
      <circle className="ac" cx="26.5" cy="36" r="1.8" fill="var(--acc)" stroke="none" />
    </>
  ),
  shops: (
    <>
      <path d="M8 24v16a2 2 0 0 0 2 2h28a2 2 0 0 0 2-2V24" {...DUO} />
      <path d="M9 7h30l5 11H4Z" {...DUO} />
      <path d="M4 18a5 5 0 0 0 10 0 5 5 0 0 0 10 0 5 5 0 0 0 10 0 5 5 0 0 0 10 0" />
      <path d="M19 42V31h10v11" />
      <rect className="ac" x="32" y="28" width="4" height="6" rx="1" fill="var(--acc)" stroke="none" />
    </>
  ),
  repair: (
    <>
      <path d="M30.5 6a10 10 0 0 0-9.4 13L7.6 32.6a4.2 4.2 0 0 0 5.9 5.9L27 25a10 10 0 0 0 13.2-9.3l-6.6 6.6-5.9-1-1-5.9 6.6-6.6A10 10 0 0 0 30.5 6Z" {...DUO} />
      <circle className="ac" cx="11.4" cy="35.1" r="1.9" fill="var(--acc)" stroke="none" />
    </>
  ),
  offers: (
    <>
      <path d="M25.6 5H40a3 3 0 0 1 3 3v14.4a3 3 0 0 1-.9 2.1L24.5 42.1a3 3 0 0 1-4.2 0L6 27.8a3 3 0 0 1 0-4.2L23.5 5.9a3 3 0 0 1 2.1-.9Z" {...DUO} />
      <path d="M18 31l11-11" />
      <circle cx="19.5" cy="21.5" r="2" />
      <circle cx="28.5" cy="29.5" r="2" />
      <circle className="ac" cx="35" cy="13" r="2.4" fill="var(--acc)" stroke="none" />
    </>
  ),
  track: (
    <>
      <rect x="4" y="11" width="24" height="21" rx="2" {...DUO} />
      <path d="M28 18h8.5L44 26v6H28Z" {...DUO} />
      <circle cx="14" cy="35" r="4.2" fill="var(--tab-bg)" />
      <circle cx="35" cy="35" r="4.2" fill="var(--tab-bg)" />
      <path className="ac" d="M9 17h12" stroke="var(--acc)" strokeWidth="3" />
    </>
  ),
  login: (
    <>
      <rect x="26" y="6" width="15" height="36" rx="3" {...DUO} />
      <path d="M6 24h21M20 17l7 7-7 7" />
      <circle className="ac" cx="35" cy="24" r="1.9" fill="var(--acc)" stroke="none" />
    </>
  ),
  signup: (
    <>
      <circle cx="19" cy="14" r="7" {...DUO} />
      <path d="M5 42a14 14 0 0 1 28 0Z" {...DUO} />
      <path d="M38 12v12M32 18h12" />
      <circle className="ac" cx="38" cy="18" r="2.4" fill="var(--acc)" stroke="none" />
    </>
  ),
  account: (
    <>
      <circle cx="24" cy="14" r="8.5" {...DUO} />
      <path d="M7 43c0-9.4 7.6-17 17-17s17 7.6 17 17Z" {...DUO} />
      <path d="M18.5 27.4 24 34.5l5.5-7.1" />
      <circle className="ac" cx="24" cy="14" r="2.6" fill="var(--acc)" stroke="none" />
    </>
  ),
};

const Art = memo(({ name, on = false, keep = false, className = 'h-6 w-6' }) => (
  <svg
    viewBox="0 0 48 48"
    className={`tab-art ${on ? 'tab-on' : ''} ${keep ? 'tab-keep' : ''} ${className}`}
    aria-hidden="true"
    focusable="false"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.4"
    strokeLinejoin="round"
    strokeLinecap="round"
  >
    {ART[name] || ART.home}
  </svg>
));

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
};

const Illo = memo(({ name, className = 'h-6 w-6' }) => (
  <svg
    viewBox="0 0 48 48" className={className} aria-hidden="true" focusable="false" fill="none"
    stroke="var(--txt)" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round"
  >
    {ILLO[name] || ILLO.box}
  </svg>
));

const fold = (s) => String(s ?? '')
  .normalize('NFKD')
  .replace(/[\u0300-\u036f\u064B-\u065F\u0670\u0640]/g, '')
  .toLowerCase();

const CATEGORY_RULES = Object.freeze([
  ['watch', /watch|wearable|ساع|montre/],
  ['tablet', /tablet|ipad|تابلت|لوح|tablette/],
  ['laptop', /laptop|notebook|computer|\bpc\b|macbook|desktop|لاب|كمبيوتر|حاسوب|ordinateur/],
  ['gamepad', /game|gaming|console|playstation|xbox|ألعاب|لعب|jeu|manette/],
  ['camera', /camera|photo|كاميرا|caméra/],
  ['headset', /headphone|headset|earbud|earphone|audio|sound|speaker|سماع|صوت|ecouteur|casque|enceinte/],
  ['tv', /\btv\b|television|screen|monitor|display|تلفزيون|شاشة|ecran|télé|tele/],
  ['plug', /access|charger|cable|power|adapter|battery|keyboard|mouse|شاحن|كابل|اكسسوار|إكسسوار|ملحقات|accessoire|chargeur|batterie/],
  ['phone', /phone|mobile|iphone|android|هاتف|هواتف|موبايل|جوال|telephone|portable/],
]);
const iconCache = new Map();
const artForCategory = (name) => {
  let art = iconCache.get(name);
  if (!art) {
    art = 'box';
    const f = fold(name);
    for (const [key, re] of CATEGORY_RULES) {
      if (re.test(f)) { art = key; break; }
    }
    if (iconCache.size > 200) iconCache.clear();
    iconCache.set(name, art);
  }
  return art;
};
const CategoryIcon = memo(({ name, className = 'h-6 w-6' }) => <Illo name={artForCategory(name)} className={`${className} flex-none`} />);

const Popup = ({ as: Tag = 'div', className = '', plain = false, children, ...rest }) => {
  const ref = useRef(null);
  useEnter(ref, POP_FROM, POP_TO);
  return (
    <Tag ref={ref} data-nv-popup="" data-lenis-prevent="" className={`${plain ? POPUP_PLAIN : POPUP} ${className}`} {...rest}>
      {children}
    </Tag>
  );
};

const Collapse = memo(({ id, children }) => {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return undefined;
    const tween = gsap.fromTo(
      el,
      { height: 0, autoAlpha: 0 },
      { height: 'auto', autoAlpha: 1, duration: DS.dur.base, ease: DS.ease, clearProps: 'height,opacity,visibility' },
    );
    return () => { tween.kill(); };
  }, []);
  return <div ref={ref} id={id} className="overflow-hidden border-t-2 border-solid border-[color:var(--dw-ln)]">{children}</div>;
});

const Logo = memo(({ heightClass }) => (
  <img
    src={logo}
    alt="Tech & Restore"
    width={168}
    height={238}
    decoding="async"
    {...FETCH_PRIORITY}
    draggable={false}
    referrerPolicy="no-referrer"
    className={`w-auto select-none object-contain ${heightClass}`}
  />
));

const Bone = memo(({ className = '' }) => <span aria-hidden="true" className={`nv-bone block rounded-md ${className}`} />);

const SkeletonRegion = memo(({ label, className = '', children }) => (
  <div role="status" aria-live="polite" aria-busy="true" className={className}>
    <span className={SR_ONLY}>{label}</span>
    {children}
  </div>
));

const SKELETON_ROWS = Object.freeze([1, 2, 3]);
const SKELETON_LIST = Object.freeze([0, 1, 2, 3, 4, 5]);
const SKELETON_ADDR = Object.freeze([0, 1]);
const SKELETON_SUB = Object.freeze([0, 1, 2, 3, 4, 5]);
const WIDTHS_TITLE = Object.freeze(['w-32', 'w-40', 'w-28']);
const WIDTHS_TEXT = Object.freeze(['w-24', 'w-28', 'w-20', 'w-32', 'w-16', 'w-24', 'w-28', 'w-20', 'w-24']);

const NotifSkeleton = memo(({ label }) => (
  <SkeletonRegion label={label} className="space-y-1 p-2">
    {SKELETON_ROWS.map((i) => (
      <div key={i} className="flex items-start gap-3 rounded-lg px-2 py-2.5">
        <Bone className="h-8 w-8 flex-none !rounded-full" />
        <div className="min-w-0 flex-1 space-y-2">
          <Bone className={`h-3.5 ${WIDTHS_TITLE[i % 3]}`} />
          <Bone className="h-3 w-full" />
          <Bone className="h-2.5 w-16" />
        </div>
      </div>
    ))}
  </SkeletonRegion>
));

const SubNavSkeleton = memo(({ label }) => (
  <SkeletonRegion label={label} className="flex items-center gap-2 ps-2">
    {SKELETON_SUB.map((i) => <Bone key={i} className={`h-6 ${WIDTHS_TEXT[i]}`} />)}
  </SkeletonRegion>
));

const AddressSkeleton = memo(({ label }) => (
  <SkeletonRegion label={label} className="space-y-1 p-1">
    {SKELETON_ADDR.map((i) => (
      <div key={i} className="flex min-h-12 items-center gap-3 rounded-lg px-3 py-2">
        <Bone className="h-8 w-8 flex-none !rounded-full" />
        <div className="min-w-0 flex-1 space-y-2">
          <Bone className={`h-3.5 ${WIDTHS_TITLE[i]}`} />
          <Bone className="h-3 w-20" />
        </div>
      </div>
    ))}
  </SkeletonRegion>
));

const ThemeGlyph = memo(({ darkMode, size }) => {
  const ref = useRef(null);
  const first = useRef(true);
  useLayoutEffect(() => {
    if (first.current) { first.current = false; return undefined; }
    if (!ref.current || prefersReducedMotion()) return undefined;
    const tween = gsap.fromTo(
      ref.current,
      { rotate: -70, scale: 0.6, autoAlpha: 0 },
      {
        rotate: 0, scale: 1, autoAlpha: 1, duration: DS.dur.base, ease: DS.spring, force3D: true, clearProps: CLEAR_PROPS,
      },
    );
    return () => { tween.kill(); };
  }, [darkMode]);
  const Glyph = darkMode ? LuMoon : LuSun;
  return <span ref={ref} className="inline-flex flex-none will-change-transform"><Glyph aria-hidden="true" size={size} /></span>;
});

const ThemeToggle = memo(({ darkMode, onToggle, label }) => (
  <button type="button" role="switch" aria-checked={darkMode} aria-label={label} title={label} onClick={onToggle} className={BRAND_BTN}>
    <ThemeGlyph darkMode={darkMode} size={20} />
  </button>
));

const BellButton = memo(({ onClick, label, expanded, hasUnread }) => (
  <button type="button" onClick={onClick} aria-label={label} title={label} aria-haspopup="dialog" aria-expanded={expanded} className={`${BRAND_BTN} ${expanded ? BRAND_ON : ''}`}>
    <LuBell aria-hidden="true" size={20} fill={hasUnread ? 'currentColor' : 'none'} />
    {hasUnread && <span aria-hidden="true" className={DOT} />}
  </button>
));

const MenuButton = memo(({ innerRef, onClick, label, expanded, controls, hasUnread }) => (
  <button
    ref={innerRef}
    type="button"
    onClick={onClick}
    aria-label={label}
    title={label}
    aria-haspopup="dialog"
    aria-expanded={expanded}
    aria-controls={expanded ? controls : undefined}
    className={`${BRAND_BTN} ${expanded ? BRAND_ON : ''}`}
  >
    <LuMenu aria-hidden="true" size={22} />
    {hasUnread && <span aria-hidden="true" className={DOT} />}
  </button>
));

const SEARCH_DEBOUNCE_MS = 350;
const SEARCH_MIN = 2;
const SEARCH_PER_GROUP = 4;
const SEARCH_LIST_CAP = 1000;
const SEARCH_SOURCES = Object.freeze([['products', '/api/products'], ['shops', '/api/users/shops/all'], ['offers', '/api/users/offers/']]);
const SEARCH_KINDS = Object.freeze(['products', 'shops', 'offers']);
const SEARCH_KEYS = Object.freeze({
  products: Object.freeze(['name', 'productName', 'title']),
  shops: Object.freeze(['name', 'shopName', 'title']),
  offers: Object.freeze(['title', 'name', 'productName']),
});
const SEARCH_ICONS = Object.freeze({ products: LuPackage, shops: LuStore, offers: LuTag });
const SEARCH_GROUP_LABEL = Object.freeze({ products: 'searchProducts', shops: 'searchShops', offers: 'searchOffers' });
const THUMB_STALE = 5 * 60 * 1000;
const POP_KEYS = Object.freeze(['soldCount', 'sold', 'salesCount', 'sales', 'ordersCount', 'orderCount', 'views', 'viewCount', 'rating', 'averageRating']);
const POPULAR_PLAN = Object.freeze([['products', 4], ['shops', 2]]);
const popScore = (o) => {
  for (const k of POP_KEYS) {
    const v = o[k];
    const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : 0;
    if (Number.isFinite(n) && n > 0) return Math.min(n, 1e12);
  }
  return 0;
};
const PRODUCT_ROUTE = '/device';
const SHOP_ROUTE = '/shops';
const searchPath = (kind, id) => {
  const safe = encodeURIComponent(id);
  if (kind === 'products') return `${PRODUCT_ROUTE}/${safe}`;
  if (kind === 'shops') return `${SHOP_ROUTE}/${safe}`;
  return '/offers';
};

const SEARCH_INPUT = 'h-10 w-full cursor-text rounded-xl border-2 border-solid border-transparent bg-[color:var(--card)] pe-[4.5rem] ps-11 text-[15px] font-medium leading-6 text-[color:var(--txt)] outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-[color:var(--mut)] hover:border-[color:var(--bd)] focus:border-[color:var(--brand-ink)] focus:[box-shadow:0_0_0_3px_var(--brand-chip)] motion-reduce:transition-none md:h-11';

const SEARCH_INPUT_BARE = 'h-11 w-full cursor-text rounded-xl border border-solid border-[color:var(--bd)] bg-[color:var(--card)] pe-[4.5rem] ps-11 text-base font-medium leading-6 text-[color:var(--txt)] shadow-none outline-none transition-colors duration-150 placeholder:text-[color:var(--mut)] focus:border-[color:var(--acc)] motion-reduce:transition-none';
const BARE_LIST = 'z-50 rounded-xl border border-solid border-[color:var(--bd)] bg-[color:var(--menu)] text-[color:var(--txt)]';

const searchList = (res) => {
  const d = res?.data?.content ?? res?.data ?? EMPTY;
  return Array.isArray(d) ? d.slice(0, SEARCH_LIST_CAP) : EMPTY;
};

const shopSub = (o) => {
  try { return cleanText(addressLine(o), 60); } catch { return ''; }
};

const shopRaw = (o) => {
  try {
    const v = rawLogoOf(o);
    return typeof v === 'string' ? cleanImage(v) : '';
  } catch { return ''; }
};

const fetchSearchIndex = async ({ signal }) => {
  const settled = await Promise.allSettled(SEARCH_SOURCES.map(([, url]) => api.get(url, { signal, timeout: REQUEST_TIMEOUT })));
  if (!settled.some((r) => r.status === 'fulfilled')) throw new Error('search unavailable');
  const rows = [];
  const seen = new Set();
  settled.forEach((r, i) => {
    if (r.status !== 'fulfilled') return;
    const kind = SEARCH_SOURCES[i][0];
    for (const o of searchList(r.value)) {
      if (!o || typeof o !== 'object') continue;
      const id = String(o.id ?? '');
      if (!ID_PATTERN.test(id)) continue;
      let label = '';
      for (const k of SEARCH_KEYS[kind]) {
        label = cleanText(o[k], 80);
        if (label) break;
      }
      if (!label) continue;
      const dedupe = `${kind}-${id}`;
      if (seen.has(dedupe)) continue;
      seen.add(dedupe);
      const sub = kind === 'shops'
        ? shopSub(o)
        : cleanText(o.shopName || o.categoryName || o.category?.name || '', 60);
      rows.push({
        key: `${kind}-${id}`, kind, id, label, sub, img: kind === 'shops' ? (shopRaw(o) || pickImage(o)) : pickImage(o), path: searchPath(kind, id), q: `${label} ${sub}`.toLowerCase(), pop: popScore(o),
      });
    }
  });
  return rows;
};

const fetchCover = async (id, signal) => {
  if (!ID_PATTERN.test(String(id))) return '';
  try {
    const { data } = await api.get(`/api/products/${encodeURIComponent(String(id))}`, { signal, timeout: REQUEST_TIMEOUT });
    return pickImage(data);
  } catch {
    return '';
  }
};

const fetchShopLogo = async (id, signal) => {
  if (!ID_PATTERN.test(String(id))) return '';
  try {
    const { data } = await api.get(`/api/shops/${encodeURIComponent(String(id))}`, { signal, timeout: REQUEST_TIMEOUT });
    const v = rawLogoOf(data);
    return typeof v === 'string' ? v : '';
  } catch {
    return '';
  }
};

const SearchThumb = memo(({ kind, id, raw, Icon }) => {
  const userId = useAuthStore((s) => s.userId);
  const isShop = kind === 'shops';
  const needFetch = (kind === 'products' || isShop) && !raw;
  const { data, isLoading } = useQuery({
    queryKey: ['searchThumb', userId ?? 'anon', kind, String(id)],
    queryFn: ({ signal }) => (isShop ? fetchShopLogo(id, signal) : fetchCover(id, signal)),
    enabled: needFetch,
    staleTime: THUMB_STALE,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const cover = raw || data || '';
  const { src: resolved, failed: productFailed, onError: productError } = useResolvedImage(isShop ? '' : cover);
  const shopSources = useMemo(() => (isShop && cover ? resolveLogoSources(cover) : EMPTY), [isShop, cover]);
  const [shopIdx, setShopIdx] = useState(0);
  const [shopFailed, setShopFailed] = useState(false);
  useEffect(() => { setShopIdx(0); setShopFailed(false); }, [cover]);
  const failed = isShop ? shopFailed || !shopSources.length : productFailed;
  const src = useMemo(
    () => safeImgSrc(isShop ? shopSources[shopIdx] || '' : resolved || ''),
    [isShop, shopSources, shopIdx, resolved],
  );
  const onError = useCallback((e) => {
    if (!isShop) { productError(e); return; }
    if (shopIdx < shopSources.length - 1) setShopIdx(shopIdx + 1);
    else setShopFailed(true);
  }, [isShop, productError, shopIdx, shopSources.length]);
  const imgRef = useRef(null);
  const [loaded, setLoaded] = useState(false);
  const handleLoad = useCallback(() => setLoaded(true), []);
  useEffect(() => {
    setLoaded(false);
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) setLoaded(true);
  }, [src]);
  const showImg = !!src && !failed;
  return (
    <span aria-hidden="true" className="relative grid h-11 w-11 flex-none place-items-center overflow-hidden rounded-lg border border-solid border-[color:var(--line)] bg-white">
      {showImg ? (
        <>
          {!loaded && <Bone className="absolute inset-0 !rounded-none" />}
          <img
            key={src}
            ref={imgRef}
            src={src}
            alt=""
            width={44}
            height={44}
            decoding="async"
            loading="lazy"
            draggable={false}
            referrerPolicy="no-referrer"
            onLoad={handleLoad}
            onError={onError}
            className={`absolute inset-0 h-full w-full select-none object-contain p-0.5 transition-opacity duration-300 motion-reduce:transition-none ${loaded ? 'opacity-100' : 'opacity-0'}`}
          />
        </>
      ) : needFetch && isLoading ? (
        <Bone className="absolute inset-0 !rounded-none" />
      ) : (
        <span className="grid h-full w-full place-items-center bg-[color:var(--soft)] text-[color:var(--mut)]">
          <Icon size={18} />
        </span>
      )}
    </span>
  );
});

const Highlight = memo(({ text, term }) => {
  const lower = term ? text.toLowerCase() : '';
  const i = term && lower.length === text.length ? lower.indexOf(term) : -1;
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark className="rounded-sm bg-[#39ff88]/45 text-inherit">{text.slice(i, i + term.length)}</mark>
      {text.slice(i + term.length)}
    </>
  );
});

const SearchBar = memo(({
  onSearch, label, placeholder, t, className = '', autoFocus = false, onDone, bare = false, popular = false, suggest = EMPTY,
}) => {
  const navigate = useNavigate();
  const userId = useAuthStore((s) => s.userId);
  const lastSubmit = useRef(0);
  const inputId = useId();
  const listId = useId();
  const formRef = useRef(null);
  const inputRef = useRef(null);
  const [value, setValue] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const clean = cleanText(value, SEARCH_MAX);
  const needle = clean.toLowerCase();
  const debounced = useDebouncedValue(needle, SEARCH_DEBOUNCE_MS);
  const term = needle.length >= SEARCH_MIN ? debounced : '';
  const longEnough = needle.length >= SEARCH_MIN;

  useEffect(() => { setActive(-1); }, [term]);

  const closeList = useCallback(() => setOpen(false), []);
  useDismiss(open, closeList, formRef);

  const { data: index = EMPTY, isLoading, isError } = useQuery({
    queryKey: ['nav-search-index', userId ?? 'anon'],
    queryFn: fetchSearchIndex,
    enabled: open && (longEnough || popular),
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    retry: false,
    refetchOnWindowFocus: false,
  });

  const groups = useMemo(() => {
    if (term.length < SEARCH_MIN) return EMPTY;
    const out = [];
    for (const kind of SEARCH_KINDS) {
      const items = [];
      for (const r of index) {
        if (r.kind === kind && r.q.includes(term)) {
          items.push(r);
          if (items.length >= SEARCH_PER_GROUP) break;
        }
      }
      if (items.length) out.push({ kind, items });
    }
    return out;
  }, [index, term]);

  const popularGroups = useMemo(() => {
    if (!popular || !index.length) return EMPTY;
    const out = [];
    for (const [kind, cap] of POPULAR_PLAN) {
      const items = index.filter((r) => r.kind === kind).sort((a, b) => b.pop - a.pop).slice(0, cap);
      if (items.length) out.push({ kind, items });
    }
    return out;
  }, [index, popular]);

  const view = longEnough ? groups : popularGroups;
  const flat = useMemo(() => view.flatMap((g) => g.items), [view]);
  const typing = longEnough && (needle !== term || isLoading);
  const showList = open && (needle.length > 0 || popular);

  const change = useCallback((e) => {
    setValue(e.target.value.slice(0, SEARCH_MAX));
    setOpen(true);
  }, []);

  const clear = useCallback(() => {
    setValue('');
    setActive(-1);
    setOpen(false);
    inputRef.current?.focus();
  }, []);

  const go = useCallback((path) => {
    setOpen(false);
    onDone?.();
    navigate(safeInternalPath(path));
  }, [navigate, onDone]);

  const submit = useCallback((e) => {
    e.preventDefault();
    const now = Date.now();
    if (now - lastSubmit.current < 400) return;
    lastSubmit.current = now;
    if (active >= 0 && flat[active]) { go(flat[active].path); return; }
    if (clean) {
      setOpen(false);
      onDone?.();
      onSearch(clean);
    }
  }, [active, flat, go, clean, onSearch, onDone]);

  const onKeyDown = useCallback((e) => {
    if (e.key === 'ArrowDown') {
      if (!flat.length) return;
      e.preventDefault();
      setOpen(true);
      setActive((i) => (i + 1) % flat.length);
    } else if (e.key === 'ArrowUp') {
      if (!flat.length) return;
      e.preventDefault();
      setActive((i) => (i <= 0 ? flat.length - 1 : i - 1));
    } else if (e.key === 'Home' && showList && flat.length) {
      if (e.currentTarget.selectionStart === 0) { e.preventDefault(); setActive(0); }
    } else if (e.key === 'End' && showList && flat.length) {
      if (e.currentTarget.selectionStart === e.currentTarget.value.length) { e.preventDefault(); setActive(flat.length - 1); }
    } else if (e.key === 'Escape') {
      if (showList) setOpen(false);
      else if (value) { e.preventDefault(); setValue(''); }
    }
  }, [flat.length, showList, value]);

  const keepFocus = useCallback((e) => e.preventDefault(), []);
  const afterNav = useCallback(() => { setOpen(false); onDone?.(); }, [onDone]);

  let offset = 0;

  const listClass = bare
    ? 'absolute inset-x-0 top-full mt-2 max-h-[60vh]'
    : 'absolute inset-x-0 top-full mt-3 max-h-[26rem]';

  return (
    <form ref={formRef} role="search" onSubmit={submit} className={`group relative ${className}`}>
      <label htmlFor={inputId} className={SR_ONLY}>{label}</label>
      <LuSearch aria-hidden="true" size={20} className="pointer-events-none absolute start-3.5 top-1/2 z-10 -translate-y-1/2 text-[color:var(--mut)] transition-colors duration-150 group-focus-within:text-[color:var(--txt)]" />
      <input
        ref={inputRef}
        id={inputId}
        type="search"
        role="combobox"
        aria-expanded={showList}
        aria-controls={showList ? listId : undefined}
        aria-autocomplete="list"
        aria-activedescendant={showList && active >= 0 ? `${listId}-o${active}` : undefined}
        aria-busy={typing}
        value={value}
        onChange={change}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onKeyDown={onKeyDown}
        maxLength={SEARCH_MAX}
        enterKeyHint="search"
        inputMode="search"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        autoFocus={autoFocus}
        placeholder={placeholder}
        className={bare ? SEARCH_INPUT_BARE : SEARCH_INPUT}
      />
      <div className="absolute end-1.5 top-1/2 z-10 flex -translate-y-1/2 items-center gap-0.5">
        {typing && (
          <span role="status" className="grid h-8 w-6 place-items-center">
            <span className={SR_ONLY}>{t('searchLoading')}</span>
            <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-solid border-[color:var(--mut)] border-t-transparent motion-reduce:animate-none" />
          </span>
        )}
        {value && (
          <button type="button" onClick={clear} onMouseDown={keepFocus} aria-label={t('clearSearch')} title={t('clearSearch')} className={ICON_BTN_SM}>
            <LuX aria-hidden="true" size={16} />
          </button>
        )}
      </div>
      {showList && (
        <div data-nv-popup data-lenis-prevent="" id={listId} role="listbox" aria-label={label} className={`${bare ? BARE_LIST : POPUP} nav-scroll overflow-y-auto ${listClass}`}>
          {!longEnough && !popular && <p role="status" className={`${T.body} px-4 py-4 text-[color:var(--mut)]`}>{t('searchHint')}</p>}
          {!longEnough && popular && <p className={POPUP_LABEL}>{t('popular')}</p>}
          {!longEnough && popular && suggest.length > 0 && (
            <div role="presentation" className="flex flex-wrap gap-1.5 border-b border-solid border-[color:var(--line)] px-3 py-2.5">
              {suggest.slice(0, 6).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  tabIndex={-1}
                  onMouseDown={keepFocus}
                  onClick={() => go(categoryRoute(c.id))}
                  className={`inline-flex h-8 max-w-full select-none items-center gap-1.5 rounded-full border border-solid border-[color:var(--bd)] bg-[color:var(--soft)] px-2.5 text-xs font-semibold leading-4 text-[color:var(--txt)] transition-[background-color,transform] duration-150 hover:bg-[color:var(--hover)] active:scale-95 ${MOTION_SAFE} ${FOCUS}`}
                >
                  <CategoryIcon name={c.name} className="h-4 w-4" />
                  <span className="min-w-0 truncate">{c.name}</span>
                </button>
              ))}
            </div>
          )}
          {!longEnough && popular && !isLoading && flat.length === 0 && suggest.length === 0 && <p role="status" className={`${T.body} px-4 py-4 text-[color:var(--mut)]`}>{t('searchHint')}</p>}
          {(longEnough ? typing : popular && isLoading) && flat.length === 0 && (
            <div role="status" className="space-y-1 p-2">
              <span className={SR_ONLY}>{t('searchLoading')}</span>
              {SKELETON_ADDR.map((i) => (
                <div key={i} className="flex min-h-14 items-center gap-3 rounded-lg px-2 py-1.5">
                  <Bone className="h-11 w-11 flex-none" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <Bone className={`h-3.5 ${WIDTHS_TITLE[i]}`} />
                    <Bone className="h-3 w-20" />
                  </div>
                </div>
              ))}
            </div>
          )}
          {longEnough && !typing && (isError || flat.length === 0) && <NoResults t={t} />}
          {view.map((g) => {
            const Icon = SEARCH_ICONS[g.kind];
            const start = offset;
            offset += g.items.length;
            return (
              <div key={g.kind} role="presentation">
                {longEnough && <p className={POPUP_LABEL}>{t(SEARCH_GROUP_LABEL[g.kind])}</p>}
                {g.items.map((r, i) => {
                  const idx = start + i;
                  const on = idx === active;
                  return (
                    <Link
                      key={r.key}
                      to={safeInternalPath(r.path)}
                      id={`${listId}-o${idx}`}
                      role="option"
                      aria-selected={on}
                      tabIndex={-1}
                      onMouseDown={keepFocus}
                      onClick={afterNav}
                      onPointerEnter={() => setActive(idx)}
                      className={`${POPUP_ROW} min-h-14 gap-3 px-3 py-2 active:scale-[.99] ${on ? 'bg-[color:var(--hover)]' : ''}`}
                    >
                      <SearchThumb kind={r.kind} id={r.id} raw={r.img} Icon={Icon} />
                      <span className="min-w-0 flex-1">
                        <span className={`block truncate ${T.body}`}><Highlight text={r.label} term={term} /></span>
                        {r.sub && <span className={`block truncate ${T.micro} text-[color:var(--mut)]`}>{r.sub}</span>}
                      </span>
                      <LuChevronRight aria-hidden="true" size={16} className="flex-none text-[color:var(--mut)] rtl:rotate-180" />
                    </Link>
                  );
                })}
              </div>
            );
          })}
          {clean && longEnough && (
            <button
              type="button"
              tabIndex={-1}
              onMouseDown={keepFocus}
              onClick={() => { setOpen(false); onDone?.(); onSearch(clean); }}
              className={`${POPUP_ROW} min-h-11 gap-2 border-t-2 border-solid border-[color:var(--line)] px-4 ${T.caption} text-[color:var(--acc)]`}
            >
              <LuSearch aria-hidden="true" size={15} className="flex-none" />
              <span className="min-w-0 truncate">{t('searchAll')} “{clean}”</span>
            </button>
          )}
        </div>
      )}
    </form>
  );
});

const LangToggle = memo(({ language, onChange, label }) => {
  const other = language === 'ar' ? 'en' : 'ar';
  const click = useCallback(() => onChange(other), [onChange, other]);
  return (
    <button
      type="button"
      onClick={click}
      lang={other}
      aria-label={`${label}: ${LANGUAGE_NAMES[other]}`}
      title={LANGUAGE_NAMES[other]}
      className={`${BRAND_BTN} ${BRAND_CHIP} !h-8 !min-w-0 gap-1.5 !rounded-lg !px-2 !text-xs !font-bold`}
    >
      <LuLanguages aria-hidden="true" size={15} />
      <span>{LANGUAGE_NAMES[other]}</span>
    </button>
  );
});

const AccountMenu = memo(({ onLogout, busy, active, t }) => {
  const { pathname } = useLocation();
  const wrapRef = useRef(null);
  const btnRef = useRef(null);
  const listId = useId();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const toggle = useCallback(() => setOpen((v) => !v), []);
  const logout = useCallback(() => { setOpen(false); onLogout(); }, [onLogout]);

  useDismiss(open, close, wrapRef, btnRef);
  useEffect(() => { setOpen(false); }, [pathname]);

  return (
    <div ref={wrapRef} className="relative flex-none">
      <button
        ref={btnRef}
        type="button"
        onClick={toggle}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={t('hiCustomer')}
        title={t('account')}
        className={`${BRAND_BTN} ${open || active ? BRAND_ON : ''}`}
      >
        <LuUser aria-hidden="true" size={20} />
        <span className="hidden xl:inline">{t('hiCustomer')}</span>
        <LuChevronDown aria-hidden="true" size={14} className={`hidden transition-transform duration-150 motion-reduce:transition-none xl:inline ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <Popup plain id={listId} role="menu" aria-label={t('account')} className="absolute end-0 top-full mt-2 min-w-[13rem] p-1.5">
          <Link to="/account" role="menuitem" className={`${POPUP_ROW} min-h-11 gap-3 rounded-lg px-3 ${T.body}`}>
            <LuUser aria-hidden="true" size={18} className="flex-none" />
            <span>{t('account')}</span>
          </Link>
          <button type="button" role="menuitem" onClick={logout} disabled={busy} aria-busy={busy} className={`${POPUP_ROW} min-h-11 gap-3 rounded-lg px-3 ${T.body} disabled:opacity-50`}>
            <LuLogOut aria-hidden="true" size={18} className="flex-none" />
            <span>{t('logout')}</span>
          </button>
        </Popup>
      )}
    </div>
  );
});

const HeaderLink = memo(({ to, Icon, label, active }) => (
  <Link
    to={to}
    aria-label={label}
    aria-current={active ? 'page' : undefined}
    title={label}
    className={`${BRAND_BTN} ${active ? BRAND_ON : ''}`}
  >
    <Icon aria-hidden="true" size={20} />
    <span className="hidden xl:inline">{label}</span>
  </Link>
));

const AddressOption = memo(({ address, active, onPick, defaultLabel }) => {
  const choose = useCallback(() => onPick(address.id), [onPick, address.id]);
  const title = [address.street, address.building].filter(Boolean).join(', ') || address.city || '—';
  const sub = [address.city, address.state].filter(Boolean).join(', ');
  return (
    <li role="presentation">
      <button
        type="button"
        role="option"
        aria-selected={active}
        onClick={choose}
        className={`${POPUP_ROW} min-h-12 gap-3 rounded-lg px-3 py-2 ${active ? 'bg-[color:var(--hover)]' : ''}`}
      >
        <span className={`grid h-8 w-8 flex-none place-items-center rounded-full border-2 border-solid ${active ? ACTIVE_PILL : 'border-[color:var(--soft)] bg-[color:var(--soft)] text-[color:var(--txt)]'}`}>
          {active ? <LuCheck aria-hidden="true" size={15} strokeWidth={3} /> : <LuMapPin aria-hidden="true" size={15} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className={`block truncate ${active ? T.strong : T.body}`}>{title}</span>
          {sub && <span className={`block truncate ${T.micro} text-[color:var(--mut)]`}>{sub}</span>}
        </span>
        {address.isDefault && (
          <span className={`flex-none rounded-full border-2 border-solid px-2 py-0.5 text-[10px] font-bold leading-4 ${ACTIVE_PILL}`}>{defaultLabel}</span>
        )}
      </button>
    </li>
  );
});

const DeliverMenu = memo(({ addresses, selected, loading, onSelect, onManage, t }) => {
  const { pathname } = useLocation();
  const wrapRef = useRef(null);
  const btnRef = useRef(null);
  const listId = useId();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const toggle = useCallback(() => setOpen((v) => !v), []);
  const choose = useCallback((id) => { setOpen(false); onSelect(id); btnRef.current?.focus(); }, [onSelect]);
  const manage = useCallback(() => { setOpen(false); onManage(); }, [onManage]);

  useDismiss(open, close, wrapRef, btnRef);
  useEffect(() => { setOpen(false); }, [pathname]);

  const headline = loading
    ? t('addressLoading')
    : selected
      ? ([selected.city || selected.state, selected.street].filter(Boolean).join(' • ') || '—')
      : t('addAddress');
  const hasAddresses = addresses.length > 0;

  return (
    <div ref={wrapRef} className="relative min-w-0 flex-none">
      <button
        ref={btnRef}
        type="button"
        onClick={toggle}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open && hasAddresses ? listId : undefined}
        aria-label={`${t('deliverTo')}: ${headline}`}
        aria-busy={loading}
        className={`${BRAND_BTN} max-w-[10rem] !justify-start text-start lg:max-w-[15rem] ${open ? BRAND_ON : ''}`}
      >
        <LuMapPin aria-hidden="true" size={20} className="flex-none" />
        {loading
          ? <Bone className="hidden h-4 w-20 lg:block" />
          : <span className="hidden min-w-0 truncate lg:block">{headline}</span>}
        <LuChevronDown aria-hidden="true" size={14} className={`flex-none transition-transform duration-150 motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <Popup className="absolute start-0 top-full mt-3 w-[min(20rem,calc(100vw-1.5rem))]">
          <p className={POPUP_LABEL}>{t('chooseAddress')}</p>
          {loading && !hasAddresses ? (
            <AddressSkeleton label={t('loading')} />
          ) : hasAddresses ? (
            <ul id={listId} role="listbox" aria-label={t('chooseAddress')} className="nav-scroll max-h-72 overflow-y-auto p-1.5">
              {addresses.map((a) => (
                <AddressOption key={a.id} address={a} active={selected?.id === a.id} onPick={choose} defaultLabel={t('defaultTag')} />
              ))}
            </ul>
          ) : (
            <p className={`px-4 py-5 ${T.body} text-[color:var(--mut)]`}>{t('noAddresses')}</p>
          )}
          <button
            type="button"
            onClick={manage}
            className={`${POPUP_ROW} min-h-12 gap-2 border-t-2 border-solid border-[color:var(--line)] bg-[color:var(--soft)] px-4 ${T.strong}`}
          >
            {hasAddresses ? <LuChevronRight aria-hidden="true" size={15} className="rtl:rotate-180" /> : <LuPlus aria-hidden="true" size={15} />}
            {hasAddresses ? t('manageAddresses') : t('addAddress')}
          </button>
        </Popup>
      )}
    </div>
  );
});

const CountBadge = memo(({ count }) => {
  const ref = useRef(null);
  useEnter(ref, BADGE_FROM, BADGE_TO);
  return (
    <span
      ref={ref}
      aria-hidden="true"
      dir="ltr"
      className="absolute -end-2.5 -top-2 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#e11d48] px-1 text-[10px] font-bold leading-none tabular-nums text-white ring-2 ring-[color:var(--brand)]"
    >
      {count > 99 ? '99+' : count}
    </span>
  );
});

const CartLink = memo(({ count, label, active }) => (
  <Link
    to="/cart"
    aria-label={count > 0 ? `${label} (${count})` : label}
    aria-current={active ? 'page' : undefined}
    title={label}
    className={`${BRAND_BTN} ${active ? BRAND_ON : ''}`}
  >
    <span className="relative inline-flex">
      <LuShoppingCart aria-hidden="true" size={22} />
      {count > 0 && <CountBadge key={count} count={count} />}
    </span>
    <span className="hidden xl:inline">{label}</span>
  </Link>
));

const NotificationItem = memo(({ n, onDelete, removeLabel }) => (
  <div className={`flex items-start gap-3 border-b-2 border-solid border-[color:var(--line)] px-4 py-3 transition-colors duration-150 last:border-b-0 hover:bg-[color:var(--hover)] ${!n.read ? 'bg-[color:var(--soft)] [border-inline-start:4px_solid_var(--acc)]' : ''}`}>
    <div className="min-w-0 flex-1">
      <p className={`truncate ${!n.read ? T.strong : T.body}`}>{n.title}</p>
      <p className={`mt-0.5 line-clamp-2 ${T.caption} font-medium text-[color:var(--mut)]`}>{n.message}</p>
      <p className={`mt-1.5 ${T.micro} text-[color:var(--mut)]`}>{formatTime(n.timestamp)}</p>
    </div>
    <button type="button" onClick={() => onDelete(n.id)} aria-label={removeLabel} title={removeLabel} className={ICON_BTN_SM}>
      <LuX aria-hidden="true" size={14} />
    </button>
  </div>
));

const Sparkle = ({ x, y, s = 1, delay = 0, fill = '#39ff88' }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path
      className="nav-twinkle" style={{ animationDelay: `${delay}s` }}
      d="M0 -9 C1 -3 3 -1 9 0 C3 1 1 3 0 9 C-1 3 -3 1 -9 0 C-3 -1 -1 -3 0 -9 Z"
      fill={fill} stroke="var(--txt)" strokeWidth="1.6" strokeLinejoin="round"
    />
  </g>
);

const EmptyBellArt = memo(() => (
  <svg viewBox="0 0 240 200" className="h-36 w-auto max-w-full" aria-hidden="true" focusable="false" fill="none">
    <circle cx="120" cy="96" r="80" fill="var(--soft)" />
    <circle className="nav-orbit" cx="120" cy="96" r="58" stroke="var(--acc)" strokeOpacity=".5" strokeWidth="2" strokeDasharray="4 7" />
    <ellipse cx="120" cy="178" rx="52" ry="6" fill="var(--txt)" opacity=".12" />
    <Sparkle x={44} y={62} />
    <Sparkle x={198} y={48} s={0.7} delay={0.8} fill="var(--card)" />
    <Sparkle x={204} y={134} s={0.9} delay={1.4} />
    <circle cx="38" cy="130" r="5" fill="var(--card)" stroke="var(--txt)" strokeWidth="2" />
    <g className="nav-float" stroke="var(--txt)" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
      <path d="M120 44v-8" />
      <path d="M120 44c-26 0-40 20-40 44v26l-12 16h104l-12-16V88c0-24-14-44-40-44Z" fill="var(--card)" />
      <path d="M92 70c4-10 12-16 22-18" strokeWidth="3.5" />
      <path d="M104 146a16 16 0 0 0 32 0" fill="var(--soft)" />
      <circle cx="154" cy="64" r="15" fill="#39ff88" />
      <path d="M147 64l5 5 9-10" />
    </g>
  </svg>
));

const EmptySearchArt = memo(() => (
  <svg viewBox="0 0 240 170" className="h-32 w-auto max-w-full" aria-hidden="true" focusable="false" fill="none">
    <circle cx="120" cy="82" r="68" fill="var(--soft)" />
    <circle className="nav-orbit" cx="120" cy="82" r="50" stroke="var(--acc)" strokeOpacity=".5" strokeWidth="2" strokeDasharray="4 7" />
    <ellipse cx="120" cy="156" rx="46" ry="6" fill="var(--txt)" opacity=".12" />
    <Sparkle x={40} y={52} />
    <Sparkle x={202} y={40} s={0.7} delay={0.8} fill="var(--card)" />
    <Sparkle x={198} y={120} s={0.8} delay={1.4} />
    <circle cx="34" cy="116" r="4.5" fill="var(--card)" stroke="var(--txt)" strokeWidth="2" />
    <g transform="rotate(-10 78 96)" stroke="var(--txt)" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round">
      <rect x="52" y="64" width="52" height="64" rx="8" fill="var(--card)" />
      <path d="M62 82h28M62 94h20M62 106h24" strokeWidth="3" strokeOpacity=".45" />
    </g>
    <g className="nav-float" stroke="var(--txt)" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
      <path d="M146 114l18 18" strokeWidth="9" />
      <circle cx="124" cy="92" r="30" fill="var(--card)" />
      <path d="M108 78c4-5 9-7 14-7" strokeWidth="3" strokeOpacity=".5" />
      <circle cx="114" cy="88" r="2.6" fill="var(--txt)" stroke="none" />
      <circle cx="134" cy="88" r="2.6" fill="var(--txt)" stroke="none" />
      <path d="M113 106c3-5 7-7 11-7s8 2 11 7" strokeWidth="3.5" />
      <circle cx="153" cy="64" r="13" fill="#39ff88" />
      <path d="M148 59l10 10M158 59l-10 10" strokeWidth="3.5" />
    </g>
  </svg>
));

const NoResults = memo(({ t }) => (
  <div role="status" className="flex flex-col items-center gap-1 px-6 pb-6 pt-4 text-center">
    <EmptySearchArt />
    <p className={`mt-1 ${T.strong}`}>{t('searchNoResults')}</p>
    <p className={`max-w-[15rem] ${T.caption} font-medium text-[color:var(--mut)] [text-wrap:balance]`}>{t('searchNoResultsHint')}</p>
  </div>
));

const NotificationList = memo(({ notifications, loading, onDelete, t }) => {
  if (loading) return <NotifSkeleton label={t('loading')} />;
  if (!notifications.length) {
    return (
      <div className="flex flex-col items-center gap-1.5 px-6 pb-8 pt-6 text-center">
        <EmptyBellArt />
        <p className={`mt-1 ${T.title}`}>{t('allCaughtUp')}</p>
        <p className={`max-w-[16rem] ${T.caption} font-medium text-[color:var(--mut)] [text-wrap:balance]`}>{t('emptyNotifHint')}</p>
      </div>
    );
  }
  const removeLabel = t('removeNotification');
  return notifications.map((n) => <NotificationItem key={n.id} n={n} onDelete={onDelete} removeLabel={removeLabel} />);
});

const NotifHeader = memo(({ unread, onClose, t }) => (
  <div className="flex items-center justify-between gap-3 border-b-2 border-solid border-[color:var(--line)] bg-[color:var(--soft)] px-4 py-3">
    <div>
      <p className={T.strong}>{t('notifications')}</p>
      {unread > 0 && <p className={`${T.caption} text-[color:var(--mut)]`}><span dir="ltr" className="tabular-nums">{unread}</span> {t('unread')}</p>}
    </div>
    <button type="button" onClick={onClose} aria-label={t('closeNotifications')} title={t('closeNotifications')} className={ICON_BTN_SM}>
      <LuX aria-hidden="true" size={16} />
    </button>
  </div>
));

const NotifPanel = memo(({ className, unread, notifications, loading, onClose, onDelete, t }) => (
  <Popup role="dialog" aria-label={t('notifications')} className={className}>
    <NotifHeader unread={unread} onClose={onClose} t={t} />
    <div className="nav-scroll max-h-[340px] overflow-y-auto">
      <NotificationList notifications={notifications} loading={loading} onDelete={onDelete} t={t} />
    </div>
  </Popup>
));

const mainLinkClass = ({ isActive }) => `${MAIN_LINK} ${isActive ? MAIN_ACTIVE : ''}`;
const EDGE_BTN = `absolute top-1/2 z-10 grid h-9 w-9 -translate-y-1/2 cursor-pointer place-items-center rounded-full border-2 border-solid border-[color:var(--line)] bg-[color:var(--card)] text-[color:var(--txt)] [box-shadow:0_4px_12px_-4px_rgba(5,46,30,.35)] transition-[background-color,transform,border-color] duration-150 hover:border-[color:var(--bd)] hover:bg-[color:var(--hover)] active:scale-90 ${MOTION_SAFE} ${FOCUS}`;

const SubNav = memo(({ items, categories, loading, activeId, rtl, t }) => {
  const scrollRef = useRef(null);
  const [edges, setEdges] = useState({ prev: false, next: false });

  const update = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const pos = Math.abs(el.scrollLeft);
    const prev = pos > 2;
    const next = pos + el.clientWidth < el.scrollWidth - 2;
    setEdges((cur) => (cur.prev === prev && cur.next === next ? cur : { prev, next }));
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return undefined;
    let raf = 0;
    const schedule = () => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => { raf = 0; update(); });
    };
    update();
    el.addEventListener('scroll', schedule, { passive: true });
    let observer = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(schedule);
      observer.observe(el);
    }
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      el.removeEventListener('scroll', schedule);
      if (observer) observer.disconnect();
    };
  }, [update, items.length, categories.length, loading]);

  const step = useCallback((forward) => {
    const el = scrollRef.current;
    if (!el) return;
    const amount = Math.max(200, Math.round(el.clientWidth * 0.6));
    const sign = (forward ? 1 : -1) * (rtl ? -1 : 1);
    el.scrollBy({ left: sign * amount, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }, [rtl]);

  const prev = useCallback(() => step(false), [step]);
  const next = useCallback(() => step(true), [step]);

  const showCategories = loading || categories.length > 0;

  return (
    <div className="border-b-2 border-solid border-[color:var(--line)] bg-[color:var(--card)]">
      <div data-nv-swap="" className="mx-auto max-w-[120rem] px-4 lg:px-6">
        <div className="relative">
          {edges.prev && (
            <button type="button" onClick={prev} aria-label={t('scrollPrev')} title={t('scrollPrev')} className={`${EDGE_BTN} start-0`}>
              <LuChevronLeft aria-hidden="true" size={18} className="rtl:rotate-180" />
            </button>
          )}
          <nav ref={scrollRef} aria-label={t('mainNav')} className="nv-hide flex h-14 min-w-0 items-center gap-1.5 overflow-x-auto">
            {items.map(({ key, path, name }) => (
              <NavLink key={key} to={path} end={path === '/'} className={mainLinkClass}>{name}</NavLink>
            ))}
            {showCategories && <span aria-hidden="true" className="mx-2 h-5 w-0.5 flex-none rounded-full bg-[color:var(--bd)]" />}
            {loading ? (
              <SubNavSkeleton label={t('loading')} />
            ) : categories.map((c) => (
              <Link
                key={c.id}
                to={categoryRoute(c.id)}
                aria-current={activeId === c.id ? 'page' : undefined}
                className={`${CAT_LINK} ${activeId === c.id ? CAT_ACTIVE : ''}`}
              >
                <CategoryIcon name={c.name} className="h-5 w-5" />
                <span>{c.name}</span>
              </Link>
            ))}
          </nav>
          {edges.next && (
            <button type="button" onClick={next} aria-label={t('scrollNext')} title={t('scrollNext')} className={`${EDGE_BTN} end-0`}>
              <LuChevronRight aria-hidden="true" size={18} className="rtl:rotate-180" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
});

const MobileCategories = memo(({ categories, loading, activeId, dir, lang, tone, t }) => (
  <section
    dir={dir}
    lang={lang}
    aria-label={t('browseCategories')}
    className={`${tone} nv-bar relative z-40 border-b border-solid border-[color:var(--line)] bg-[color:var(--card)]`}
  >
    <div data-nv-swap="" className="px-3 pb-2 pt-2">
      <h2 className="mb-1.5 flex items-center gap-1.5 text-[13px] font-bold leading-5 text-[color:var(--txt)]">
        <LuLayoutGrid aria-hidden="true" size={15} className="flex-none text-[color:var(--acc)]" />
        <span className="min-w-0 truncate">{t('allCategories')}</span>
      </h2>
      {loading ? (
        <SkeletonRegion label={t('loading')} className="flex gap-2 overflow-hidden">
          {SKELETON_LIST.map((i) => (
            <div key={i} className="flex w-[3.75rem] flex-none flex-col items-center gap-1.5">
              <Bone className="h-12 w-12 !rounded-xl" />
              <Bone className="h-2.5 w-10" />
            </div>
          ))}
        </SkeletonRegion>
      ) : (
        <nav aria-label={t('categories')}>
          <ul className="nv-hide m-0 flex list-none snap-x gap-1.5 overflow-x-auto p-0">
            {categories.map((c) => {
              const on = activeId === c.id;
              return (
                <li key={c.id} className="flex-none snap-start">
                  <Link
                    to={categoryRoute(c.id)}
                    aria-current={on ? 'page' : undefined}
                    className={`group flex w-[3.75rem] select-none flex-col items-center gap-1 rounded-xl outline-none ${FOCUS}`}
                  >
                    <span className={`grid h-12 w-12 place-items-center rounded-xl transition-[background-color,transform] duration-150 group-active:scale-95 motion-reduce:transition-none ${on ? 'bg-[color:var(--hover)] ring-2 ring-[color:var(--acc)]' : 'bg-[color:var(--soft)]'}`}>
                      <CategoryIcon name={c.name} className="h-7 w-7" />
                    </span>
                    <span className={`line-clamp-1 w-full break-words text-center text-[11px] font-semibold leading-4 ${on ? 'text-[color:var(--acc)]' : 'text-[color:var(--txt)]'}`}>{c.name}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </div>
  </section>
));

const MobileSearchRow = memo(({ onSearch, categories, dir, lang, tone, t }) => (
  <div dir={dir} lang={lang} className={`${tone} nv-bar relative z-[55] bg-[color:var(--brand)] px-3 pb-3`}>
    <div data-nv-swap="">
      <SearchBar
        bare
        popular
        suggest={categories}
        onSearch={onSearch}
        label={t('searchLabel')}
        placeholder={t('searchPlaceholder')}
        t={t}
      />
    </div>
  </div>
));

const TabIcon = memo(({ art, active }) => {
  const ref = useRef(null);
  const ready = useRef(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const target = { scale: active ? 1.1 : 1, y: active ? -16 : 0 };
    if (!ready.current || prefersReducedMotion()) {
      gsap.set(el, target);
      ready.current = true;
      return undefined;
    }
    const tween = gsap.to(el, { ...target, duration: DS.dur.slow, ease: DS.spring, overwrite: 'auto' });
    return () => { tween.kill(); };
  }, [active]);
  return (
    <span
      ref={ref}
      className={`grid h-10 w-10 place-items-center rounded-full will-change-transform transition-[background-color,color] duration-150 ease-out motion-reduce:transition-none text-[color:var(--tab-fg)] ${active ? 'bg-[color:var(--tab-on)] ring-[6px] ring-[color:var(--tab-bg)]' : 'group-hover:bg-[color:var(--tab-hv)]'}`}
    >
      <Art name={art} on={active} className="h-7 w-7" />
    </span>
  );
});

const tabClass = `group relative flex min-h-16 min-w-0 flex-1 select-none touch-manipulation flex-col items-center justify-end gap-0.5 rounded-2xl pb-2 outline-none transition-opacity duration-150 active:opacity-70 motion-reduce:transition-none ${FOCUS_TAB}`;

const MobileTabs = memo(({ items, dir, lang, tone, label }) => (
  <nav
    dir={dir}
    lang={lang}
    aria-label={label}
    className={`${tone} pointer-events-none fixed inset-x-0 bottom-0 z-50 px-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]`}
  >
    <div data-nv-swap="" className="pointer-events-auto mx-auto flex max-w-xl items-stretch justify-around rounded-3xl border-[3px] border-solid border-[color:var(--tab-bd)] bg-[color:var(--tab-bg)] px-1 [box-shadow:0_12px_32px_-8px_rgba(5,46,30,.5)]">
      {items.map(({ key, path, art, name }) => (
        <NavLink key={key} to={path} end={path === '/'} className={tabClass}>
          {({ isActive }) => (
            <>
              <span className="grid h-10 w-10 place-items-center">
                <TabIcon art={art} active={isActive} />
              </span>
              <span className={`max-w-full truncate px-0.5 text-[11px] leading-4 transition-colors duration-150 ${isActive ? 'font-bold text-[color:var(--tab-fg)]' : 'font-medium text-[color:var(--tab-mu)] group-hover:text-[color:var(--tab-fg)]'}`}>{name}</span>
            </>
          )}
        </NavLink>
      ))}
    </div>
  </nav>
));

const DrawerLink = memo(({ to, Icon, label, active, state }) => (
  <Link
    to={to}
    state={state}
    aria-current={active ? 'page' : undefined}
    className={`${DRAWER_ROW} ${active ? DRAWER_ROW_ON : ''}`}
  >
    <Icon aria-hidden="true" size={20} className="flex-none" />
    <span className="min-w-0 flex-1 truncate">{label}</span>
    <LuChevronRight aria-hidden="true" size={15} className="flex-none opacity-60 rtl:rotate-180" />
  </Link>
));

const DrawerSection = memo(({ sectionKey, Icon, label, badge, open, onToggle, children }) => {
  const panelId = useId();
  const click = useCallback(() => onToggle(sectionKey), [onToggle, sectionKey]);
  return (
    <div className={DRAWER_BOX}>
      <button
        type="button"
        onClick={click}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        className={`${DRAWER_ROW} !rounded-none ${open ? DRAWER_ROW_ON : ''}`}
      >
        <Icon aria-hidden="true" size={20} className="flex-none" />
        <span className="min-w-0 flex-1 truncate">{label}</span>
        {badge}
        <LuChevronDown aria-hidden="true" size={16} className={`flex-none transition-transform duration-150 motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <Collapse id={panelId}>{children}</Collapse>}
    </div>
  );
});

const DrawerLanguage = memo(({ language, onChange, label }) => (
  <div role="radiogroup" aria-label={label} className="flex items-center gap-1.5">
    {LANGUAGES.map(([value, name]) => {
      const selected = value === language;
      return (
        <button
          key={value}
          type="button"
          role="radio"
          lang={value}
          aria-checked={selected}
          onClick={() => onChange(value)}
          className={`min-h-10 flex-1 cursor-pointer select-none truncate rounded-lg px-2 ${T.body} transition-[background-color,transform] duration-150 ease-out active:scale-[.97] ${MOTION_SAFE} ${FOCUS} ${selected ? 'bg-[#39ff88] !font-bold text-[#052e1e] active:bg-[#22e676]' : 'bg-[color:var(--dw-hv)] text-[color:var(--dw-fg)] active:bg-[color:var(--nb)]'}`}
        >
          {name}
        </button>
      );
    })}
  </div>
));

const DrawerThemeRow = memo(({ darkMode, onToggle, label }) => {
  const [on, setOn] = useState(darkMode);
  const pending = useRef(false);
  useEffect(() => { setOn(darkMode); }, [darkMode]);
  const click = useCallback(() => {
    if (pending.current) return;
    pending.current = true;
    setOn((v) => !v);
    window.requestAnimationFrame(() => {
      window.setTimeout(() => {
        startTransition(() => { onToggle(); });
        pending.current = false;
      }, 0);
    });
  }, [onToggle]);
  return (
    <button type="button" role="switch" aria-checked={on} onClick={click} className={`${DRAWER_ROW} touch-manipulation`}>
      <ThemeGlyph darkMode={on} size={20} />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <span aria-hidden="true" className={`relative h-6 w-11 flex-none rounded-full border-2 border-solid transition-colors duration-200 ease-out motion-reduce:transition-none ${on ? 'border-[#39ff88] bg-[#39ff88]' : 'border-[color:var(--nb)] bg-[color:var(--nb)]'}`}>
        <span className={`absolute start-0.5 top-0.5 h-4 w-4 rounded-full border-2 border-solid border-white bg-white will-change-transform transition-transform duration-200 ease-[cubic-bezier(.34,1.56,.64,1)] motion-reduce:transition-none ${on ? 'ltr:translate-x-5 rtl:-translate-x-5' : ''}`} />
      </span>
    </button>
  );
});

const MobileDrawer = memo(({
  id, dir, lang, tone, isAuthenticated, language, darkMode, loggingOut, unread, notifications, loadingNotifs,
  onClose, onLanguage, onToggleTheme, onLogout, onDeleteNotification, t,
}) => {
  const { pathname } = useLocation();
  const panelRef = useRef(null);
  const veilRef = useRef(null);
  const closeRef = useRef(null);
  const closingRef = useRef(false);
  const [section, setSection] = useState(null);
  const sign = dir === 'rtl' ? -1 : 1;
  const toggleSection = useCallback((key) => setSection((cur) => (cur === key ? null : key)), []);

  useScrollLock();
  useEffect(() => { closeRef.current?.focus(); }, []);

  useLayoutEffect(() => {
    const panel = panelRef.current;
    const veil = veilRef.current;
    if (!panel || !veil || prefersReducedMotion()) return undefined;
    const tl = gsap.timeline();
    tl.fromTo(veil, { autoAlpha: 0 }, { autoAlpha: 1, duration: DS.dur.base, ease: 'none', clearProps: 'opacity,visibility' }, 0);
    tl.fromTo(panel, { xPercent: sign * 100 }, { xPercent: 0, duration: DS.dur.slow, ease: DS.ease, force3D: true, clearProps: 'transform' }, 0);
    return () => { tl.kill(); };
  }, [sign]);

  useEffect(() => () => { gsap.killTweensOf([panelRef.current, veilRef.current]); }, []);

  const requestClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    const panel = panelRef.current;
    const veil = veilRef.current;
    if (!panel || !veil || prefersReducedMotion()) {
      onClose();
      return;
    }
    gsap.killTweensOf([panel, veil]);
    const tl = gsap.timeline({ onComplete: onClose });
    tl.to(panel, { xPercent: sign * 100, duration: DS.dur.base, ease: DS.easeIn, force3D: true }, 0);
    tl.to(veil, { autoAlpha: 0, duration: DS.dur.base, ease: 'none' }, 0);
  }, [onClose, sign]);

  const onKeyDown = useCallback((e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      requestClose();
      return;
    }
    if (e.key !== 'Tab') return;
    const nodes = panelRef.current?.querySelectorAll(FOCUSABLE);
    if (!nodes || !nodes.length) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }, [requestClose]);

  const unreadBadge = unread > 0
    ? <span dir="ltr" className="flex-none rounded-full bg-[color:var(--bad)] px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums text-white">{unread > 99 ? '99+' : unread}</span>
    : null;

  return (
    <div dir={dir} lang={lang} className={`${tone} fixed inset-0 z-[60]`}>
      <div ref={veilRef} aria-hidden="true" onClick={requestClose} className="absolute inset-0 bg-black/60" />
      <aside
        ref={panelRef}
        id={id}
        role="dialog"
        aria-modal="true"
        aria-label={t('menu')}
        data-lenis-prevent=""
        onKeyDown={onKeyDown}
        className="absolute inset-y-0 end-0 flex w-[min(21rem,88vw)] flex-col border-s-2 border-solid border-[color:var(--dw-ln)] bg-[color:var(--dw-bg)] pb-[env(safe-area-inset-bottom)] text-[color:var(--dw-fg)] shadow-2xl will-change-transform"
      >
        <div className="flex h-14 flex-none items-center justify-between gap-2 border-b-2 border-solid border-[color:var(--dw-ln)] bg-[color:var(--dw-bg)] px-3">
          <Logo heightClass="h-8" />
          <button ref={closeRef} type="button" onClick={requestClose} aria-label={t('closeMenu')} title={t('closeMenu')} className={`${BAR_BTN} !h-11 !w-11`}>
            <LuX aria-hidden="true" size={22} />
          </button>
        </div>

        <div data-nv-swap="" className="nav-scroll flex-1 space-y-2 overflow-y-auto bg-[color:var(--dw-bg)] p-3">
          {isAuthenticated ? (
            <>
              <Link
                to="/account"
                aria-current={pathname === '/account' ? 'page' : undefined}
                className={`flex items-center gap-3 rounded-xl bg-[color:var(--dw-it)] p-3 outline-none transition-[background-color,transform] duration-150 ease-out hover:bg-[color:var(--dw-hv)] active:scale-[.98] ${MOTION_SAFE} ${FOCUS}`}
              >
                <span className="grid h-11 w-11 flex-none place-items-center text-[color:var(--dw-fg)]">
                  <LuUser aria-hidden="true" size={24} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block truncate ${T.strong}`}>{t('account')}</span>
                  <span className={`block truncate ${T.caption} font-medium text-[color:var(--dw-mu)]`}>{t('viewProfile')}</span>
                </span>
                <LuChevronRight aria-hidden="true" size={16} className="flex-none rtl:rotate-180" />
              </Link>

              <DrawerLink to="/my-orders" Icon={LuPackage} label={t('orders')} active={pathname === '/my-orders'} />

              <DrawerSection sectionKey="notifications" Icon={LuBell} label={t('notifications')} badge={unreadBadge} open={section === 'notifications'} onToggle={toggleSection}>
                <div className="nav-scroll max-h-72 overflow-y-auto">
                  <NotificationList notifications={notifications} loading={loadingNotifs} onDelete={onDeleteNotification} t={t} />
                </div>
              </DrawerSection>
            </>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <Link to="/login" className={btnCls(false)}>{t('login')}</Link>
              <Link to="/signup" className={btnCls(true)}>{t('signup')}</Link>
            </div>
          )}

          <div className={`${DRAWER_BOX} space-y-2 p-3`}>
            <p className={`flex items-center gap-2 ${T.caption} text-[color:var(--dw-mu)]`}>
              <LuGlobe aria-hidden="true" size={15} />
              {t('language')}
            </p>
            <DrawerLanguage language={language} onChange={onLanguage} label={t('language')} />
          </div>

          <div className={DRAWER_BOX}>
            <DrawerThemeRow darkMode={darkMode} onToggle={onToggleTheme} label={t('darkMode')} />
          </div>
        </div>

        {isAuthenticated && (
          <div className="flex-none border-t-2 border-solid border-[color:var(--dw-ln)] bg-[color:var(--dw-bg)] p-3">
            <button type="button" onClick={onLogout} disabled={loggingOut} aria-busy={loggingOut} className={DRAWER_ROW}>
              <LuLogOut aria-hidden="true" size={20} className="flex-none" />
              <span className="min-w-0 flex-1 truncate">{t('logout')}</span>
            </button>
          </div>
        )}
      </aside>
    </div>
  );
});

const NavbarContent = ({ cartCount = 0, darkMode, toggleDarkMode }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const language = useAppLanguage();
  const isDesktop = useIsDesktop();
  const dir = languageDirection(language);
  const drawerId = useId();
  const t = useCallback((key) => getNavbarTranslation(language, key), [language]);

  const token = useAuthStore((s) => s.accessToken);
  const userId = useAuthStore((s) => s.userId);
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const isAuthenticated = !!token;
  const notifKey = useMemo(() => notifKeyFor(userId), [userId]);
  const count = Math.min(CART_MAX, Math.max(0, Math.trunc(Number(cartCount)) || 0));

  const rootRef = useRef(null);
  const notifRef = useRef(null);
  const menuBtnRef = useRef(null);
  const prevPathRef = useRef(location.pathname);
  const loggingOutRef = useRef(false);

  const [showNotifications, setShowNotifications] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [pickedId, setPickedId] = useState(readPickedAddress);
  const [loggingOut, setLoggingOut] = useState(false);

  useThemeSwap(rootRef, darkMode);
  useLangSwap(rootRef, language, dir);

  useEffect(() => {
    acquireLenis();
    return releaseLenis;
  }, []);

  const closeNotifications = useCallback(() => setShowNotifications(false), []);
  useDismiss(showNotifications, closeNotifications, notifRef);

  const openMenu = useCallback(() => setMenuOpen(true), []);
  const closeMenu = useCallback(() => {
    setMenuOpen(false);
    menuBtnRef.current?.focus();
  }, []);

  useEffect(() => {
    setShowNotifications(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname, location.search, isDesktop]);

  useEffect(() => {
    if (prevPathRef.current === '/account' && location.pathname !== '/account') {
      qc.invalidateQueries({ queryKey: ['navAddresses'] });
    }
    prevPathRef.current = location.pathname;
  }, [location.pathname, qc]);

  const handleLogout = useCallback(async () => {
    if (loggingOutRef.current) return;
    loggingOutRef.current = true;
    setLoggingOut(true);
    try {
      let refreshToken = null;
      try {
        const stored = window.localStorage.getItem('refreshToken');
        refreshToken = stored && TOKEN_PATTERN.test(stored) ? stored : null;
      } catch { }
      try {
        if (token) await api.post('/api/auth/logout', refreshToken ? { refreshToken } : {}, { timeout: LOGOUT_TIMEOUT });
      } catch { }
      clearAuth();
      clearLegacyAuth();
      clearAccountCache();
      clearClientCookie();
      clearGoogleMark();
      qc.clear();
      setPickedId(null);
      setShowNotifications(false);
      setMenuOpen(false);
      toast.success(t('loggedOut'));
      navigate('/login', { replace: true });
    } finally {
      loggingOutRef.current = false;
      setLoggingOut(false);
    }
  }, [token, clearAuth, navigate, t, qc]);

  const langBusyRef = useRef(false);

  const changeLanguage = useCallback((lang) => {
    if (!isSupportedLanguage(lang) || lang === language || langBusyRef.current) return;
    const nodes = rootRef.current ? Array.from(rootRef.current.querySelectorAll('[data-nv-swap]')) : [];
    const apply = () => {
      try { window.localStorage.setItem('appLanguage', lang); } catch { }
      document.documentElement.lang = lang;
      document.documentElement.dir = languageDirection(lang);
      window.dispatchEvent(new Event('appLanguageChanged'));
      langBusyRef.current = false;
      if (nodes.length) gsap.delayedCall(0.6, () => { gsap.set(nodes, { clearProps: CLEAR_PROPS }); });
    };
    if (!nodes.length || prefersReducedMotion()) {
      apply();
      return;
    }
    langBusyRef.current = true;
    gsap.to(nodes, {
      autoAlpha: 0, y: -4, duration: DS.dur.fast, ease: DS.easeIn, overwrite: 'auto', force3D: true, onComplete: apply,
    });
  }, [language]);

  const handleSearch = useCallback((q) => {
    const safe = cleanText(q, SEARCH_MAX);
    if (!safe) return;
    navigate(`${SEARCH_ROUTE}?q=${encodeURIComponent(safe)}`);
  }, [navigate]);

  const { data: notifications = EMPTY, isLoading: loadingNotifs } = useQuery({
    queryKey: notifKey,
    queryFn: async ({ signal }) => {
      const res = await api.get('/api/notifications/users', { signal, timeout: REQUEST_TIMEOUT });
      const list = res.data?.content || res.data || [];
      return (Array.isArray(list) ? list : [])
        .filter((n) => n && typeof n === 'object' && n.id != null && ID_PATTERN.test(String(n.id)))
        .slice(0, NOTIF_MAX)
        .map(toNavNotification);
    },
    enabled: isAuthenticated,
    refetchInterval: NOTIF_POLL,
    refetchIntervalInBackground: false,
    staleTime: 30000,
    refetchOnWindowFocus: false,
    retry: (c, err) => err?.response?.status !== 401 && c < 2,
  });
  const unreadCount = useMemo(() => notifications.reduce((c, n) => (n.read ? c : c + 1), 0), [notifications]);

  const { data: addresses = EMPTY, isLoading: loadingAddresses } = useQuery({
    queryKey: ['navAddresses', userId ?? 'anon'],
    queryFn: async ({ signal }) => {
      const res = await api.get('/api/users/addresses', { signal, timeout: REQUEST_TIMEOUT });
      const raw = res.data?.content ?? res.data ?? [];
      return (Array.isArray(raw) ? raw : [])
        .filter((a) => a && typeof a === 'object' && a.id != null && ID_PATTERN.test(String(a.id)))
        .slice(0, ADDRESS_MAX)
        .map(toNavAddress);
    },
    enabled: isAuthenticated && isDesktop,
    staleTime: ADDRESS_STALE,
    refetchOnWindowFocus: false,
    retry: (c, err) => err?.response?.status !== 401 && c < 1,
  });

  const selectedAddress = useMemo(
    () => addresses.find((a) => a.id === pickedId) || addresses.find((a) => a.isDefault) || addresses[0] || null,
    [addresses, pickedId],
  );

  const selectAddress = useCallback((id) => {
    if (!ID_PATTERN.test(String(id))) return;
    setPickedId(id);
    try { window.localStorage.setItem(DELIVER_KEY, id); } catch { }
  }, []);
  const manageAddresses = useCallback(() => navigate('/account', { state: ADDRESSES_STATE }), [navigate]);

  const { data: categories = EMPTY, isLoading: loadingCats } = useQuery({
    queryKey: ['categories'],
    queryFn: async ({ signal }) => {
      const res = await api.get('/api/categories', { signal, timeout: REQUEST_TIMEOUT });
      const raw = res.data?.content || res.data?.data || res.data || [];
      const out = [];
      for (const c of (Array.isArray(raw) ? raw : []).slice(0, CATEGORY_MAX)) {
        if (!c || typeof c !== 'object' || c.deleted || c.active === false) continue;
        const id = c.id ?? c._id;
        const name = cleanText(c.name ?? c.categoryName ?? c.title, 40);
        if (id != null && ID_PATTERN.test(String(id)) && name) out.push({ id: String(id), name });
      }
      return out;
    },
    enabled: isAuthenticated,
    staleTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: (c, err) => err?.response?.status !== 401 && c < 1,
  });

  const deleteNotification = useCallback(async (id) => {
    if (!ID_PATTERN.test(String(id))) return;
    try {
      await api.delete(`/api/notifications/users/${encodeURIComponent(id)}`, { timeout: REQUEST_TIMEOUT });
      qc.setQueryData(notifKey, (old) => (old ? old.filter((n) => n.id !== String(id)) : []));
      toast.success(t('notificationRemoved'));
    } catch { toast.error(t('failedToDelete')); }
  }, [qc, t, notifKey]);

  const toggleNotifications = useCallback(() => setShowNotifications((v) => !v), []);

  const navItems = useMemo(
    () => (isAuthenticated ? AUTH_ITEMS : GUEST_ITEMS).map((i) => ({ ...i, name: t(i.key) })),
    [isAuthenticated, t],
  );
  const barItems = useMemo(() => navItems.filter((i) => i.key !== 'account'), [navItems]);
  const tabItems = isAuthenticated ? barItems : navItems;

  const tone = darkMode ? 'nv nv-dark' : 'nv';
  const toastStyle = useMemo(() => ({
    ...TOAST_STYLE,
    fontFamily: language === 'ar' ? "'Cairo', ui-sans-serif, system-ui, sans-serif" : "'Poppins', ui-sans-serif, system-ui, sans-serif",
  }), [language]);
  const hasUnread = unreadCount > 0;
  const notificationsLabel = t('notifications');
  const unreadLabel = t('unread');
  const bellLabel = hasUnread ? `${notificationsLabel} (${unreadCount} ${unreadLabel})` : notificationsLabel;
  const menuLabel = hasUnread ? `${t('openMenu')} (${unreadCount} ${unreadLabel})` : t('openMenu');
  const activeCat = useMemo(() => {
    const m = CATEGORY_PATH.exec(location.pathname);
    if (!m) return '';
    try { return decodeURIComponent(m[1]); } catch { return m[1]; }
  }, [location.pathname]);
  const hasCategoryBar = isAuthenticated && (loadingCats || categories.length > 0);
  const ordersActive = location.pathname === '/my-orders';
  const accountActive = location.pathname === '/account';

  const panelProps = useMemo(() => ({
    unread: unreadCount,
    notifications,
    loading: loadingNotifs,
    onClose: closeNotifications,
    onDelete: deleteNotification,
    t,
  }), [unreadCount, notifications, loadingNotifs, closeNotifications, deleteNotification, t]);

  const bell = <BellButton onClick={toggleNotifications} label={bellLabel} expanded={showNotifications} hasUnread={hasUnread} />;
  const cart = <CartLink count={count} label={t('cart')} active={location.pathname === '/cart'} />;
  const langToggle = <LangToggle language={language} onChange={changeLanguage} label={t('switchLanguage')} />;
  const themeToggle = <ThemeToggle darkMode={darkMode} onToggle={toggleDarkMode} label={t('toggleTheme')} />;

  return (
    <div ref={rootRef} className="contents">
      <ToastContainer position="top-right" theme={darkMode ? 'dark' : 'light'} toastStyle={toastStyle} rtl={dir === 'rtl'} limit={3} />

      {isDesktop ? (
        <header dir={dir} lang={language} className={`${tone} nv-bar relative z-50 [&:has([data-nv-popup])]:z-[70]`}>
          <div className="bg-[color:var(--brand)] text-[color:var(--brand-ink)]">
            <div data-nv-swap="" className="mx-auto flex h-16 max-w-[120rem] items-center gap-3 px-4 lg:px-6 xl:gap-4">
              <Link to="/" aria-label="Tech & Restore – home" className={LOGO_LINK}>
                <Logo heightClass="h-10" />
              </Link>

              {isAuthenticated && (
                <DeliverMenu
                  addresses={addresses}
                  selected={selectedAddress}
                  loading={loadingAddresses}
                  onSelect={selectAddress}
                  onManage={manageAddresses}
                  t={t}
                />
              )}

              <SearchBar onSearch={handleSearch} label={t('searchLabel')} placeholder={t('searchPlaceholder')} t={t} className="min-w-0 flex-1" />

              <div className="flex flex-none items-center gap-0.5">
                {langToggle}
                {isAuthenticated ? (
                  <>
                    <AccountMenu onLogout={handleLogout} busy={loggingOut} active={accountActive} t={t} />
                    <HeaderLink to="/my-orders" Icon={LuPackage} label={t('orders')} active={ordersActive} />
                    {cart}
                    <div className="relative" ref={notifRef}>
                      {bell}
                      {showNotifications && <NotifPanel className="absolute end-0 top-full mt-3 w-[min(380px,calc(100vw-1.5rem))]" {...panelProps} />}
                    </div>
                    {themeToggle}
                  </>
                ) : (
                  <>
                    {themeToggle}
                    <Link to="/login" className={`${BRAND_BTN} ${BRAND_CHIP} ms-1`}>{t('login')}</Link>
                    <Link to="/signup" className={`${BRAND_BTN} ${BRAND_SOLID}`}>{t('signup')}</Link>
                  </>
                )}
              </div>
            </div>
          </div>

          {isAuthenticated && (
            <SubNav items={barItems} categories={categories} loading={loadingCats} activeId={activeCat} rtl={dir === 'rtl'} t={t} />
          )}
        </header>
      ) : (
        <>
          <header dir={dir} lang={language} className={`${tone} nv-bar relative z-50 bg-[color:var(--brand)] text-[color:var(--brand-ink)]`}>
            <div data-nv-swap="" className="flex h-14 items-center justify-between gap-1 px-3">
              <Link to="/" aria-label="Tech & Restore – home" className={LOGO_LINK}>
                <Logo heightClass="h-8" />
              </Link>
              <div className="flex items-center gap-0.5">
                {isAuthenticated && cart}
                <MenuButton
                  innerRef={menuBtnRef}
                  onClick={openMenu}
                  label={menuLabel}
                  expanded={menuOpen}
                  controls={drawerId}
                  hasUnread={isAuthenticated && hasUnread}
                />
              </div>
            </div>
          </header>

          <MobileSearchRow onSearch={handleSearch} categories={categories} dir={dir} lang={language} tone={tone} t={t} />

          {hasCategoryBar && (
            <MobileCategories categories={categories} loading={loadingCats} activeId={activeCat} dir={dir} lang={language} tone={tone} t={t} />
          )}

          {menuOpen && (
            <MobileDrawer
              id={drawerId}
              dir={dir}
              lang={language}
              tone={tone}
              isAuthenticated={isAuthenticated}
              language={language}
              darkMode={darkMode}
              loggingOut={loggingOut}
              unread={unreadCount}
              notifications={notifications}
              loadingNotifs={loadingNotifs}
              onClose={closeMenu}
              onLanguage={changeLanguage}
              onToggleTheme={toggleDarkMode}
              onLogout={handleLogout}
              onDeleteNotification={deleteNotification}
              t={t}
            />
          )}

          <MobileTabs items={tabItems} dir={dir} lang={language} tone={tone} label={t('primaryNav')} />
        </>
      )}
    </div>
  );
};

const NavbarMemo = memo(NavbarContent);

export default function Navbar({ cartCount, darkMode, toggleDarkMode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <NavbarMemo cartCount={cartCount} darkMode={!!darkMode} toggleDarkMode={toggleDarkMode} />
    </QueryClientProvider>
  );
}