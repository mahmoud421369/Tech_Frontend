import React, {
  useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef, memo,
} from 'react';
import {
  FiEdit3, FiMapPin, FiTrash2, FiX, FiMail, FiPhone, FiStar, FiTag, FiCheckCircle, FiShield,
  FiLock, FiPlus, FiMinus, FiCamera, FiGlobe, FiRefreshCw, FiHome, FiAlertCircle,
  FiSearch, FiNavigation, FiExternalLink, FiSettings, FiSun, FiMoon, FiImage,
  FiEye, FiEyeOff, FiChevronDown, FiChevronLeft, FiChevronRight, FiCheck, FiCompass,
  FiZap, FiInfo, FiTarget, FiCalendar,
} from 'react-icons/fi';
import { FaStore } from 'react-icons/fa';
import gsap from 'gsap';
import Lenis from 'lenis';
import api from '../common/api/api';
import useAuthStore from '../common/store/Auth';
import { UI3D_CSS, Defs3D } from '../components/user/Ui3D';
import { EXTRAS_CSS, Toaster, toast } from '../components/user/UiExtras';
import {
  BTN, BTN_MD, BTN_ICON, BTN_PRIMARY, CARD, PANEL, FIELD, LABEL, SCROLL_CSS, fmt, tpl, errText, isSafeId,
  confirmDialog, useDarkMode, useEscape, useShopLocale, StatCard, IconTile,
} from '../components/shop/TableKit';
import { LogoDropzone, LOGO_CSS, getLogoT, prepareLogoFile } from '../components/shop/LogoKit';
import { ensureShopAssets, getFontStyle } from '../common/utils/shopFonts';
import { resolveLogoSources, rawLogoOf, rememberLogoSource } from '../common/utils/productutils';

ensureShopAssets();

const NAME_MAX = 100;
const DESC_MAX = 1000;
const DESC_GOOD = 20;
const PASS_MIN = 8;
const PASS_MAX = 72;
const ADDR_MAX = 100;
const DEFAULT_CENTER = { lat: 30.0444, lng: 31.2357 };
const GEO_BASE = 'https://nominatim.openstreetmap.org';
const GEO_FETCH_OPTIONS = { credentials: 'omit', referrerPolicy: 'strict-origin-when-cross-origin' };
const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const TILE_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>';
const GEO_CACHE_MAX = 40;
const GEO_DEBOUNCE = 600;
const THEME_EVENT = 'appDarkModeChanged';
const LANG_EVENT = 'appLanguageChanged';
const LOGO_RETRIES = 3;
const ILLUSTRATION_ROWS = [58, 74, 90];
const COIN_Y = [132, 122, 112];
const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';
const SAFE_AREA_STYLE = Object.freeze({ paddingBottom: 'env(safe-area-inset-bottom, 0px)' });

const EMPTY_ADDR = { state: '', city: '', street: '', building: '', isDefault: false };

const GOV = [
  ['Cairo', 'القاهرة'], ['Giza', 'الجيزة'], ['Alexandria', 'الإسكندرية'], ['Qalyubia', 'القليوبية'],
  ['Port Said', 'بورسعيد'], ['Suez', 'السويس'], ['Dakahlia', 'الدقهلية'], ['Sharqia', 'الشرقية'],
  ['Gharbia', 'الغربية'], ['Monufia', 'المنوفية'], ['Beheira', 'البحيرة'], ['Kafr El Sheikh', 'كفر الشيخ'],
  ['Damietta', 'دمياط'], ['Ismailia', 'الإسماعيلية'], ['Faiyum', 'الفيوم'], ['Beni Suef', 'بني سويف'],
  ['Minya', 'المنيا'], ['Asyut', 'أسيوط'], ['Sohag', 'سوهاج'], ['Qena', 'قنا'], ['Luxor', 'الأقصر'],
  ['Aswan', 'أسوان'], ['Red Sea', 'البحر الأحمر'], ['New Valley', 'الوادي الجديد'], ['Matrouh', 'مطروح'],
  ['North Sinai', 'شمال سيناء'], ['South Sinai', 'جنوب سيناء'],
];

const LANG_OPTIONS = [
  { code: 'ar', label: 'العربية' },
  { code: 'en', label: 'English' },
];

const SETTINGS_TXT = {
  en: {
    title: 'Appearance and language',
    subtitle: 'Choose how your dashboard looks and reads',
    appearance: 'Appearance',
    light: 'Light',
    dark: 'Dark',
    language: 'Language',
  },
  ar: {
    title: 'المظهر واللغة',
    subtitle: 'اختر شكل لوحة التحكم ولغتها',
    appearance: 'المظهر',
    light: 'فاتح',
    dark: 'داكن',
    language: 'اللغة',
  },
};

const UI_TEXT = {
  en: {
    jump: 'Jump to section',
    sections: {
      checklist: 'Profile checklist',
      overview: 'Shop overview',
      logo: 'Shop logo',
      store: 'Store details',
      security: 'Password',
      prefs: 'Appearance and language',
      addresses: 'Addresses',
    },
    bannerTitle: 'New: a clearer profile with a quick checklist',
    bannerText: 'Finish your profile in a few taps, then take a short tour of every section.',
    bannerBtn: 'Quick tour',
    guideTitle: 'Profile guide',
    what: 'What you see',
    how: 'How it helps you',
    prev: 'Back',
    next: 'Next',
    done: 'Got it',
    close: 'Close',
    stepOf: 'Step {n} of {total}',
    goTo: 'Go to this section',
    steps: 'Guide steps',
    completeTitle: 'Profile checklist',
    completeSub: 'Finish these to build customer trust',
    completeDone: 'Your profile is complete',
    progress: '{n}% complete',
    doneChip: 'Done',
    todoChip: 'To do',
    checks: {
      logo: { label: 'Shop logo', desc: 'Customers recognize you faster' },
      desc: { label: 'Description', desc: 'At least 20 characters about your shop' },
      address: { label: 'Address', desc: 'Add where your shop is located' },
      pin: { label: 'Map pin', desc: 'Pin your exact spot on the map' },
      primary: { label: 'Primary address', desc: 'Mark one address as primary' },
    },
    typeLabel: 'Shop type',
    unsaved: 'Unsaved changes',
    discard: 'Discard',
    show: 'Show password',
    hide: 'Hide password',
    reqLen: '{n}+ characters',
    reqMix: 'Letters and numbers',
    reqMatch: 'Passwords match',
    clear: 'Clear',
    selectState: 'Select governorate',
    makePrimary: 'Make primary',
    prefsHint: 'Changes apply instantly and are remembered on this device.',
    addrCount: '{n} saved',
  },
  ar: {
    jump: 'انتقل إلى قسم',
    sections: {
      checklist: 'قائمة اكتمال الملف',
      overview: 'نظرة عامة',
      logo: 'شعار المتجر',
      store: 'بيانات المتجر',
      security: 'كلمة المرور',
      prefs: 'المظهر واللغة',
      addresses: 'العناوين',
    },
    bannerTitle: 'جديد: ملف أوضح مع قائمة اكتمال سريعة',
    bannerText: 'أكمل ملفك ببضع ضغطات، ثم افتح جولة قصيرة تشرح كل قسم.',
    bannerBtn: 'جولة سريعة',
    guideTitle: 'دليل الملف',
    what: 'ماذا ترى هنا',
    how: 'كيف يفيدك',
    prev: 'السابق',
    next: 'التالي',
    done: 'فهمت',
    close: 'إغلاق',
    stepOf: 'الخطوة {n} من {total}',
    goTo: 'اذهب إلى هذا القسم',
    steps: 'خطوات الدليل',
    completeTitle: 'قائمة اكتمال الملف',
    completeSub: 'أكمل هذه النقاط لتكسب ثقة العملاء',
    completeDone: 'ملف متجرك مكتمل',
    progress: 'اكتمل {n}%',
    doneChip: 'تم',
    todoChip: 'مطلوب',
    checks: {
      logo: { label: 'شعار المتجر', desc: 'يتعرف عليك العملاء أسرع' },
      desc: { label: 'الوصف', desc: '٢٠ حرفًا على الأقل عن متجرك' },
      address: { label: 'العنوان', desc: 'أضف مكان متجرك' },
      pin: { label: 'دبوس الخريطة', desc: 'حدد موقعك بدقة على الخريطة' },
      primary: { label: 'العنوان الأساسي', desc: 'حدد عنوانًا واحدًا كأساسي' },
    },
    typeLabel: 'نوع المتجر',
    unsaved: 'تغييرات غير محفوظة',
    discard: 'تراجع',
    show: 'إظهار كلمة المرور',
    hide: 'إخفاء كلمة المرور',
    reqLen: '{n} أحرف على الأقل',
    reqMix: 'حروف وأرقام',
    reqMatch: 'كلمتا المرور متطابقتان',
    clear: 'مسح',
    selectState: 'اختر المحافظة',
    makePrimary: 'جعله أساسيًا',
    prefsHint: 'تُطبَّق التغييرات فورًا وتُحفظ على هذا الجهاز.',
    addrCount: '{n} محفوظ',
  },
};

const GUIDE = [
  {
    key: 'intro', art: 'intro', icon: FiCompass, tone: 'em', target: '',
    en: {
      title: 'Welcome to your shop profile',
      what: 'Everything about your shop in one ordered page: checklist, contact details, logo, store info, password, preferences and addresses.',
      how: 'Use the Jump to section menu or the checklist to reach anything in one tap.',
    },
    ar: {
      title: 'أهلًا بك في ملف متجرك',
      what: 'كل ما يخص متجرك في صفحة واحدة مرتبة: قائمة الإكمال وبيانات التواصل والشعار ومعلومات المتجر وكلمة المرور والتفضيلات والعناوين.',
      how: 'استخدم قائمة الانتقال إلى قسم أو قائمة الإكمال للوصول إلى أي شيء بضغطة واحدة.',
    },
  },
  {
    key: 'checklist', art: 'checklist', icon: FiTarget, tone: 'vi', target: 'sec-checklist',
    en: {
      title: 'Profile checklist',
      what: 'Five quick checks: logo, description, address, map pin and a primary address, with a progress bar.',
      how: 'Shows exactly what is missing so customers trust your shop. Tap an item to jump to it.',
    },
    ar: {
      title: 'قائمة اكتمال الملف',
      what: 'خمس نقاط سريعة: الشعار والوصف والعنوان ودبوس الخريطة والعنوان الأساسي مع شريط تقدم.',
      how: 'توضح ما ينقص متجرك ليكسب ثقة العملاء. اضغط على أي عنصر للانتقال إليه.',
    },
  },
  {
    key: 'overview', art: 'overview', icon: FiInfo, tone: 'sky', target: 'sec-overview',
    en: {
      title: 'Shop overview',
      what: 'Your email, phone, join date and shop type, plus rating, status, verification and address count at the top.',
      how: 'Quickly confirm the details customers and the platform see.',
    },
    ar: {
      title: 'نظرة عامة',
      what: 'بريدك الإلكتروني وهاتفك وتاريخ الانضمام ونوع المتجر، مع التقييم والحالة والتوثيق وعدد العناوين في الأعلى.',
      how: 'تتأكد بسرعة من البيانات التي يراها العملاء والمنصة.',
    },
  },
  {
    key: 'logo', art: 'logo', icon: FiImage, tone: 'am', target: 'sec-logo',
    en: {
      title: 'Shop logo',
      what: 'Drag a picture or choose one, preview it, then save. You can remove it any time. JPG, PNG and WebP are optimized automatically.',
      how: 'A clear logo makes your shop easy to recognize in search and orders.',
    },
    ar: {
      title: 'شعار المتجر',
      what: 'اسحب صورة أو اختر واحدة، شاهدها ثم احفظ. يمكنك حذفها في أي وقت. تُحسَّن صيغ JPG وPNG وWebP تلقائيًا.',
      how: 'الشعار الواضح يسهّل التعرف على متجرك في البحث والطلبات.',
    },
  },
  {
    key: 'store', art: 'store', icon: FiTag, tone: 'em', target: 'sec-store',
    en: {
      title: 'Store details',
      what: 'Edit your shop name and description. Save turns on only when something changed, and you can discard edits.',
      how: 'A good description tells customers what you sell and repair.',
    },
    ar: {
      title: 'بيانات المتجر',
      what: 'عدّل اسم المتجر ووصفه. يُفعَّل الحفظ فقط عند وجود تغيير، ويمكنك التراجع عن التعديلات.',
      how: 'الوصف الجيد يعرّف العملاء بما تبيعه وتصلحه.',
    },
  },
  {
    key: 'security', art: 'security', icon: FiLock, tone: 'ro', target: 'sec-security',
    en: {
      title: 'Password',
      what: 'Choose a new password with live checks for length, letters, numbers and matching.',
      how: 'Keeps your shop account safe.',
    },
    ar: {
      title: 'كلمة المرور',
      what: 'اختر كلمة مرور جديدة مع فحص مباشر للطول والحروف والأرقام والتطابق.',
      how: 'يحمي حساب متجرك.',
    },
  },
  {
    key: 'prefs', art: 'prefs', icon: FiSettings, tone: 'te', target: 'sec-prefs',
    en: {
      title: 'Appearance and language',
      what: 'Pick light or dark mode and Arabic or English from dropdowns. Changes apply instantly.',
      how: 'Work comfortably day or night.',
    },
    ar: {
      title: 'المظهر واللغة',
      what: 'اختر الوضع الفاتح أو الداكن والعربية أو الإنجليزية من القوائم. تُطبَّق التغييرات فورًا.',
      how: 'اعمل براحة نهارًا وليلًا.',
    },
  },
  {
    key: 'addresses', art: 'addresses', icon: FiMapPin, tone: 'vi', target: 'sec-addresses',
    en: {
      title: 'Addresses',
      what: 'Add shop locations by searching or dragging a map pin, mark one as primary, edit or delete.',
      how: 'Customers and delivery agents find you exactly.',
    },
    ar: {
      title: 'العناوين',
      what: 'أضف مواقع المتجر بالبحث أو بتحريك دبوس الخريطة، وحدد عنوانًا أساسيًا، وعدّل أو احذف.',
      how: 'يصل العملاء والمندوبون إليك بدقة.',
    },
  },
];

const MAP_TXT = {
  en: {
    hint: 'Drag the map to move the pin',
    search: 'Search a place or address',
    searchGo: 'Search',
    locate: 'Use my location',
    locateFail: 'Could not get your location. Allow location access and try again.',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    resolving: 'Finding address…',
    resolveFail: 'Could not read this spot. Fill in the fields manually.',
    idle: 'Move the map to pick a spot.',
    pinned: 'Pinned',
    noResults: 'No places found',
    searchFail: 'Search failed. Try again.',
    mapFail: 'The map could not load. You can still fill in the address manually.',
    mapLoading: 'Loading map…',
    details: 'Address details',
    openMap: 'Open in maps',
    onMap: 'On map',
  },
  ar: {
    hint: 'حرّك الخريطة لتغيير مكان الدبوس',
    search: 'ابحث عن مكان أو عنوان',
    searchGo: 'بحث',
    locate: 'استخدم موقعي',
    locateFail: 'تعذر تحديد موقعك. اسمح بالوصول إلى الموقع وحاول مرة أخرى.',
    zoomIn: 'تكبير',
    zoomOut: 'تصغير',
    resolving: 'جارٍ تحديد العنوان…',
    resolveFail: 'تعذر قراءة هذا المكان. املأ الحقول يدويًا.',
    idle: 'حرّك الخريطة لاختيار المكان.',
    pinned: 'تم التحديد',
    noResults: 'لا توجد نتائج',
    searchFail: 'فشل البحث. حاول مرة أخرى.',
    mapFail: 'تعذر تحميل الخريطة. يمكنك إدخال العنوان يدويًا.',
    mapLoading: 'جارٍ تحميل الخريطة…',
    details: 'تفاصيل العنوان',
    openMap: 'فتح في الخرائط',
    onMap: 'على الخريطة',
  },
};

const MAP_CSS = `
.nb-map{position:relative;isolation:isolate;border:2px solid var(--nb-line);box-shadow:3px 3px 0 var(--nb-shadow);background:var(--nb-gray);overflow:hidden;touch-action:none}
.nb-map .leaflet-container{font-family:inherit;outline:none;background:var(--nb-gray);width:100%;height:100%;cursor:grab}
.nb-map .leaflet-container:active{cursor:grabbing}
.nb-map.is-dark .leaflet-tile-pane{filter:invert(1) hue-rotate(180deg) saturate(1.1) brightness(.95) contrast(.95)}
.nb-map .leaflet-control-attribution{font-size:9px;background:var(--nb-card);color:var(--nb-muted);border-top:2px solid var(--nb-line);border-inline-start:2px solid var(--nb-line);padding:0 5px;margin:0}
.nb-map .leaflet-control-attribution a{color:var(--nb-muted)}
.nb-map .leaflet-tile{will-change:transform}
.nb-map-vig{background:radial-gradient(ellipse at center,transparent 52%,rgba(4,38,26,.3) 100%);pointer-events:none}
.nb-pin{position:absolute;left:-22px;top:-54px;width:44px;height:56px;transform-origin:50% 100%;transition:transform .45s cubic-bezier(.34,1.8,.5,1);filter:drop-shadow(0 3px 0 rgba(4,38,26,.35));will-change:transform}
.nb-pin.is-lift{transform:translateY(-18px) scale(1.08);transition-duration:.14s;transition-timing-function:ease-out}
.nb-pin-shadow{position:absolute;left:-10px;top:-3px;width:20px;height:7px;border-radius:50%;background:rgba(4,38,26,.55);transition:transform .2s ease,opacity .2s ease}
.nb-pin-shadow.is-lift{transform:scale(.5);opacity:.4}
.nb-pin-ring{position:absolute;left:-20px;top:-10px;width:40px;height:20px;border:3px solid var(--nb-accent);border-radius:50%;animation:nbPing 1.7s ease-out infinite}
.nb-pin-ring.is-lift{animation:none;opacity:0}
@keyframes nbPing{0%{transform:scale(.35);opacity:.95}100%{transform:scale(1.7);opacity:0}}
@media (prefers-reduced-motion:reduce){.nb-pin,.nb-pin-shadow{transition:none}.nb-pin-ring{animation:none;opacity:.6}}
`;

const ILLUSTRATION_CSS = `
.nb-il-blob{fill:var(--nb-accent);opacity:.14}
.nb-il-shadow{fill:var(--nb-shadow)}
.nb-il-card{fill:var(--nb-card);stroke:var(--nb-line);stroke-width:2}
.nb-il-accent{fill:var(--nb-accent);stroke:var(--nb-line);stroke-width:2}
.nb-il-amber{fill:#facc15;stroke:var(--nb-line);stroke-width:2}
.nb-il-bar{fill:var(--nb-gray)}
.nb-il-ink{fill:var(--nb-line)}
.nb-il-dash{fill:none;stroke:var(--nb-muted);stroke-width:1.6;stroke-dasharray:3 3}
.nb-il-coin-dash{fill:none;stroke:var(--nb-line);stroke-width:1.5;stroke-dasharray:2.5 2.5}
.nb-il-spark-a{fill:#facc15;stroke:var(--nb-line);stroke-width:1.5;stroke-linejoin:round}
.nb-il-spark-b{fill:#fb7185;stroke:var(--nb-line);stroke-width:1.5;stroke-linejoin:round}
.nb-il-box{fill:none;stroke:var(--nb-line);stroke-width:2}
.nb-float{animation:nbFloat 3.4s ease-in-out infinite}
.nb-float-b{animation:nbFloat 4.2s ease-in-out infinite reverse}
@keyframes nbFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
@media (prefers-reduced-motion:reduce){.nb-float,.nb-float-b{animation:none}}
`;

const SP_CSS = `
html.lenis,html.lenis body{height:auto}
.lenis.lenis-smooth{scroll-behavior:auto!important}
.lenis.lenis-stopped{overflow:hidden}
.lenis.lenis-smooth [data-lenis-prevent]{overscroll-behavior:contain}
.sp-il-rose{fill:#fb7185;stroke:var(--nb-line);stroke-width:2}
.sp-il-sky{fill:#22d3ee;stroke:var(--nb-line);stroke-width:2}
.sp-il-vio{fill:#a78bfa;stroke:var(--nb-line);stroke-width:2}
.sp-ln{fill:none;stroke:var(--nb-line);stroke-width:2.5;stroke-linecap:square;stroke-linejoin:round}
.sp-dot{border:2px dotted var(--nb-line)}
.sp-lift{transition:transform .15s ease,box-shadow .15s ease}
.sp-lift:hover{transform:translate(-1px,-1px)}
.sp-focus:focus-visible{outline:3px solid var(--nb-accent);outline-offset:2px}
@keyframes spFade{from{opacity:0}to{opacity:1}}
@keyframes spIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@keyframes spGlow{0%,100%{opacity:1}50%{opacity:.55}}
.sp-fade{animation:spFade .2s ease-out both}
.sp-in{animation:spIn .22s ease-out both}
.sp-glow{animation:spGlow 1.8s ease-in-out infinite}
@media (prefers-reduced-motion:reduce){.sp-lift{transition:none}.sp-fade,.sp-in,.sp-glow{animation:none}}
`;

const BASE_CSS = UI3D_CSS + EXTRAS_CSS;
const PAGE_CSS = BASE_CSS + SCROLL_CSS + MAP_CSS + LOGO_CSS + ILLUSTRATION_CSS + SP_CSS;
const STYLE_EL = <style>{PAGE_CSS}</style>;

const UPLOAD_CONFIG = {
  headers: { 'Content-Type': 'multipart/form-data' },
  transformRequest: [(data) => data],
  timeout: 120_000,
};

const LOGO_EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

const readStorage = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const writeStorage = (key, value) => { try { localStorage.setItem(key, value); } catch { } };
const prefersReduced = () => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(REDUCED_QUERY).matches;

let arabicSeeded = false;
if (typeof window !== 'undefined' && readStorage('appLanguage') == null) {
  writeStorage('appLanguage', 'ar');
  arabicSeeded = true;
}

let activeLenis = null;
let lockCount = 0;

const useSmoothScroll = () => {
  useEffect(() => {
    if (prefersReduced()) return undefined;
    const lenis = new Lenis({ lerp: 0.12, smoothWheel: true });
    activeLenis = lenis;
    const tick = (time) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
      if (activeLenis === lenis) activeLenis = null;
    };
  }, []);
};

const useBodyLock = () => {
  useEffect(() => {
    const prev = document.body.style.overflow;
    lockCount += 1;
    document.body.style.overflow = 'hidden';
    if (lockCount === 1) activeLenis?.stop();
    return () => {
      lockCount = Math.max(0, lockCount - 1);
      if (lockCount === 0) {
        document.body.style.overflow = prev;
        activeLenis?.start();
      }
    };
  }, []);
};

const scrollToSection = (id) => {
  const el = id ? document.getElementById(id) : null;
  if (!el) {
    if (activeLenis) activeLenis.scrollTo(0, { duration: 0.9 });
    else window.scrollTo({ top: 0, behavior: prefersReduced() ? 'auto' : 'smooth' });
    return;
  }
  if (activeLenis) activeLenis.scrollTo(el, { offset: -88, duration: 0.9 });
  else el.scrollIntoView({ behavior: prefersReduced() ? 'auto' : 'smooth', block: 'start' });
  try { el.focus({ preventScroll: true }); } catch { }
};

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

const sniffImageType = async (blob) => {
  try {
    const b = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
    if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
    if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
    if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'image/webp';
  } catch { }
  return '';
};

const LOGO_MAX_DIM = 1024;
const LOGO_MAX_BYTES = 2 * 1024 * 1024;
const LOGO_QUALITIES = [0.9, 0.8, 0.7, 0.55, 0.4];

const toWebpLogo = async (blob) => {
  let bitmap;
  try {
    bitmap = await createImageBitmap(blob);
  } catch {
    return null;
  }
  const scale = Math.min(1, LOGO_MAX_DIM / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close?.();
  let last = null;
  for (const q of LOGO_QUALITIES) {
    const out = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', q));
    if (!out || out.type !== 'image/webp') return null;
    last = out;
    if (out.size <= LOGO_MAX_BYTES) break;
  }
  return last;
};

const normalizeLogoBlob = async (blob) => {
  const type = await sniffImageType(blob);
  if (!type) return null;
  const base = String(blob.name || 'logo').replace(/\.[^.]+$/, '').replace(/[^\w-]+/g, '_').slice(0, 60) || 'logo';
  let out = blob;
  let outType = type;
  if (type !== 'image/webp' || blob.size > LOGO_MAX_BYTES) {
    const webp = await toWebpLogo(blob);
    if (webp) {
      out = webp;
      outType = 'image/webp';
    }
  }
  return new File([out], `${base}.${LOGO_EXT[outType]}`, { type: outType, lastModified: Date.now() });
};

const unsupportedLogoError = () => Object.assign(new Error('unsupported logo format'), { code: 'UNSUPPORTED_LOGO' });

const uploadErrText = (err, u) => {
  const status = err?.response?.status;
  if (err?.code === 'UNSUPPORTED_LOGO') return u.unsupported;
  if (status === 413) return u.tooLarge;
  if (err?.code === 'ECONNABORTED') return u.timeout;
  return errText(err);
};

const putShopForm = async (shopId, fields) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) {
    if (v == null) continue;
    if (v instanceof Blob) {
      const clean = await normalizeLogoBlob(v);
      if (!clean) throw unsupportedLogoError();
      fd.append(k, clean, clean.name);
    } else {
      fd.append(k, String(v));
    }
  }
  return api.put(`/api/shops/${encodeURIComponent(shopId)}`, fd, UPLOAD_CONFIG);
};

const toCoord = (v) => {
  if (v === '' || v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

const coordsOf = (a) => {
  const lat = toCoord(a?.latitude ?? a?.lat);
  const lng = toCoord(a?.longitude ?? a?.lng ?? a?.lon);
  return lat != null && lng != null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
};

const round6 = (n) => Number(n.toFixed(6));
const cut = (v, max = ADDR_MAX) => String(v ?? '').slice(0, max);
const geoKey = (lat, lng) => `${lat.toFixed(5)},${lng.toFixed(5)}`;

const normName = (v) => String(v ?? '').toLowerCase().replace(/governorate|محافظة/g, '').replace(/[أإآ]/g, 'ا').replace(/\s+/g, ' ').trim();

const matchState = (raw, lang) => {
  const n = normName(raw);
  if (!n) return '';
  const hit = GOV.find(([en, ar]) => normName(en) === n || normName(ar) === n);
  return hit ? hit[lang === 'ar' ? 1 : 0] : String(raw);
};

const addrPayload = (a, coords) => ({
  state: String(a.state ?? '').trim(),
  city: String(a.city ?? '').trim(),
  street: String(a.street ?? '').trim(),
  building: String(a.building ?? '').trim(),
  isDefault: !!a.isDefault,
  ...(coords ? { latitude: coords.lat, longitude: coords.lng } : {}),
});

const validateAddr = (a, v) => {
  if (!String(a.state).trim()) return v.state;
  if (!String(a.city).trim()) return v.city;
  if (!String(a.street).trim()) return v.street;
  if ([a.state, a.city, a.street].some((x) => String(x).length > ADDR_MAX) || String(a.building ?? '').length > 50) return v.tooLong;
  return null;
};

const cleanGeoResult = (r) => {
  if (!r || typeof r !== 'object' || r.place_id == null) return null;
  const lat = toCoord(r.lat);
  const lng = toCoord(r.lon);
  if (lat == null || lng == null || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { place_id: r.place_id, lat, lon: lng, display_name: String(r.display_name ?? '').slice(0, 300) };
};

const Field = ({ label, htmlFor, hint, children }) => (
  <div className="min-w-0">
    <label htmlFor={htmlFor} className={LABEL}>{label}</label>
    {children}
    {hint && <p className="nb-muted mt-1 text-[10px] font-semibold">{hint}</p>}
  </div>
);

const SectionHead = memo(({ icon, tone, title, subtitle, action }) => (
  <div className="flex flex-wrap items-start justify-between gap-3">
    <div className="flex min-w-0 items-center gap-2.5">
      <IconTile icon={icon} tone={tone} className="h-9 w-9" size={16} />
      <div className="min-w-0">
        <h3 className="truncate text-sm font-extrabold uppercase rtl:tracking-normal">{title}</h3>
        {subtitle && <p className="nb-muted mt-0.5 text-[11px] font-semibold leading-snug">{subtitle}</p>}
      </div>
    </div>
    {action}
  </div>
));

const Dropdown = memo(({ id, value, options, onChange, icon: Icon, placeholder, ariaLabel, disabled, className = '' }) => {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const rootRef = useRef(null);
  const listRef = useRef(null);
  const selected = options.findIndex((o) => o.value === value);
  const current = selected >= 0 ? options[selected] : null;
  const CurIcon = current?.icon || Icon;

  const toggle = useCallback(() => {
    if (disabled) return;
    setActive(Math.max(selected, 0));
    setOpen((o) => !o);
  }, [disabled, selected]);

  const pick = useCallback((o) => {
    setOpen(false);
    if (o.value !== value) onChange(o.value);
  }, [onChange, value]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); }
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const box = listRef.current;
    const el = box?.children[active];
    if (!box || !el) return;
    if (el.offsetTop < box.scrollTop) box.scrollTop = el.offsetTop;
    else if (el.offsetTop + el.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = el.offsetTop + el.offsetHeight - box.clientHeight;
  }, [open, active]);

  const onKeyDown = useCallback((e) => {
    if (disabled) return;
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault();
        setActive(Math.max(selected, 0));
        setOpen(true);
      }
      return;
    }
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(options.length - 1, i + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(0, i - 1)); }
    else if (e.key === 'Home') { e.preventDefault(); setActive(0); }
    else if (e.key === 'End') { e.preventDefault(); setActive(options.length - 1); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (options[active]) pick(options[active]); }
    else if (e.key === 'Tab') setOpen(false);
  }, [disabled, open, selected, options, active, pick]);

  return (
    <div ref={rootRef} className={`relative min-w-0 ${className}`}>
      <button
        type="button"
        id={id}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-label={ariaLabel}
        aria-activedescendant={open ? `${id}-o${active}` : undefined}
        disabled={disabled}
        onClick={toggle}
        onKeyDown={onKeyDown}
        className={`${BTN_MD} h-10 w-full !justify-between gap-2 px-3 text-start !normal-case`}
      >
        <span className="flex min-w-0 items-center gap-2" lang={current?.lang} style={current?.style}>
          {CurIcon && <CurIcon size={14} aria-hidden="true" className="flex-shrink-0" />}
          <span className="truncate">{current ? current.label : placeholder}</span>
        </span>
        <FiChevronDown size={14} aria-hidden="true" className={`flex-shrink-0 transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div id={`${id}-list`} ref={listRef} role="listbox" data-lenis-prevent className="nb-menu slim-scroll absolute inset-x-0 top-full z-[70] mt-1.5 max-h-60 overflow-y-auto">
          {options.map((o, i) => {
            const OIcon = o.icon;
            return (
              <button
                key={o.value}
                id={`${id}-o${i}`}
                type="button"
                role="option"
                aria-selected={i === selected}
                tabIndex={-1}
                lang={o.lang}
                style={o.style}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => pick(o)}
                className={`nb-opt w-full !justify-start gap-2 !normal-case ${i === active ? 'bg-emerald-500/15' : ''}`}
              >
                {OIcon && <OIcon size={14} aria-hidden="true" className="nb-ic flex-shrink-0" />}
                <span className="min-w-0 flex-1 truncate text-start">{o.label}</span>
                {i === selected && <FiCheck size={14} aria-hidden="true" className="flex-shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
});

const SheetOverlay = memo(({ onClose, children }) => {
  useBodyLock();
  const ref = useRef(null);
  useLayoutEffect(() => {
    if (prefersReduced() || !ref.current) return undefined;
    const panel = ref.current.querySelector('[data-panel]');
    if (!panel) return undefined;
    const tween = gsap.fromTo(
      panel,
      { autoAlpha: 0, y: 20, scale: 0.97 },
      { autoAlpha: 1, y: 0, scale: 1, duration: 0.26, ease: 'power3.out', clearProps: 'transform,opacity,visibility' },
    );
    return () => { tween.kill(); };
  }, []);
  return (
    <div ref={ref} className="fixed inset-0 z-[1000] flex items-end justify-center p-0 sm:items-center sm:p-4">
      <div className="sp-fade absolute inset-0 bg-black/60" onClick={onClose} aria-hidden="true" />
      {children}
    </div>
  );
});

const ART = {
  intro: (
    <>
      <rect className="nb-il-shadow" x="46" y="26" width="132" height="96" />
      <rect className="nb-il-card" x="40" y="20" width="132" height="96" />
      <rect className="nb-il-accent" x="40" y="20" width="132" height="16" />
      <rect className="nb-il-ink" x="48" y="25" width="28" height="5" />
      <rect className="sp-il-sky" x="48" y="44" width="34" height="22" />
      <rect className="nb-il-amber" x="88" y="44" width="34" height="22" />
      <rect className="sp-il-rose" x="128" y="44" width="36" height="22" />
      <rect className="nb-il-bar" x="48" y="78" width="100" height="6" />
      <rect className="nb-il-bar" x="48" y="92" width="64" height="6" />
      <g className="nb-float"><circle className="nb-il-amber" cx="196" cy="52" r="14" /><circle className="nb-il-dash" cx="196" cy="52" r="7" /></g>
      <g className="nb-float-b"><rect className="sp-il-vio" x="188" y="92" width="30" height="22" /></g>
    </>
  ),
  checklist: (
    <>
      <rect className="nb-il-shadow" x="46" y="26" width="140" height="96" />
      <rect className="nb-il-card" x="40" y="20" width="140" height="96" />
      {[30, 56, 82].map((y, i) => (
        <g key={y}>
          <rect className={i === 2 ? 'nb-il-bar' : 'nb-il-accent'} x="50" y={y} width="16" height="16" />
          <rect className="nb-il-bar" x="76" y={y + 2} width="70" height="5" />
          <rect className="nb-il-bar" x="76" y={y + 10} width="44" height="4" />
        </g>
      ))}
      <path className="sp-ln" d="M53 38 l4 4 l7 -9 M53 64 l4 4 l7 -9" />
      <g className="nb-float"><circle className="nb-il-amber" cx="204" cy="50" r="12" /></g>
    </>
  ),
  overview: (
    <>
      <rect className="nb-il-shadow" x="46" y="26" width="140" height="96" />
      <rect className="nb-il-card" x="40" y="20" width="140" height="96" />
      <circle className="nb-il-accent" cx="68" cy="46" r="14" />
      <rect className="nb-il-bar" x="92" y="36" width="70" height="6" />
      <rect className="nb-il-bar" x="92" y="48" width="44" height="5" />
      <rect className="sp-il-sky" x="50" y="72" width="56" height="14" />
      <rect className="nb-il-amber" x="114" y="72" width="56" height="14" />
      <rect className="sp-il-vio" x="50" y="92" width="56" height="14" />
      <rect className="sp-il-rose" x="114" y="92" width="56" height="14" />
      <g className="nb-float-b"><circle className="nb-il-amber" cx="204" cy="44" r="11" /></g>
    </>
  ),
  logo: (
    <>
      <rect className="nb-il-shadow" x="52" y="30" width="96" height="88" />
      <rect className="nb-il-card" x="46" y="24" width="96" height="88" />
      <circle className="nb-il-accent" cx="94" cy="58" r="20" />
      <path className="sp-ln" d="M84 60 l8 8 l14 -18" />
      <rect className="nb-il-box" x="60" y="88" width="68" height="14" strokeDasharray="4 3" />
      <g className="nb-float"><rect className="nb-il-amber" x="162" y="40" width="40" height="30" /><circle className="nb-il-card" cx="182" cy="55" r="8" /></g>
    </>
  ),
  store: (
    <>
      <rect className="nb-il-shadow" x="46" y="26" width="140" height="96" />
      <rect className="nb-il-card" x="40" y="20" width="140" height="96" />
      <rect className="nb-il-accent" x="40" y="20" width="140" height="16" />
      <rect className="nb-il-bar" x="52" y="46" width="76" height="10" />
      <rect className="nb-il-bar" x="52" y="62" width="116" height="40" />
      <rect className="nb-il-ink" x="58" y="68" width="60" height="4" />
      <rect className="nb-il-ink" x="58" y="78" width="80" height="4" />
      <g className="nb-float"><rect className="nb-il-amber" x="190" y="84" width="28" height="22" /></g>
    </>
  ),
  security: (
    <>
      <path className="sp-ln" d="M82 60 V46 a22 22 0 0 1 44 0 V60" />
      <rect className="nb-il-shadow" x="68" y="64" width="72" height="56" />
      <rect className="nb-il-accent" x="62" y="58" width="72" height="56" />
      <circle className="nb-il-ink" cx="98" cy="82" r="7" />
      <rect className="nb-il-ink" x="95" y="86" width="6" height="14" />
      {[150, 164, 178].map((x) => <circle key={x} className="nb-il-amber" cx={x} cy="96" r="5" />)}
      <g className="nb-float"><circle className="sp-il-rose" cx="196" cy="42" r="10" /></g>
    </>
  ),
  prefs: (
    <>
      <rect className="nb-il-shadow" x="46" y="30" width="140" height="84" />
      <rect className="nb-il-card" x="40" y="24" width="140" height="84" />
      <rect className="nb-il-bar" x="52" y="40" width="50" height="6" />
      <rect className="nb-il-accent" x="124" y="36" width="44" height="14" />
      <circle className="nb-il-card" cx="160" cy="43" r="9" />
      <rect className="nb-il-bar" x="52" y="68" width="50" height="6" />
      <rect className="nb-il-bar" x="124" y="64" width="44" height="14" />
      <circle className="nb-il-amber" cx="132" cy="71" r="9" />
      <rect className="sp-il-sky" x="52" y="88" width="116" height="10" />
      <g className="nb-float-b"><circle className="nb-il-amber" cx="204" cy="50" r="11" /></g>
    </>
  ),
  addresses: (
    <>
      <rect className="nb-il-shadow" x="36" y="30" width="150" height="92" />
      <rect className="nb-il-card" x="30" y="24" width="150" height="92" />
      <rect className="nb-il-bar" x="38" y="32" width="134" height="76" />
      <path className="nb-il-dash" d="M44 96 L84 60 L120 78 L164 44" />
      <path className="nb-il-accent" d="M108 36 c-10 0 -17 7 -17 16 c0 12 17 28 17 28 s17 -16 17 -28 c0 -9 -7 -16 -17 -16 z" />
      <circle className="nb-il-card" cx="108" cy="52" r="6" />
      <g className="nb-float"><circle className="nb-il-amber" cx="204" cy="56" r="12" /></g>
    </>
  ),
};

const GuideArt = memo(({ kind, className = '' }) => (
  <svg viewBox="0 0 240 140" className={className} role="presentation" aria-hidden="true" focusable="false">
    <ellipse className="nb-il-blob" cx="120" cy="76" rx="108" ry="58" />
    {ART[kind] || ART.intro}
  </svg>
));

const GuideModal = memo(({ x, lang, onClose, onGo }) => {
  useEscape(onClose);
  const [step, setStep] = useState(0);
  const total = GUIDE.length;
  const s = GUIDE[step];
  const c = s[lang] || s.ar;
  const Icon = s.icon;
  const prev = useCallback(() => setStep((i) => Math.max(0, i - 1)), []);
  const next = useCallback(() => setStep((i) => Math.min(GUIDE.length - 1, i + 1)), []);
  const go = useCallback(() => onGo(s.target), [onGo, s.target]);
  const last = step === total - 1;

  return (
    <SheetOverlay onClose={onClose}>
      <div data-panel role="dialog" aria-modal="true" aria-label={x.guideTitle} style={SAFE_AREA_STYLE} className="nb-card relative flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden">
        <div className="nb-gray nb-line flex flex-shrink-0 items-center justify-between gap-3 border-b-2 px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <IconTile icon={FiCompass} tone="em" className="h-9 w-9" size={16} />
            <div className="min-w-0">
              <h3 className="truncate text-sm font-extrabold uppercase rtl:tracking-normal">{x.guideTitle}</h3>
              <p className="nb-muted text-[11px] font-bold tabular-nums">{tpl(x.stepOf, { n: step + 1, total })}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label={x.close} className={`${BTN_ICON} flex-shrink-0`}><FiX size={15} aria-hidden="true" /></button>
        </div>

        <div data-lenis-prevent className="slim-scroll min-h-0 flex-1 overflow-y-auto">
          <div key={s.key} className="sp-in grid gap-0 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
            <div className="nb-gray nb-line flex items-center justify-center border-b-2 p-4 md:border-b-0 md:border-e-2">
              <GuideArt kind={s.art} className="h-40 w-auto max-w-full sm:h-52 md:h-64" />
            </div>
            <div className="space-y-4 p-4 sm:p-5">
              <div className="flex items-center gap-2.5">
                <IconTile icon={Icon} tone={s.tone} className="h-10 w-10" size={18} />
                <h4 className="min-w-0 break-words text-base font-extrabold leading-tight sm:text-lg">{c.title}</h4>
              </div>
              <div className="nb-gray sp-dot p-3">
                <p className="nb-muted mb-1 text-[11px] font-extrabold uppercase rtl:tracking-normal">{x.what}</p>
                <p className="text-xs font-semibold leading-relaxed sm:text-sm">{c.what}</p>
              </div>
              <div className="sp-dot p-3" style={{ borderColor: 'var(--nb-accent)' }}>
                <p className="mb-1 flex items-center gap-1.5 text-[11px] font-extrabold uppercase rtl:tracking-normal">
                  <FiCheckCircle size={13} className="nb-ic" aria-hidden="true" /> {x.how}
                </p>
                <p className="text-xs font-semibold leading-relaxed sm:text-sm">{c.how}</p>
              </div>
              {s.target && (
                <button type="button" onClick={go} className={`${BTN_MD} h-11 w-full text-xs uppercase sm:w-auto sm:px-4`}>
                  {x.goTo} <FiChevronRight size={14} className="rtl:rotate-180" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="nb-line flex flex-shrink-0 flex-wrap items-center justify-between gap-3 border-t-2 px-4 py-3 sm:px-5">
          <div role="group" aria-label={x.steps} className="flex items-center gap-1.5">
            {GUIDE.map((g, i) => (
              <button
                key={g.key}
                type="button"
                aria-label={tpl(x.stepOf, { n: i + 1, total })}
                aria-current={i === step ? 'step' : undefined}
                onClick={() => setStep(i)}
                className="sp-focus nb-line h-3 border-2 transition-all motion-reduce:transition-none"
                style={{ width: i === step ? 28 : 12, background: i === step ? 'var(--nb-accent)' : 'var(--nb-gray)' }}
              />
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={prev} disabled={step === 0} className={`${BTN_MD} h-11 px-3 text-xs uppercase md:h-10`}>
              <FiChevronLeft size={14} className="rtl:rotate-180" aria-hidden="true" /> {x.prev}
            </button>
            {last ? (
              <button type="button" onClick={onClose} className={`${BTN_PRIMARY} h-11 px-4 text-xs uppercase md:h-10`}>{x.done}</button>
            ) : (
              <button type="button" onClick={next} className={`${BTN_PRIMARY} h-11 px-4 text-xs uppercase md:h-10`}>
                {x.next} <FiChevronRight size={14} className="rtl:rotate-180" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>
    </SheetOverlay>
  );
});

const AnnouncementStrip = memo(({ x, onOpen }) => (
  <section data-intro aria-label={x.bannerTitle} className="nb-card flex items-center gap-3 overflow-hidden px-3 py-3 sm:px-4" style={{ borderInlineStart: '8px solid var(--nb-accent)' }}>
    <IconTile icon={FiZap} tone="am" className="hidden h-10 w-10 sm:inline-flex" size={18} />
    <div className="min-w-0 flex-1">
      <p className="text-xs font-extrabold leading-snug sm:text-sm">{x.bannerTitle}</p>
      <p className="nb-muted mt-0.5 line-clamp-2 text-[11px] font-semibold leading-relaxed sm:text-xs">{x.bannerText}</p>
    </div>
    <button type="button" onClick={onOpen} aria-label={x.bannerBtn} title={x.bannerBtn} className={`${BTN_PRIMARY} h-11 flex-shrink-0 px-3 text-xs uppercase md:h-10`}>
      <FiInfo size={16} aria-hidden="true" />
      <span className="hidden sm:inline">{x.bannerBtn}</span>
    </button>
  </section>
));

const ShopIllustration = memo(({ className = 'h-40 w-auto sm:h-48' }) => (
  <svg viewBox="0 0 240 180" className={className} role="presentation" aria-hidden="true" focusable="false">
    <defs>
      <path id="nb-il-spark" d="M0 -9 L2.5 -2.5 L9 0 L2.5 2.5 L0 9 L-2.5 2.5 L-9 0 L-2.5 -2.5 Z" />
    </defs>
    <ellipse className="nb-il-blob" cx="120" cy="104" rx="104" ry="68" />
    <rect className="nb-il-shadow" x="64" y="30" width="84" height="112" />
    <rect className="nb-il-card" x="58" y="24" width="84" height="112" />
    <rect className="nb-il-accent" x="58" y="24" width="84" height="20" />
    <rect className="nb-il-ink" x="68" y="31" width="30" height="6" />
    {ILLUSTRATION_ROWS.map((y) => (
      <g key={y}>
        <rect className="nb-il-bar" x="68" y={y} width="36" height="6" />
        <rect className="nb-il-bar" x="112" y={y} width="22" height="6" />
      </g>
    ))}
    <line className="nb-il-dash" x1="68" y1="108" x2="132" y2="108" />
    <rect className="nb-il-accent" x="68" y="114" width="64" height="12" />
    <g className="nb-float">
      {COIN_Y.map((y) => (
        <rect key={y} className="nb-il-amber" x="162" y={y} width="48" height="10" />
      ))}
      <ellipse className="nb-il-amber" cx="186" cy="112" rx="24" ry="7" />
      <ellipse className="nb-il-coin-dash" cx="186" cy="112" rx="12" ry="3.5" />
    </g>
    <g className="nb-float-b">
      <circle className="nb-il-amber" cx="196" cy="78" r="11" />
      <circle className="nb-il-coin-dash" cx="196" cy="78" r="5.5" />
      <use href="#nb-il-spark" className="nb-il-spark-a" transform="translate(30 44)" />
      <use href="#nb-il-spark" className="nb-il-spark-b" transform="translate(172 36) scale(.7)" />
      <use href="#nb-il-spark" className="nb-il-spark-a" transform="translate(224 112) scale(.5)" />
    </g>
    <rect className="nb-il-box" x="24" y="112" width="10" height="10" />
    <circle className="nb-il-accent" cx="40" cy="150" r="5" />
  </svg>
));

const EmptyShop = memo(({ title, subtitle, compact }) => (
  <div className="flex flex-col items-center gap-3 text-center">
    <ShopIllustration className={compact ? 'h-32 w-auto sm:h-36' : 'h-40 w-auto sm:h-48'} />
    <p className="text-base font-extrabold uppercase rtl:tracking-normal">{title}</p>
    <p className="nb-muted max-w-sm text-xs font-semibold leading-relaxed">{subtitle}</p>
  </div>
));

const PinMarker = memo(({ lifted }) => (
  <div className="pointer-events-none absolute left-1/2 top-1/2 z-[900]" aria-hidden="true">
    <span className={`nb-pin-ring ${lifted ? 'is-lift' : ''}`} />
    <span className={`nb-pin-shadow ${lifted ? 'is-lift' : ''}`} />
    <svg className={`nb-pin ${lifted ? 'is-lift' : ''}`} viewBox="0 0 44 56" fill="none">
      <path d="M22 2C11.5 2 3 10.3 3 20.6 3 34.5 22 54 22 54s19-19.5 19-33.4C41 10.3 32.5 2 22 2z" fill="var(--nb-accent)" stroke="#04261a" strokeWidth="3" strokeLinejoin="round" />
      <circle cx="22" cy="20.5" r="8" fill="#ffffff" stroke="#04261a" strokeWidth="3" />
      <circle cx="22" cy="20.5" r="3" fill="#04261a" />
    </svg>
  </div>
));

const PinMap = memo(({ start, apiRef, onPick, onDragging, onReady, onFail, loadingText }) => {
  const elRef = useRef(null);
  const cbRef = useRef({ onPick, onDragging, onReady, onFail });
  const [ready, setReady] = useState(false);

  useEffect(() => { cbRef.current = { onPick, onDragging, onReady, onFail }; }, [onPick, onDragging, onReady, onFail]);

  useEffect(() => {
    let cancelled = false;
    let map = null;
    let observer = null;
    let loadTimer = null;
    let loaded = false;
    let last = null;
    let raf = 0;

    (async () => {
      try {
        const [mod] = await Promise.all([import('leaflet'), import('leaflet/dist/leaflet.css')]);
        if (cancelled || !elRef.current) return;
        const L = mod.default || mod;

        map = L.map(elRef.current, {
          center: [start.lat, start.lng],
          zoom: start.zoom,
          minZoom: 3,
          maxZoom: 19,
          zoomControl: false,
          attributionControl: false,
          preferCanvas: true,
          worldCopyJump: true,
          zoomSnap: 1,
          wheelPxPerZoomLevel: 90,
          inertiaDeceleration: 3400,
        });

        L.control.attribution({ prefix: false, position: 'bottomright' }).addTo(map);

        const tiles = L.tileLayer(TILE_URL, {
          maxZoom: 19,
          attribution: TILE_ATTR,
          updateWhenIdle: true,
          updateWhenZooming: false,
          keepBuffer: 2,
          crossOrigin: true,
          referrerPolicy: 'strict-origin-when-cross-origin',
        }).addTo(map);

        const markLoaded = () => {
          if (loaded || cancelled) return;
          loaded = true;
          clearTimeout(loadTimer);
          setReady(true);
        };
        tiles.once('tileload', markLoaded);
        tiles.once('load', markLoaded);
        loadTimer = setTimeout(() => { if (!loaded && !cancelled) cbRef.current.onFail(); }, 20000);

        map.on('movestart', () => { if (!cancelled) cbRef.current.onDragging(true); });
        map.on('moveend', () => {
          if (cancelled) return;
          cbRef.current.onDragging(false);
          const c = map.getCenter().wrap();
          if (last && Math.abs(last.lat - c.lat) < 1e-7 && Math.abs(last.lng - c.lng) < 1e-7) return;
          last = { lat: c.lat, lng: c.lng };
          cbRef.current.onPick(c.lat, c.lng);
        });
        map.on('click', (e) => map.panTo(e.latlng, { animate: true, duration: 0.45 }));

        if (typeof ResizeObserver !== 'undefined') {
          observer = new ResizeObserver(() => {
            cancelAnimationFrame(raf);
            raf = requestAnimationFrame(() => { if (!cancelled && map) map.invalidateSize(); });
          });
          observer.observe(elRef.current);
        }

        apiRef.current = {
          flyTo: (lat, lng, z) => map.flyTo([lat, lng], z ?? Math.max(map.getZoom(), 16), { duration: 1.2 }),
          zoomIn: () => map.zoomIn(),
          zoomOut: () => map.zoomOut(),
        };

        const c0 = map.getCenter().wrap();
        last = { lat: c0.lat, lng: c0.lng };
        cbRef.current.onReady(c0.lat, c0.lng);
      } catch {
        if (!cancelled) cbRef.current.onFail();
      }
    })();

    return () => {
      cancelled = true;
      clearTimeout(loadTimer);
      cancelAnimationFrame(raf);
      observer?.disconnect();
      apiRef.current = null;
      try { map?.remove(); } catch { }
    };
  }, [start, apiRef]);

  return (
    <>
      <div className="absolute inset-0 z-0 isolate">
        <div ref={elRef} className="h-full w-full" />
      </div>
      {!ready && (
        <div className="nb-gray absolute inset-0 z-[950] flex items-center justify-center text-xs font-extrabold uppercase">
          <FiRefreshCw size={14} className="me-2 animate-spin motion-reduce:animate-none" /> {loadingText}
        </div>
      )}
    </>
  );
});

const AddressModal = memo(({ initial, busy, loc, dark, x, onClose, onSubmit }) => {
  useEscape(onClose);
  const { L, language } = loc;
  const t = L.profile;
  const m = t.modal;
  const mx = MAP_TXT[language] || MAP_TXT.ar;
  const isEdit = !!initial;

  const [form, setForm] = useState(() => ({
    ...EMPTY_ADDR,
    ...(initial || {}),
    state: matchState(initial?.state, language),
    building: initial?.building ?? '',
  }));
  const [coords, setCoords] = useState(() => coordsOf(initial));
  const [start] = useState(() => {
    const c = coordsOf(initial);
    return c ? { ...c, zoom: 17 } : { ...DEFAULT_CENTER, zoom: 16 };
  });
  const [error, setError] = useState('');
  const [label, setLabel] = useState('');
  const [resolving, setResolving] = useState(false);
  const [geoFail, setGeoFail] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [mapFailed, setMapFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);

  const mapApi = useRef(null);
  const geoTimer = useRef(null);
  const geoAbort = useRef(null);
  const searchAbort = useRef(null);
  const geoCache = useRef(new Map());
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearTimeout(geoTimer.current);
      geoAbort.current?.abort();
      searchAbort.current?.abort();
    };
  }, []);

  const set = (k) => (e) => { setError(''); setForm((p) => ({ ...p, [k]: e.target.value.slice(0, k === 'building' ? 50 : ADDR_MAX) })); };
  const setState = useCallback((v) => { setError(''); setForm((p) => ({ ...p, state: v })); }, []);

  const stateOptions = useMemo(() => {
    const base = GOV.map(([en, ar]) => { const v = language === 'ar' ? ar : en; return { value: v, label: v }; });
    return form.state && !base.some((o) => o.value === form.state) ? [{ value: form.state, label: form.state }, ...base] : base;
  }, [language, form.state]);

  const applyGeo = useCallback((d) => {
    const a = d && typeof d.address === 'object' && d.address ? d.address : {};
    setLabel(String(d?.display_name || '').slice(0, 300));
    setForm((p) => ({
      ...p,
      state: matchState(cut(a.state || a.governorate || a.region || a.state_district || p.state), language),
      city: cut(a.city || a.town || a.village || a.suburb || a.city_district || a.county || p.city),
      street: cut(a.road || a.pedestrian || a.footway || a.neighbourhood || a.suburb || p.street),
      building: cut(a.house_number || a.building || p.building, 50),
    }));
  }, [language]);

  const handlePick = useCallback((lat, lng) => {
    setCoords({ lat: round6(lat), lng: round6(lng) });
    setError('');
    clearTimeout(geoTimer.current);
    geoAbort.current?.abort();
    const key = `${language}:${geoKey(lat, lng)}`;
    const cached = geoCache.current.get(key);
    if (cached) {
      setResolving(false);
      setGeoFail(false);
      applyGeo(cached);
      return;
    }
    geoTimer.current = setTimeout(async () => {
      const ctrl = new AbortController();
      geoAbort.current = ctrl;
      setResolving(true);
      setGeoFail(false);
      try {
        const res = await fetch(
          `${GEO_BASE}/reverse?format=jsonv2&addressdetails=1&zoom=18&accept-language=${encodeURIComponent(language)}&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}`,
          { ...GEO_FETCH_OPTIONS, signal: ctrl.signal },
        );
        if (!res.ok) throw new Error('geo');
        const d = await res.json();
        if (ctrl.signal.aborted || !mountedRef.current) return;
        if (!d || typeof d !== 'object') throw new Error('geo');
        if (geoCache.current.size >= GEO_CACHE_MAX) geoCache.current.delete(geoCache.current.keys().next().value);
        geoCache.current.set(key, d);
        applyGeo(d);
      } catch (err) {
        if (!ctrl.signal.aborted && mountedRef.current && err?.name !== 'AbortError') { setGeoFail(true); setLabel(''); }
      } finally {
        if (geoAbort.current === ctrl && mountedRef.current) setResolving(false);
      }
    }, GEO_DEBOUNCE);
  }, [language, applyGeo]);

  const handleFail = useCallback(() => setMapFailed(true), []);
  const handleReady = useCallback((lat, lng) => {
    setCoords((p) => p || { lat: round6(lat), lng: round6(lng) });
  }, []);

  const runSearch = useCallback(async () => {
    const q = query.trim();
    if (!q || searching) return;
    searchAbort.current?.abort();
    const ctrl = new AbortController();
    searchAbort.current = ctrl;
    setSearching(true);
    try {
      const res = await fetch(
        `${GEO_BASE}/search?format=jsonv2&limit=5&accept-language=${encodeURIComponent(language)}&q=${encodeURIComponent(q)}`,
        { ...GEO_FETCH_OPTIONS, signal: ctrl.signal },
      );
      if (!res.ok) throw new Error('search');
      const d = await res.json();
      if (!ctrl.signal.aborted && mountedRef.current) {
        setResults(Array.isArray(d) ? d.map(cleanGeoResult).filter(Boolean).slice(0, 5) : []);
      }
    } catch (err) {
      if (!ctrl.signal.aborted && mountedRef.current && err?.name !== 'AbortError') {
        setResults(null);
        toast({ icon: 'error', title: mx.searchFail });
      }
    } finally {
      if (searchAbort.current === ctrl && mountedRef.current) setSearching(false);
    }
  }, [query, searching, language, mx.searchFail]);

  const onSearchKey = useCallback((e) => {
    if (e.key === 'Enter') { e.preventDefault(); runSearch(); }
  }, [runSearch]);

  const pickResult = useCallback((r) => {
    setResults(null);
    mapApi.current?.flyTo(r.lat, r.lon, 17);
  }, []);

  const locateMe = useCallback(() => {
    if (!navigator.geolocation || locating) { toast({ icon: 'error', title: mx.locateFail }); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (!mountedRef.current) return;
        setLocating(false);
        mapApi.current?.flyTo(pos.coords.latitude, pos.coords.longitude, 17);
      },
      () => {
        if (!mountedRef.current) return;
        setLocating(false);
        toast({ icon: 'error', title: mx.locateFail });
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 },
    );
  }, [locating, mx.locateFail]);

  const zoomIn = useCallback(() => mapApi.current?.zoomIn(), []);
  const zoomOut = useCallback(() => mapApi.current?.zoomOut(), []);

  const submit = (e) => {
    e.preventDefault();
    if (busy) return;
    const problem = validateAddr(form, t.validation);
    if (problem) { setError(problem); return; }
    onSubmit(addrPayload(form, coords));
  };

  const status = resolving ? mx.resolving : geoFail ? mx.resolveFail : label || mx.idle;

  return (
    <SheetOverlay onClose={onClose}>
      <form
        data-panel
        onSubmit={submit}
        noValidate
        role="dialog"
        aria-modal="true"
        aria-label={isEdit ? m.editTitle : m.addTitle}
        style={SAFE_AREA_STYLE}
        className="nb-card relative flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden"
      >
        <div className="nb-gray nb-line flex flex-shrink-0 items-center justify-between border-b-2 px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <IconTile icon={FiMapPin} tone={isEdit ? 'am' : 'em'} className="h-9 w-9" size={16} />
            <h3 className="truncate text-sm font-extrabold uppercase rtl:tracking-normal">{isEdit ? m.editTitle : m.addTitle}</h3>
          </div>
          <button type="button" onClick={onClose} aria-label={m.close} className={`${BTN_ICON} flex-shrink-0`}><FiX size={15} /></button>
        </div>

        <div data-lenis-prevent className="slim-scroll grid min-h-0 grid-cols-1 gap-4 overflow-y-auto p-4 sm:p-5 lg:grid-cols-5">
          <div className="min-w-0 space-y-3 lg:col-span-3">
            <div className={`nb-map h-72 sm:h-[26rem] ${dark ? 'is-dark' : ''}`}>
              {mapFailed ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center">
                  <FiAlertCircle size={26} className="text-red-500" />
                  <p className="text-xs font-bold">{mx.mapFail}</p>
                </div>
              ) : (
                <>
                  <PinMap start={start} apiRef={mapApi} onPick={handlePick} onDragging={setDragging} onReady={handleReady} onFail={handleFail} loadingText={mx.mapLoading} />
                  <div className="nb-map-vig absolute inset-0 z-[500]" aria-hidden="true" />
                  <PinMarker lifted={dragging} />

                  <div className="absolute end-2 start-2 top-2 z-[1000]">
                    <div className="nb-field flex h-10 items-center gap-2 pe-1 ps-3">
                      <FiSearch size={15} aria-hidden="true" className="flex-shrink-0" />
                      <input
                        type="text"
                        value={query}
                        maxLength={120}
                        autoComplete="off"
                        aria-label={mx.search}
                        placeholder={mx.search}
                        onChange={(e) => { setQuery(e.target.value); setResults(null); }}
                        onKeyDown={onSearchKey}
                        className="min-w-0 flex-1 bg-transparent text-sm font-semibold outline-none placeholder:font-medium placeholder:opacity-60"
                      />
                      <button type="button" onClick={runSearch} disabled={searching || !query.trim()} className={`${BTN_PRIMARY} h-8 uppercase`}>
                        {searching ? <FiRefreshCw size={13} className="animate-spin motion-reduce:animate-none" /> : mx.searchGo}
                      </button>
                    </div>
                    {results && (
                      <div className="nb-menu slim-scroll mt-1.5 max-h-52 overflow-y-auto" data-lenis-prevent>
                        {results.length ? results.map((r) => (
                          <button key={r.place_id} type="button" onClick={() => pickResult(r)} className="nb-opt !justify-start !normal-case">
                            <FiMapPin size={14} aria-hidden="true" className="nb-ic flex-shrink-0" />
                            <span className="line-clamp-2">{r.display_name}</span>
                          </button>
                        )) : <p className="nb-muted px-3 py-3 text-xs font-bold">{mx.noResults}</p>}
                      </div>
                    )}
                  </div>

                  <div className="nb-chip absolute bottom-7 start-2 z-[1000] !normal-case">
                    <FiMapPin size={11} aria-hidden="true" /> {dragging ? mx.hint : mx.pinned}
                  </div>

                  <div className="absolute bottom-7 end-2 z-[1000] flex flex-col gap-2">
                    <button type="button" onClick={locateMe} disabled={locating} title={mx.locate} aria-label={mx.locate} className={`${BTN} nb-btn-a h-9 w-9`}>
                      {locating ? <FiRefreshCw size={15} className="animate-spin motion-reduce:animate-none" /> : <FiNavigation size={15} />}
                    </button>
                    <button type="button" onClick={zoomIn} title={mx.zoomIn} aria-label={mx.zoomIn} className={`${BTN} h-9 w-9`}><FiPlus size={16} /></button>
                    <button type="button" onClick={zoomOut} title={mx.zoomOut} aria-label={mx.zoomOut} className={`${BTN} h-9 w-9`}><FiMinus size={16} /></button>
                  </div>
                </>
              )}
            </div>

            <div className={`${PANEL} flex items-start gap-2.5 p-3`} aria-live="polite">
              {resolving
                ? <FiRefreshCw size={15} className="nb-ic mt-0.5 flex-shrink-0 animate-spin motion-reduce:animate-none" />
                : <FiMapPin size={15} className="nb-ic mt-0.5 flex-shrink-0" />}
              <div className="min-w-0">
                <p className="break-words text-xs font-extrabold">{status}</p>
                {coords && (
                  <p dir="ltr" className="nb-muted mt-1 text-start text-[10px] font-bold tabular-nums">
                    {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="min-w-0 space-y-3.5 lg:col-span-2">
            <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase rtl:tracking-normal"><span className="nb-bar" aria-hidden="true" />{mx.details}</p>
            <div className="grid grid-cols-2 gap-3">
              <Field label={m.state} htmlFor="ad-state">
                <Dropdown id="ad-state" value={form.state} options={stateOptions} onChange={setState} icon={FiMapPin} placeholder={x.selectState} />
              </Field>
              <Field label={m.city} htmlFor="ad-city"><input id="ad-city" autoComplete="address-level2" value={form.city} onChange={set('city')} className={FIELD} /></Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label={m.street} htmlFor="ad-street"><input id="ad-street" autoComplete="street-address" value={form.street} onChange={set('street')} className={FIELD} /></Field>
              <Field label={m.building} htmlFor="ad-building"><input id="ad-building" value={form.building} onChange={set('building')} className={FIELD} /></Field>
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-xs font-bold">
              <input type="checkbox" checked={form.isDefault} onChange={(e) => setForm((p) => ({ ...p, isDefault: e.target.checked }))} className="h-4 w-4 accent-emerald-500" />
              {m.makeDefault}
            </label>
            {error && (
              <p role="alert" className="nb-card flex items-center gap-1.5 px-3 py-2 text-[11px] font-bold text-red-600 !border-red-500 dark:text-red-300">
                <FiAlertCircle size={13} /> {error}
              </p>
            )}
          </div>
        </div>

        <div className="nb-gray nb-line grid flex-shrink-0 grid-cols-2 gap-2.5 border-t-2 px-4 py-3 sm:px-5">
          <button type="button" onClick={onClose} disabled={busy} className={`${BTN_MD} h-11 uppercase`}>{m.cancel}</button>
          <button type="submit" disabled={busy} className={`${BTN_PRIMARY} h-11 uppercase`}>{busy ? m.saving : isEdit ? m.save : m.add}</button>
        </div>
      </form>
    </SheetOverlay>
  );
});

const AddressRow = memo(({ addr, busy, loc, x, onEdit, onDelete, onPrimary }) => {
  const t = loc.L.profile.addresses;
  const mx = MAP_TXT[loc.language] || MAP_TXT.ar;
  const sep = loc.isAr ? '،' : ',';
  const c = coordsOf(addr);
  return (
    <div className={`${PANEL} flex min-w-0 flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between`}>
      <div className="flex min-w-0 items-center gap-3">
        <IconTile icon={FiHome} tone="em" className="h-9 w-9" size={15} />
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-xs font-extrabold">
            <span className="truncate">{addr.state}{sep} {addr.city}</span>
            {addr.isDefault && <span className="nb-chip flex-shrink-0" style={{ background: '#34d399', color: '#04261a' }}>{t.primary}</span>}
            {c && <span className="nb-chip flex-shrink-0"><FiMapPin size={10} aria-hidden="true" />{mx.onMap}</span>}
          </p>
          <p className="nb-muted truncate text-[11px] font-semibold">{[addr.street, addr.building].filter(Boolean).join(' — ')}</p>
        </div>
      </div>
      <div className="flex flex-shrink-0 items-center gap-1.5">
        {!addr.isDefault && (
          <button type="button" disabled={busy} title={x.makePrimary} aria-label={x.makePrimary} onClick={() => onPrimary(addr)} className={BTN_ICON}><FiStar size={14} /></button>
        )}
        {c && (
          <a
            href={`https://www.openstreetmap.org/?mlat=${c.lat}&mlon=${c.lng}#map=17/${c.lat}/${c.lng}`}
            target="_blank"
            rel="noopener noreferrer"
            title={mx.openMap}
            aria-label={mx.openMap}
            className={BTN_ICON}
          >
            <FiExternalLink size={14} />
          </a>
        )}
        <button type="button" disabled={busy} title={t.edit} aria-label={t.edit} onClick={() => onEdit(addr)} className={`${BTN_ICON} !text-amber-600 dark:!text-amber-300`}><FiEdit3 size={14} /></button>
        <button type="button" disabled={busy} title={t.delete} aria-label={t.delete} onClick={() => onDelete(addr)} className={`${BTN_ICON} !text-red-600 dark:!text-red-300`}><FiTrash2 size={14} /></button>
      </div>
    </div>
  );
});

const ChecklistCard = memo(({ x, items, nf, onGo }) => {
  const done = items.filter((i) => i.ok).length;
  const pct = Math.round((done / items.length) * 100);
  return (
    <section id="sec-checklist" tabIndex={-1} className={`${CARD} h-full scroll-mt-24 space-y-4 p-4 outline-none sm:p-5`}>
      <SectionHead
        icon={FiTarget}
        tone="vi"
        title={x.completeTitle}
        subtitle={pct === 100 ? x.completeDone : x.completeSub}
        action={<span className="nb-chip" role="status">{tpl(x.progress, { n: nf.format(pct) })}</span>}
      />
      <div className="nb-gray nb-line h-3 border-2" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={x.completeTitle}>
        <div className="h-full bg-emerald-400 transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${pct}%` }} />
      </div>
      <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {items.map((i) => {
          const c = x.checks[i.key];
          const Icon = i.icon;
          return (
            <li key={i.key}>
              <button
                type="button"
                onClick={() => onGo(i.target)}
                className={`${PANEL} sp-lift sp-focus flex h-full w-full min-w-0 items-start gap-2.5 p-3 text-start`}
              >
                <IconTile icon={i.ok ? FiCheck : Icon} tone={i.ok ? 'em' : 'am'} className="h-8 w-8" size={14} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-extrabold">{c.label}</span>
                  <span className="nb-muted mt-0.5 line-clamp-2 block text-[11px] font-semibold leading-snug">{c.desc}</span>
                  <span className="nb-chip mt-1.5 !text-[10px]">{i.ok ? x.doneChip : x.todoChip}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
});

const OverviewCard = memo(({ x, title, rows, loading, busy }) => (
  <section id="sec-overview" tabIndex={-1} className={`${CARD} h-full scroll-mt-24 space-y-4 p-4 outline-none sm:p-5`} aria-busy={busy}>
    <SectionHead icon={FiInfo} tone="sky" title={title} subtitle={x.sections.overview} />
    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
      {rows.map(([Icon, label, value, ltr]) => (
        <div key={label} className={`${PANEL} min-w-0 p-3`}>
          <p className="nb-muted mb-1 text-[10px] font-bold uppercase rtl:tracking-normal">{label}</p>
          <p className="flex items-center gap-2 break-all text-xs font-extrabold">
            <Icon size={13} className="nb-ic flex-shrink-0" aria-hidden="true" />
            <bdi dir={ltr ? 'ltr' : undefined}>{loading ? '…' : value}</bdi>
          </p>
        </div>
      ))}
    </div>
  </section>
));

const PrefsCard = memo(({ language, x }) => {
  const s = SETTINGS_TXT[language] || SETTINGS_TXT.ar;
  const [themeDark, setThemeDark] = useState(() => readStorage('darkMode') === 'true');

  const themeOptions = useMemo(() => [
    { value: 'light', label: s.light, icon: FiSun },
    { value: 'dark', label: s.dark, icon: FiMoon },
  ], [s]);

  const langOptions = useMemo(() => LANG_OPTIONS.map((l) => ({
    value: l.code, label: l.label, icon: FiGlobe, lang: l.code, style: getFontStyle(l.code),
  })), []);

  useEffect(() => {
    const onTheme = (e) => setThemeDark(!!e.detail);
    window.addEventListener(THEME_EVENT, onTheme);
    return () => window.removeEventListener(THEME_EVENT, onTheme);
  }, []);

  const applyTheme = useCallback((v) => {
    const dark = v === 'dark';
    setThemeDark(dark);
    writeStorage('darkMode', String(dark));
    document.documentElement.classList.toggle('dark', dark);
    window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: dark }));
  }, []);

  const applyLanguage = useCallback((code) => {
    if (!LANG_OPTIONS.some((l) => l.code === code)) return;
    writeStorage('appLanguage', code);
    window.dispatchEvent(new Event(LANG_EVENT));
  }, []);

  return (
    <section id="sec-prefs" tabIndex={-1} className={`${CARD} h-full scroll-mt-24 space-y-4 p-4 outline-none sm:p-5`}>
      <SectionHead icon={FiSettings} tone="te" title={s.title} subtitle={s.subtitle} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label={s.appearance} htmlFor="sp-theme">
          <Dropdown id="sp-theme" value={themeDark ? 'dark' : 'light'} options={themeOptions} onChange={applyTheme} />
        </Field>
        <Field label={s.language} htmlFor="sp-lang">
          <Dropdown id="sp-lang" value={language} options={langOptions} onChange={applyLanguage} />
        </Field>
      </div>
      <p className="nb-muted text-[11px] font-semibold">{x.prefsHint}</p>
    </section>
  );
});

const LogoCard = memo(({ language, x, src, onError, onLoad, name, hasLogo, uploading, removing, onUpload, onRemove }) => {
  const t = getLogoT(language);
  const [file, setFile] = useState(null);
  const busy = uploading || removing;

  const save = useCallback(async () => {
    if (!file || busy) return;
    if (await onUpload(file)) setFile(null);
  }, [file, busy, onUpload]);
  const cancel = useCallback(() => setFile(null), []);

  return (
    <section id="sec-logo" tabIndex={-1} className={`${CARD} h-full scroll-mt-24 space-y-4 p-4 outline-none sm:p-5`} aria-busy={busy}>
      <SectionHead icon={FiImage} tone="am" title={t.cardTitle} subtitle={t.cardSub} />

      <div className="flex items-center gap-4">
        <div className={`${PANEL} nb-gray flex h-24 w-24 flex-shrink-0 items-center justify-center overflow-hidden`}>
          {src
            ? <img key={src} src={src} alt="" width={96} height={96} decoding="async" referrerPolicy="no-referrer" onError={onError} onLoad={onLoad} className="h-full w-full object-cover" />
            : name ? <span className="nb-ic text-4xl font-extrabold">{[...name][0]}</span> : <FaStore size={34} className="nb-ic" />}
        </div>
        <div className="min-w-0">
          <p className="nb-chip">{hasLogo ? t.current : t.noLogo}</p>
          <p className="nb-muted mt-2 text-[11px] font-semibold leading-snug">{x.sections.logo}</p>
        </div>
      </div>

      <LogoDropzone id="sp-logo" file={file} onChange={setFile} disabled={busy} language={language} compact />

      <div className="grid grid-cols-2 gap-2.5">
        <button type="button" onClick={save} disabled={!file || busy} className={`${BTN_PRIMARY} h-10 uppercase`}>
          {uploading ? <><FiRefreshCw size={13} className="animate-spin motion-reduce:animate-none" /> {t.saving}</> : t.save}
        </button>
        {file ? (
          <button type="button" onClick={cancel} disabled={busy} className={`${BTN_MD} h-10 uppercase`}>{t.cancel}</button>
        ) : (
          <button type="button" onClick={onRemove} disabled={busy || !hasLogo} className={`${BTN_MD} h-10 uppercase !text-red-600 dark:!text-red-300`}>
            {removing
              ? <><FiRefreshCw size={13} className="animate-spin motion-reduce:animate-none" /> {t.removing}</>
              : <><FiTrash2 size={13} aria-hidden="true" /> {t.remove}</>}
          </button>
        )}
      </div>
    </section>
  );
});

const PasswordInput = memo(({ id, value, onChange, show, label, toggleLabel, onToggle }) => (
  <div className="relative">
    <input
      id={id}
      type={show ? 'text' : 'password'}
      autoComplete="new-password"
      maxLength={PASS_MAX}
      value={value}
      onChange={onChange}
      aria-label={label}
      className={`${FIELD} !pe-10`}
    />
    <button
      type="button"
      onClick={onToggle}
      aria-label={toggleLabel}
      title={toggleLabel}
      className="sp-focus absolute end-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center"
    >
      {show ? <FiEyeOff size={15} aria-hidden="true" /> : <FiEye size={15} aria-hidden="true" />}
    </button>
  </div>
));

const Req = memo(({ ok, children }) => (
  <li className={`flex items-center gap-1.5 text-[11px] font-bold ${ok ? 'text-emerald-600 dark:text-emerald-300' : 'nb-muted'}`}>
    {ok ? <FiCheck size={12} aria-hidden="true" /> : <span className="h-1.5 w-1.5 flex-shrink-0 bg-current" aria-hidden="true" />}
    {children}
  </li>
));

const ShopProfile = () => {
  const darkMode = useDarkMode();
  const rawLoc = useShopLocale();
  const loc = useMemo(() => rawLoc, [rawLoc.language, rawLoc.L, rawLoc.fm, rawLoc.dir, rawLoc.font, rawLoc.isAr]);
  const { language, L, fm, dir, font } = loc;
  const t = L.profile;
  const tt = L.table;
  const nf = fm.number;
  const x = UI_TEXT[language] || UI_TEXT.ar;
  const lang = UI_TEXT[language] ? language : 'ar';
  const { accessToken, user } = useAuthStore();
  const shopId = String(user?.id ?? user?.shopId ?? readStorage('id') ?? '');
  const validShop = isSafeId(shopId);
  const ready = !!accessToken && validShop;

  const [shop, setShop] = useState(null);
  const [form, setForm] = useState({ name: '', description: '' });
  const [pass, setPass] = useState({ next: '', confirm: '' });
  const [showPass, setShowPass] = useState(false);
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPass, setSavingPass] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [logoBroken, setLogoBroken] = useState(false);
  const [logoVer, setLogoVer] = useState(0);
  const [logoIdx, setLogoIdx] = useState(0);
  const [preview, setPreview] = useState('');
  const [addrModal, setAddrModal] = useState(null);
  const [addrSaving, setAddrSaving] = useState(false);
  const [busyAddr, setBusyAddr] = useState(null);
  const [guideOpen, setGuideOpen] = useState(false);

  const pageRef = useRef(null);
  const logoInputRef = useRef(null);
  const abortRef = useRef(null);
  const addressesRef = useRef(addresses);
  const busyAddrRef = useRef(null);
  const locRef = useRef(loc);
  const shopRef = useRef(shop);
  const previewRef = useRef('');
  const retryCount = useRef(0);
  const retryTimer = useRef(null);
  const mountedRef = useRef(true);
  const logoBusyRef = useRef(false);
  const profileBusyRef = useRef(false);
  const passBusyRef = useRef(false);
  const addrBusyRef = useRef(false);
  const lastFailed = useRef('');

  useSmoothScroll();

  useEffect(() => {
    if (!arabicSeeded) return;
    arabicSeeded = false;
    window.dispatchEvent(new Event(LANG_EVENT));
  }, []);

  useEffect(() => { addressesRef.current = addresses; }, [addresses]);
  useEffect(() => { locRef.current = loc; }, [loc]);
  useEffect(() => { shopRef.current = shop; }, [shop]);
  useEffect(() => { document.title = t.docTitle; }, [t.docTitle]);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const setPreviewUrl = useCallback((url) => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = url || '';
    if (mountedRef.current) setPreview(url || '');
  }, []);

  useEffect(() => () => {
    clearTimeout(retryTimer.current);
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
  }, []);

  const resetLogoState = useCallback(() => {
    clearTimeout(retryTimer.current);
    retryTimer.current = null;
    retryCount.current = 0;
    setLogoBroken(false);
  }, []);

  const fetchAll = useCallback(async ({ only, resetForm = true } = {}) => {
    if (!accessToken || !validShop) { setLoading(false); return; }
    const full = !only;
    let signal;
    if (full) {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      ({ signal } = controller);
      setLoading(true);
    }
    const [shopRes, addrRes] = await Promise.allSettled([
      only === 'addresses' ? null : api.get(`/api/shops/${encodeURIComponent(shopId)}`, { signal }),
      only === 'shop' ? null : api.get('/api/shops/address', { signal }),
    ]);
    if (signal?.aborted || !mountedRef.current) return;
    if (shopRes.status === 'fulfilled' && shopRes.value) {
      const d = shopRes.value.data && typeof shopRes.value.data === 'object' ? shopRes.value.data : {};
      setShop(d);
      if (resetForm) setForm({ name: String(d.name || '').slice(0, NAME_MAX), description: String(d.description || '').slice(0, DESC_MAX) });
      resetLogoState();
    } else if (shopRes.status === 'rejected') {
      toast({ icon: 'error', title: locRef.current.L.profile.toasts.loadFail, text: errText(shopRes.reason) });
    }
    if (addrRes.status === 'fulfilled' && addrRes.value) {
      const d = addrRes.value.data;
      const list = Array.isArray(d) ? d : d?.content;
      setAddresses(Array.isArray(list) ? list.filter((a) => a && typeof a === 'object' && a.id != null) : []);
    }
    if (full) setLoading(false);
  }, [accessToken, shopId, validShop, resetLogoState]);

  useEffect(() => { fetchAll(); return () => abortRef.current?.abort(); }, [fetchAll]);
  const refresh = useCallback(() => fetchAll(), [fetchAll]);

  const dirty = !!shop && (form.name.trim() !== (shop.name || '') || form.description.trim() !== (shop.description || ''));

  useEffect(() => {
    if (!dirty) return undefined;
    const onLeave = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', onLeave);
    return () => window.removeEventListener('beforeunload', onLeave);
  }, [dirty]);

  const discardProfile = useCallback(() => {
    const s = shopRef.current;
    if (!s) return;
    setForm({ name: String(s.name || '').slice(0, NAME_MAX), description: String(s.description || '').slice(0, DESC_MAX) });
  }, []);

  const saveProfile = useCallback(async (e) => {
    e.preventDefault();
    const tx = locRef.current.L.profile.toasts;
    const name = form.name.trim();
    if (!name) { toast({ icon: 'warning', title: tx.nameRequired }); return; }
    if (profileBusyRef.current) return;
    profileBusyRef.current = true;
    setSavingProfile(true);
    try {
      await putShopForm(shopId, { name, description: form.description.trim() });
      toast({ icon: 'success', title: tx.updated });
      fetchAll({ only: 'shop' });
    } catch (err) {
      toast({ icon: 'error', title: tx.updateFail, text: errText(err) });
    } finally {
      profileBusyRef.current = false;
      if (mountedRef.current) setSavingProfile(false);
    }
  }, [form, shopId, fetchAll]);

  const passChecks = useMemo(() => ({
    len: pass.next.length >= PASS_MIN,
    mix: /[A-Za-z]/.test(pass.next) && /\d/.test(pass.next),
    match: !!pass.next && pass.next === pass.confirm,
  }), [pass]);

  const passProblem = useMemo(() => {
    if (!pass.next) return '';
    if (!passChecks.len) return tpl(t.passShort, { n: nf.format(PASS_MIN) });
    if (!passChecks.mix) return t.passMix;
    if (pass.confirm && pass.next !== pass.confirm) return t.passMismatch;
    return '';
  }, [pass, passChecks, t, nf]);

  const clearPass = useCallback(() => { setPass({ next: '', confirm: '' }); setShowPass(false); }, []);
  const togglePass = useCallback(() => setShowPass((v) => !v), []);

  const savePassword = useCallback(async (e) => {
    e.preventDefault();
    const px = locRef.current.L.profile;
    if (!pass.next || passProblem || pass.next !== pass.confirm || passBusyRef.current) {
      if (pass.next && pass.next !== pass.confirm) toast({ icon: 'warning', title: px.passMismatch });
      return;
    }
    passBusyRef.current = true;
    setSavingPass(true);
    try {
      await putShopForm(shopId, { name: (shop?.name || form.name).trim(), description: (shop?.description || '').trim(), password: pass.next });
      toast({ icon: 'success', title: px.toasts.passChanged });
    } catch (err) {
      toast({ icon: 'error', title: px.toasts.passFail, text: errText(err) });
    } finally {
      passBusyRef.current = false;
      if (mountedRef.current) {
        setPass({ next: '', confirm: '' });
        setShowPass(false);
        setSavingPass(false);
      }
    }
  }, [pass, passProblem, shop, form.name, shopId]);

  const applyShop = useCallback((data, fallback) => {
    resetLogoState();
    setLogoVer(Date.now());
    setShop((p) => ({ ...(p || {}), ...(data && typeof data === 'object' ? data : {}), ...(fallback || {}) }));
  }, [resetLogoState]);

  const uploadLogo = useCallback(async (file) => {
    if (logoBusyRef.current) return false;
    logoBusyRef.current = true;
    const px = locRef.current.L.profile;
    const cur = shopRef.current;
    setUploading(true);
    try {
      const { data } = await putShopForm(shopId, {
        name: cur?.name,
        description: cur?.description ?? '',
        logo: file,
      });
      if (mountedRef.current) {
        setPreviewUrl(URL.createObjectURL(file));
        applyShop(data);
        fetchAll({ only: 'shop', resetForm: false });
      }
      toast({ icon: 'success', title: px.toasts.logoUpdated });
      return true;
    } catch (err) {
      toast({ icon: 'error', title: px.toasts.logoFail, text: uploadErrText(err, px.upload) });
      return false;
    } finally {
      logoBusyRef.current = false;
      if (mountedRef.current) setUploading(false);
    }
  }, [shopId, applyShop, fetchAll, setPreviewUrl]);

  const removeLogo = useCallback(async () => {
    if (logoBusyRef.current) return;
    const { language: lg, L: LL } = locRef.current;
    const lt = getLogoT(lg);
    let isConfirmed = false;
    try {
      ({ isConfirmed } = await confirmDialog({
        title: lt.confirmRemoveTitle,
        text: lt.confirmRemoveText,
        icon: 'warning',
        confirmButtonText: lt.remove,
        cancelButtonText: LL.table.cancel,
        confirmButtonColor: '#ef4444',
      }));
    } catch {
      toast({ icon: 'error', title: LL.profile.toasts.confirmFail, text: LL.profile.toasts.confirmFailText });
      return;
    }
    if (!isConfirmed || logoBusyRef.current) return;
    logoBusyRef.current = true;
    setRemoving(true);
    try {
      const { data } = await putShopForm(shopId, { removeLogo: true });
      if (mountedRef.current) {
        setPreviewUrl(null);
        applyShop(data, { logoUrl: null, logo: null, logoPath: null });
      }
      toast({ icon: 'success', title: lt.removed });
    } catch (err) {
      toast({ icon: 'error', title: lt.removeFail, text: errText(err) });
    } finally {
      logoBusyRef.current = false;
      if (mountedRef.current) setRemoving(false);
    }
  }, [shopId, applyShop, setPreviewUrl]);

  const handleLogoUpload = useCallback(async (e) => {
    const picked = e.target.files?.[0];
    e.target.value = '';
    if (!picked || logoBusyRef.current) return;
    const { L: LL, language: lg } = locRef.current;
    const res = await prepareLogoFile(picked, getLogoT(lg));
    if (res.error) { toast({ icon: 'error', title: LL.profile.toasts.invalidImage, text: res.error }); return; }
    uploadLogo(res.file);
  }, [uploadLogo]);

  const rawLogo = rawLogoOf(shop);
  const logoSources = useMemo(() => resolveLogoSources(rawLogo), [rawLogo]);
  useEffect(() => { setLogoIdx(0); }, [rawLogo]);

  const remoteLogo = useMemo(
    () => withVersion(safeImgSrc(logoSources[logoIdx] || ''), logoVer),
    [logoSources, logoIdx, logoVer],
  );
  const logoSrc = (!logoBroken && remoteLogo) || preview || '';

  const onLogoError = useCallback((e) => {
    const failed = e?.currentTarget?.getAttribute('src') || '';
    if (!failed || failed !== remoteLogo || lastFailed.current === failed) return;
    lastFailed.current = failed;
    if (logoIdx < logoSources.length - 1) { setLogoIdx(logoIdx + 1); return; }
    if (retryTimer.current) return;
    if (retryCount.current >= LOGO_RETRIES) { setLogoBroken(true); return; }
    retryCount.current += 1;
    retryTimer.current = setTimeout(() => {
      retryTimer.current = null;
      if (!mountedRef.current) return;
      setLogoIdx(0);
      setLogoVer(Date.now());
    }, 700 * retryCount.current);
  }, [remoteLogo, logoIdx, logoSources.length]);

  const onLogoLoad = useCallback((e) => {
    const loaded = e?.currentTarget?.getAttribute('src') || '';
    if (!loaded || loaded !== remoteLogo) return;
    retryCount.current = 0;
    rememberLogoSource(rawLogo, logoSources[logoIdx]);
    if (previewRef.current) setPreviewUrl(null);
  }, [remoteLogo, rawLogo, logoSources, logoIdx, setPreviewUrl]);

  const saveAddress = useCallback(async (payload) => {
    if (addrBusyRef.current) return;
    const tx = locRef.current.L.profile.toasts;
    const editing = addrModal && addrModal !== 'new' ? addrModal : null;
    if (editing && !isSafeId(editing.id)) { toast({ icon: 'error', title: tx.invalidAddrId }); return; }
    addrBusyRef.current = true;
    setAddrSaving(true);
    try {
      if (editing) await api.put(`/api/shops/address/${encodeURIComponent(editing.id)}`, payload);
      else await api.post('/api/shops/address', payload);
      toast({ icon: 'success', title: editing ? tx.addrUpdated : tx.addrAdded });
      if (mountedRef.current) setAddrModal(null);
      fetchAll({ only: 'addresses' });
    } catch (err) {
      toast({ icon: 'error', title: editing ? tx.addrUpdateFail : tx.addrAddFail, text: errText(err) });
    } finally {
      addrBusyRef.current = false;
      if (mountedRef.current) setAddrSaving(false);
    }
  }, [addrModal, fetchAll]);

  const makePrimary = useCallback(async (addr) => {
    if (!isSafeId(addr.id) || busyAddrRef.current || addr.isDefault) return;
    busyAddrRef.current = addr.id;
    setBusyAddr(addr.id);
    try {
      await api.put(`/api/shops/address/${encodeURIComponent(addr.id)}`, addrPayload({ ...addr, isDefault: true }, coordsOf(addr)));
      toast({ icon: 'success', title: locRef.current.L.profile.toasts.addrUpdated });
      await fetchAll({ only: 'addresses' });
    } catch (err) {
      toast({ icon: 'error', title: locRef.current.L.profile.toasts.addrUpdateFail, text: errText(err) });
    } finally {
      busyAddrRef.current = null;
      if (mountedRef.current) setBusyAddr(null);
    }
  }, [fetchAll]);

  const deleteAddress = useCallback(async (addr) => {
    if (!isSafeId(addr.id) || busyAddrRef.current) return;
    const { L: LL } = locRef.current;
    const px = LL.profile;
    let isConfirmed = false;
    try {
      ({ isConfirmed } = await confirmDialog({
        title: px.confirmDelete.title,
        text: px.confirmDelete.text,
        icon: 'warning',
        confirmButtonText: px.confirmDelete.yes,
        cancelButtonText: LL.table.cancel,
        confirmButtonColor: '#ef4444',
      }));
    } catch {
      toast({ icon: 'error', title: px.toasts.confirmFail, text: px.toasts.confirmFailText });
      return;
    }
    if (!isConfirmed || busyAddrRef.current) return;
    busyAddrRef.current = addr.id;
    setBusyAddr(addr.id);
    const idx = addressesRef.current.findIndex((a) => a.id === addr.id);
    setAddresses((prev) => prev.filter((a) => a.id !== addr.id));
    try {
      await api.delete(`/api/shops/address/${encodeURIComponent(addr.id)}`);
      toast({ icon: 'success', title: locRef.current.L.profile.toasts.addrDeleted });
    } catch (err) {
      if (mountedRef.current) {
        setAddresses((prev) => (prev.some((a) => a.id === addr.id)
          ? prev
          : [...prev.slice(0, Math.max(idx, 0)), addr, ...prev.slice(Math.max(idx, 0))]));
      }
      toast({ icon: 'error', title: locRef.current.L.profile.toasts.addrDeleteFail, text: errText(err) });
    } finally {
      busyAddrRef.current = null;
      if (mountedRef.current) setBusyAddr(null);
    }
  }, []);

  const handleEdit = useCallback((a) => setAddrModal(a), []);
  const openNewAddr = useCallback(() => setAddrModal('new'), []);
  const openLogoPicker = useCallback(() => logoInputRef.current?.click(), []);
  const closeAddr = useCallback(() => { if (!addrBusyRef.current) setAddrModal(null); }, []);
  const openGuide = useCallback(() => setGuideOpen(true), []);
  const closeGuide = useCallback(() => setGuideOpen(false), []);
  const guideGo = useCallback((target) => {
    setGuideOpen(false);
    setTimeout(() => scrollToSection(target), 80);
  }, []);
  const jump = useCallback((id) => scrollToSection(id), []);

  const jumpOptions = useMemo(() => [
    { value: 'sec-checklist', label: x.sections.checklist, icon: FiTarget },
    { value: 'sec-overview', label: x.sections.overview, icon: FiInfo },
    { value: 'sec-logo', label: x.sections.logo, icon: FiImage },
    { value: 'sec-store', label: x.sections.store, icon: FiTag },
    { value: 'sec-security', label: x.sections.security, icon: FiLock },
    { value: 'sec-prefs', label: x.sections.prefs, icon: FiSettings },
    { value: 'sec-addresses', label: x.sections.addresses, icon: FiMapPin },
  ], [x]);

  const checkItems = useMemo(() => [
    { key: 'logo', icon: FiImage, ok: !!(rawLogo || preview), target: 'sec-logo' },
    { key: 'desc', icon: FiTag, ok: (shop?.description || '').trim().length >= DESC_GOOD, target: 'sec-store' },
    { key: 'address', icon: FiHome, ok: addresses.length > 0, target: 'sec-addresses' },
    { key: 'pin', icon: FiMapPin, ok: addresses.some((a) => !!coordsOf(a)), target: 'sec-addresses' },
    { key: 'primary', icon: FiStar, ok: addresses.some((a) => a.isDefault), target: 'sec-addresses' },
  ], [rawLogo, preview, shop?.description, addresses]);

  const statCards = useMemo(() => [
    { label: t.stats.rating.label, value: shop?.rating ? nf.format(Number(Number(shop.rating).toFixed(1))) : '—', description: t.stats.rating.desc, icon: FiStar, tone: 'am' },
    { label: t.stats.status.label, value: shop?.activate ? t.stats.status.active : t.stats.status.suspended, description: t.stats.status.desc, icon: FiShield, tone: shop?.activate ? 'em' : 'ro' },
    { label: t.stats.verification.label, value: shop?.verified ? t.stats.verification.verified : t.stats.verification.unverified, description: t.stats.verification.desc, icon: FiCheckCircle, tone: shop?.verified ? 'sky' : 'te' },
    { label: t.stats.addresses.label, value: nf.format(addresses.length), description: t.stats.addresses.desc, icon: FiMapPin, tone: 'vi' },
  ], [shop, addresses.length, t, nf]);

  const overviewRows = useMemo(() => [
    [FiMail, t.email, shop?.email || '—', true],
    [FiPhone, t.phone, shop?.phone || t.notSet, true],
    [FiCalendar, t.joined, fmt(fm.date, shop?.createdAt), false],
    [FiTag, x.typeLabel, shop?.shopType || t.defaultType, false],
  ], [shop, t, fm, x.typeLabel]);

  useLayoutEffect(() => {
    if (!ready || !pageRef.current || prefersReduced()) return undefined;
    const ctx = gsap.context(() => {
      gsap.from('[data-intro]', {
        autoAlpha: 0,
        y: 14,
        duration: 0.45,
        stagger: 0.07,
        ease: 'power2.out',
        clearProps: 'transform,opacity,visibility',
      });
    }, pageRef);
    return () => ctx.revert();
  }, [language, ready]);

  const wrapperProps = {
    dir,
    lang: language,
    style: font,
    className: 'nb-page mt-16 min-h-screen overflow-x-hidden py-5 text-start sm:py-6 lg:ps-52',
  };

  if (!ready) {
    return (
      <div {...wrapperProps}>
        {STYLE_EL}<Defs3D />
        <div className="mx-auto max-w-7xl px-3 sm:px-6"><div className={`${CARD} p-10`}><EmptyShop title={t.noShop.title} subtitle={t.noShop.sub} /></div></div>
      </div>
    );
  }

  const logoBusy = uploading || removing;
  const addrCount = tpl(x.addrCount, { n: nf.format(addresses.length) });

  return (
    <div ref={pageRef} {...wrapperProps}>
      {STYLE_EL}
      <Defs3D />
      <Toaster darkMode={darkMode} />

      <div key={language} className="mx-auto max-w-7xl space-y-4 px-3 sm:space-y-6 sm:px-6">
        <div data-intro className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <button
              type="button"
              onClick={openLogoPicker}
              disabled={logoBusy}
              title={t.changeLogo}
              aria-label={t.changeLogoAria}
              className="nb-btn nb-gray group relative h-16 w-16 flex-shrink-0 overflow-hidden"
            >
              {logoSrc
                ? <img key={logoSrc} src={logoSrc} alt="" width={64} height={64} decoding="async" referrerPolicy="no-referrer" onError={onLogoError} onLoad={onLogoLoad} className="h-full w-full object-cover" />
                : shop?.name ? <span className="nb-ic text-2xl font-extrabold">{[...shop.name][0]}</span> : <FaStore size={26} className="nb-ic" />}
              <span className="absolute inset-0 flex items-center justify-center bg-black/55 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none">
                <FiCamera size={18} className={uploading ? 'animate-pulse motion-reduce:animate-none' : ''} />
              </span>
            </button>
            <input ref={logoInputRef} type="file" className="hidden" accept="image/jpeg,image/png,image/webp" onChange={handleLogoUpload} />
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wide rtl:tracking-normal">
                <span className="nb-bar" aria-hidden="true" />
                <FiTag size={12} aria-hidden="true" /> {shop?.shopType || t.defaultType}
              </p>
              <h1 className="mt-2 flex items-center gap-2 text-2xl font-extrabold leading-[1.15] tracking-tight rtl:tracking-normal sm:text-3xl">
                <span className="nb-ul truncate">{shop?.name || t.defaultName}</span>
                {shop?.verified && <FiCheckCircle className="nb-ic flex-shrink-0" size={20} aria-label={t.verifiedAria} />}
              </h1>
            </div>
          </div>

          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 md:flex md:gap-2.5">
            <Dropdown id="sp-jump" value="" options={jumpOptions} onChange={jump} icon={FiCompass} placeholder={x.jump} ariaLabel={x.jump} className="md:w-60" />
            <button type="button" onClick={refresh} aria-label={tt.refresh} title={tt.refresh} className={`${BTN_MD} h-10 px-3 uppercase`}>
              <FiRefreshCw size={14} className={loading ? 'animate-spin motion-reduce:animate-none' : ''} />
              <span className="hidden md:inline">{tt.refresh}</span>
            </button>
          </div>
        </div>

        <AnnouncementStrip x={x} onOpen={openGuide} />

        <div data-intro className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
          {statCards.map((s) => <StatCard key={s.label} {...s} />)}
        </div>

        <div data-intro className="grid grid-cols-1 items-stretch gap-4 sm:gap-5 lg:grid-cols-2">
          <ChecklistCard x={x} items={checkItems} nf={nf} onGo={jump} />
          <OverviewCard x={x} title={t.overview} rows={overviewRows} loading={loading && !shop} busy={loading} />
        </div>

        <div data-intro className="grid grid-cols-1 items-stretch gap-4 sm:gap-5 lg:grid-cols-2">
          <LogoCard
            language={language}
            x={x}
            src={logoSrc}
            onError={onLogoError}
            onLoad={onLogoLoad}
            name={shop?.name}
            hasLogo={!!(rawLogo || preview)}
            uploading={uploading}
            removing={removing}
            onUpload={uploadLogo}
            onRemove={removeLogo}
          />

          <form id="sec-store" tabIndex={-1} onSubmit={saveProfile} noValidate className={`${CARD} flex h-full scroll-mt-24 flex-col gap-4 p-4 outline-none sm:p-5`}>
            <SectionHead
              icon={FiTag}
              tone="em"
              title={t.store.title}
              subtitle={x.sections.store}
              action={dirty ? <span className="nb-chip" role="status">{x.unsaved}</span> : null}
            />
            <Field label={t.store.name} htmlFor="sp-name">
              <input id="sp-name" type="text" maxLength={NAME_MAX} autoComplete="organization" value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} className={FIELD} />
            </Field>
            <Field label={t.store.desc} htmlFor="sp-desc" hint={`${nf.format(form.description.length)} / ${nf.format(DESC_MAX)}`}>
              <textarea id="sp-desc" rows={5} maxLength={DESC_MAX} value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} placeholder={t.store.descPlaceholder} className="nb-input w-full resize-none px-3 py-2 text-sm font-semibold" />
            </Field>
            <div className="mt-auto grid grid-cols-2 gap-2.5">
              <button type="button" onClick={discardProfile} disabled={savingProfile || !dirty} className={`${BTN_MD} h-10 uppercase`}>{x.discard}</button>
              <button type="submit" disabled={savingProfile || !dirty} className={`${BTN_PRIMARY} h-10 uppercase`}>{savingProfile ? t.store.saving : t.store.save}</button>
            </div>
          </form>
        </div>

        <div data-intro className="grid grid-cols-1 items-stretch gap-4 sm:gap-5 lg:grid-cols-2">
          <form id="sec-security" tabIndex={-1} onSubmit={savePassword} noValidate className={`${CARD} flex h-full scroll-mt-24 flex-col gap-4 p-4 outline-none sm:p-5`}>
            <SectionHead icon={FiLock} tone="ro" title={t.security.title} subtitle={x.sections.security} />
            <Field label={t.security.next} htmlFor="sp-pass">
              <PasswordInput id="sp-pass" value={pass.next} onChange={(e) => setPass((p) => ({ ...p, next: e.target.value }))} show={showPass} label={t.security.next} toggleLabel={showPass ? x.hide : x.show} onToggle={togglePass} />
            </Field>
            <Field label={t.security.confirm} htmlFor="sp-pass2">
              <PasswordInput id="sp-pass2" value={pass.confirm} onChange={(e) => setPass((p) => ({ ...p, confirm: e.target.value }))} show={showPass} label={t.security.confirm} toggleLabel={showPass ? x.hide : x.show} onToggle={togglePass} />
            </Field>
            <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2" aria-live="polite">
              <Req ok={passChecks.len}>{tpl(x.reqLen, { n: nf.format(PASS_MIN) })}</Req>
              <Req ok={passChecks.mix}>{x.reqMix}</Req>
              <Req ok={passChecks.match}>{x.reqMatch}</Req>
            </ul>
            {passProblem && <p role="alert" className="text-[11px] font-bold text-red-500">{passProblem}</p>}
            <div className="mt-auto grid grid-cols-2 gap-2.5">
              <button type="button" onClick={clearPass} disabled={savingPass || (!pass.next && !pass.confirm)} className={`${BTN_MD} h-10 uppercase`}>{x.clear}</button>
              <button type="submit" disabled={savingPass || !pass.next || !pass.confirm || !!passProblem} className={`${BTN_PRIMARY} h-10 uppercase`}>{savingPass ? t.security.submitting : t.security.submit}</button>
            </div>
          </form>

          <PrefsCard language={language} x={x} />
        </div>

        <section data-intro id="sec-addresses" tabIndex={-1} className={`${CARD} scroll-mt-24 space-y-4 p-4 outline-none sm:p-5`}>
          <SectionHead
            icon={FiMapPin}
            tone="vi"
            title={t.addresses.title}
            subtitle={addrCount}
            action={<button type="button" onClick={openNewAddr} className={`${BTN_PRIMARY} h-10 uppercase`}><FiPlus size={14} /> {t.addresses.add}</button>}
          />
          {addresses.length === 0 ? (
            <div className="py-6"><EmptyShop compact title={t.addresses.emptyTitle} subtitle={t.addresses.emptySub} /></div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
              {addresses.map((a) => (
                <AddressRow key={a.id} addr={a} busy={busyAddr === a.id} loc={loc} x={x} onEdit={handleEdit} onDelete={deleteAddress} onPrimary={makePrimary} />
              ))}
            </div>
          )}
        </section>
      </div>

      {guideOpen && <GuideModal x={x} lang={lang} onClose={closeGuide} onGo={guideGo} />}

      {addrModal && (
        <AddressModal
          key={addrModal === 'new' ? 'new' : addrModal.id}
          initial={addrModal === 'new' ? null : addrModal}
          busy={addrSaving}
          loc={loc}
          dark={darkMode}
          x={x}
          onClose={closeAddr}
          onSubmit={saveAddress}
        />
      )}
    </div>
  );
};

export default memo(ShopProfile);