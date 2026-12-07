import React, {
  useState, useRef, useEffect, useLayoutEffect, useCallback, useMemo, memo, useTransition,
} from 'react';
import { useNavigate, useNavigationType } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  FiTool, FiInfo, FiX, FiPhone, FiMapPin, FiCheck, FiCheckCircle, FiFileText,
  FiTag, FiXCircle, FiPackage, FiTruck, FiSlash, FiShield, FiChevronLeft, FiChevronRight, FiArrowRight,
  FiRefreshCw, FiSmartphone, FiLock,
} from 'react-icons/fi';
import { RiStoreLine, RiStarFill, RiVerifiedBadgeLine } from 'react-icons/ri';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import '@fontsource/poppins/latin-400.css';
import '@fontsource/poppins/latin-600.css';
import '@fontsource/poppins/latin-700.css';
import '@fontsource/poppins/latin-800.css';
import poppins400 from '@fontsource/poppins/files/poppins-latin-400-normal.woff2';
import poppins600 from '@fontsource/poppins/files/poppins-latin-600-normal.woff2';
import poppins700 from '@fontsource/poppins/files/poppins-latin-700-normal.woff2';
import api from '../common/api/api';
import { useModalLock, clean } from '../components/user/ListingKit';
import { EXTRAS_CSS, Toaster, toast } from '../components/user/UiExtras';
import { IsoIllustration } from '../components/user/IsoIllustrations';
import { Defs3D, Device3DStyles } from '../components/user/Device3D';
import { authHeaders, cleanText, expireSession, isUnauthorized, useAuthGuard } from '../common/utils/auth';
import enTranslations from '../locales/en/translation.json';
import arTranslations from '../locales/ar/translation.json';
import frTranslations from '../locales/fr/translation.json';
import { useAppLanguage, languageDirection } from '../common/utils/useAppLanguage';

if (typeof document !== 'undefined') {
  [poppins400, poppins600, poppins700].forEach((href) => {
    if (typeof href !== 'string' || !href || !/^(https:\/\/|\/(?!\/))[^\s"'<>]*$/.test(href) || document.head.querySelector(`link[rel="preload"][href="${href}"]`)) return;
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'font';
    link.type = 'font/woff2';
    link.crossOrigin = 'anonymous';
    link.href = href;
    document.head.appendChild(link);
  });
}

gsap.registerPlugin(ScrollTrigger);

const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: false, retry: false, gcTime: 10 * 60 * 1000 } },
});

const REPAIR_TRANSLATIONS = {
  en: enTranslations.repair,
  ar: arTranslations.repair || arTranslations.hero?.repair,
  fr: frTranslations.repair || frTranslations.hero?.repair,
};

const LOCAL_TEXT = {
  en: {
    crumbHome: 'Home', crumbRepair: 'Repair', breadcrumb: 'Breadcrumb', progress: 'Progress',
    tryAgain: 'Try again', loadCategoriesFail: "We couldn't load device types.", noCategories: 'No device types available yet.',
    selectCategoryPrompt: 'Select a device type to continue.', loadShopsFail: "We couldn't load repair shops.",
    yourRequest: 'Your request', notSelected: 'Not selected yet', journeySub: 'Follow your device from request to delivery.',
    descBlank: "Description can't be blank. Please describe what's wrong with your device.",
    descRequiredTitle: 'Description required', descRequiredText: "Please describe what's wrong with your device",
    selectDeviceTitle: 'Select device type', sentTitle: 'Request sent', sentText: 'Your repair request was sent to {{name}}.',
    sendFailTitle: 'Failed to send', sendFailText: 'Something went wrong.', verifiedLabel: 'Verified',
    pagination: 'Pagination', prevPage: 'Previous page', nextPage: 'Next page', page: 'Page',
    suggestions: 'Quick suggestions', loading: 'Loading',
    s1: 'Screen cracked', s2: 'Battery issue', s3: 'Not charging', s4: 'Overheating', s5: 'Software crash', s6: 'Water damage',
    pageTitle: 'Book a repair',
    pageSub: 'Trusted repair shops, clear prices, and live tracking from pickup to delivery.',
    summaryNote: 'You approve the price before any repair starts.',
    pickShop: 'Select shop', statOrders: 'Orders', statRepairs: 'Repairs',
    heroL1: 'Fix it.', heroL2: 'Restore it.', heroL3: 'Love it.',
    heroTag: 'Tech Restore: broken today, brand new tomorrow.',
    heroSub: 'Cracked screens, tired batteries, lost files. We bring your devices back to life, fast, fair and tracked every step of the way.',
    perkDiag: 'Phone Diagnosis', perkDiagD: 'Find the fault fast with a full device check.',
    perkBattery: 'Battery Replacement', perkBatteryD: 'Fresh batteries for longer life between charges.',
    perkData: 'Data Recovery', perkDataD: 'Rescue photos and files from damaged devices.',
    devicesTitle: 'Devices we repair', devPhone: 'Phones', devTablet: 'Tablets', devLaptop: 'Laptops',
    devComputer: 'Computers', devWatch: 'Smart Watches', devConsole: 'Game Consoles',
    devTv: 'Smart TVs', devCamera: 'Cameras', devAudio: 'Headphones', devSpeaker: 'Speakers', devPrinter: 'Printers', devDrone: 'Drones',
    devPrev: 'Scroll devices back', devNext: 'Scroll devices forward',
  },
  ar: {
    crumbHome: 'الرئيسية', crumbRepair: 'إصلاح', breadcrumb: 'مسار التنقل', progress: 'التقدم',
    tryAgain: 'حاول مرة أخرى', loadCategoriesFail: 'تعذّر تحميل أنواع الأجهزة.', noCategories: 'لا توجد أنواع أجهزة متاحة بعد.',
    selectCategoryPrompt: 'اختر نوع الجهاز للمتابعة.', loadShopsFail: 'تعذّر تحميل متاجر الصيانة.',
    yourRequest: 'طلبك', notSelected: 'لم يتم الاختيار بعد', journeySub: 'تابع جهازك من الطلب حتى التسليم.',
    descBlank: 'لا يمكن ترك الوصف فارغًا. يرجى وصف مشكلة جهازك.',
    descRequiredTitle: 'الوصف مطلوب', descRequiredText: 'يرجى وصف مشكلة جهازك',
    selectDeviceTitle: 'اختر نوع الجهاز', sentTitle: 'تم إرسال الطلب', sentText: 'تم إرسال طلب الإصلاح إلى {{name}}.',
    sendFailTitle: 'تعذّر الإرسال', sendFailText: 'حدث خطأ ما.', verifiedLabel: 'موثّق',
    pagination: 'الصفحات', prevPage: 'الصفحة السابقة', nextPage: 'الصفحة التالية', page: 'صفحة',
    suggestions: 'اقتراحات سريعة', loading: 'جارٍ التحميل',
    s1: 'الشاشة مكسورة', s2: 'مشكلة في البطارية', s3: 'لا يشحن', s4: 'ارتفاع الحرارة', s5: 'تعطل البرنامج', s6: 'تلف بالماء',
    pageTitle: 'احجز إصلاحًا',
    pageSub: 'متاجر صيانة موثوقة، أسعار واضحة، وتتبّع مباشر من الاستلام حتى التسليم.',
    summaryNote: 'توافق على السعر قبل بدء أي إصلاح.',
    pickShop: 'اختر المتجر', statOrders: 'الطلبات', statRepairs: 'الإصلاحات',
    heroL1: 'أصلحه.', heroL2: 'استعده.', heroL3: 'استمتع به.',
    heroTag: 'Tech Restore: معطّل اليوم، جديد غدًا.',
    heroSub: 'شاشات مكسورة، بطاريات منهكة، وملفات ضائعة. نعيد أجهزتك للحياة بسرعة وبسعر عادل وتتبّع في كل خطوة.',
    perkDiag: 'فحص الهاتف', perkDiagD: 'نحدد العطل بسرعة بفحص كامل للجهاز.',
    perkBattery: 'تغيير البطارية', perkBatteryD: 'بطاريات جديدة لعمر أطول بين الشحنات.',
    perkData: 'استعادة البيانات', perkDataD: 'نستعيد صورك وملفاتك من الأجهزة التالفة.',
    devicesTitle: 'الأجهزة التي نصلحها', devPhone: 'الهواتف', devTablet: 'التابلت', devLaptop: 'اللابتوب',
    devComputer: 'الكمبيوتر', devWatch: 'الساعات الذكية', devConsole: 'أجهزة الألعاب',
    devTv: 'التلفزيونات', devCamera: 'الكاميرات', devAudio: 'السماعات', devSpeaker: 'السبيكر', devPrinter: 'الطابعات', devDrone: 'الدرون',
    devPrev: 'تمرير الأجهزة للخلف', devNext: 'تمرير الأجهزة للأمام',
  },
  fr: {
    crumbHome: 'Accueil', crumbRepair: 'Réparation', breadcrumb: "Fil d'Ariane", progress: 'Progression',
    tryAgain: 'Réessayer', loadCategoriesFail: "Impossible de charger les types d'appareils.", noCategories: "Aucun type d'appareil disponible pour l'instant.",
    selectCategoryPrompt: "Sélectionnez un type d'appareil pour continuer.", loadShopsFail: 'Impossible de charger les ateliers de réparation.',
    yourRequest: 'Votre demande', notSelected: 'Pas encore choisi', journeySub: 'Suivez votre appareil de la demande à la livraison.',
    descBlank: 'La description ne peut pas être vide. Décrivez le problème de votre appareil.',
    descRequiredTitle: 'Description requise', descRequiredText: 'Veuillez décrire le problème de votre appareil',
    selectDeviceTitle: "Sélectionnez le type d'appareil", sentTitle: 'Demande envoyée', sentText: 'Votre demande de réparation a été envoyée à {{name}}.',
    sendFailTitle: "Échec de l'envoi", sendFailText: "Une erreur s'est produite.", verifiedLabel: 'Vérifié',
    pagination: 'Pagination', prevPage: 'Page précédente', nextPage: 'Page suivante', page: 'Page',
    suggestions: 'Suggestions rapides', loading: 'Chargement',
    s1: 'Écran cassé', s2: 'Problème de batterie', s3: 'Ne charge pas', s4: 'Surchauffe', s5: 'Plantage logiciel', s6: 'Dégât des eaux',
    pageTitle: 'Réserver une réparation',
    pageSub: 'Ateliers de confiance, prix clairs et suivi en direct de la collecte à la livraison.',
    summaryNote: 'Vous validez le prix avant toute réparation.',
    pickShop: 'Choisir', statOrders: 'Commandes', statRepairs: 'Réparations',
    heroL1: 'Réparez.', heroL2: 'Restaurez.', heroL3: 'Adorez.',
    heroTag: "Tech Restore : en panne aujourd'hui, comme neuf demain.",
    heroSub: 'Écrans cassés, batteries fatiguées, fichiers perdus. On redonne vie à vos appareils, vite, au juste prix et avec un suivi à chaque étape.',
    perkDiag: 'Diagnostic', perkDiagD: 'Trouvez la panne vite grâce à un diagnostic complet.',
    perkBattery: 'Batterie', perkBatteryD: 'Batteries neuves pour une meilleure autonomie.',
    perkData: 'Récupération de données', perkDataD: 'Récupérez photos et fichiers d’appareils endommagés.',
    devicesTitle: 'Appareils réparés', devPhone: 'Téléphones', devTablet: 'Tablettes', devLaptop: 'Portables',
    devComputer: 'Ordinateurs', devWatch: 'Montres connectées', devConsole: 'Consoles',
    devTv: 'TV connectées', devCamera: 'Appareils photo', devAudio: 'Casques', devSpeaker: 'Enceintes', devPrinter: 'Imprimantes', devDrone: 'Drones',
    devPrev: 'Faire défiler en arrière', devNext: 'Faire défiler en avant',
  },
};

const tr = (language, key) =>
  REPAIR_TRANSLATIONS[language]?.[key] ||
  LOCAL_TEXT[language]?.[key] ||
  REPAIR_TRANSLATIONS.en?.[key] ||
  LOCAL_TEXT.en[key] ||
  key;

const PAGE_CSS = `
${EXTRAS_CSS}
@font-face{font-family:'Poppins Fallback';src:local('Arial'),local('Helvetica');size-adjust:112.6%;ascent-override:93.4%;descent-override:35.2%;line-gap-override:7.4%}
.rp{--i1:#39ff88;--i2:#38bdf8;--i3:#fbbf24;--i4:#fb7185;--itint:rgba(57,255,136,.16);--nb:#e5e7eb;--nbh:#d9dce1;--nbt:#052e1e;--pg:#f3f4f6;--sf:#ffffff;--sf2:#f3f4f6;--tx:#052e1e;--mu:rgba(5,46,30,.74);--ln:#e2e5ea;--bd:#d9dde3;--acc:#059669;--ring:#047857;--good:#047857;--ping:#059669;--hi:rgba(255,255,255,.8);--scrim:rgba(0,0,0,.6);--warn:#c2410c;background:var(--pg);color:var(--tx);color-scheme:light;font-family:'Poppins','Poppins Fallback',ui-sans-serif,system-ui,-apple-system,'Segoe UI','Cairo',sans-serif;font-kerning:normal;font-synthesis:none;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;-webkit-text-size-adjust:100%;text-size-adjust:100%;text-rendering:optimizeLegibility;-webkit-tap-highlight-color:transparent;text-align:start}
.rp-dark{--i1:#4dffa0;--i2:#5ad2ff;--i3:#ffd34d;--i4:#ff7f9a;--itint:rgba(77,255,160,.14);--nb:#2a3b32;--nbh:#35493e;--nbt:#f2fbf6;--pg:#0a120e;--sf:#111d17;--sf2:#1a2b22;--tx:#f2fbf6;--mu:rgba(242,251,246,.72);--ln:#26372e;--bd:#3a4d42;--acc:#39ff88;--ring:#39ff88;--good:#39ff88;--ping:#39ff88;--hi:rgba(255,255,255,.08);--scrim:rgba(0,0,0,.72);--warn:#fdba74;color-scheme:dark}
.rp[lang=ar]{font-family:'Cairo','Poppins',ui-sans-serif,system-ui,sans-serif}
.rp[lang=ar] *{letter-spacing:0!important}
.rp[lang=ar] :is(h1,h2,h3){line-height:1.45}
.rp :is(h1,h2,h3){text-wrap:balance}
.rp :is(p,dd){text-wrap:pretty}
.rp button,.rp input,.rp textarea{font-family:inherit}
.rp-pick,.rp-pick:hover{outline:3px solid var(--ring);outline-offset:2px}
.rp-pick-bg,.rp-pick-bg:hover{background-color:#39ff88!important;color:#052e1e!important;border-color:#39ff88!important}
@media (hover:hover){.rp-lift{transition:transform .15s ease,border-color .15s ease}.rp-lift:hover{transform:translate3d(0,-2px,0);border-color:#39ff88}}
.rp-flip{display:inline-block}
.rp[dir=rtl] .rp-flip{transform:scaleX(-1)}
@keyframes rpShimmer{from{transform:translateX(-100%)}to{transform:translateX(100%)}}
.rp-sk{position:relative;overflow:hidden}
.rp-sk::after{content:"";position:absolute;inset:0;transform:translateX(-100%);background:linear-gradient(90deg,transparent,var(--hi),transparent);animation:rpShimmer 1.3s ease-in-out infinite}
[dir="rtl"] .rp-sk::after{animation-direction:reverse}
@keyframes rpRise{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
.rp-in{animation:rpRise .25s cubic-bezier(.22,1,.36,1) both}
@keyframes rpSeg{from{transform:scaleX(0)}to{transform:scaleX(1)}}
.rp-seg{transform-origin:left;animation:rpSeg .5s ease-out both}
[dir="rtl"] .rp-seg{transform-origin:right}
@keyframes rpPing{0%{opacity:.7;transform:scale(1)}80%,100%{opacity:0;transform:scale(1.5)}}
.rp-live{position:relative}
.rp-live::after{content:"";position:absolute;inset:-3px;border-radius:9999px;border:2px solid var(--ping);pointer-events:none;animation:rpPing 2s ease-out infinite}
@keyframes rpFade{from{opacity:0}to{opacity:1}}
@keyframes rpFadeOut{from{opacity:1}to{opacity:0}}
.rp-fade{animation:rpFade .18s ease-out both}
.rp-fade-out{animation:rpFadeOut .18s ease-in both}
@keyframes rpModal{from{opacity:0;transform:translate3d(0,24px,0)}to{opacity:1;transform:none}}
@keyframes rpModalOut{from{opacity:1;transform:none}to{opacity:0;transform:translate3d(0,24px,0)}}
.rp-modal{animation:rpModal .24s cubic-bezier(.2,.8,.2,1) both}
.rp-modal-out{animation:rpModalOut .18s ease-in both}
@keyframes rpDraw{from{stroke-dashoffset:40}to{stroke-dashoffset:0}}
.rp-draw{stroke-dasharray:40;animation:rpDraw .55s .55s ease-out both}
@keyframes rpFloat{0%,100%{transform:translate3d(0,0,0)}50%{transform:translate3d(0,-6px,0)}}
.rp-float{animation:rpFloat 4.2s ease-in-out infinite}
.rp-float-b{animation:rpFloat 5.2s -1.8s ease-in-out infinite}
@keyframes rpTwinkle{0%,100%{opacity:1}50%{opacity:.3}}
.rp-twinkle{animation:rpTwinkle 2.6s ease-in-out infinite}
@keyframes rpOrbit{to{stroke-dashoffset:-44}}
.rp-orbit{animation:rpOrbit 6s linear infinite}
.rp-defer{content-visibility:auto;contain-intrinsic-size:auto 520px}
.rp-scroll{scrollbar-width:thin;scrollbar-color:var(--acc) var(--sf2);overscroll-behavior:contain}
.rp-hide-sb{scrollbar-width:none}
.rp-hide-sb::-webkit-scrollbar{display:none}
.rp-dark .rp-art{filter:drop-shadow(0 0 8px rgba(77,255,160,.3)) saturate(1.2)}
html.lenis,html.lenis body{height:auto}
.lenis.lenis-smooth{scroll-behavior:auto!important}
.lenis.lenis-smooth [data-lenis-prevent]{overscroll-behavior:contain}
.lenis.lenis-stopped{overflow:clip}
@media (prefers-reduced-motion:reduce){.rp-sk::after,.rp-in,.rp-seg,.rp-live::after,.rp-fade,.rp-fade-out,.rp-modal,.rp-modal-out,.rp-draw,.rp-float,.rp-float-b,.rp-twinkle,.rp-orbit{animation:none}.rp-lift,.rp-lift:hover{transition:none;transform:none}}
`;

if (typeof document !== 'undefined') {
  let tag = document.querySelector('style[data-repair-styles]');
  if (!tag) {
    tag = document.createElement('style');
    tag.setAttribute('data-repair-styles', 'true');
    document.head.appendChild(tag);
  }
  if (tag.textContent !== PAGE_CSS) tag.textContent = PAGE_CSS;
}

const FOCUS = 'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ring)]';
const PRESS = 'transition-[transform,background-color,color,border-color] duration-150 active:translate-y-0.5 motion-reduce:transition-none';
const CARD = 'rounded-2xl border border-solid border-[color:var(--ln)] bg-[color:var(--sf)] text-[color:var(--tx)]';
const CHIP = 'border-2 border-solid border-[#39ff88] bg-[#39ff88] text-[#052e1e]';
const NODE_IDLE = 'border-2 border-solid border-[color:var(--sf2)] bg-[color:var(--sf2)] text-[color:var(--mu)]';
const NODE_BAD = 'border-2 border-solid border-[#fb7185] bg-[#fb7185] text-[#4c0519]';
const HOVER_OK = '[@media(hover:hover)]';
const BTN_BASE = `inline-flex min-h-11 cursor-pointer select-none items-center justify-center gap-2 rounded-xl border border-solid px-5 py-2.5 text-sm font-bold ${PRESS} ${FOCUS} disabled:cursor-not-allowed disabled:opacity-50`;
const BTN_PRIMARY = `${BTN_BASE} border-[#39ff88] bg-[#39ff88] text-[#052e1e] ${HOVER_OK}:hover:border-[#7dffb0] ${HOVER_OK}:hover:bg-[#7dffb0]`;
const BTN_SECONDARY = `${BTN_BASE} border-[color:var(--bd)] bg-[color:var(--sf)] text-[color:var(--tx)] ${HOVER_OK}:hover:bg-[color:var(--sf2)]`;
const BTN_SMALL = `inline-flex min-h-9 cursor-pointer select-none items-center justify-center gap-1.5 rounded-lg border border-solid border-[color:var(--bd)] bg-[color:var(--sf)] px-3 py-1 text-xs font-bold text-[color:var(--tx)] ${PRESS} ${FOCUS} ${HOVER_OK}:hover:bg-[color:var(--sf2)]`;
const BTN_ICON = `inline-flex h-10 w-10 flex-shrink-0 cursor-pointer select-none items-center justify-center rounded-xl border border-solid border-[color:var(--bd)] bg-[color:var(--sf)] text-[color:var(--tx)] ${PRESS} ${FOCUS} ${HOVER_OK}:hover:bg-[color:var(--sf2)] disabled:cursor-not-allowed disabled:opacity-40`;

const REDUCED_Q = '(prefers-reduced-motion: reduce)';
const LENIS_KEY = '__trLenis';
const LEAVE_MS = 180;
const ID_RE = /^[\w-]{1,64}$/;
const MAX_DESC = 1000;
const CATEGORY_PAGE_SIZE = 6;
const SHOP_PAGE_SIZE = 4;
const CATEGORIES_MAX = 200;
const SHOPS_MAX = 500;
const STATS_PAGE_SIZE = 1000;
const STATS_LIST_MAX = 5000;
const STATS_STALE = 5 * 60 * 1000;
const SUGGESTION_KEYS = ['s1', 's2', 's3', 's4', 's5', 's6'];
const EMPTY_LIST = [];
const SK_CATEGORIES = [0, 1, 2, 3, 4, 5];
const SK_SHOPS = [0, 1, 2, 3];
const SK = 'rp-sk rounded-lg bg-[color:var(--sf2)]';
const LOCALES = { en: 'en-GB', ar: 'ar-EG', fr: 'fr-FR' };
const SHOP_TYPES = new Set(['BOTH', 'REPAIRER', 'SELLER']);
const COUNT_FORMAT = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
const STATS_SOURCES = Object.freeze({ orders: '/api/users/orders', repairs: '/api/users/repair-request' });
const STATS_DONE = Object.freeze({ orders: 'DELIVERED', repairs: 'DEVICE_DELIVERED' });

const STAT_ITEMS = Object.freeze([
  { key: 'statOrders', field: 'orders', art: 'package' },
  { key: 'statRepairs', field: 'repairs', art: 'wrench' },
]);

const DEVICE_STRIP = Object.freeze([
  { key: 'devPhone', art: 'phone' },
  { key: 'devTablet', art: 'tablet' },
  { key: 'devLaptop', art: 'laptop' },
  { key: 'devComputer', art: 'desktop' },
  { key: 'devWatch', art: 'watch' },
  { key: 'devConsole', art: 'console' },
  { key: 'devTv', art: 'tv' },
  { key: 'devCamera', art: 'camera' },
  { key: 'devAudio', art: 'headphones' },
  { key: 'devSpeaker', art: 'speaker' },
  { key: 'devPrinter', art: 'printer' },
]);

const HERO_PERKS = Object.freeze([
  { key: 'perkDiag', desc: 'perkDiagD', badge: 'bg-[#fbbf24] text-[#3b2300]' },
  { key: 'perkBattery', desc: 'perkBatteryD', badge: 'bg-[#fb7185] text-[#4c0519]' },
  { key: 'perkData', desc: 'perkDataD', badge: 'bg-[color:var(--tx)] text-[color:var(--sf)]' },
]);

const HERO_SCREWS = Object.freeze([
  [70, 70, -20], [490, 24, -30],
]);

const HERO_RIBS = Object.freeze([122, 146, 170, 194, 218, 242]);

const STEP_DEFS = [
  { labelKey: 'describe', icon: FiFileText },
  { labelKey: 'category', icon: FiSmartphone },
  { labelKey: 'shop', icon: RiStoreLine },
  { labelKey: 'done', icon: FiCheckCircle },
];

const STEP_HEAD = [
  { title: 'describeProblem', subtitle: 'specificHelp', infoTitle: 'detailsTitle', infoBody: 'detailsBody', icon: FiFileText },
  { title: 'deviceType', subtitle: 'categorySubtitle', infoTitle: 'categoryTitle', infoBody: 'categoryBody', icon: FiSmartphone },
  { title: 'chooseShopTitle', subtitle: 'chooseShopSubtitle', infoTitle: 'shopTitle', infoBody: 'shopBody', icon: RiStoreLine },
  { title: 'doneTitle', subtitle: 'doneBody', infoTitle: 'doneTitle', infoBody: 'doneBody', icon: FiCheckCircle },
];

const JOURNEY_ART = Object.freeze({
  SUBMITTED: 'mail', QUOTE_SENT: 'tag', QUOTE_APPROVED: 'shield', QUOTE_REJECTED: 'stop', DEVICE_COLLECTED: 'package',
  REPAIRING: 'wrench', REPAIR_COMPLETED: 'phone', DEVICE_DELIVERED: 'truck', CANCELLED: 'ban',
});

const STATUS_JOURNEY = [
  { key: 'SUBMITTED', labelKey: 'submitted', descKey: 'submittedDesc', Icon: FiFileText },
  { key: 'QUOTE_SENT', labelKey: 'setPrice', descKey: 'setPriceDesc', Icon: FiTag },
  { key: 'QUOTE_APPROVED', labelKey: 'priceAccepted', descKey: 'priceAcceptedDesc', Icon: FiCheckCircle },
  { key: 'QUOTE_REJECTED', labelKey: 'priceRejected', descKey: 'priceRejectedDesc', Icon: FiXCircle, danger: true },
  { key: 'DEVICE_COLLECTED', labelKey: 'devicePickedUp', descKey: 'devicePickedUpDesc', Icon: FiPackage },
  { key: 'REPAIRING', labelKey: 'repairing', descKey: 'repairingDesc', Icon: FiTool },
  { key: 'REPAIR_COMPLETED', labelKey: 'repairCompleted', descKey: 'repairCompletedDesc', Icon: FiShield },
  { key: 'DEVICE_DELIVERED', labelKey: 'deviceDelivered', descKey: 'deviceDeliveredDesc', Icon: FiTruck },
  { key: 'CANCELLED', labelKey: 'cancelled', descKey: 'cancelledDesc', Icon: FiSlash, danger: true },
];

const prefersReduced = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(REDUCED_Q).matches;

const getLenis = () => (typeof window === 'undefined' ? null : window[LENIS_KEY] || null);

const scrollToEl = (el) => {
  if (!el) return;
  const lenis = getLenis();
  if (lenis) lenis.scrollTo(el, { offset: -24, duration: 1 });
  else el.scrollIntoView({ block: 'start', behavior: prefersReduced() ? 'auto' : 'smooth' });
};

const useLenis = () => {
  useEffect(() => {
    if (typeof window === 'undefined' || prefersReduced() || window[LENIS_KEY]) return undefined;
    const lenis = new Lenis({ duration: 1.1, easing: (x) => Math.min(1, 1.001 - 2 ** (-10 * x)), smoothWheel: true });
    window[LENIS_KEY] = lenis;
    const onScroll = () => ScrollTrigger.update();
    const tick = (time) => lenis.raf(time * 1000);
    lenis.on('scroll', onScroll);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      lenis.off('scroll', onScroll);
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

const useLenisPause = (active) => {
  useEffect(() => {
    if (!active) return undefined;
    getLenis()?.stop();
    return () => getLenis()?.start();
  }, [active]);
};

const useLeave = (onClose) => {
  const [leaving, setLeaving] = useState(false);
  const timer = useRef(0);
  const request = useCallback(() => {
    if (timer.current) return;
    if (prefersReduced()) { onClose(); return; }
    setLeaving(true);
    timer.current = window.setTimeout(onClose, LEAVE_MS);
  }, [onClose]);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return [leaving, request];
};

const useInView = (margin = '400px') => {
  const [el, setEl] = useState(null);
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    if (seen || !el) return undefined;
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setSeen(true); io.disconnect(); }
    }, { rootMargin: margin });
    io.observe(el);
    return () => io.disconnect();
  }, [el, seen, margin]);
  return [setEl, seen];
};

const useIdleFlag = (active) => {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!active || on) return undefined;
    if (typeof window.requestIdleCallback === 'function') {
      const h = window.requestIdleCallback(() => setOn(true), { timeout: 1200 });
      return () => window.cancelIdleCallback(h);
    }
    const h = window.setTimeout(() => setOn(true), 300);
    return () => window.clearTimeout(h);
  }, [active, on]);
  return on;
};

const useScrollTopOnEnter = () => {
  const navType = useNavigationType();
  useLayoutEffect(() => {
    if (navType === 'POP') return;
    getLenis()?.scrollTo(0, { immediate: true });
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [navType]);
};

const useBodyScrollLock = (locked) => {
  useEffect(() => {
    if (!locked) return undefined;
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => { document.documentElement.style.overflow = prev; };
  }, [locked]);
};

const useBoxWidth = (ref) => {
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    setW(Math.round(el.clientWidth));
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(([entry]) => setW(Math.round(entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return w;
};

const dateFmtCache = new Map();
const formatDate = (iso, language) => {
  if (typeof iso !== 'string' && typeof iso !== 'number') return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const loc = LOCALES[language] || 'en-GB';
  let f = dateFmtCache.get(loc);
  if (!f) { f = new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'short', year: 'numeric' }); dateFmtCache.set(loc, f); }
  return f.format(d);
};

const stripControl = (v) => v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '');

const sanitize = (v) =>
  stripControl(String(v ?? '').normalize('NFC'))
    .replace(/[<>`\\]/g, '')
    .replace(/\b(javascript|vbscript|data)\s*:/gi, '$1 ')
    .replace(/&#?\w+;/g, ' ')
    .slice(0, MAX_DESC);

const telHref = (phone) => {
  const digits = String(phone || '').replace(/[^\d+]/g, '').slice(0, 20);
  return /^\+?\d{3,19}$/.test(digits) ? `tel:${digits}` : null;
};

const dropRepairsCache = () => {
  try { sessionStorage.removeItem('acct:repairs'); } catch { }
};

const toList = (res) => {
  const raw = res?.data?.content || res?.data || [];
  return Array.isArray(raw) ? raw : [];
};

const toCount = (v) => {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

const formatStat = (value) => (value > 0 ? `${COUNT_FORMAT.format(value)}+` : COUNT_FORMAT.format(value));

const validId = (x) => !!x && typeof x === 'object' && x.id != null && ID_RE.test(String(x.id));
const normalizeCategory = (c) => ({ id: String(c.id), name: clean(String(c.name ?? ''), 80) });
const normalizeShop = (s) => {
  const rating = Number(s.rating);
  const type = typeof s.shopType === 'string' ? s.shopType.toUpperCase() : '';
  const addr = s.shopAddress && typeof s.shopAddress === 'object' ? s.shopAddress : null;
  return {
    id: String(s.id),
    name: clean(String(s.name ?? ''), 120),
    email: s.email ? clean(String(s.email), 120) : '',
    phone: s.phone ? clean(String(s.phone), 30) : '',
    description: s.description ? clean(String(s.description), 600) : '',
    shopType: SHOP_TYPES.has(type) ? type : '',
    verified: s.verified === true,
    activate: s.activate === true,
    rating: Number.isFinite(rating) && rating > 0 ? Math.min(5, rating) : null,
    createdAt: typeof s.createdAt === 'string' || typeof s.createdAt === 'number' ? s.createdAt : null,
    orders: toCount(s.completedOrders ?? s.completedOrdersCount ?? s.ordersCompleted),
    repairs: toCount(s.completedRepairs ?? s.completedRepairsCount ?? s.repairsCompleted),
    shopAddress: addr
      ? { street: clean(String(addr.street || ''), 120), city: clean(String(addr.city || ''), 80), state: clean(String(addr.state || ''), 80) }
      : null,
  };
};

const nameKey = (v) =>
  `n:${String(v ?? '').normalize('NFKD').replace(/[\u0300-\u036f\u064B-\u065F\u0670\u0640]/g, '').toLowerCase().trim()}`;

const shopKeysOf = (entity) => {
  const keys = new Set();
  if (!entity || typeof entity !== 'object') return keys;
  const add = (id, name) => {
    if (id != null && id !== '') keys.add(`i:${String(id).slice(0, 64)}`);
    else if (typeof name === 'string' && name.trim()) keys.add(nameKey(name.slice(0, 120)));
  };
  add(entity.shopId ?? entity.shop?.id, entity.shopName ?? entity.shop?.name);
  if (Array.isArray(entity.orderItems)) {
    for (const it of entity.orderItems.slice(0, 100)) add(it?.shopId ?? it?.shop?.id, it?.shopName ?? it?.shop?.name);
  }
  return keys;
};

const tally = (list, doneStatus) => {
  if (!Array.isArray(list)) return null;
  const map = new Map();
  for (const x of list.slice(0, STATS_LIST_MAX)) {
    if (!x || String(x.status || '').toUpperCase() !== doneStatus) continue;
    for (const k of shopKeysOf(x)) map.set(k, (map.get(k) || 0) + 1);
  }
  return map;
};

const fetchStatsList = async (path, signal) => {
  try {
    const res = await api.get(path, { params: { page: 0, size: STATS_PAGE_SIZE }, headers: authHeaders(), signal });
    const raw = res?.data?.content ?? res?.data;
    return Array.isArray(raw) ? raw : null;
  } catch (e) {
    if (signal?.aborted) throw e;
    return null;
  }
};

const fetchShopStats = async (signal) => {
  const [orders, repairs] = await Promise.all([
    fetchStatsList(STATS_SOURCES.orders, signal),
    fetchStatsList(STATS_SOURCES.repairs, signal),
  ]);
  return { orders: tally(orders, STATS_DONE.orders), repairs: tally(repairs, STATS_DONE.repairs) };
};

const statOf = (shop, stats, key) => {
  if (shop[key] != null) return shop[key];
  const map = stats?.[key];
  if (!map) return null;
  return map.get(`i:${shop.id}`) ?? map.get(nameKey(shop.name)) ?? 0;
};

const shopAddressLine = (shop, withState) => {
  if (!shop.shopAddress) return '';
  const { street, city, state } = shop.shopAddress;
  return (withState ? [street, city, state] : [street, city]).filter(Boolean).join(', ');
};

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

const ILLO = {
  box: (
    <>
      <path d="M12 14l4-6h16l4 6Z" fill="var(--sf2)" />
      <rect x="8" y="14" width="32" height="27" rx="4" fill="var(--sf)" />
      <path d="M19 14h10v11H19Z" fill="var(--i1)" />
    </>
  ),
  phone: (
    <>
      <rect x="13" y="4" width="22" height="38" rx="6" fill="var(--sf)" />
      <rect x="17" y="10" width="14" height="22" rx="2" fill="var(--i1)" stroke="none" />
      <path d="M21 37h6" />
    </>
  ),
  laptop: (
    <>
      <rect x="9" y="9" width="30" height="21" rx="3" fill="var(--sf)" />
      <rect x="13" y="13" width="22" height="13" rx="1" fill="var(--i1)" stroke="none" />
      <path d="M4 36h40l-3 5H7Z" fill="var(--sf2)" />
    </>
  ),
  desktop: (
    <>
      <rect x="5" y="7" width="38" height="25" rx="4" fill="var(--sf)" />
      <rect x="9" y="11" width="30" height="17" rx="1.5" fill="var(--i1)" stroke="none" />
      <path d="M18 41h12M24 32v9" />
    </>
  ),
  tablet: (
    <>
      <rect x="8" y="6" width="32" height="36" rx="5" fill="var(--sf)" />
      <rect x="12" y="10" width="24" height="26" rx="2" fill="var(--i1)" stroke="none" />
      <path d="M22 39h4" />
    </>
  ),
  watch: (
    <>
      <path d="M17 4h14l2 9H15Z" fill="var(--sf2)" />
      <path d="M15 35h18l-2 9H17Z" fill="var(--sf2)" />
      <rect x="11" y="12" width="26" height="24" rx="8" fill="var(--sf)" />
      <rect x="15" y="16" width="18" height="16" rx="5" fill="var(--i1)" stroke="none" />
      <path d="M24 19v5l3 2" />
    </>
  ),
  headset: (
    <>
      <path d="M8 28v-5a16 16 0 0 1 32 0v5" />
      <rect x="5" y="26" width="10" height="15" rx="4" fill="var(--i1)" />
      <rect x="33" y="26" width="10" height="15" rx="4" fill="var(--i1)" />
    </>
  ),
  gamepad: (
    <>
      <path d="M14 15h20a9 9 0 0 1 9 9l1 8a5 5 0 0 1-9 3l-3-5H16l-3 5a5 5 0 0 1-9-3l1-8a9 9 0 0 1 9-9Z" fill="var(--sf)" />
      <path d="M15 21v8M11 25h8" />
      <circle cx="32" cy="22" r="2" fill="var(--i1)" />
      <circle cx="37" cy="27" r="2" fill="var(--i1)" />
    </>
  ),
  camera: (
    <>
      <path d="M6 17a3 3 0 0 1 3-3h6l3-4h12l3 4h6a3 3 0 0 1 3 3v20a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3Z" fill="var(--sf)" />
      <circle cx="24" cy="26" r="8" fill="var(--i1)" />
      <circle cx="24" cy="26" r="2.5" fill="var(--tx)" stroke="none" />
    </>
  ),
  plug: (
    <>
      <path d="M17 4v10M31 4v10" />
      <path d="M12 14h24v8a12 12 0 0 1-24 0Z" fill="var(--i1)" />
      <path d="M24 34v10" />
    </>
  ),
  tv: (
    <>
      <rect x="5" y="9" width="38" height="26" rx="4" fill="var(--sf)" />
      <rect x="9" y="13" width="30" height="18" rx="1.5" fill="var(--i1)" stroke="none" />
      <path d="M16 41h16M24 35v6" />
    </>
  ),
  wrench: <path d="M33 6a10 10 0 0 0-9 13L7 36a4 4 0 0 0 5 5l17-17a10 10 0 0 0 13-9l-6 5-5-1-1-5Z" fill="var(--i1)" />,
  store: (
    <>
      <path d="M7 20h34v21H7Z" fill="var(--sf)" />
      <path d="M5 9h38l3 11H2Z" fill="var(--i1)" />
      <path d="M20 41V29h8v12" fill="var(--sf2)" />
    </>
  ),
  mail: (
    <>
      <rect x="5" y="11" width="38" height="26" rx="4" fill="var(--sf)" />
      <path d="M6 14l18 13 18-13" fill="var(--i1)" />
    </>
  ),
  call: <path d="M12 6h8l3 10-5 3a24 24 0 0 0 11 11l3-5 10 3v8a4 4 0 0 1-4 4C22 40 8 26 8 10a4 4 0 0 1 4-4Z" fill="var(--i1)" />,
  pin: (
    <>
      <path d="M24 5c8 0 14 6 14 13 0 10-14 24-14 24S10 28 10 18C10 11 16 5 24 5Z" fill="var(--i1)" />
      <circle cx="24" cy="18" r="5" fill="var(--sf)" />
    </>
  ),
  calendar: (
    <>
      <rect x="6" y="10" width="36" height="32" rx="5" fill="var(--sf)" />
      <path d="M6 20h36v-5a5 5 0 0 0-5-5H11a5 5 0 0 0-5 5Z" fill="var(--i1)" />
      <path d="M16 6v8M32 6v8" />
      <circle cx="17" cy="30" r="2" fill="var(--tx)" stroke="none" />
      <circle cx="26" cy="30" r="2" fill="var(--tx)" stroke="none" />
    </>
  ),
  package: (
    <>
      <path d="M7 16 24 8l17 8-17 8Z" fill="var(--sf2)" />
      <path d="M7 16v18l17 8V24Z" fill="var(--sf)" />
      <path d="M41 16v18l-17 8V24Z" fill="var(--i1)" />
      <path d="M15.5 12l17 8" />
    </>
  ),
  tag: (
    <>
      <path d="M6 8h18l18 18-14 14L10 22Z" fill="var(--i1)" />
      <circle cx="17" cy="17" r="3" fill="var(--sf)" />
    </>
  ),
  shield: (
    <>
      <path d="M24 5l15 6v11c0 10-7 17-15 21C16 39 9 32 9 22V11Z" fill="var(--i1)" />
      <path d="M17 24l5 5 9-11" />
    </>
  ),
  truck: (
    <>
      <path d="M4 14h26v20H4Z" fill="var(--sf)" />
      <path d="M30 20h9l5 6v8H30Z" fill="var(--i1)" />
      <circle cx="14" cy="36" r="4" fill="var(--sf2)" />
      <circle cx="37" cy="36" r="4" fill="var(--sf2)" />
    </>
  ),
  stop: (
    <>
      <circle cx="24" cy="24" r="18" fill="var(--i4)" />
      <path d="M17 17l14 14M31 17L17 31" />
    </>
  ),
  ban: (
    <>
      <circle cx="24" cy="24" r="18" fill="var(--i4)" />
      <path d="M12 36L36 12" />
    </>
  ),
};

const Illo = memo(({ name, className = 'h-6 w-6' }) => (
  <svg
    viewBox="0 0 48 48" className={`rp-art ${className}`} aria-hidden="true" focusable="false" fill="none"
    stroke="var(--tx)" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round"
  >
    <ellipse cx="24" cy="45" rx="13" ry="1.6" fill="var(--tx)" stroke="none" opacity=".1" />
    {ILLO[name] || ILLO.box}
  </svg>
));

const fold = (s) => String(s ?? '')
  .normalize('NFKD')
  .replace(/[\u0300-\u036f\u064B-\u065F\u0670\u0640]/g, '')
  .toLowerCase();

const CATEGORY_RULES = [
  ['watch', /watch|wearable|ساع|montre/],
  ['tablet', /tablet|ipad|تابلت|لوح|tablette/],
  ['laptop', /laptop|notebook|computer|\bpc\b|macbook|desktop|لاب|كمبيوتر|حاسوب|ordinateur/],
  ['gamepad', /game|gaming|console|playstation|xbox|ألعاب|لعب|jeu|manette/],
  ['camera', /camera|photo|كاميرا|caméra/],
  ['headset', /headphone|headset|earbud|earphone|audio|sound|speaker|سماع|صوت|ecouteur|casque|enceinte/],
  ['tv', /\btv\b|television|screen|monitor|display|تلفزيون|شاشة|ecran|télé|tele/],
  ['plug', /access|charger|cable|power|adapter|battery|keyboard|mouse|شاحن|كابل|اكسسوار|إكسسوار|ملحقات|accessoire|chargeur|batterie/],
  ['phone', /phone|mobile|iphone|android|هاتف|هواتف|موبايل|جوال|telephone|portable/],
];

const artCache = new Map();
const artForCategory = (name) => {
  let art = artCache.get(name);
  if (!art) {
    art = 'box';
    const f = fold(name);
    for (const [key, re] of CATEGORY_RULES) {
      if (re.test(f)) { art = key; break; }
    }
    if (artCache.size > 200) artCache.clear();
    artCache.set(name, art);
  }
  return art;
};

const Sparkle = ({ x, y, s = 1, delay = 0, fill = 'var(--i1)' }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path
      className="rp-twinkle" style={{ animationDelay: `${delay}s` }}
      d="M0 -9 C1 -3 3 -1 9 0 C3 1 1 3 0 9 C-1 3 -3 1 -9 0 C-3 -1 -1 -3 0 -9 Z"
      fill={fill} stroke="var(--tx)" strokeWidth="1.6" strokeLinejoin="round"
    />
  </g>
);

const ArtFrame = memo(({ svgRef, className = '', children }) => (
  <svg
    ref={svgRef} viewBox="0 0 240 200" role="presentation" aria-hidden="true" focusable="false" fill="none"
    className={`rp-art pointer-events-none mx-auto block select-none ${className}`}
  >
    <circle cx="120" cy="96" r="80" fill="var(--sf2)" />
    <circle className="rp-orbit" cx="120" cy="96" r="58" stroke="var(--acc)" strokeOpacity=".5" strokeWidth="2" strokeDasharray="4 7" />
    <ellipse cx="120" cy="178" rx="58" ry="7" fill="var(--tx)" opacity=".12" />
    <Sparkle x={44} y={40} />
    <Sparkle x={204} y={168} s={0.7} delay={0.8} fill="var(--sf)" />
    <Sparkle x={30} y={150} s={0.9} delay={1.4} />
    <g stroke="var(--tx)" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">{children}</g>
  </svg>
));

const HeroTools = memo(({ className = '' }) => (
  <svg viewBox="0 0 560 400" role="presentation" aria-hidden="true" focusable="false" className={`pointer-events-none select-none ${className}`}>
    <ellipse cx="300" cy="392" rx="190" ry="6" fill="var(--tx)" opacity=".1" />
    <g fill="#0b8f56">
      {HERO_SCREWS.map(([x, y, r]) => (
        <g key={`${x}-${y}`} transform={`translate(${x} ${y}) rotate(${r})`}>
          <path d="M-10 -4h20v8h-7v22h-6v-22h-7z" />
        </g>
      ))}
    </g>
    <g className="rp-float-b">
      <g transform="rotate(-22 120 140)">
        <rect x="110" y="130" width="20" height="76" rx="8" fill="#fb7185" />
        <path d="M116 150v46M124 150v46" stroke="#e11d48" strokeWidth="3" />
        <rect x="117" y="40" width="6" height="94" rx="3" fill="#1fd472" />
      </g>
      <g transform="rotate(20 185 150)">
        <rect x="174" y="150" width="22" height="84" rx="9" fill="#fbbf24" />
        <path d="M180 170v50M190 170v50" stroke="#f59e0b" strokeWidth="3" />
        <rect x="182" y="60" width="6" height="94" rx="3" fill="#0b8f56" />
        <path d="M182 60h6l-3-12z" fill="#0b8f56" />
      </g>
      <g transform="rotate(28 470 120)">
        <rect x="460" y="40" width="20" height="74" rx="8" fill="#0b8f56" />
        <rect x="458" y="100" width="24" height="8" fill="#052e1e" />
        <rect x="466" y="112" width="8" height="46" fill="#9fb8aa" />
        <path d="M466 158h8l-4 16z" fill="#e9fff2" />
      </g>
    </g>
    <path d="M205 96L232 66H408L435 96V280H205Z" fill="#1fd472" />
    <path d="M205 96L232 66H408L435 96Z" fill="#39ff88" />
    <rect x="262" y="48" width="116" height="34" rx="8" fill="#0b8f56" />
    <rect x="284" y="56" width="72" height="14" rx="3" fill="#e9fff2" />
    <g fill="#0b8f56" opacity=".55">
      {HERO_RIBS.map((y) => <rect key={y} x="222" y={y} width="196" height="6" rx="3" />)}
    </g>
    <rect x="415" y="96" width="20" height="184" fill="#0b8f56" opacity=".35" />
    <g className="rp-float">
      <path d="M533 226C533 250 520 262 506 262" stroke="#fb7185" strokeWidth="4" fill="none" strokeLinecap="round" />
      <rect x="522" y="196" width="22" height="30" rx="4" fill="#052e1e" />
      <rect x="528" y="200" width="4" height="12" fill="#fbbf24" />
      <rect x="535" y="200" width="4" height="12" fill="#fb7185" />
      <rect x="398" y="196" width="108" height="108" rx="10" fill="#d4f7e2" />
      <circle cx="452" cy="250" r="46" fill="#0b8f56" />
      <circle cx="452" cy="250" r="36" fill="#fbbf24" />
      <path d="M452 250V214A36 36 0 0 1 488 250Z" fill="#f59e0b" />
      <path d="M452 250V286A36 36 0 0 1 416 250Z" fill="#f59e0b" />
      <circle cx="452" cy="250" r="9" fill="#052e1e" />
      <g fill="#0b8f56">
        <circle cx="408" cy="206" r="3" />
        <circle cx="496" cy="206" r="3" />
        <circle cx="408" cy="294" r="3" />
        <circle cx="496" cy="294" r="3" />
      </g>
    </g>
    <g className="rp-float-b">
      <circle cx="140" cy="272" r="66" fill="#ccf7de" stroke="#0b8f56" strokeWidth="14" />
      <path d="M100 252a44 44 0 0 1 36-30" stroke="#ffffff" strokeWidth="6" strokeLinecap="round" fill="none" />
      <path d="M182 314L198 330" stroke="#0b8f56" strokeWidth="22" strokeLinecap="round" />
      <path d="M198 330L236 364" stroke="#fb7185" strokeWidth="16" strokeLinecap="round" />
    </g>
    <g>
      <rect x="226" y="322" width="120" height="20" rx="10" fill="#cfeedd" />
      <path d="M246 332h80" stroke="#0b8f56" strokeWidth="4" strokeLinecap="round" />
      <circle cx="360" cy="332" r="28" fill="#cfeedd" />
      <circle cx="360" cy="332" r="12" fill="var(--sf)" />
      <rect x="368" y="326" width="30" height="12" fill="var(--sf)" />
      <rect x="214" y="320" width="30" height="24" rx="8" fill="#fb7185" />
    </g>
  </svg>
));

const CircuitLines = memo(({ className = '' }) => (
  <svg
    viewBox="0 0 140 110" aria-hidden="true" focusable="false" fill="none" stroke="var(--bd)" strokeWidth="2"
    strokeLinecap="round" strokeLinejoin="round" className={`pointer-events-none absolute hidden sm:block ${className}`}
  >
    <path d="M0 10H98" />
    <circle cx="108" cy="10" r="5" />
    <path d="M0 40H64L78 26H120" />
    <circle cx="130" cy="26" r="5" />
    <path d="M0 70H98" />
    <circle cx="108" cy="70" r="5" />
    <path d="M0 100H60L74 86H118" />
    <circle cx="128" cy="86" r="5" />
  </svg>
));

const DEV_ART = {
  phone: (
    <>
      <rect x="20" y="7" width="24" height="50" rx="7" fill="var(--sf)" />
      <rect x="24.5" y="13" width="15" height="31" rx="3" fill="var(--i1)" stroke="none" />
      <path d="M35 13l-4 10 4 3-3 9" strokeWidth="2" />
      <circle cx="32" cy="50" r="2" fill="var(--tx)" stroke="none" />
    </>
  ),
  tablet: (
    <>
      <rect x="11" y="9" width="42" height="46" rx="7" fill="var(--sf)" />
      <rect x="16" y="14" width="32" height="32" rx="3" fill="var(--sf2)" stroke="none" />
      <circle cx="32" cy="30" r="8" fill="var(--i1)" />
      <circle cx="32" cy="51" r="1.6" fill="var(--tx)" stroke="none" />
    </>
  ),
  laptop: (
    <>
      <rect x="12" y="13" width="40" height="27" rx="4" fill="var(--sf)" />
      <rect x="16.5" y="17.5" width="31" height="18" rx="2" fill="var(--i1)" stroke="none" />
      <path d="M6 46h52l-4 7H10Z" fill="var(--sf2)" />
      <path d="M22 28l6 5 8-9" strokeWidth="2.5" />
    </>
  ),
  desktop: (
    <>
      <rect x="6" y="9" width="38" height="29" rx="4" fill="var(--sf)" />
      <rect x="10.5" y="13.5" width="29" height="20" rx="2" fill="var(--sf2)" stroke="none" />
      <path d="M25 38v8M15 47h20" />
      <rect x="47" y="17" width="12" height="38" rx="3" fill="var(--i1)" />
      <circle cx="53" cy="24" r="1.8" fill="var(--tx)" stroke="none" />
    </>
  ),
  watch: (
    <>
      <rect x="23" y="4" width="18" height="14" rx="3" fill="var(--sf2)" />
      <rect x="23" y="46" width="18" height="14" rx="3" fill="var(--sf2)" />
      <rect x="15" y="15" width="34" height="34" rx="11" fill="var(--sf)" />
      <rect x="20" y="20" width="24" height="24" rx="7" fill="var(--i1)" stroke="none" />
      <path d="M32 25v7l4 3" strokeWidth="2.5" />
    </>
  ),
  console: (
    <>
      <path d="M18 20h28a10 10 0 0 1 10 10l1 10a6 6 0 0 1-10.5 4L41 38H23l-4.5 6A6 6 0 0 1 8 40l1-10a10 10 0 0 1 9-10Z" fill="var(--sf)" />
      <path d="M21 26v8M17 30h8" />
      <circle cx="42" cy="27" r="2.6" fill="var(--i1)" />
      <circle cx="47" cy="32" r="2.6" fill="var(--i1)" />
      <circle cx="37" cy="32" r="2.6" fill="var(--sf2)" />
    </>
  ),
  tv: (
    <>
      <rect x="6" y="11" width="52" height="35" rx="5" fill="var(--sf)" />
      <rect x="10.5" y="15.5" width="43" height="26" rx="2" fill="var(--sf2)" stroke="none" />
      <path d="M29 23l10 5.5-10 5.5Z" fill="var(--i1)" strokeWidth="2.5" />
      <path d="M21 54h22M32 46v8" />
    </>
  ),
  camera: (
    <>
      <rect x="20" y="12" width="16" height="9" rx="3" fill="var(--sf2)" />
      <rect x="6" y="19" width="52" height="34" rx="7" fill="var(--sf)" />
      <circle cx="32" cy="36" r="12" fill="var(--sf2)" />
      <circle cx="32" cy="36" r="5.5" fill="var(--i1)" />
      <circle cx="50" cy="26" r="2" fill="var(--tx)" stroke="none" />
    </>
  ),
  headphones: (
    <>
      <path d="M12 38v-6a20 20 0 0 1 40 0v6" strokeWidth="4" />
      <rect x="7" y="34" width="13" height="21" rx="5" fill="var(--i1)" />
      <rect x="44" y="34" width="13" height="21" rx="5" fill="var(--i1)" />
      <rect x="10.5" y="40" width="6" height="9" rx="3" fill="var(--sf)" stroke="none" />
      <rect x="47.5" y="40" width="6" height="9" rx="3" fill="var(--sf)" stroke="none" />
    </>
  ),
  speaker: (
    <>
      <rect x="15" y="5" width="34" height="54" rx="9" fill="var(--sf)" />
      <circle cx="32" cy="40" r="12" fill="var(--sf2)" />
      <circle cx="32" cy="40" r="4.5" fill="var(--i1)" />
      <circle cx="32" cy="18" r="5.5" fill="var(--i1)" />
    </>
  ),
  printer: (
    <>
      <rect x="18" y="8" width="28" height="15" rx="2" fill="var(--sf)" />
      <rect x="7" y="22" width="50" height="24" rx="6" fill="var(--sf2)" />
      <rect x="16" y="37" width="32" height="19" rx="2" fill="var(--sf)" />
      <path d="M22 44h20M22 50h13" strokeWidth="2.5" />
      <circle cx="49" cy="29" r="2.2" fill="var(--i1)" stroke="none" />
    </>
  ),
};

const DevArt = memo(({ name, className = 'h-14 w-14' }) => (
  <svg viewBox="0 0 64 64" className={`rp-art ${className}`} aria-hidden="true" focusable="false" fill="none">
    <circle cx="32" cy="31" r="29" fill="var(--sf2)" />
    <ellipse cx="32" cy="58" rx="17" ry="2" fill="var(--tx)" opacity=".12" />
    <g transform="translate(6.4 5) scale(.8)" stroke="var(--tx)" strokeWidth="3.2" strokeLinejoin="round" strokeLinecap="round">
      {DEV_ART[name] || DEV_ART.phone}
    </g>
  </svg>
));

const SuccessArt = memo(({ className = '' }) => {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReduced()) return undefined;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline();
      tl.from('[data-s="card"]', { y: 22, opacity: 0, scale: 0.9, duration: 0.5, ease: 'power3.out', svgOrigin: '116 102' })
        .from('[data-s="badge"]', { scale: 0, duration: 0.55, ease: 'back.out(2)', svgOrigin: '170 148' }, '-=0.15')
        .from('[data-s="bit"]', { scale: 0, opacity: 0, duration: 0.45, ease: 'back.out(2.2)', stagger: 0.06, transformOrigin: '50% 50%' }, '-=0.3');
    }, el);
    return () => ctx.revert();
  }, []);
  return (
    <ArtFrame svgRef={ref} className={className}>
      <g className="rp-float">
        <g data-s="card">
          <rect x="62" y="40" width="112" height="120" rx="16" fill="var(--sf)" />
          <rect x="74" y="54" width="40" height="40" rx="10" fill="var(--i1)" strokeWidth="3" />
          <rect x="85" y="60" width="14" height="28" rx="4" fill="var(--sf)" strokeWidth="2.5" />
          <path d="M89 82h6" strokeWidth="2.5" />
          <path d="M122 66h38M122 80h26" strokeWidth="4" opacity=".3" />
          <path d="M74 112h86M74 128h60M74 144h44" strokeWidth="4" opacity=".22" />
        </g>
      </g>
      <g className="rp-float-b">
        <g data-s="badge">
          <circle cx="170" cy="148" r="28" fill="var(--i1)" strokeWidth="3.5" />
          <path d="M156 149l10 10 19-22" stroke="#052e1e" strokeWidth="6" pathLength="40" className="rp-draw" />
        </g>
      </g>
      <circle data-s="bit" cx="214" cy="104" r="4.5" fill="var(--sf)" strokeWidth="2.5" />
      <circle data-s="bit" cx="26" cy="104" r="4" fill="var(--i1)" strokeWidth="2.5" />
      <path data-s="bit" d="M164 22v10M159 27h10" strokeWidth="3" />
    </ArtFrame>
  );
});

const STEP_ART = [
  (
    <>
      <g className="rp-float">
        <rect x="86" y="30" width="68" height="120" rx="16" fill="var(--sf)" />
        <rect x="94" y="46" width="52" height="88" rx="6" fill="var(--i1)" strokeWidth="2.5" />
        <path d="M124 46l-7 24 7 6-9 28" strokeWidth="2.5" />
        <circle cx="120" cy="142" r="2.4" fill="var(--tx)" stroke="none" />
      </g>
      <g className="rp-float-b">
        <path d="M46 98l-4 14 16-14Z" fill="var(--sf)" />
        <rect x="26" y="56" width="74" height="44" rx="14" fill="var(--sf)" />
        <path d="M42 72h42M42 85h26" strokeWidth="3.5" opacity=".4" />
      </g>
      <g className="rp-float">
        <g transform="rotate(30 188 98)">
          <rect x="180" y="58" width="16" height="58" rx="3" fill="var(--i1)" />
          <path d="M180 116l8 18 8-18Z" fill="var(--sf)" />
          <path d="M180 74h16" />
        </g>
      </g>
    </>
  ),
  (
    <>
      <g className="rp-float-b">
        <rect x="34" y="66" width="56" height="78" rx="12" fill="var(--sf)" />
        <rect x="48" y="84" width="28" height="32" rx="5" fill="var(--sf2)" strokeWidth="2.5" />
        <path d="M50 130h24" strokeWidth="3" />
      </g>
      <g className="rp-float-b">
        <rect x="150" y="66" width="56" height="78" rx="12" fill="var(--sf)" />
        <rect x="158" y="86" width="40" height="26" rx="3" fill="var(--sf2)" strokeWidth="2.5" />
        <path d="M156 130h44" strokeWidth="3" />
      </g>
      <g className="rp-float">
        <rect x="84" y="38" width="72" height="108" rx="16" fill="var(--i1)" />
        <rect x="98" y="58" width="44" height="48" rx="6" fill="var(--sf)" strokeWidth="2.5" />
        <path d="M110 124h20" strokeWidth="3" />
        <circle cx="150" cy="42" r="15" fill="var(--sf)" />
        <path d="M143 42l5 5 9-11" strokeWidth="3.5" />
      </g>
    </>
  ),
  (
    <>
      <g className="rp-float">
        <rect x="56" y="78" width="128" height="68" rx="6" fill="var(--sf)" />
        <path d="M50 48h140l8 30H42Z" fill="var(--i1)" />
        <path d="M82 48l-5 30M120 48v30M158 48l5 30" strokeWidth="3" />
        <rect x="106" y="102" width="28" height="44" rx="3" fill="var(--sf2)" />
        <rect x="68" y="94" width="26" height="26" rx="3" fill="var(--sf2)" strokeWidth="3" />
        <rect x="146" y="94" width="26" height="26" rx="3" fill="var(--sf2)" strokeWidth="3" />
      </g>
      <g className="rp-float-b">
        <path d="M204 18c10 0 16 7 16 15 0 12-16 28-16 28s-16-16-16-28c0-8 6-15 16-15Z" fill="var(--sf)" strokeWidth="3.5" />
        <circle cx="204" cy="33" r="5" fill="var(--i1)" strokeWidth="3" />
      </g>
    </>
  ),
];

const StepArt = memo(({ step, className = '' }) => (
  <ArtFrame className={className}>{STEP_ART[step - 1] || null}</ArtFrame>
));

const CardTitle = memo(({ children, className = 'mb-4' }) => (
  <h3 className={`${className} text-sm font-bold tracking-wide rtl:tracking-normal`}>{children}</h3>
));

const Chip = memo(({ Icon, size = 'h-9 w-9', iconSize = 'h-4 w-4', bad = false }) => (
  <span aria-hidden="true" className={`flex flex-shrink-0 items-center justify-center rounded-lg ${bad ? NODE_BAD : CHIP} ${size}`}>
    <Icon className={iconSize} />
  </span>
));

const VerifiedMark = memo(({ label }) => (
  <span className="inline-flex flex-shrink-0" title={label}>
    <RiVerifiedBadgeLine aria-hidden="true" className="h-4 w-4 text-[color:var(--acc)]" />
    <span className="sr-only">{label}</span>
  </span>
));

const Rating = memo(({ value, fallback }) => (
  <span className="inline-flex items-center gap-1 rounded-full border-2 border-solid border-[#fbbf24] bg-[#fbbf24] px-2 py-0.5 text-[11px] font-bold text-[#3b2300]">
    <RiStarFill aria-hidden="true" className="h-3 w-3" />
    <span dir="ltr" className="tabular-nums">{value ? value.toFixed(1) : fallback}</span>
  </span>
));

const Hero = memo(({ t }) => (
  <section aria-labelledby="repair-hero-title" className="w-full">
    <div className="relative w-full overflow-hidden bg-[color:var(--sf)]">
      <CircuitLines className="bottom-6 start-0 h-28 w-36 sm:h-32 sm:w-44 rtl:-scale-x-100" />
      <CircuitLines className="end-0 top-8 h-28 w-36 rotate-180 sm:h-32 sm:w-44 rtl:-scale-x-100" />

      <div className="relative grid w-full items-center gap-10 px-6 py-12 sm:px-10 sm:py-16 lg:grid-cols-2 lg:gap-12 lg:px-16 lg:py-20 xl:px-24">
        <div data-hero className="min-w-0 max-w-2xl">
          <h1
            id="repair-hero-title"
            className="text-5xl font-extrabold uppercase leading-[1.02] tracking-[-0.02em] text-[color:var(--tx)] rtl:tracking-normal sm:text-6xl lg:text-7xl xl:text-8xl"
          >
            <span className="block">{t('heroL1')}</span>
            <span className="block">{t('heroL2')}</span>
            <span className="block">{t('heroL3')}</span>
          </h1>
          <p className="mt-8 text-xl font-bold leading-snug text-[color:var(--acc)] sm:text-2xl">{t('heroTag')}</p>
          <p className="mt-4 max-w-lg text-sm font-medium leading-relaxed text-[color:var(--mu)] sm:text-base">{t('heroSub')}</p>
        </div>

        <div data-hero className="min-w-0">
          <HeroTools className="mx-auto h-auto w-full max-w-[38rem]" />
          <div className="mx-auto mt-6 grid max-w-[38rem] grid-cols-1 gap-6 rounded-3xl bg-[color:var(--sf2)] p-6 text-[color:var(--tx)] sm:grid-cols-3">
            {HERO_PERKS.map(({ key, desc, badge }) => (
              <div key={key} className="min-w-0">
                <span className={`inline-block max-w-full truncate rounded-md px-3 py-1 text-xs font-bold ${badge}`}>{t(key)}</span>
                <p className="mt-3 text-xs font-medium leading-snug text-[color:var(--mu)]">{t(desc)}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  </section>
));

const DeviceStrip = memo(({ t }) => {
  const ref = useRef(null);
  const next = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const sign = getComputedStyle(el).direction === 'rtl' ? -1 : 1;
    const atEnd = Math.abs(el.scrollLeft) + el.clientWidth >= el.scrollWidth - 4;
    el.scrollTo({ left: atEnd ? 0 : el.scrollLeft + sign * el.clientWidth * 0.7, behavior: prefersReduced() ? 'auto' : 'smooth' });
  }, []);
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReduced()) return undefined;
    const ctx = gsap.context(() => {
      gsap.from('[data-dev]', {
        opacity: 0, y: 14, duration: 0.3, ease: 'power3.out', stagger: 0.04, clearProps: 'opacity,transform',
        scrollTrigger: { trigger: el, start: 'top 95%', once: true },
      });
    }, el);
    return () => ctx.revert();
  }, []);
  return (
    <section aria-label={t('devicesTitle')} className="border-y border-solid border-[color:var(--ln)] bg-[color:var(--sf)]">
      <div className="mx-auto flex w-full max-w-[1400px] items-stretch">
        <ul ref={ref} className="rp-hide-sb flex min-w-0 flex-1 snap-x overflow-x-auto">
          {DEVICE_STRIP.map(({ key, art }) => (
            <li key={key} data-dev className="min-w-[9.5rem] flex-1 snap-start select-none border-e border-solid border-[color:var(--ln)]">
              <div className="flex h-full w-full flex-col items-center justify-center gap-3 px-3 py-6 text-center text-xs font-bold text-[color:var(--mu)]">
                <DevArt name={art} className="h-16 w-16" />
                <span>{t(key)}</span>
              </div>
            </li>
          ))}
        </ul>
        <button type="button" onClick={next} aria-label={t('devNext')} className={`flex w-12 flex-none cursor-pointer items-center justify-center text-[color:var(--mu)] transition-colors duration-150 hover:bg-[color:var(--sf2)] motion-reduce:transition-none ${FOCUS}`}>
          <FiChevronRight aria-hidden="true" className="rp-flip h-4 w-4" />
        </button>
      </div>
    </section>
  );
});

const Progress = memo(({ step, t }) => {
  const total = STEP_DEFS.length;
  return (
    <section aria-label={t('progress')} className={`p-5 sm:p-6 ${CARD}`}>
      <p className="sr-only">{t('step')} {step} {t('of')} {total}</p>
      <ol className="flex">
        {STEP_DEFS.map(({ labelKey, icon: Icon }, i) => {
          const n = i + 1;
          const done = step >= n;
          const current = step === n;
          return (
            <li key={labelKey} aria-current={current ? 'step' : undefined} className="relative flex min-w-0 flex-1 flex-col items-center px-1 text-center">
              {i > 0 && (
                <span aria-hidden="true" className="absolute start-[-50%] top-[17px] h-1.5 w-full overflow-hidden rounded-full bg-[color:var(--sf2)]">
                  {done && <span className="rp-seg block h-full w-full rounded-full bg-[#39ff88]" />}
                </span>
              )}
              <span className={`relative z-10 flex h-10 w-10 items-center justify-center rounded-full ${done ? CHIP : NODE_IDLE} ${current ? 'rp-live' : ''}`}>
                {step > n
                  ? <FiCheck aria-hidden="true" className="h-[18px] w-[18px]" strokeWidth={3} />
                  : <Icon aria-hidden="true" className="h-[18px] w-[18px]" />}
              </span>
              <span className={`mt-2.5 max-w-full truncate text-xs font-bold sm:text-sm ${done ? '' : 'text-[color:var(--mu)]'}`}>{t(labelKey)}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
});

const NavButtons = memo(({ onBack, onNext, nextLabel, nextDisabled, isLoading, showBack = true, t }) => (
  <div className={`mt-8 flex flex-wrap gap-3 ${'justify-center'}`}>
    {showBack && (
      <button type="button" className={BTN_SECONDARY} onClick={onBack} disabled={isLoading}>
        <FiChevronLeft aria-hidden="true" className="h-4 w-4 rtl:rotate-180" />{t('back')}
      </button>
    )}
    <button type="button" className={`${BTN_PRIMARY} flex-1 sm:flex-none sm:px-8`} onClick={onNext} disabled={nextDisabled || isLoading} aria-busy={isLoading}>
      {isLoading && <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" />}
      <span>{isLoading ? t('sending') : nextLabel || t('continue')}</span>
      {!isLoading && <FiArrowRight aria-hidden="true" className="h-4 w-4 rtl:rotate-180" />}
    </button>
  </div>
));

const CategorySkeleton = memo(() => (
  <div className={`flex flex-col items-center gap-2.5 p-3 sm:p-4 ${CARD}`}>
    <div className={`${SK} h-12 w-full`} />
    <div className={`${SK} h-4 w-2/3`} />
  </div>
));

const ShopSkeleton = memo(() => (
  <div className={`flex h-48 flex-col gap-3 p-4 ${CARD}`}>
    <div className="flex items-start gap-3">
      <div className={`${SK} h-10 w-10 flex-none`} />
      <div className="min-w-0 flex-1 space-y-2"><div className={`${SK} h-4 w-3/4`} /><div className={`${SK} h-3 w-1/4`} /></div>
      <div className={`${SK} h-9 w-9 flex-none`} />
    </div>
    <div className={`${SK} h-3 w-2/3`} />
    <div className={`${SK} mt-auto h-9 w-full`} />
  </div>
));

const CategoriesSkeleton = memo(({ label }) => (
  <div className="grid grid-cols-2 gap-5 p-2 sm:grid-cols-3" role="status" aria-busy="true" aria-label={label}>
    {SK_CATEGORIES.map((i) => <CategorySkeleton key={i} />)}
  </div>
));

const ShopsSkeleton = memo(({ label }) => (
  <div className="grid grid-cols-1 gap-5 p-2 sm:grid-cols-2" role="status" aria-busy="true" aria-label={label}>
    {SK_SHOPS.map((i) => <ShopSkeleton key={i} />)}
  </div>
));

const StateBox = memo(({ darkMode, label, onRetry, retryLabel }) => (
  <div className="rp-in mx-auto flex max-w-md flex-col items-center px-4 py-10 text-center">
    <IsoIllustration type="shop" tone="emerald" onGreen={false} darkMode={darkMode} className="mb-3 h-16 w-16" />
    <p className="text-base font-bold">{label}</p>
    {onRetry && (
      <button type="button" onClick={() => onRetry()} className={`mt-5 ${BTN_PRIMARY}`}>
        <FiRefreshCw aria-hidden="true" className="h-4 w-4" />{retryLabel}
      </button>
    )}
  </div>
));

const Pager = memo(({ page, totalPages, onChange, pending, t }) => {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label={t('pagination')} aria-busy={pending} className="flex flex-wrap items-center justify-center gap-3 pt-8">
      <button type="button" className={BTN_ICON} disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label={t('prevPage')}>
        <FiChevronLeft aria-hidden="true" className="rp-flip h-4 w-4" />
      </button>
      {pageWindow(page, totalPages).map((x) => (typeof x === 'number' ? (
        <button
          key={x} type="button" onClick={() => onChange(x)}
          aria-label={`${t('page')} ${x}`} aria-current={x === page ? 'page' : undefined}
          className={`${BTN_ICON} !w-auto min-w-[2.5rem] px-2 text-sm font-bold tabular-nums ${x === page ? '!border-[#39ff88] !bg-[#39ff88] !text-[#052e1e]' : ''}`}
        >
          <span dir="ltr">{x}</span>
        </button>
      ) : <span key={x} aria-hidden="true" className="px-1 font-bold text-[color:var(--mu)]">…</span>))}
      <button type="button" className={BTN_ICON} disabled={page >= totalPages} onClick={() => onChange(page + 1)} aria-label={t('nextPage')}>
        <FiChevronRight aria-hidden="true" className="rp-flip h-4 w-4" />
      </button>
    </nav>
  );
});

const DescribeStep = memo(({ initial, onChange, onTrap, t }) => {
  const [value, setValue] = useState(initial);
  const update = useCallback((v) => { const next = sanitize(v); setValue(next); onChange(next); }, [onChange]);
  const handleChange = useCallback((e) => update(e.target.value), [update]);
  const handleTrap = useCallback((e) => onTrap(e.target.value), [onTrap]);
  const addSuggestion = useCallback((s) => update(value ? `${value}, ${s.toLowerCase()}` : s), [update, value]);
  const blank = value.length > 0 && !value.trim();
  return (
    <div className="mx-auto max-w-3xl">
      <label htmlFor="repair-description" className="sr-only">{t('describeProblem')}</label>
      <div className={`overflow-hidden rounded-xl border border-solid bg-[color:var(--sf)] focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-[color:var(--ring)] ${blank ? 'border-rose-500' : 'border-[color:var(--bd)]'}`}>
        <textarea
          id="repair-description" value={value} onChange={handleChange} name="repair_description"
          maxLength={MAX_DESC} placeholder={t('issuePlaceholder')} aria-required="true" autoComplete="off" autoCorrect="on" spellCheck
          aria-invalid={blank} aria-describedby={blank ? 'repair-description-error' : undefined}
          className="block min-h-[170px] w-full resize-none rounded-none border-0 bg-transparent px-4 py-3.5 text-base font-semibold leading-relaxed text-[color:var(--tx)] outline-none placeholder:font-normal placeholder:opacity-70 sm:min-h-[200px] sm:text-sm"
        />
        <input
          type="text" name="contact_url_hp" tabIndex={-1} autoComplete="off" aria-hidden="true" defaultValue=""
          onChange={handleTrap} className="absolute -left-[9999px] h-0 w-0 opacity-0"
        />
        <div className="flex items-center justify-between gap-3 border-t border-solid border-[color:var(--ln)] bg-[color:var(--sf2)] px-4 py-2 text-xs font-semibold text-[color:var(--mu)]">
          <span className="min-w-0 truncate">{t('tip')}</span>
          <span dir="ltr" className="flex-shrink-0 tabular-nums" style={value.length > 900 ? { color: 'var(--warn)' } : undefined}>{value.length} / {MAX_DESC}</span>
        </div>
      </div>
      {blank && (
        <p id="repair-description-error" role="alert" className="mt-3 flex items-center gap-1.5 text-sm font-bold text-rose-500">
          <FiXCircle aria-hidden="true" className="h-4 w-4 flex-shrink-0" />{t('descBlank')}
        </p>
      )}
      <div role="group" aria-label={t('suggestions')} className="mt-5 flex flex-wrap justify-center gap-3">
        {SUGGESTION_KEYS.map((k) => {
          const s = t(k);
          return <button key={k} type="button" onClick={() => addSuggestion(s)} className={BTN_SMALL}>+ {s}</button>;
        })}
      </div>
    </div>
  );
});

const CategoryTile = memo(({ cat, active, onSelect }) => {
  const select = useCallback(() => onSelect(cat), [onSelect, cat]);
  const art = useMemo(() => artForCategory(cat.name), [cat.name]);
  return (
    <button
      type="button" aria-pressed={active} onClick={select}
      className={`rp-lift relative flex min-h-11 w-full cursor-pointer flex-col items-center gap-2 p-3 text-center sm:p-4 ${CARD} ${FOCUS} ${active ? 'rp-pick rp-pick-bg' : ''}`}
    >
      <span className="flex w-full items-center justify-center py-1">
        <Illo name={art} className="h-12 w-12 sm:h-14 sm:w-14" />
      </span>
      <span className="line-clamp-1 w-full text-sm font-bold">{cat.name}</span>
      {active && (
        <span aria-hidden="true" className="absolute end-2 top-2 flex h-6 w-6 items-center justify-center rounded-full border-2 border-solid border-white bg-white text-[#052e1e]">
          <FiCheck className="h-3.5 w-3.5" strokeWidth={4} />
        </span>
      )}
    </button>
  );
});

const ShopOption = memo(({ shop, active, onSelect, onInfo, t }) => {
  const select = useCallback(() => { if (shop.activate) onSelect(shop); }, [shop, onSelect]);
  const info = useCallback((e) => { e.stopPropagation(); onInfo(shop); }, [onInfo, shop]);
  const onKey = useCallback((e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) { e.preventDefault(); select(); }
  }, [select]);
  const address = shopAddressLine(shop, false);
  const mode = shop.activate ? 'rp-lift cursor-pointer' : 'cursor-not-allowed opacity-50 grayscale';
  return (
    <div
      role="radio" aria-checked={active} aria-disabled={!shop.activate} tabIndex={shop.activate ? 0 : -1}
      onClick={select} onKeyDown={onKey}
      className={`flex h-full flex-col gap-3 p-4 ${CARD} ${FOCUS} ${mode} ${active ? 'rp-pick' : ''}`}
    >
      <div className="flex items-start gap-3">
        <Illo name="store" className="h-11 w-11 flex-none" />
        <div className="min-w-0 flex-1">
          <h3 className="flex min-w-0 items-center gap-1.5 text-sm font-bold leading-snug">
            <span className="line-clamp-2 min-w-0">{shop.name}</span>
            {shop.verified && <VerifiedMark label={t('verifiedLabel')} />}
          </h3>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <Rating value={shop.rating} fallback={t('newRating')} />
            <span className="inline-flex items-center rounded-md border border-solid border-[color:var(--ln)] bg-[color:var(--sf2)] px-1.5 py-0.5 text-[11px] font-bold">
              <span className="truncate">{shop.shopType || t('generalType')}</span>
            </span>
          </div>
        </div>
        <button type="button" onClick={info} aria-label={t('shopDetailsAria')} className={BTN_ICON}>
          <FiInfo aria-hidden="true" className="h-4 w-4" />
        </button>
      </div>
      {address && (
        <p className="flex items-center gap-1.5 text-xs font-semibold text-[color:var(--mu)]">
          <FiMapPin aria-hidden="true" className="h-3.5 w-3.5 flex-shrink-0 text-[color:var(--acc)]" /><span className="line-clamp-1">{address}</span>
        </p>
      )}
      <div className="mt-auto pt-1">
        {shop.activate ? (
          <span aria-hidden="true" className={`flex min-h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-solid text-xs font-bold transition-colors duration-150 motion-reduce:transition-none ${active ? CHIP : 'border-[color:var(--ln)] bg-[color:var(--sf2)]'}`}>
            {active && <FiCheck className="h-4 w-4" strokeWidth={4} />}
            {active ? t('selected') : t('pickShop')}
          </span>
        ) : (
          <span className="flex min-h-9 items-center justify-center text-xs font-bold text-[color:var(--mu)]">{t('inactive')}</span>
        )}
      </div>
    </div>
  );
});

const DetailRow = memo(({ Icon, art, label, value, ltr }) => (
  <div className="flex items-start gap-3">
    {art ? <Illo name={art} className="h-8 w-8 flex-none" /> : <Chip Icon={Icon} size="h-8 w-8" />}
    <div className="min-w-0">
      <dt className="text-xs font-semibold text-[color:var(--mu)]">{label}</dt>
      <dd className="break-words text-sm font-bold" dir={ltr ? 'ltr' : undefined}>{value}</dd>
    </div>
  </div>
));

const ShopStats = memo(({ shop, stats, loading, t }) => (
  <dl className="grid grid-cols-2 gap-3">
    {STAT_ITEMS.map(({ key, field, art }) => {
      const value = statOf(shop, stats, field);
      return (
        <div key={key} className="flex min-w-0 items-center gap-2.5 rounded-xl border border-solid border-[color:var(--ln)] bg-[color:var(--sf2)] p-3">
          <Illo name={art} className="h-8 w-8 flex-none" />
          <div className="min-w-0">
            <dt className="truncate text-xs font-semibold text-[color:var(--mu)]">{t(key)}</dt>
            <dd dir="ltr" className="text-base font-bold leading-tight tabular-nums">
              {value == null && loading
                ? <span className={`${SK} inline-block h-4 w-8 align-middle`} />
                : value == null ? '—' : formatStat(value)}
            </dd>
          </div>
        </div>
      );
    })}
  </dl>
));

const ShopDetailModal = memo(({ shop, stats, statsLoading, language, onClose, t }) => {
  const [leaving, requestClose] = useLeave(onClose);
  useModalLock(true, requestClose);
  useBodyScrollLock(true);
  useLenisPause(true);
  const rows = [
    { art: 'mail', label: t('email'), value: shop.email },
    { art: 'call', label: t('phone'), value: shop.phone, ltr: true },
    { art: 'store', label: t('type'), value: shop.shopType },
    { art: 'pin', label: t('address'), value: shopAddressLine(shop, true) },
    { art: 'calendar', label: t('joined'), value: formatDate(shop.createdAt, language) },
  ].filter((r) => r.value);
  const tel = telHref(shop.phone);

  return (
    <div className="fixed inset-0 z-[1100] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={shop.name}>
      <div className={`${leaving ? 'rp-fade-out' : 'rp-fade'} absolute inset-0 bg-[color:var(--scrim)]`} onClick={requestClose} aria-hidden="true" />
      <div className={`rounded-none border border-solid border-[color:var(--ln)] bg-[color:var(--sf)] text-[color:var(--tx)] ${leaving ? 'rp-modal-out' : 'rp-modal'} relative flex max-h-[92vh] w-full flex-col overflow-hidden sm:max-w-md`}>
        <header className="flex flex-shrink-0 items-center gap-3 border-b border-solid border-[color:var(--ln)] bg-[color:var(--sf2)] px-5 py-4">
          <Illo name="store" className="h-10 w-10 flex-none" />
          <div className="min-w-0 flex-1">
            <h2 className="flex items-center gap-1.5 text-base font-bold">
              <span className="truncate">{shop.name}</span>
              {shop.verified && <VerifiedMark label={t('verifiedLabel')} />}
            </h2>
            <p className="mt-1"><Rating value={shop.rating} fallback={t('newRating')} /></p>
          </div>
          <button type="button" onClick={requestClose} aria-label={t('close') || 'Close'} className={BTN_ICON}>
            <FiX aria-hidden="true" className="h-4 w-4" />
          </button>
        </header>
        <div data-lenis-prevent className="rp-scroll min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
          {shop.description && <p className="text-sm leading-relaxed text-[color:var(--mu)]">{shop.description}</p>}
          <ShopStats shop={shop} stats={stats} loading={statsLoading} t={t} />
          <dl className="space-y-4">
            {rows.map(({ art, label, value, ltr }) => (
              <DetailRow key={label} art={art} label={label} value={value} ltr={ltr} />
            ))}
          </dl>
        </div>
        {tel && (
          <footer className="flex-shrink-0 border-t border-solid border-[color:var(--ln)] px-5 py-4">
            <a href={tel} rel="noopener noreferrer" referrerPolicy="no-referrer" className={`${BTN_PRIMARY} w-full text-xs`}><FiPhone aria-hidden="true" className="h-4 w-4" />{t('phone')}</a>
          </footer>
        )}
      </div>
    </div>
  );
});

const SummaryPanel = memo(({ category, shop, t }) => (
  <section aria-label={t('yourRequest')} className={`p-5 ${CARD}`}>
    <CardTitle>{t('yourRequest')}</CardTitle>
    <dl className="space-y-4">
      <DetailRow art={category ? artForCategory(category.name) : 'phone'} label={t('category')} value={category?.name || t('notSelected')} />
      <DetailRow art="store" label={t('shop')} value={shop?.name || t('notSelected')} />
    </dl>
    <p className="mt-5 flex items-start gap-2 text-xs leading-relaxed text-[color:var(--mu)]">
      <FiLock aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-[color:var(--acc)]" />{t('summaryNote')}
    </p>
  </section>
));

const MAP_ROW = 190;
const MAP_COLS = 4;
const mapPos = (i) => {
  const r = Math.floor(i / MAP_COLS);
  const c = i % MAP_COLS;
  return { r, c: r % 2 === 0 ? c : MAP_COLS - 1 - c };
};

const JourneyNode = memo(({ art, danger }) => (
  <span
    aria-hidden="true" data-node
    className={`flex h-14 w-14 flex-none items-center justify-center rounded-full border-[3px] border-solid bg-[color:var(--sf)] ${danger ? 'border-[color:var(--i4)]' : 'border-[color:var(--i1)]'}`}
  >
    <Illo name={art} className="h-8 w-8" />
  </span>
));

const JourneyRow = memo(({ art, label, desc, danger, last }) => (
  <li data-row className={`relative flex gap-4 ${last ? '' : 'pb-8'}`}>
    {!last && <span aria-hidden="true" className="absolute bottom-0 start-[27px] top-14 w-0 border-s-[3px] border-dashed border-[color:var(--i1)]" />}
    <JourneyNode art={art} danger={danger} />
    <div className="min-w-0 flex-1 pt-2">
      <p className={`text-sm font-bold ${danger ? 'text-rose-500' : ''}`}>{label}</p>
      <p className="mt-0.5 text-xs leading-relaxed text-[color:var(--mu)]">{desc}</p>
    </div>
  </li>
));

const JourneyMap = memo(({ items, dir }) => {
  const boxRef = useRef(null);
  const routeRef = useRef(null);
  const w = useBoxWidth(boxRef);
  const n = items.length;
  const rows = Math.ceil(n / MAP_COLS);
  const h = rows * MAP_ROW;
  const pts = useMemo(() => items.map((_, i) => {
    const { r, c } = mapPos(i);
    return { r, x: ((c + 0.5) / MAP_COLS) * w, xp: ((c + 0.5) / MAP_COLS) * 100, y: r * MAP_ROW + 44 };
  }), [items, w]);
  const d = useMemo(() => {
    if (!w || !pts.length) return '';
    let out = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 1; i < pts.length; i += 1) {
      const a = pts[i - 1];
      const b = pts[i];
      if (a.r === b.r) out += ` L ${b.x} ${b.y}`;
      else {
        const off = (w / MAP_COLS) * 0.42 * (a.r % 2 === 0 ? 1 : -1);
        out += ` C ${a.x + off} ${a.y}, ${b.x + off} ${b.y}, ${b.x} ${b.y}`;
      }
    }
    return out;
  }, [pts, w]);
  useEffect(() => {
    const box = boxRef.current;
    const route = routeRef.current;
    if (!box || !route || !d || prefersReduced()) return undefined;
    const len = route.getTotalLength();
    const ctx = gsap.context(() => {
      gsap.set(route, { strokeDasharray: len, strokeDashoffset: len });
      gsap.to(route, { strokeDashoffset: 0, ease: 'none', scrollTrigger: { trigger: box, start: 'top 70%', end: 'bottom 70%', scrub: 0.5 } });
      gsap.from('[data-node]', {
        scale: 0.6, opacity: 0, duration: 0.4, ease: 'back.out(1.8)', stagger: 0.08, clearProps: 'opacity,transform',
        scrollTrigger: { trigger: box, start: 'top 80%', once: true },
      });
    }, box);
    return () => ctx.revert();
  }, [d]);
  return (
    <ol ref={boxRef} dir="ltr" className="relative mt-6 hidden list-none md:block" style={{ height: h }}>
      <div
        aria-hidden="true" className="absolute inset-0 rounded-2xl"
        style={{ backgroundImage: 'radial-gradient(var(--ln) 1.5px, transparent 1.5px)', backgroundSize: '22px 22px' }}
      />
      {d && (
        <svg aria-hidden="true" focusable="false" width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="absolute inset-0">
          <path d={d} fill="none" stroke="var(--sf2)" strokeWidth="24" strokeLinecap="round" />
          <path d={d} fill="none" stroke="var(--bd)" strokeWidth="2" strokeDasharray="7 9" strokeLinecap="round" />
          <path ref={routeRef} d={d} fill="none" stroke="var(--i1)" strokeWidth="5" strokeLinecap="round" />
        </svg>
      )}
      {items.map((it, i) => {
        const p = pts[i];
        return (
          <li key={it.key} className="contents">
            <div className="absolute" style={{ left: `${p.xp}%`, top: p.y, transform: 'translate(-50%,-50%)' }}>
              <JourneyNode art={it.art} danger={it.danger} />
            </div>
            <div dir={dir} className="absolute text-center" style={{ left: `${p.xp}%`, top: p.y + 44, width: `calc(${100 / MAP_COLS}% - 20px)`, transform: 'translateX(-50%)' }}>
              <p className={`text-sm font-bold ${it.danger ? 'text-rose-500' : ''}`}>{it.label}</p>
              <p className="mt-1 text-xs leading-relaxed text-[color:var(--mu)]">{it.desc}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
});

const JourneySection = memo(({ t, dir }) => {
  const rootRef = useRef(null);
  const items = useMemo(
    () => STATUS_JOURNEY.map(({ key, labelKey, descKey, danger }) => ({ key, label: t(labelKey), desc: t(descKey), danger, art: JOURNEY_ART[key] })),
    [t],
  );
  useEffect(() => {
    const el = rootRef.current;
    if (!el || prefersReduced()) return undefined;
    const ctx = gsap.context(() => {
      gsap.from('[data-row]', {
        opacity: 0, y: 14, duration: 0.28, ease: 'power3.out', stagger: 0.06, clearProps: 'opacity,transform',
        scrollTrigger: { trigger: el, start: 'top 88%', once: true },
      });
    }, el);
    return () => ctx.revert();
  }, []);
  return (
    <div ref={rootRef} className="w-full px-4 sm:px-6 lg:px-8">
      <section aria-label={t('repairJourney')} className={`overflow-hidden p-5 sm:p-8 ${CARD}`}>
        <div className="flex items-center gap-3">
          <Illo name="wrench" className="h-10 w-10 flex-none sm:h-11 sm:w-11" />
          <div className="min-w-0">
            <h2 className="text-lg font-bold leading-7 tracking-[-0.01em] rtl:tracking-normal sm:text-xl">{t('repairJourney')}</h2>
            <p className="mt-0.5 text-sm font-medium text-[color:var(--mu)]">{t('journeySub')}</p>
          </div>
        </div>
        <ol className="mt-6 list-none md:hidden">
          {items.map((it, i) => (
            <JourneyRow key={it.key} art={it.art} label={it.label} desc={it.desc} danger={it.danger} last={i === items.length - 1} />
          ))}
        </ol>
        <JourneyMap items={items} dir={dir} />
      </section>
    </div>
  );
});

const RepairRequestContent = memo(({ darkMode }) => {
  const language = useAppLanguage();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const t = useCallback((key) => tr(language, key), [language]);
  const token = useAuthGuard();
  useLenis();
  useScrollTopOnEnter();

  const [step, setStep] = useState(1);
  const descRef = useRef('');
  const trapRef = useRef('');
  const barRef = useRef(null);
  const rootRef = useRef(null);
  const formRef = useRef(null);
  const stepRef = useRef(null);
  const prevStep = useRef(1);
  const lastSend = useRef(0);
  const submitLock = useRef(false);
  const [hasDesc, setHasDesc] = useState(false);
  const [descSeed, setDescSeed] = useState(0);
  const [category, setCategory] = useState(null);
  const [shop, setShop] = useState(null);
  const [submittedShop, setSubmittedShop] = useState(null);
  const [infoShop, setInfoShop] = useState(null);
  const [categoryPage, setCategoryPage] = useState(1);
  const [shopPage, setShopPage] = useState(1);
  const [isPending, startTransition] = useTransition();
  const [journeyRef, journeyNear] = useInView('500px');
  const idle = useIdleFlag(!!token);

  useScrollProgress(barRef);
  useEffect(() => { document.title = 'Book Repair | Tech-Restore'; }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || prefersReduced()) return undefined;
    const ctx = gsap.context(() => {
      gsap.from('[data-hero]', { opacity: 0, y: 14, duration: 0.3, ease: 'power3.out', stagger: 0.06, clearProps: 'opacity,transform' });
    }, root);
    return () => ctx.revert();
  }, []);

  useEffect(() => {
    if (prevStep.current !== step) {
      prevStep.current = step;
      scrollToEl(formRef.current);
    }
    const el = stepRef.current;
    if (!el || prefersReduced()) return undefined;
    const tween = gsap.fromTo(el, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.28, ease: 'power3.out', clearProps: 'opacity,transform' });
    return () => tween.kill();
  }, [step]);

  const onDescChange = useCallback((v) => {
    descRef.current = v;
    const has = !!v.trim();
    setHasDesc((p) => (p === has ? p : has));
  }, []);

  const onTrap = useCallback((v) => { trapRef.current = v; }, []);

  const categoriesQ = useQuery({
    queryKey: ['categories'],
    queryFn: async ({ signal }) => toList(await api.get('/api/categories', { headers: authHeaders(), signal }))
      .slice(0, CATEGORIES_MAX).filter(validId).map(normalizeCategory),
    enabled: !!token && (idle || step >= 2),
    staleTime: 5 * 60 * 1000,
  });

  const shopsQ = useQuery({
    queryKey: ['repairShops'],
    queryFn: async ({ signal }) =>
      toList(await api.get('/api/users/shops/all', { headers: authHeaders(), signal }))
        .slice(0, SHOPS_MAX)
        .filter(validId)
        .map(normalizeShop)
        .filter((s) => s.shopType === 'BOTH' || s.shopType === 'REPAIRER'),
    enabled: step >= 2 && !!category && !!token,
    staleTime: 5 * 60 * 1000,
  });

  const categories = categoriesQ.data || EMPTY_LIST;
  const shops = shopsQ.data || EMPTY_LIST;

  const needsStats = useMemo(() => shops.some((s) => s.orders == null || s.repairs == null), [shops]);

  const statsQ = useQuery({
    queryKey: ['repairShopStats'],
    queryFn: ({ signal }) => fetchShopStats(signal),
    enabled: !!token && step === 3 && shopsQ.isSuccess && needsStats,
    staleTime: STATS_STALE,
  });

  useEffect(() => {
    const err = categoriesQ.error || shopsQ.error;
    if (err && isUnauthorized(err)) expireSession(navigate);
  }, [categoriesQ.error, shopsQ.error, navigate]);

  const categoryPages = Math.max(1, Math.ceil(categories.length / CATEGORY_PAGE_SIZE));
  const shopPages = Math.max(1, Math.ceil(shops.length / SHOP_PAGE_SIZE));
  const safeCatPage = Math.min(categoryPage, categoryPages);
  const safeShopPage = Math.min(shopPage, shopPages);
  const pagedCategories = useMemo(() => categories.slice((safeCatPage - 1) * CATEGORY_PAGE_SIZE, safeCatPage * CATEGORY_PAGE_SIZE), [categories, safeCatPage]);
  const pagedShops = useMemo(() => shops.slice((safeShopPage - 1) * SHOP_PAGE_SIZE, safeShopPage * SHOP_PAGE_SIZE), [shops, safeShopPage]);

  const tilesReady = (step === 2 && categoriesQ.isSuccess) || (step === 3 && shopsQ.isSuccess);
  useEffect(() => {
    const el = stepRef.current;
    if (!el || !tilesReady || prefersReduced() || !el.querySelector('[data-tile]')) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo('[data-tile]', { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.28, ease: 'power3.out', stagger: 0.05, clearProps: 'opacity,transform' });
    }, el);
    return () => ctx.revert();
  }, [tilesReady, step, safeCatPage, safeShopPage]);

  const submit = useMutation({
    mutationFn: ({ shopId, text, categoryId }) =>
      api.post(`/api/users/repair-request/${encodeURIComponent(shopId)}`, { description: text, deviceCategory: categoryId }, { headers: authHeaders() }),
    onSuccess: (_res, vars) => {
      dropRepairsCache();
      qc.invalidateQueries({ queryKey: ['repairs'] });
      setSubmittedShop(vars.shop);
      setStep(4);
      toast({
        icon: 'success', title: t('sentTitle'),
        text: t('sentText').split('{{name}}').join(clean(vars.shop.name, 60)), timer: 3500,
      });
    },
    onError: (err) => {
      if (isUnauthorized(err)) return expireSession(navigate);
      const msg = err?.response?.data?.message;
      return toast({ icon: 'error', title: t('sendFailTitle'), text: (typeof msg === 'string' && clean(msg, 120)) || t('sendFailText'), timer: 3500 });
    },
    onSettled: () => { submitLock.current = false; },
  });

  const goTo = useCallback((n) => startTransition(() => { setStep(n); }), []);
  const toStep1 = useCallback(() => goTo(1), [goTo]);
  const toStep2 = useCallback(() => goTo(2), [goTo]);
  const toAccount = useCallback(() => navigate('/account'), [navigate]);

  const handleNext = useCallback(() => {
    if (step === 1) {
      if (!cleanText(sanitize(descRef.current))) return toast({ icon: 'warning', title: t('descRequiredTitle'), text: t('descRequiredText') });
      return goTo(2);
    }
    if (step === 2) {
      if (!category) return toast({ icon: 'warning', title: t('selectDeviceTitle') });
      return goTo(3);
    }
    return undefined;
  }, [step, category, goTo, t]);

  const handleSend = useCallback(() => {
    if (trapRef.current) return;
    if (!shop || !category || submit.isPending || submitLock.current) return;
    if (!shop.activate || !ID_RE.test(shop.id) || !ID_RE.test(category.id)) return;
    if (!shops.some((x) => x.id === shop.id && x.activate) || !categories.some((x) => x.id === category.id)) return;
    const now = Date.now();
    if (now - lastSend.current < 1500) return;
    lastSend.current = now;
    const text = cleanText(sanitize(descRef.current), MAX_DESC);
    if (!text) return;
    submitLock.current = true;
    submit.mutate({ shopId: shop.id, text, categoryId: category.id, shop });
  }, [shop, category, submit, shops, categories]);

  const reset = useCallback(() => {
    descRef.current = '';
    trapRef.current = '';
    setHasDesc(false);
    setDescSeed((n) => n + 1);
    setStep(1); setCategory(null); setShop(null); setSubmittedShop(null); setCategoryPage(1); setShopPage(1); setInfoShop(null); submit.reset();
  }, [submit]);

  const openInfo = useCallback((s) => setInfoShop(s), []);
  const closeInfo = useCallback(() => setInfoShop(null), []);
  const changeCatPage = useCallback((p) => startTransition(() => setCategoryPage(p)), []);
  const changeShopPage = useCallback((p) => startTransition(() => setShopPage(p)), []);

  const head = STEP_HEAD[step - 1];

  return (
    <div
      ref={rootRef}
      dir={languageDirection(language)}
      lang={language}
      className={`rp min-h-screen [overflow-x:clip] ${darkMode ? 'rp-dark' : ''}`}
    >
      <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-[1200] h-1">
        <div ref={barRef} className="h-full origin-left bg-[#39ff88] rtl:origin-right" style={{ transform: 'scaleX(0)' }} />
      </div>
      <Device3DStyles />
      <Defs3D />
      <Toaster darkMode={darkMode} />

      <main aria-busy={isPending}>
        <Hero t={t} />
        <DeviceStrip t={t} />

        <div className="w-full px-4 pb-10 pt-8 sm:px-6 lg:px-8">
        <div id="repair-form" ref={formRef} className="scroll-mt-6 space-y-6">
          <Progress step={step} t={t} />

          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
            <section
              aria-label={t(head.title)}
              aria-busy={isPending}
              className={`min-w-0 p-5 transition-opacity duration-200 motion-reduce:transition-none sm:p-8 ${CARD} ${isPending ? 'opacity-60' : ''}`}
            >
              <div className="mx-auto flex min-w-0 max-w-2xl flex-col items-center text-center">
                {step < 4 && <StepArt step={step} className="mb-4 h-36 w-auto sm:h-44" />}
                <h2 className="text-lg font-bold leading-7 tracking-[-0.01em] rtl:tracking-normal sm:text-xl">{t(head.title)}</h2>
                <p className="mt-1.5 text-sm font-medium text-[color:var(--mu)]">{t(head.subtitle)}</p>
              </div>

              <div key={step} ref={stepRef} className="relative mt-6">
                {step === 1 && (
                  <>
                    <DescribeStep key={descSeed} initial={descRef.current} onChange={onDescChange} onTrap={onTrap} t={t} />
                    <NavButtons showBack={false} onNext={handleNext} nextDisabled={!hasDesc} t={t} />
                  </>
                )}

                {step === 2 && (
                  <>
                    {categoriesQ.isPending ? (
                      <CategoriesSkeleton label={t('loading')} />
                    ) : categoriesQ.isError ? (
                      <StateBox darkMode={darkMode} label={t('loadCategoriesFail')} onRetry={categoriesQ.refetch} retryLabel={t('tryAgain')} />
                    ) : categories.length === 0 ? (
                      <StateBox darkMode={darkMode} label={t('noCategories')} />
                    ) : (
                      <>
                        <div role="group" aria-label={t('deviceType')} className="grid grid-cols-2 gap-5 p-2 sm:grid-cols-3">
                          {pagedCategories.map((c) => (
                            <div key={c.id} data-tile className="min-w-0">
                              <CategoryTile cat={c} active={category?.id === c.id} onSelect={setCategory} />
                            </div>
                          ))}
                        </div>
                        <Pager page={safeCatPage} totalPages={categoryPages} onChange={changeCatPage} pending={isPending} t={t} />
                        {!category && <p role="status" className="mt-5 text-center text-sm font-semibold text-[color:var(--mu)]">{t('selectCategoryPrompt')}</p>}
                      </>
                    )}
                    <NavButtons onBack={toStep1} onNext={handleNext} nextDisabled={!category} t={t} />
                  </>
                )}

                {step === 3 && (
                  <>
                    {shopsQ.isPending ? (
                      <ShopsSkeleton label={t('loading')} />
                    ) : shopsQ.isError ? (
                      <StateBox darkMode={darkMode} label={t('loadShopsFail')} onRetry={shopsQ.refetch} retryLabel={t('tryAgain')} />
                    ) : shops.length === 0 ? (
                      <StateBox darkMode={darkMode} label={t('noShops')} />
                    ) : (
                      <>
                        <div role="radiogroup" aria-label={t('chooseShopTitle')} className="grid grid-cols-1 gap-5 p-2 sm:grid-cols-2">
                          {pagedShops.map((s) => (
                            <div key={s.id} data-tile className="flex min-w-0 flex-col">
                              <ShopOption shop={s} active={shop?.id === s.id} onSelect={setShop} onInfo={openInfo} t={t} />
                            </div>
                          ))}
                        </div>
                        <Pager page={safeShopPage} totalPages={shopPages} onChange={changeShopPage} pending={isPending} t={t} />
                      </>
                    )}
                    <NavButtons onBack={toStep2} onNext={handleSend} nextLabel={t('sendRepairRequest')} nextDisabled={!shop} isLoading={submit.isPending} t={t} />
                  </>
                )}

                {step === 4 && (
                  <div className="flex w-full flex-col items-center py-4 text-center" role="status">
                    <SuccessArt className="h-40 w-auto max-w-full sm:h-48" />
                    <h3 className="mt-3 text-xl font-bold sm:text-2xl">{t('requestSent')}</h3>
                    <p className="mt-4 text-sm text-[color:var(--mu)]">{t('requestSentTo')}</p>
                    <p className="mt-1 text-base font-bold">{submittedShop?.name || t('defaultShopName')}</p>
                    <p className="text-sm text-[color:var(--mu)]">
                      {submittedShop?.shopAddress?.city || t('defaultCity')}{submittedShop?.shopAddress?.state ? `, ${submittedShop.shopAddress.state}` : ''}
                    </p>
                    <div className="mx-auto mt-8 flex w-full max-w-md flex-col justify-center gap-4 sm:flex-row">
                      <button type="button" onClick={reset} className={`${BTN_SECONDARY} flex-1`}>{t('newRequest')}</button>
                      <button type="button" onClick={toAccount} className={`${BTN_PRIMARY} flex-1`}>
                        {t('viewMyRequests')}<FiArrowRight aria-hidden="true" className="h-4 w-4 rtl:rotate-180" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </section>

            <aside className="hidden space-y-6 lg:sticky lg:top-6 lg:block">
              <SummaryPanel category={category} shop={shop} t={t} />
            </aside>
          </div>
        </div>
        </div>
      </main>

      <div ref={journeyRef} className="rp-defer pb-16 pt-2" style={journeyNear ? undefined : { minHeight: 420 }}>
        {journeyNear && <JourneySection t={t} dir={languageDirection(language)} />}
      </div>

      {infoShop && (
        <ShopDetailModal
          key={infoShop.id}
          shop={infoShop}
          stats={statsQ.data}
          statsLoading={statsQ.isLoading}
          language={language}
          onClose={closeInfo}
          t={t}
        />
      )}
    </div>
  );
});

export { queryClient };
export default function RepairRequest(props) {
  return (
    <QueryClientProvider client={queryClient}>
      <RepairRequestContent {...props} />
    </QueryClientProvider>
  );
}