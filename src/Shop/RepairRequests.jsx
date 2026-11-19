import React, {
  useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef, useDeferredValue, memo,
} from 'react';
import {
  FiSearch, FiInfo, FiChevronRight, FiChevronLeft, FiChevronDown, FiChevronUp, FiX, FiCheck,
  FiFilter, FiCopy, FiTool, FiPackage, FiCreditCard, FiDollarSign, FiMapPin, FiAlertCircle,
  FiAlertTriangle, FiHome, FiTruck, FiClock, FiCheckCircle, FiXCircle, FiRefreshCw, FiEdit2,
  FiCompass, FiZap, FiHelpCircle, FiList, FiActivity, FiGitBranch,
} from 'react-icons/fi';
import { RiStore2Line } from 'react-icons/ri';
import gsap from 'gsap';
import Lenis from 'lenis';
import api from '../common/api/api';
import { EXTRAS_CSS, Toaster, toast } from '../components/user/UiExtras';
import {
  POLL_MS, SEARCH_MAX, toTs, fmt, num, formatPrice, timeAgo, tpl, renderTpl, sanitizeSearch,
  isSafeId, shortId, errText, upper, confirmDialog, useDarkMode, useEscape, useShopLocale,
} from '../components/shop/TableKit';
import { ensureShopAssets } from '../common/utils/shopFonts';

ensureShopAssets();

const BADGE_EVENT = 'shopBadgeCounts';
const INK = '#04261a';
const STATUSES = ['SUBMITTED', 'QUOTE_SENT', 'QUOTE_APPROVED', 'QUOTE_REJECTED', 'DEVICE_COLLECTED', 'REPAIRING', 'REPAIR_COMPLETED', 'DEVICE_DELIVERED', 'CANCELLED', 'FAILED'];
const TABS = ['all', ...STATUSES];
const LIFECYCLE_STATUSES = ['SUBMITTED', 'QUOTE_SENT', 'QUOTE_APPROVED', 'DEVICE_COLLECTED', 'REPAIRING', 'REPAIR_COMPLETED', 'DEVICE_DELIVERED'];
const TERMINAL_NEGATIVE = ['CANCELLED', 'FAILED', 'QUOTE_REJECTED'];
const PRICE_STATUSES = ['SUBMITTED', 'QUOTE_SENT', 'QUOTE_REJECTED'];
const PRICE_MAX = 1_000_000;
const FETCH_SIZE = 500;
const FAST_SIZE = 30;
const INDEX_TEXT_MAX = 1000;
const SHOP_NAME_MAX = 60;
const SHOP_OPTIONS_MAX = 20;
const DAY_MS = 86_400_000;
const STAT_SKELETONS = Object.freeze([0, 1, 2, 3]);
const ROW_OPTIONS = Object.freeze([5, 10, 25, 50]);
const ROWS_STORAGE_KEY = 'shopRepairsRows';
const ANIMATED_ROWS_MAX = 14;
const SEARCH_DEBOUNCE_MS = 250;
const DESKTOP_QUERY = '(min-width: 768px)';
const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';
const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

const NEXT_STATUSES = {
  SUBMITTED: ['CANCELLED'],
  QUOTE_SENT: ['QUOTE_APPROVED', 'QUOTE_REJECTED'],
  QUOTE_APPROVED: ['DEVICE_COLLECTED'],
  QUOTE_REJECTED: ['CANCELLED'],
  DEVICE_COLLECTED: ['REPAIRING'],
  REPAIRING: ['REPAIR_COMPLETED'],
  REPAIR_COMPLETED: [],
  DEVICE_DELIVERED: [],
  CANCELLED: [],
  FAILED: [],
};

const DELIVERY_KEYS = ['SHOP_VISIT', 'HOME_DELIVERY', 'COURIER'];
const PAYMENT_KEYS = ['CASH', 'CARD', 'ONLINE'];
const SORT_KEYS = ['newest', 'oldest', 'highest', 'lowest', 'shop'];
const RANGE_KEYS = ['all', 'today', 'week', 'month', 'quarter', 'year'];
const PRICE_KEYS = ['all', 'priced', 'unpriced', 'lt100', 'r100_500', 'r500_1000', 'gt1000'];
const RANGE_DAYS = { week: 7, month: 30, quarter: 90, year: 365 };

const PRICE_TESTS = {
  all: null,
  priced: (e) => e.priced,
  unpriced: (e) => !e.priced,
  lt100: (e) => e.priced && e.price < 100,
  r100_500: (e) => e.priced && e.price >= 100 && e.price < 500,
  r500_1000: (e) => e.priced && e.price >= 500 && e.price < 1000,
  gt1000: (e) => e.priced && e.price >= 1000,
};

const SORTERS = {
  newest: (a, b) => b.ts - a.ts,
  oldest: (a, b) => a.ts - b.ts,
  highest: (a, b) => b.price - a.price,
  lowest: (a, b) => a.price - b.price,
  shop: (a, b) => a.shop.localeCompare(b.shop),
};

const TONES = Object.freeze({ sky: '#22d3ee', am: '#facc15', ro: '#fb7185', em: '#34d399', te: '#2dd4bf', vi: '#a78bfa' });
const AMBER_STYLE = Object.freeze({ background: TONES.am });
const SAFE_AREA_STYLE = Object.freeze({ paddingBottom: 'env(safe-area-inset-bottom, 0px)' });
const BANNER_STYLE = Object.freeze({ borderInlineStart: '8px solid var(--pg-accent)' });
const ACCENT_BORDER_STYLE = Object.freeze({ borderColor: 'var(--pg-accent)' });

const TABLE_FALLBACK = {
  en: { prev: 'Previous', next: 'Next', paginationAria: 'Pagination', close: 'Close', reset: 'Reset', apply: 'Apply', rows: '{n} rows' },
  ar: { prev: 'السابق', next: 'التالي', paginationAria: 'ترقيم الصفحات', close: 'إغلاق', reset: 'إعادة ضبط', apply: 'تطبيق', rows: '{n} صفوف' },
  fr: { prev: 'Précédent', next: 'Suivant', paginationAria: 'Pagination', close: 'Fermer', reset: 'Réinitialiser', apply: 'Appliquer', rows: '{n} lignes' },
};

const EXTRA = {
  en: {
    groupPrice: 'Price',
    groupShop: 'Shop',
    sortShop: 'Shop A–Z',
    quarter: 'Last 90 days',
    year: 'Last year',
    priced: 'Priced',
    unpriced: 'Not priced',
    anyPrice: 'Any price',
    shopAll: 'All shops',
    under: 'Under',
    over: 'Over',
    sortBy: 'Sort by',
    attention: '{n} requests are waiting for your price',
    attentionOne: '1 request is waiting for your price',
    showThem: 'Show them',
    loadError: 'Could not load repair requests',
    loadErrorHint: 'Check your connection and try again.',
    retry: 'Try again',
    clearFilters: 'Clear filters',
    clearAll: 'Clear all',
    clearSearch: 'Clear search',
    noResults: 'No requests match your filters',
    noResultsHint: 'Try a different search or clear the filters.',
    activeFilters: 'Active filters',
    searchHint: 'Press / to search',
    loadingMore: 'Updating…',
    needsPrice: 'Needs price',
    viewDetails: 'View request details',
    help: 'Page guide',
    bannerTitle: 'New: handle every repair request from one clear page',
    bannerText: 'Price new requests first, then take a quick tour of search, filters and the repair journey.',
    bannerBtn: 'Quick tour',
    guideTitle: 'Repair requests guide',
    what: 'What you see',
    how: 'How it helps you',
    prev: 'Back',
    next: 'Next',
    done: 'Got it',
    close: 'Close',
    stepOf: 'Step {n} of {total}',
    steps: 'Guide steps',
    tryIt: 'Try it now',
  },
  ar: {
    groupPrice: 'السعر',
    groupShop: 'المتجر',
    sortShop: 'المتجر (أ–ي)',
    quarter: 'آخر 90 يومًا',
    year: 'آخر سنة',
    priced: 'تم التسعير',
    unpriced: 'بدون سعر',
    anyPrice: 'أي سعر',
    shopAll: 'كل المتاجر',
    under: 'أقل من',
    over: 'أكثر من',
    sortBy: 'ترتيب حسب',
    attention: '{n} طلبات بانتظار تسعيرك',
    attentionOne: 'طلب واحد بانتظار تسعيرك',
    showThem: 'عرضها',
    loadError: 'تعذر تحميل طلبات الصيانة',
    loadErrorHint: 'تحقق من اتصالك وحاول مرة أخرى.',
    retry: 'حاول مرة أخرى',
    clearFilters: 'مسح الفلاتر',
    clearAll: 'مسح الكل',
    clearSearch: 'مسح البحث',
    noResults: 'لا توجد طلبات مطابقة',
    noResultsHint: 'جرّب بحثًا مختلفًا أو امسح الفلاتر.',
    activeFilters: 'الفلاتر النشطة',
    searchHint: 'اضغط / للبحث',
    loadingMore: 'جارٍ التحديث…',
    needsPrice: 'يحتاج سعرًا',
    viewDetails: 'عرض تفاصيل الطلب',
    help: 'دليل الصفحة',
    bannerTitle: 'جديد: أدر كل طلبات الصيانة من صفحة واحدة واضحة',
    bannerText: 'ابدأ بتسعير الطلبات الجديدة، ثم افتح جولة سريعة تشرح البحث والفلاتر ورحلة الصيانة.',
    bannerBtn: 'جولة سريعة',
    guideTitle: 'دليل طلبات الصيانة',
    what: 'ماذا ترى هنا',
    how: 'كيف يفيدك',
    prev: 'السابق',
    next: 'التالي',
    done: 'فهمت',
    close: 'إغلاق',
    stepOf: 'الخطوة {n} من {total}',
    steps: 'خطوات الدليل',
    tryIt: 'جرّب الآن',
  },
};

const GUIDE = [
  {
    key: 'intro', art: 'intro', icon: FiCompass, tone: 'em', act: null,
    en: {
      title: 'Welcome to repair requests',
      what: 'Every repair request in one place: the fault, the shop, how the device arrives, the price and the current stage.',
      how: 'You never need to hunt for a request. New ones that need a price are always highlighted first.',
    },
    ar: {
      title: 'أهلًا بك في طلبات الصيانة',
      what: 'كل طلبات التصليح في مكان واحد: العطل، والمتجر، وطريقة وصول الجهاز، والسعر، والمرحلة الحالية.',
      how: 'لا تحتاج للبحث عن أي طلب. الطلبات الجديدة التي تحتاج سعرًا تظهر دائمًا في المقدمة.',
    },
  },
  {
    key: 'stats', art: 'stats', icon: FiActivity, tone: 'te', act: 'waiting',
    en: {
      title: 'Summary cards and price alert',
      what: 'Total, awaiting, repairing and completed requests. When requests wait for your price, a yellow alert shows how many.',
      how: 'See your workload in a second. Tap Show them to jump straight to requests that need a price quote.',
    },
    ar: {
      title: 'بطاقات الملخص وتنبيه التسعير',
      what: 'إجمالي الطلبات وما ينتظر والجاري إصلاحه والمكتمل. وعند وجود طلبات بانتظار سعرك يظهر تنبيه أصفر بعددها.',
      how: 'تعرف حجم العمل في ثانية. اضغط عرضها لتصل مباشرة إلى الطلبات التي تحتاج عرض سعر.',
    },
  },
  {
    key: 'search', art: 'search', icon: FiSearch, tone: 'sky', act: 'search',
    en: {
      title: 'Search, sort and rows',
      what: 'Search by request number, fault, shop, address, customer or phone. Sort by newest, highest price or shop, and choose how many rows to show.',
      how: 'Find any request in seconds. Press the / key on a keyboard to jump to search. Your rows choice is remembered.',
    },
    ar: {
      title: 'البحث والترتيب والصفوف',
      what: 'ابحث برقم الطلب أو العطل أو المتجر أو العنوان أو العميل أو الهاتف. رتّب حسب الأحدث أو الأعلى سعرًا أو المتجر، واختر عدد الصفوف.',
      how: 'تجد أي طلب في ثوانٍ. اضغط مفتاح / في لوحة المفاتيح للانتقال إلى البحث. ويُحفظ اختيارك لعدد الصفوف.',
    },
  },
  {
    key: 'filters', art: 'filters', icon: FiFilter, tone: 'am', act: 'filter',
    en: {
      title: 'Filters and status tabs',
      what: 'Tabs show requests by status with a live count. The Filter button adds delivery, payment, date, price and shop filters, shown as chips you can remove.',
      how: 'Narrow a long list to exactly what you need, like unpriced requests this week, then clear everything in one tap.',
    },
    ar: {
      title: 'الفلاتر وتبويبات الحالة',
      what: 'تعرض التبويبات الطلبات حسب الحالة مع عدد مباشر. وزر الفلتر يضيف التسليم والدفع والتاريخ والسعر والمتجر كشارات يمكن إزالتها.',
      how: 'تضيّق القائمة الطويلة إلى ما تحتاجه فقط، مثل الطلبات بلا سعر هذا الأسبوع، ثم تمسح كل شيء بضغطة.',
    },
  },
  {
    key: 'list', art: 'list', icon: FiList, tone: 'vi', act: null,
    en: {
      title: 'Requests table and cards',
      what: 'On a computer you see a table. On a phone each request is a card. Requests waiting for a price have a yellow edge and a Needs price tag.',
      how: 'Tap a request number or the info button to open the full details, including fault, address, payment and timeline.',
    },
    ar: {
      title: 'جدول الطلبات والبطاقات',
      what: 'على الكمبيوتر ترى جدولًا، وعلى الهاتف يظهر كل طلب في بطاقة. الطلبات التي تنتظر سعرًا لها حافة صفراء ووسم يحتاج سعرًا.',
      how: 'اضغط رقم الطلب أو زر المعلومات لفتح التفاصيل الكاملة بما فيها العطل والعنوان والدفع والمخطط الزمني.',
    },
  },
  {
    key: 'actions', art: 'actions', icon: FiZap, tone: 'ro', act: null,
    en: {
      title: 'Set price and update status',
      what: 'Requests that need a quote have a Set price button. Others have Update status, plus Details and Copy request number.',
      how: 'Send a quote in one tap. Cancelling or rejecting asks you to confirm first, so nothing happens by mistake.',
    },
    ar: {
      title: 'تحديد السعر وتحديث الحالة',
      what: 'الطلبات التي تحتاج عرض سعر فيها زر تحديد السعر. والبقية فيها تحديث الحالة، مع التفاصيل ونسخ رقم الطلب.',
      how: 'ترسل عرض السعر بضغطة واحدة. ويُطلب منك التأكيد قبل الإلغاء أو الرفض حتى لا يحدث شيء بالخطأ.',
    },
  },
  {
    key: 'status', art: 'status', icon: FiGitBranch, tone: 'em', act: null,
    en: {
      title: 'Repair journey',
      what: 'A request moves step by step: Submitted, Quote sent, Quote approved, Device collected, Repairing, Completed and Delivered. The details window shows a timeline.',
      how: 'Use Update status to move the request forward. Customers always see the real stage, and the page refreshes by itself every minute.',
    },
    ar: {
      title: 'رحلة الصيانة',
      what: 'يتنقل الطلب خطوة بخطوة: تم الإرسال، إرسال العرض، قبول العرض، استلام الجهاز، قيد الإصلاح، اكتمل، ثم تم التسليم. وتعرض نافذة التفاصيل مخططًا زمنيًا.',
      how: 'استخدم تحديث الحالة لتحريك الطلب للأمام. يرى العملاء المرحلة الحقيقية دائمًا، وتتحدث الصفحة تلقائيًا كل دقيقة.',
    },
  },
];

const PG_CSS = `
.pg{--pg-bg:#f9fafb;--pg-card:#ffffff;--pg-ink:#04261a;--pg-muted:#4b6b5c;--pg-line:#04261a;--pg-shadow:#04261a;--pg-gray:#e8ebe9;--pg-dot:#04261a;--pg-accent:#10b981;--pg-btn:#059669;--pg-on:#ffffff;background:var(--pg-bg);color:var(--pg-ink)}
.dark .pg{--pg-bg:#141414;--pg-card:#2a2a2a;--pg-ink:#ffffff;--pg-muted:#a3a3a3;--pg-line:#000000;--pg-shadow:#000000;--pg-gray:#1e1e1e;--pg-dot:#3f3f3f;--pg-accent:#39ff88;--pg-btn:#39ff88;--pg-on:#022c22}
.pg[dir="rtl"] *{letter-spacing:0!important}
html.lenis,html.lenis body{height:auto}
.lenis.lenis-smooth{scroll-behavior:auto!important}
.lenis.lenis-stopped{overflow:hidden}
.lenis.lenis-smooth [data-lenis-prevent]{overscroll-behavior:contain}
.pg-gray{background:var(--pg-gray)}
.pg-muted{color:var(--pg-muted)}
.pg-line{border-color:var(--pg-line)}
.pg-dot{border:2px dotted var(--pg-dot)}
.pg-card{background:var(--pg-card);border:2px solid var(--pg-line);box-shadow:2px 2px 0 var(--pg-shadow)}
.pg-lift{transition:transform .15s ease,box-shadow .15s ease}
.pg-lift:hover{transform:translate(-1px,-1px);box-shadow:3px 3px 0 var(--pg-shadow)}
.pg-chip{display:inline-flex;align-items:center;gap:6px;background:var(--pg-card);color:var(--pg-ink);border:2px solid var(--pg-line);padding:1px 8px;font-size:11px;font-weight:800;line-height:1.6;white-space:nowrap}
.pg-chip-a{background:var(--pg-accent);color:#04261a}
.pg-chip-warn{background:#facc15;color:#04261a}
.pg-tile{display:inline-flex;align-items:center;justify-content:center;flex:none;border:2px solid var(--pg-line);background:var(--pg-accent);color:#04261a}
.pg-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;background:var(--pg-card);color:var(--pg-ink);border:2px solid var(--pg-line);box-shadow:1px 1px 0 var(--pg-shadow);font-weight:700;cursor:pointer;white-space:nowrap;touch-action:manipulation;transition:transform .12s ease,box-shadow .12s ease}
.pg-btn:hover:not(:disabled){transform:translate(-1px,-1px);box-shadow:2px 2px 0 var(--pg-shadow)}
.pg-btn:active:not(:disabled){transform:translate(1px,1px);box-shadow:0 0 0 var(--pg-shadow)}
.pg-btn:disabled{opacity:.45;cursor:not-allowed}
.pg-btn-a,.pg-btn[aria-selected="true"],.pg-btn[aria-current="page"],.pg-btn[aria-checked="true"]{background:var(--pg-btn);color:var(--pg-on)}
.pg-btn:focus-visible,.pg-sort:focus-visible,.pg-prev:focus-visible,.pg-focus:focus-visible{outline:3px solid var(--pg-accent);outline-offset:2px}
.pg-prev{cursor:pointer}
.pg-link{cursor:pointer;text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:3px}
.pg-field{background:var(--pg-card);color:var(--pg-ink);border:2px solid var(--pg-line);box-shadow:1px 1px 0 var(--pg-shadow)}
.pg-field:focus,.pg-field:focus-within{outline:3px solid var(--pg-accent);outline-offset:2px}
.pg-field::placeholder{color:var(--pg-muted);opacity:.8}
.pg-th{background:var(--pg-gray);border-bottom:2px solid var(--pg-line);padding:12px;text-align:start;font-size:12px;font-weight:800;text-transform:uppercase;white-space:nowrap}
.pg-td{border-top:2px dotted var(--pg-dot)}
tbody tr:first-child .pg-td{border-top:0}
.pg-tr{transition:background-color .12s ease;content-visibility:auto;contain-intrinsic-size:auto 68px}
.pg-tr:hover{background:var(--pg-gray)}
.pg-pending td:first-child{box-shadow:inset 5px 0 0 #facc15}
.pg[dir="rtl"] .pg-pending td:first-child{box-shadow:inset -5px 0 0 #facc15}
.pg-row-card{content-visibility:auto;contain-intrinsic-size:auto 240px}
.pg-card-pending{border-inline-start:6px solid #facc15}
.pg-scroll{scrollbar-width:thin;scrollbar-color:var(--pg-accent) transparent}
.pg-scroll::-webkit-scrollbar{width:6px;height:6px}
.pg-scroll::-webkit-scrollbar-track{background:transparent}
.pg-scroll::-webkit-scrollbar-thumb{background:var(--pg-accent);border:1px solid var(--pg-line)}
.pg-skel{background-color:var(--pg-gray);background-image:linear-gradient(90deg,transparent 0,rgba(255,255,255,.55) 50%,transparent 100%);background-repeat:no-repeat;background-size:60% 100%;background-position:-100% 0;animation:pgShimmer 1.2s ease-in-out infinite}
.dark .pg-skel{background-image:linear-gradient(90deg,transparent 0,rgba(255,255,255,.08) 50%,transparent 100%)}
@keyframes pgShimmer{from{background-position:-100% 0}to{background-position:200% 0}}
@keyframes pgFade{from{opacity:0}to{opacity:1}}
@keyframes pgIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@keyframes pgFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
@keyframes pgGlow{0%,100%{opacity:1}50%{opacity:.55}}
.pg-fade{animation:pgFade .2s ease-out both}
.pg-in{animation:pgIn .18s ease-out both}
.pg-float{animation:pgFloat 3.4s ease-in-out infinite}
.pg-float-b{animation:pgFloat 4.2s ease-in-out infinite reverse}
.pg-glow{animation:pgGlow 1.8s ease-in-out infinite}
.pg-il-blob{fill:var(--pg-accent);opacity:.14}
.pg-il-shadow{fill:var(--pg-shadow)}
.pg-il-card{fill:var(--pg-card);stroke:var(--pg-line);stroke-width:2}
.pg-il-accent{fill:var(--pg-accent);stroke:var(--pg-line);stroke-width:2}
.pg-il-amber{fill:#facc15;stroke:var(--pg-line);stroke-width:2}
.pg-il-rose{fill:#fb7185;stroke:var(--pg-line);stroke-width:2}
.pg-il-sky{fill:#22d3ee;stroke:var(--pg-line);stroke-width:2}
.pg-il-vio{fill:#a78bfa;stroke:var(--pg-line);stroke-width:2}
.pg-il-bar{fill:var(--pg-gray)}
.pg-il-ink{fill:var(--pg-line)}
.pg-il-ln{fill:none;stroke:var(--pg-line);stroke-width:2.5;stroke-linecap:square;stroke-linejoin:round}
@media (prefers-reduced-motion:reduce){.pg-btn,.pg-lift,.pg-tr{transition:none}.pg-fade,.pg-in,.pg-skel,.pg-float,.pg-float-b,.pg-glow{animation:none}}
`;
const PAGE_CSS = PG_CSS + EXTRAS_CSS;
const STYLE_EL = <style>{PAGE_CSS}</style>;

const DELIVERY_ICON = { SHOP_VISIT: RiStore2Line, HOME_DELIVERY: FiHome, COURIER: FiTruck };
const PAYMENT_ICON = { CASH: FiDollarSign, CARD: FiCreditCard, CREDIT_CARD: FiCreditCard, ONLINE: FiCreditCard };

const STATUS_META = {
  SUBMITTED:        { hex: '#38bdf8', ink: INK, icon: FiClock, tone: 'sky' },
  QUOTE_SENT:       { hex: '#2dd4bf', ink: INK, icon: FiDollarSign, tone: 'te' },
  QUOTE_APPROVED:   { hex: '#a3e635', ink: INK, icon: FiCheckCircle, tone: 'em' },
  QUOTE_REJECTED:   { hex: '#fbbf24', ink: INK, icon: FiXCircle, tone: 'am' },
  DEVICE_COLLECTED: { hex: '#a78bfa', ink: INK, icon: FiPackage, tone: 'sky' },
  REPAIRING:        { hex: '#fb923c', ink: INK, icon: FiTool, tone: 'am' },
  REPAIR_COMPLETED: { hex: '#34d399', ink: INK, icon: FiCheck, tone: 'em' },
  DEVICE_DELIVERED: { hex: '#10b981', ink: INK, icon: FiTruck, tone: 'em' },
  CANCELLED:        { hex: '#ef4444', ink: '#ffffff', icon: FiXCircle, tone: 'ro' },
  FAILED:           { hex: '#dc2626', ink: '#ffffff', icon: FiAlertCircle, tone: 'ro' },
};
const FALLBACK_META = { hex: '#9ca3af', ink: INK, icon: FiInfo, tone: 'sky' };
const getMeta = (s) => STATUS_META[s] || FALLBACK_META;
const toStyles = (m) => ({ chip: { background: m.hex, color: m.ink }, tile: { background: TONES[m.tone] }, swatch: { background: m.hex } });
const STATUS_STYLES = Object.fromEntries(Object.entries(STATUS_META).map(([k, m]) => [k, toStyles(m)]));
const FALLBACK_STYLES = toStyles(FALLBACK_META);
const getStyles = (s) => STATUS_STYLES[s] || FALLBACK_STYLES;

const STEP_ON = Object.freeze({ background: 'var(--pg-accent)' });
const STEP_OFF = Object.freeze({ background: 'var(--pg-gray)' });
const LINE_ON = Object.freeze({ background: 'var(--pg-accent)' });
const LINE_OFF = Object.freeze({ background: 'var(--pg-dot)', opacity: 0.35 });

const noop = () => {};
const normPayment = (v) => { const u = upper(v); return u === 'CREDIT_CARD' ? 'CARD' : u; };
const hasText = (v) => String(v ?? '').trim().length > 0;
const hasValidDate = (v) => v != null && v !== '' && !Number.isNaN(new Date(v).getTime());
const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const shopKey = (v) => String(v ?? '').trim().slice(0, SHOP_NAME_MAX);

const mergeLabels = (base, fallback) => {
  const out = { ...fallback };
  if (base) for (const k of Object.keys(base)) if (base[k] != null && base[k] !== '') out[k] = base[k];
  return out;
};

const rangeStart = (key, now) => {
  if (key === 'today') {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }
  const days = RANGE_DAYS[key];
  return days ? now - days * DAY_MS : 0;
};

const normDate = (v) => {
  if (Array.isArray(v) && v.length >= 3) {
    const [y, m, d, h = 0, mi = 0, s = 0] = v;
    const date = new Date(y, m - 1, d, h, mi, s);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }
  return v;
};

const shallowEqual = (a, b) => {
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  for (const k of ka) if (a[k] !== b[k]) return false;
  return true;
};

const mergeRepairs = (prev, next, locked) => {
  const byId = new Map(prev.map((r) => [r.id, r]));
  let changed = prev.length !== next.length;
  const out = next.map((n, i) => {
    const p = byId.get(n.id);
    const item = p && (locked.has(n.id) || shallowEqual(p, n)) ? p : n;
    if (prev[i] !== item) changed = true;
    return item;
  });
  return changed ? out : prev;
};

const normalizeRepairs = (data) => {
  const seen = new Set();
  const out = [];
  for (const r of data) {
    if (!isPlainObject(r) || !isSafeId(r.id) || seen.has(r.id)) continue;
    seen.add(r.id);
    out.push({ ...r, status: upper(r.status), createdAt: normDate(r.createdAt ?? r.created_at) });
  }
  return out;
};

const requestRepairs = async (size, signal) => {
  const res = await api.get('/api/shops/repair-request', {
    params: { page: 0, size, sort: 'createdAt,desc' },
    signal,
  });
  const raw = Array.isArray(res.data) ? res.data : res.data?.content;
  return normalizeRepairs(Array.isArray(raw) ? raw : []);
};

const getDeliveryMeta = (v, labels) => {
  const k = upper(v);
  return { label: labels[k] || (v ? String(v).slice(0, 30) : '—'), icon: DELIVERY_ICON[k] || FiMapPin };
};
const getPaymentMeta = (v, labels) => {
  const k = normPayment(v);
  return { label: labels[k] || (v ? String(v).slice(0, 30) : '—'), icon: PAYMENT_ICON[upper(v)] || FiDollarSign };
};

const parsePrice = (v) => {
  const raw = String(v ?? '').trim();
  if (!raw || raw.includes('-')) return null;
  const n = Number(raw.replace(/[^\d.]/g, ''));
  return Number.isFinite(n) && n > 0 && n <= PRICE_MAX ? Math.round(n * 100) / 100 : null;
};

const pageList = (page, total) => {
  const keep = new Set([1, total, page - 1, page, page + 1]);
  const nums = [...keep].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b);
  const out = [];
  nums.forEach((n, i) => {
    if (i && n - nums[i - 1] > 1) out.push(`gap-${n}`);
    out.push(n);
  });
  return out;
};

const readRows = () => {
  try {
    const v = Number(window.localStorage.getItem(ROWS_STORAGE_KEY));
    return ROW_OPTIONS.includes(v) ? v : 10;
  } catch {
    return 10;
  }
};

const writeRows = (n) => {
  try { window.localStorage.setItem(ROWS_STORAGE_KEY, String(n)); } catch {}
};

const prefersReduced = () => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(REDUCED_QUERY).matches;

let activeLenis = null;
let lockCount = 0;

const useMediaQuery = (query) => {
  const [matches, setMatches] = useState(() => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(query).matches);
  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const mq = window.matchMedia(query);
    const handler = () => setMatches(mq.matches);
    handler();
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [query]);
  return matches;
};

const useDebouncedValue = (value, delay) => {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    if (value === '') {
      setDebounced('');
      return undefined;
    }
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
};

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

const useFocusTrap = (ref) => {
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const prev = document.activeElement;
    const list = () => [...el.querySelectorAll(FOCUSABLE)];
    (list()[0] || el).focus({ preventScroll: true });
    const onKey = (e) => {
      if (e.key !== 'Tab') return;
      const l = list();
      if (!l.length) { e.preventDefault(); return; }
      const first = l[0];
      const last = l[l.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    el.addEventListener('keydown', onKey);
    return () => {
      el.removeEventListener('keydown', onKey);
      if (prev && prev.focus) prev.focus({ preventScroll: true });
    };
  }, [ref]);
};

const Overlay = memo(({ onClose, children }) => {
  useBodyLock();
  const ref = useRef(null);
  useFocusTrap(ref);
  useLayoutEffect(() => {
    if (prefersReduced() || !ref.current) return undefined;
    const panel = ref.current.querySelector('[data-panel]');
    if (!panel) return undefined;
    const tween = gsap.fromTo(
      panel,
      { autoAlpha: 0, y: 20, scale: 0.97 },
      { autoAlpha: 1, y: 0, scale: 1, duration: 0.24, ease: 'power3.out', clearProps: 'transform,opacity,visibility' },
    );
    return () => { tween.kill(); };
  }, []);
  return (
    <div ref={ref} tabIndex={-1} className="fixed inset-0 z-[1000] flex items-end justify-center p-0 outline-none sm:items-center sm:p-4">
      <div className="pg-fade absolute inset-0 bg-black/60" onClick={onClose} aria-hidden="true" />
      {children}
    </div>
  );
});

const ART = {
  intro: (
    <>
      <rect className="pg-il-shadow" x="46" y="26" width="132" height="96" />
      <rect className="pg-il-card" x="40" y="20" width="132" height="96" />
      <rect className="pg-il-accent" x="40" y="20" width="132" height="16" />
      <rect className="pg-il-sky" x="48" y="44" width="34" height="22" />
      <rect className="pg-il-amber" x="88" y="44" width="34" height="22" />
      <rect className="pg-il-rose" x="128" y="44" width="36" height="22" />
      <rect className="pg-il-bar" x="48" y="78" width="116" height="8" />
      <rect className="pg-il-bar" x="48" y="94" width="84" height="8" />
      <g className="pg-float"><circle className="pg-il-amber" cx="194" cy="52" r="14" /></g>
      <g className="pg-float-b"><rect className="pg-il-vio" x="184" y="92" width="30" height="22" /></g>
    </>
  ),
  stats: (
    <>
      {[0, 1, 2, 3].map((i) => (
        <g key={i}>
          <rect className="pg-il-shadow" x={30 + (i % 2) * 84 + 5} y={24 + Math.floor(i / 2) * 52 + 5} width="76" height="42" />
          <rect className={['pg-il-sky', 'pg-il-amber', 'pg-il-accent', 'pg-il-vio'][i]} x={30 + (i % 2) * 84} y={24 + Math.floor(i / 2) * 52} width="76" height="42" />
          <rect className="pg-il-ink" x={38 + (i % 2) * 84} y={34 + Math.floor(i / 2) * 52} width="26" height="6" />
        </g>
      ))}
      <circle className="pg-il-rose pg-glow" cx="196" cy="26" r="10" />
    </>
  ),
  search: (
    <>
      <rect className="pg-il-shadow" x="36" y="36" width="160" height="30" />
      <rect className="pg-il-card" x="30" y="30" width="160" height="30" />
      <circle className="pg-il-amber" cx="48" cy="45" r="7" />
      <rect className="pg-il-bar" x="64" y="41" width="70" height="8" />
      <rect className="pg-il-accent" x="144" y="36" width="38" height="18" />
      <rect className="pg-il-card" x="30" y="76" width="70" height="24" />
      <rect className="pg-il-card" x="110" y="76" width="50" height="24" />
      <rect className="pg-il-bar" x="38" y="86" width="40" height="5" />
      <g className="pg-float"><rect className="pg-il-vio" x="176" y="86" width="34" height="24" /></g>
    </>
  ),
  filters: (
    <>
      {[0, 1, 2, 3].map((i) => (
        <rect key={i} className={i === 1 ? 'pg-il-accent' : 'pg-il-card'} x={24 + i * 48} y="26" width="42" height="20" />
      ))}
      <rect className="pg-il-amber" x="30" y="64" width="58" height="18" />
      <rect className="pg-il-sky" x="96" y="64" width="50" height="18" />
      <rect className="pg-il-rose" x="154" y="64" width="40" height="18" />
      <path className="pg-il-ln" d="M40 108 h140 M60 108 l-12 -14 M60 108 l-12 14" />
      <g className="pg-float-b"><circle className="pg-il-vio" cx="206" cy="100" r="10" /></g>
    </>
  ),
  list: (
    <>
      <rect className="pg-il-shadow" x="34" y="26" width="160" height="98" />
      <rect className="pg-il-card" x="28" y="20" width="160" height="98" />
      <rect className="pg-il-bar" x="28" y="20" width="160" height="14" />
      {[42, 64, 86].map((y, i) => (
        <g key={y}>
          <rect className={i === 0 ? 'pg-il-amber' : 'pg-il-accent'} x="28" y={y} width="6" height="18" />
          <rect className="pg-il-bar" x="44" y={y + 2} width="52" height="6" />
          <rect className="pg-il-bar" x="44" y={y + 11} width="30" height="4" />
          <rect className={i === 0 ? 'pg-il-amber' : 'pg-il-sky'} x="134" y={y + 3} width="44" height="12" />
        </g>
      ))}
      <g className="pg-float"><rect className="pg-il-vio" x="196" y="76" width="28" height="22" /></g>
    </>
  ),
  actions: (
    <>
      <rect className="pg-il-shadow" x="36" y="34" width="150" height="60" />
      <rect className="pg-il-card" x="30" y="28" width="150" height="60" />
      <rect className="pg-il-bar" x="40" y="38" width="70" height="7" />
      <rect className="pg-il-accent" x="40" y="58" width="60" height="20" />
      <rect className="pg-il-sky" x="108" y="58" width="60" height="20" />
      <path className="pg-il-ln" d="M56 68 l6 6 l10 -12" />
      <g className="pg-float"><circle className="pg-il-amber" cx="204" cy="40" r="12" /></g>
      <g className="pg-float-b"><rect className="pg-il-rose" x="190" y="86" width="30" height="24" /></g>
    </>
  ),
  status: (
    <>
      <path className="pg-il-ln" d="M32 76 H208" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <rect key={i} className={i < 3 ? 'pg-il-accent' : 'pg-il-card'} x={30 + i * 32} y="68" width="16" height="16" />
      ))}
      <rect className="pg-il-amber" x="30" y="30" width="58" height="22" />
      <rect className="pg-il-bar" x="36" y="38" width="30" height="6" />
      <g className="pg-float"><rect className="pg-il-sky" x="150" y="96" width="44" height="22" /><circle className="pg-il-ink" cx="160" cy="122" r="4" /><circle className="pg-il-ink" cx="184" cy="122" r="4" /></g>
    </>
  ),
};

const GuideArt = memo(({ kind, className = '' }) => (
  <svg viewBox="0 0 240 140" className={className} role="presentation" aria-hidden="true" focusable="false">
    <ellipse className="pg-il-blob" cx="120" cy="76" rx="108" ry="58" />
    {ART[kind] || ART.intro}
  </svg>
));

const GuideModal = memo(({ X, lang, onClose, onTry }) => {
  useEscape(onClose);
  const [step, setStep] = useState(0);
  const total = GUIDE.length;
  const s = GUIDE[step];
  const c = s[lang] || s.en;
  const Icon = s.icon;
  const prev = useCallback(() => setStep((i) => Math.max(0, i - 1)), []);
  const next = useCallback(() => setStep((i) => Math.min(GUIDE.length - 1, i + 1)), []);
  const tryIt = useCallback(() => onTry(s.act), [onTry, s.act]);
  const last = step === total - 1;

  return (
    <Overlay onClose={onClose}>
      <div data-panel role="dialog" aria-modal="true" aria-label={X.guideTitle} style={SAFE_AREA_STYLE} className="pg-card relative flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden">
        <div className="pg-gray pg-line flex flex-shrink-0 items-center justify-between gap-3 border-b-2 px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="pg-tile h-9 w-9" style={{ background: TONES.em }}><FiCompass size={16} aria-hidden="true" /></span>
            <div className="min-w-0">
              <h3 className="truncate text-sm font-extrabold uppercase">{X.guideTitle}</h3>
              <p className="pg-muted text-[11px] font-bold tabular-nums">{tpl(X.stepOf, { n: step + 1, total })}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label={X.close} className="pg-btn h-10 w-10 flex-shrink-0"><FiX size={15} aria-hidden="true" /></button>
        </div>

        <div data-lenis-prevent className="pg-scroll min-h-0 flex-1 overflow-y-auto">
          <div key={s.key} className="pg-in grid gap-0 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
            <div className="pg-gray pg-line flex items-center justify-center border-b-2 p-4 md:border-b-0 md:border-e-2">
              <GuideArt kind={s.art} className="h-40 w-auto max-w-full sm:h-52 md:h-64" />
            </div>
            <div className="space-y-4 p-4 sm:p-5">
              <div className="flex items-center gap-2.5">
                <span className="pg-tile h-10 w-10" style={{ background: TONES[s.tone] }}><Icon size={18} aria-hidden="true" /></span>
                <h4 className="min-w-0 break-words text-base font-extrabold leading-tight sm:text-lg">{c.title}</h4>
              </div>
              <div className="pg-gray pg-dot p-3">
                <p className="pg-muted mb-1 text-[11px] font-extrabold uppercase">{X.what}</p>
                <p className="text-xs font-semibold leading-relaxed sm:text-sm">{c.what}</p>
              </div>
              <div className="pg-dot p-3" style={ACCENT_BORDER_STYLE}>
                <p className="mb-1 flex items-center gap-1.5 text-[11px] font-extrabold uppercase">
                  <FiCheckCircle size={13} className="text-[var(--pg-accent)]" aria-hidden="true" /> {X.how}
                </p>
                <p className="text-xs font-semibold leading-relaxed sm:text-sm">{c.how}</p>
              </div>
              {s.act && (
                <button type="button" onClick={tryIt} className="pg-btn h-11 w-full text-xs uppercase sm:w-auto sm:px-4">
                  {X.tryIt} <FiChevronRight size={14} className="rtl:rotate-180" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="pg-line flex flex-shrink-0 flex-wrap items-center justify-between gap-3 border-t-2 px-4 py-3 sm:px-5">
          <div role="group" aria-label={X.steps} className="flex items-center gap-1.5">
            {GUIDE.map((g, i) => (
              <button
                key={g.key}
                type="button"
                aria-label={tpl(X.stepOf, { n: i + 1, total })}
                aria-current={i === step ? 'step' : undefined}
                onClick={() => setStep(i)}
                className="pg-focus pg-line h-3 border-2 transition-all motion-reduce:transition-none"
                style={{ width: i === step ? 28 : 12, background: i === step ? 'var(--pg-accent)' : 'var(--pg-gray)' }}
              />
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={prev} disabled={step === 0} className="pg-btn h-11 px-3 text-xs uppercase md:h-10">
              <FiChevronLeft size={14} className="rtl:rotate-180" aria-hidden="true" /> {X.prev}
            </button>
            {last ? (
              <button type="button" onClick={onClose} className="pg-btn pg-btn-a h-11 px-4 text-xs uppercase md:h-10">{X.done}</button>
            ) : (
              <button type="button" onClick={next} className="pg-btn pg-btn-a h-11 px-4 text-xs uppercase md:h-10">
                {X.next} <FiChevronRight size={14} className="rtl:rotate-180" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>
    </Overlay>
  );
});

const AnnouncementStrip = memo(({ X, onOpen }) => (
  <section data-intro aria-label={X.bannerTitle} className="pg-card flex items-center gap-3 overflow-hidden px-3 py-3 sm:px-4" style={BANNER_STYLE}>
    <span className="pg-tile hidden h-10 w-10 sm:inline-flex" style={AMBER_STYLE}><FiZap size={18} aria-hidden="true" /></span>
    <div className="min-w-0 flex-1">
      <p className="text-xs font-extrabold leading-snug sm:text-sm">{X.bannerTitle}</p>
      <p className="pg-muted mt-0.5 line-clamp-2 text-[11px] font-semibold leading-relaxed sm:text-xs">{X.bannerText}</p>
    </div>
    <button type="button" onClick={onOpen} aria-label={X.bannerBtn} title={X.bannerBtn} className="pg-btn pg-btn-a h-11 flex-shrink-0 px-3 text-xs uppercase md:h-10">
      <FiInfo size={16} aria-hidden="true" />
      <span className="hidden sm:inline">{X.bannerBtn}</span>
    </button>
  </section>
));

const StatusPill = memo(({ status, labels }) => (
  <span className="pg-chip !py-0.5" style={getStyles(status).chip}>{labels[status] || status || '—'}</span>
));

const NotSetBadge = memo(({ label }) => <span className="pg-chip">{label}</span>);

const StatCard = memo(({ label, value, description, icon: Icon, tone, skeleton }) => (
  <div className="pg-card pg-lift flex min-w-0 items-center gap-2.5 p-3 sm:gap-3 sm:p-5">
    <span className="pg-tile h-10 w-10 sm:h-12 sm:w-12" style={{ background: TONES[tone] || TONES.em }}>
      <Icon size={18} aria-hidden="true" />
    </span>
    <div className="min-w-0 flex-1">
      <p className="pg-muted truncate text-[11px] font-bold uppercase sm:text-xs">{label}</p>
      {skeleton ? (
        <div className="py-1" aria-hidden="true"><div className="pg-skel h-6 w-16 sm:h-7" /></div>
      ) : (
        <p className="truncate text-2xl font-extrabold leading-tight tracking-tight tabular-nums">{value}</p>
      )}
      <p className="pg-muted truncate text-[11px] font-semibold sm:text-xs">{description}</p>
    </div>
  </div>
));

const SelectBox = memo(({ value, options, onChange, ariaLabel, className = '' }) => {
  const change = useCallback((e) => onChange(e.target.value), [onChange]);
  return (
    <div className={`relative ${className}`}>
      <select
        value={value}
        onChange={change}
        aria-label={ariaLabel}
        className="pg-field h-11 w-full cursor-pointer appearance-none ps-3 pe-9 text-xs font-extrabold uppercase md:h-10"
      >
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <FiChevronDown size={14} className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
    </div>
  );
});

const SortTh = memo(({ label, active, dir, onClick }) => (
  <th scope="col" className="pg-th" aria-sort={active ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
    <button type="button" onClick={onClick} className="pg-sort inline-flex items-center gap-1 font-extrabold uppercase">
      {label}
      {active && dir === 'asc' ? <FiChevronUp size={13} aria-hidden="true" /> : <FiChevronDown size={13} aria-hidden="true" className={active ? '' : 'opacity-30'} />}
    </button>
  </th>
));

const Pagination = memo(({ page, total, onChange, labels, formatNumber }) => {
  const pages = useMemo(() => pageList(page, total), [page, total]);
  return (
    <nav aria-label={labels.paginationAria} className="flex flex-wrap items-center justify-center gap-1.5">
      <button type="button" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label={labels.prev} className="pg-btn h-10 w-10 md:h-9 md:w-9">
        <FiChevronLeft size={14} className="rtl:rotate-180" aria-hidden="true" />
      </button>
      {pages.map((p) => (typeof p === 'string' ? (
        <span key={p} className="pg-muted px-1 text-xs font-bold" aria-hidden="true">…</span>
      ) : (
        <button
          key={p}
          type="button"
          onClick={() => onChange(p)}
          aria-current={p === page ? 'page' : undefined}
          className="pg-btn h-10 min-w-[40px] px-2 text-xs tabular-nums md:h-9 md:min-w-[36px]"
        >
          {formatNumber(p)}
        </button>
      )))}
      <button type="button" disabled={page >= total} onClick={() => onChange(page + 1)} aria-label={labels.next} className="pg-btn h-10 w-10 md:h-9 md:w-9">
        <FiChevronRight size={14} className="rtl:rotate-180" aria-hidden="true" />
      </button>
    </nav>
  );
});

const EmptyState = memo(({ title, subtitle, actionLabel, onAction, icon: Icon = FiPackage }) => (
  <div className="flex flex-col items-center gap-3 px-4 py-12 text-center sm:py-16">
    <span className="pg-tile h-16 w-16"><Icon size={28} aria-hidden="true" /></span>
    <p className="text-base font-extrabold">{title}</p>
    <p className="pg-muted max-w-sm text-xs font-semibold leading-relaxed sm:text-sm">{subtitle}</p>
    {actionLabel && (
      <button type="button" onClick={onAction} className="pg-btn pg-btn-a mt-1 h-11 px-4 text-xs uppercase">
        <FiRefreshCw size={14} aria-hidden="true" /> {actionLabel}
      </button>
    )}
  </div>
));

const SkeletonRow = memo(() => (
  <tr aria-hidden="true">
    <td className="pg-td px-3 py-3">
      <div className="flex items-center gap-2.5">
        <span className="pg-skel h-9 w-9 flex-none" />
        <div className="space-y-1.5"><div className="pg-skel h-3 w-16" /><div className="pg-skel h-2.5 w-28" /></div>
      </div>
    </td>
    <td className="pg-td px-3 py-3"><div className="space-y-1.5"><div className="pg-skel h-3 w-24" /><div className="pg-skel h-2.5 w-16" /></div></td>
    <td className="pg-td px-3 py-3"><div className="pg-skel h-3 w-16" /></td>
    <td className="pg-td px-3 py-3"><div className="pg-skel h-3 w-24" /></td>
    <td className="pg-td px-3 py-3"><div className="pg-skel h-3.5 w-14" /></td>
    <td className="pg-td px-3 py-3"><div className="pg-skel h-5 w-20" /></td>
    <td className="pg-td px-3 py-3"><div className="flex gap-1.5"><span className="pg-skel h-9 w-20" /><span className="pg-skel h-9 w-9" /><span className="pg-skel h-9 w-9" /></div></td>
  </tr>
));

const SkeletonCard = memo(() => (
  <div className="pg-card space-y-3 p-3" aria-hidden="true">
    <div className="flex items-center gap-3">
      <span className="pg-skel h-11 w-11 flex-none" />
      <div className="flex-1 space-y-2"><div className="pg-skel h-3.5 w-1/3" /><div className="pg-skel h-3 w-3/4" /></div>
    </div>
    <div className="grid grid-cols-2 gap-2"><div className="pg-skel h-12" /><div className="pg-skel h-12" /></div>
    <div className="pg-skel h-11" />
  </div>
));

const TabBtn = memo(({ k, active, label, count, onSelect }) => {
  const click = useCallback(() => onSelect(k), [onSelect, k]);
  return (
    <button type="button" role="tab" aria-selected={active} onClick={click} className="pg-btn h-11 flex-shrink-0 px-3 text-xs uppercase md:h-10">
      {label}
      <span className="tabular-nums opacity-80">{count}</span>
    </button>
  );
});

const FilterChip = memo(({ chip }) => (
  <button type="button" onClick={chip.onClear} aria-label={`${chip.label} ×`} className="pg-btn h-9 max-w-full px-2.5 text-xs">
    <span dir="auto" className="truncate">{chip.label}</span>
    <FiX size={12} className="flex-shrink-0" aria-hidden="true" />
  </button>
));

const ActiveChips = memo(({ chips, label, clearLabel, onClearAll }) => (
  <div role="group" aria-label={label} className="pg-line flex flex-wrap items-center gap-2 border-b-2 px-3 py-2.5 sm:px-4">
    {chips.map((c) => <FilterChip key={c.key} chip={c} />)}
    <button type="button" onClick={onClearAll} className="pg-btn pg-btn-a h-9 px-2.5 text-xs uppercase">{clearLabel}</button>
  </div>
));

const RepairTimeline = memo(({ status, t }) => {
  if (TERMINAL_NEGATIVE.includes(status)) {
    return (
      <div className="pg-line flex items-center gap-2.5 border-2 p-3" style={getStyles(status).chip}>
        <FiX size={18} aria-hidden="true" />
        <div className="min-w-0">
          <p className="break-words text-xs font-extrabold uppercase">{t.status[status]}</p>
          <p className="mt-0.5 break-words text-[11px] font-bold opacity-80">{t.timelineStopped}</p>
        </div>
      </div>
    );
  }
  const idx = LIFECYCLE_STATUSES.indexOf(status);
  const last = LIFECYCLE_STATUSES.length - 1;
  return (
    <ol className="flex flex-col gap-y-3 sm:grid sm:grid-cols-7 sm:gap-y-0">
      {LIFECYCLE_STATUSES.map((s, i) => {
        const done = i <= idx;
        return (
          <li
            key={s}
            aria-current={i === idx ? 'step' : undefined}
            className="relative flex min-w-0 items-start gap-3 sm:flex-col sm:items-center sm:gap-1.5 sm:text-center"
          >
            {i < last && (
              <span
                aria-hidden="true"
                className="absolute start-[5px] top-[7px] z-0 h-[calc(100%+0.75rem)] w-[3px] sm:start-1/2 sm:top-[5px] sm:h-[3px] sm:w-full"
                style={i < idx ? LINE_ON : LINE_OFF}
              />
            )}
            <span aria-hidden="true" className="pg-line relative z-10 block h-3.5 w-3.5 flex-shrink-0 border-2" style={done ? STEP_ON : STEP_OFF} />
            <span className={`min-w-0 break-words text-[11px] font-extrabold uppercase leading-tight sm:w-full sm:px-0.5 sm:text-[9px] ${done ? '' : 'pg-muted'}`}>
              {t.status[s]}
            </span>
          </li>
        );
      })}
    </ol>
  );
});

const RepairRow = memo(({ repair, busy, L, X, fm, isAr, onDetails, onCopy, onPrice, onStatus }) => {
  const t = L.repairs;
  const meta = getMeta(repair.status);
  const MetaIcon = meta.icon;
  const hasNext = (NEXT_STATUSES[repair.status] || []).length > 0;
  const canPrice = PRICE_STATUSES.includes(repair.status);
  const needsPrice = repair.status === 'SUBMITTED';
  const delivery = getDeliveryMeta(repair.deliveryMethod, t.delivery);
  const DeliveryIcon = delivery.icon;
  const hasPayment = hasText(repair.paymentMethod);
  const payment = getPaymentMeta(repair.paymentMethod, t.payment);
  const PaymentIcon = payment.icon;
  const hasPrice = repair.price != null && repair.price !== '';
  const notSet = t.notSelected || (isAr ? 'غير محدد' : 'Not selected');
  const details = useCallback(() => onDetails(repair), [onDetails, repair]);
  const copy = useCallback(() => onCopy(repair.id), [onCopy, repair.id]);
  const price = useCallback(() => onPrice(repair), [onPrice, repair]);
  const status = useCallback(() => onStatus(repair), [onStatus, repair]);
  return (
    <tr className={`pg-tr ${needsPrice ? 'pg-pending' : ''}`} data-row>
      <td className="pg-td whitespace-nowrap px-3 py-3">
        <div className="flex items-center gap-2.5">
          <span className="pg-tile h-9 w-9" style={getStyles(repair.status).tile}><MetaIcon size={15} aria-hidden="true" /></span>
          <div className="min-w-0 leading-tight">
            <button type="button" dir="ltr" onClick={details} aria-label={`${X.viewDetails} #${shortId(repair.id)}`} className="pg-link text-start text-xs font-extrabold tabular-nums">#{shortId(repair.id)}</button>
            <p className="pg-muted mt-0.5 max-w-[190px] truncate text-[11px] font-semibold">{repair.description || t.noDescription}</p>
          </div>
        </div>
      </td>
      <td className="pg-td whitespace-nowrap px-3 py-3">
        <p className="max-w-[160px] truncate text-xs font-extrabold">{repair.shopName || '—'}</p>
        <p className="pg-muted mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold"><DeliveryIcon size={11} aria-hidden="true" /> {delivery.label}</p>
      </td>
      <td className="pg-td whitespace-nowrap px-3 py-3">
        {hasPayment ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-bold"><PaymentIcon size={12} aria-hidden="true" /> {payment.label}</span>
        ) : <NotSetBadge label={notSet} />}
      </td>
      <td className="pg-td whitespace-nowrap px-3 py-3">
        <p className="text-xs font-extrabold leading-tight">{fmt(fm.date, repair.createdAt)}</p>
        <p className="pg-muted mt-0.5 text-[11px] font-semibold">{fmt(fm.time, repair.createdAt)}</p>
      </td>
      <td className="pg-td whitespace-nowrap px-3 py-3">
        {hasPrice
          ? <span className="text-xs font-extrabold tabular-nums">{formatPrice(repair.price, L.table.price, fm.number)}</span>
          : <span className="text-[11px] font-extrabold uppercase text-red-500">{t.notPriced}</span>}
      </td>
      <td className="pg-td whitespace-nowrap px-3 py-3">
        <div className="flex flex-col items-start gap-1">
          <StatusPill status={repair.status} labels={t.status} />
          {needsPrice && <span className="pg-chip pg-chip-warn pg-glow"><FiAlertCircle size={11} aria-hidden="true" /> {X.needsPrice}</span>}
        </div>
      </td>
      <td className="pg-td whitespace-nowrap px-3 py-3">
        <div className="flex items-center gap-1.5">
          {canPrice && <button type="button" disabled={busy} onClick={price} className="pg-btn pg-btn-a h-9 px-2.5 text-xs uppercase"><FiDollarSign size={12} aria-hidden="true" /> {t.priceBtn}</button>}
          {hasNext && <button type="button" disabled={busy} onClick={status} className="pg-btn h-9 px-2.5 text-xs uppercase"><FiEdit2 size={11} aria-hidden="true" /> {t.updateStatus}</button>}
          <button type="button" title={t.detailsAria} aria-label={t.detailsAria} onClick={details} className="pg-btn h-9 w-9"><FiInfo size={13} aria-hidden="true" /></button>
          <button type="button" title={t.copyAria} aria-label={t.copyAria} onClick={copy} className="pg-btn h-9 w-9"><FiCopy size={12} aria-hidden="true" /></button>
        </div>
      </td>
    </tr>
  );
});

const RepairCard = memo(({ repair, busy, L, X, fm, isAr, onDetails, onCopy, onPrice, onStatus }) => {
  const t = L.repairs;
  const meta = getMeta(repair.status);
  const MetaIcon = meta.icon;
  const hasNext = (NEXT_STATUSES[repair.status] || []).length > 0;
  const canPrice = PRICE_STATUSES.includes(repair.status);
  const needsPrice = repair.status === 'SUBMITTED';
  const delivery = getDeliveryMeta(repair.deliveryMethod, t.delivery);
  const DeliveryIcon = delivery.icon;
  const hasPayment = hasText(repair.paymentMethod);
  const payment = getPaymentMeta(repair.paymentMethod, t.payment);
  const hasPrice = repair.price != null && repair.price !== '';
  const notSet = t.notSelected || (isAr ? 'غير محدد' : 'Not selected');
  const details = useCallback(() => onDetails(repair), [onDetails, repair]);
  const copy = useCallback(() => onCopy(repair.id), [onCopy, repair.id]);
  const price = useCallback(() => onPrice(repair), [onPrice, repair]);
  const status = useCallback(() => onStatus(repair), [onStatus, repair]);
  return (
    <article data-row className={`pg-card pg-row-card space-y-3 p-3 ${needsPrice ? 'pg-card-pending' : ''}`}>
      <div className="flex items-start gap-3">
        <span className="pg-tile h-11 w-11" style={getStyles(repair.status).tile}><MetaIcon size={18} aria-hidden="true" /></span>
        <div className="min-w-0 flex-1">
          <p dir="ltr" className="text-start text-sm font-extrabold tabular-nums">#{shortId(repair.id)}</p>
          <p className="pg-muted mt-0.5 line-clamp-2 break-words text-xs font-semibold">{repair.description || t.noDescription}</p>
        </div>
        <StatusPill status={repair.status} labels={t.status} />
      </div>

      {needsPrice && <span className="pg-chip pg-chip-warn pg-glow"><FiAlertCircle size={11} aria-hidden="true" /> {X.needsPrice}</span>}

      <div className="grid grid-cols-2 gap-2">
        <div className="pg-gray pg-dot min-w-0 p-2.5">
          <p className="pg-muted mb-1 truncate text-[11px] font-bold uppercase">{t.columns.shop}</p>
          <p className="truncate text-xs font-extrabold">{repair.shopName || '—'}</p>
          <p className="pg-muted mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold"><DeliveryIcon size={11} aria-hidden="true" /> {delivery.label}</p>
        </div>
        <div className="pg-gray pg-dot min-w-0 p-2.5">
          <p className="pg-muted mb-1 truncate text-[11px] font-bold uppercase">{t.columns.price}</p>
          {hasPrice
            ? <p className="truncate text-sm font-extrabold tabular-nums">{formatPrice(repair.price, L.table.price, fm.number)}</p>
            : <p className="text-xs font-extrabold uppercase text-red-500">{t.notPriced}</p>}
          <p className="pg-muted mt-0.5 truncate text-[11px] font-semibold">{hasPayment ? payment.label : notSet}</p>
        </div>
      </div>

      <p className="pg-muted flex items-center gap-1.5 text-[11px] font-bold">
        <FiClock size={12} aria-hidden="true" /> {fmt(fm.date, repair.createdAt)} · {fmt(fm.time, repair.createdAt)}
      </p>

      <div className="flex flex-wrap gap-2">
        {canPrice && <button type="button" disabled={busy} onClick={price} className="pg-btn pg-btn-a h-11 min-w-[120px] flex-1 text-xs uppercase"><FiDollarSign size={14} aria-hidden="true" /> {t.priceBtn}</button>}
        {hasNext && <button type="button" disabled={busy} onClick={status} className="pg-btn h-11 min-w-[120px] flex-1 text-xs uppercase"><FiEdit2 size={13} aria-hidden="true" /> {t.updateStatus}</button>}
        <button type="button" onClick={details} aria-label={t.detailsAria} className="pg-btn h-11 min-w-[120px] flex-1 text-xs uppercase"><FiInfo size={14} aria-hidden="true" /> {t.details.title}</button>
        <button type="button" onClick={copy} aria-label={t.copyAria} title={t.copyAria} className="pg-btn h-11 w-11"><FiCopy size={14} aria-hidden="true" /></button>
      </div>
    </article>
  );
});

const InfoTile = memo(({ icon: Icon, label, children }) => (
  <div className="pg-gray pg-dot flex min-w-0 items-start gap-2.5 p-3">
    <Icon size={15} className="mt-0.5 flex-shrink-0 text-[var(--pg-accent)]" aria-hidden="true" />
    <div className="min-w-0">
      <p className="pg-muted mb-0.5 text-[11px] font-bold uppercase">{label}</p>
      <div className="break-words text-xs font-extrabold">{children}</div>
    </div>
  </div>
));

const ModalHeader = memo(({ icon: Icon, tone, title, children, onClose, closeLabel }) => (
  <div className="pg-gray pg-line flex flex-shrink-0 items-center justify-between gap-3 border-b-2 px-4 py-3.5 sm:px-5">
    <div className="flex min-w-0 items-center gap-2.5">
      <span className="pg-tile h-9 w-9" style={{ background: TONES[tone] }}><Icon size={16} aria-hidden="true" /></span>
      <div className="min-w-0">
        <h3 className="text-sm font-extrabold uppercase">{title}</h3>
        {children}
      </div>
    </div>
    {onClose && <button type="button" onClick={onClose} aria-label={closeLabel} className="pg-btn h-10 w-10 flex-shrink-0"><FiX size={15} aria-hidden="true" /></button>}
  </div>
));

const DetailsModal = memo(({ repair, busy, L, fm, isAr, tl, onClose, onCopy, onPrice, onStatus }) => {
  useEscape(onClose);
  const t = L.repairs;
  const d = t.details;
  const nf = fm.number;
  const notSet = t.notSelected || (isAr ? 'غير محدد' : 'Not selected');
  const meta = getMeta(repair.status);
  const MetaIcon = meta.icon;
  const canPrice = PRICE_STATUSES.includes(repair.status);
  const hasNext = (NEXT_STATUSES[repair.status] || []).length > 0;
  const delivery = getDeliveryMeta(repair.deliveryMethod, t.delivery);
  const hasPayment = hasText(repair.paymentMethod);
  const payment = getPaymentMeta(repair.paymentMethod, t.payment);
  const hasPrice = repair.price != null && repair.price !== '';
  const hasDate = hasValidDate(repair.createdAt);
  const hasAddress = hasText(repair.deliveryAddressDetails);
  const copy = useCallback(() => onCopy(repair.id), [onCopy, repair.id]);
  return (
    <Overlay onClose={onClose}>
      <div data-panel role="dialog" aria-modal="true" aria-label={d.title} style={SAFE_AREA_STYLE} className="pg-card relative flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden">
        <ModalHeader icon={FiTool} tone="sky" title={d.title} onClose={onClose} closeLabel={tl.close}>
          <p dir="ltr" className="pg-muted mt-1 flex items-center gap-1.5 text-[11px] font-bold tabular-nums">
            #{shortId(repair.id)}
            <button type="button" aria-label={t.copyAria} onClick={copy} className="pg-prev p-1.5"><FiCopy size={12} aria-hidden="true" /></button>
          </p>
        </ModalHeader>

        <div data-lenis-prevent className="pg-scroll min-h-0 flex-1 space-y-3.5 overflow-y-auto overflow-x-hidden px-4 py-4 sm:px-5">
          <div className="pg-gray pg-dot p-3">
            <div className="flex items-center gap-3">
              <span className="pg-tile h-11 w-11" style={getStyles(repair.status).tile}><MetaIcon size={19} aria-hidden="true" /></span>
              <div className="min-w-0">
                <p className="break-words text-sm font-extrabold uppercase">{t.status[repair.status] || repair.status}</p>
                <p className="pg-muted mt-0.5 break-words text-[11px] font-semibold">
                  {hasDate ? `${timeAgo(repair.createdAt, L.table.ago, nf)} · ${fmt(fm.full, repair.createdAt)}` : '—'}
                </p>
              </div>
            </div>
            <div className="mt-3.5"><RepairTimeline status={repair.status} t={t} /></div>
          </div>

          <InfoTile icon={FiTool} label={d.fault}><span className="font-bold leading-relaxed">{repair.description || d.noFault}</span></InfoTile>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <InfoTile icon={RiStore2Line} label={d.shop}>{repair.shopName || '—'}</InfoTile>
            <InfoTile icon={delivery.icon} label={d.pickup}>{delivery.label}</InfoTile>
          </div>

          <InfoTile icon={FiMapPin} label={d.address}>
            {hasAddress ? <span className="font-bold leading-relaxed">{repair.deliveryAddressDetails}</span> : <NotSetBadge label={notSet} />}
          </InfoTile>

          <div className="grid grid-cols-2 gap-3">
            <div className="pg-gray pg-dot min-w-0 p-3">
              <p className="pg-muted mb-1 text-[11px] font-bold uppercase">{d.payment}</p>
              {hasPayment ? <p className="break-words text-xs font-extrabold">{payment.label}</p> : <NotSetBadge label={notSet} />}
            </div>
            <div className="pg-gray pg-dot min-w-0 p-3">
              <p className="pg-muted mb-1 text-[11px] font-bold uppercase">{d.amount}</p>
              <p className="break-words text-base font-extrabold tabular-nums">{hasPrice ? formatPrice(repair.price, L.table.price, nf) : '—'}</p>
            </div>
          </div>
        </div>

        <div className="pg-line flex flex-shrink-0 flex-wrap gap-2.5 border-t-2 px-4 py-3.5 sm:px-5">
          {canPrice && <button type="button" disabled={busy} onClick={onPrice} className="pg-btn pg-btn-a h-11 min-w-[110px] flex-1 text-xs uppercase"><FiDollarSign size={13} aria-hidden="true" /> {d.setPrice}</button>}
          {hasNext && <button type="button" disabled={busy} onClick={onStatus} className="pg-btn h-11 min-w-[110px] flex-1 text-xs uppercase">{t.updateStatus}</button>}
          {!canPrice && !hasNext && <p className="pg-muted min-w-[110px] flex-1 py-2 text-center text-xs font-bold">{d.noActions}</p>}
          <button type="button" onClick={onClose} className="pg-btn h-11 px-4 text-xs uppercase">{tl.close}</button>
        </div>
      </div>
    </Overlay>
  );
});

const StatusOption = memo(({ s, label, busy, onSelect }) => {
  const click = useCallback(() => onSelect(s), [onSelect, s]);
  return (
    <button type="button" disabled={busy} onClick={click} className="pg-btn h-12 w-full !justify-between px-4 text-xs uppercase">
      <span className="flex min-w-0 items-center gap-2.5">
        <span className="pg-line block h-3 w-3 flex-shrink-0 border-2" style={getStyles(s).swatch} aria-hidden="true" />
        <span className="min-w-0 break-words">{label}</span>
      </span>
      <FiChevronRight size={14} className="flex-shrink-0 rtl:rotate-180" aria-hidden="true" />
    </button>
  );
});

const StatusModal = memo(({ repair, busy, L, onClose, onSelect }) => {
  useEscape(onClose);
  const t = L.repairs;
  const m = t.statusModal;
  const options = NEXT_STATUSES[repair.status] || [];
  return (
    <Overlay onClose={onClose}>
      <div data-panel role="dialog" aria-modal="true" aria-label={m.title} style={SAFE_AREA_STYLE} className="pg-card relative w-full max-w-sm overflow-hidden">
        <div className="pg-gray pg-line border-b-2 px-5 py-4">
          <h3 className="text-sm font-extrabold uppercase">{m.title}</h3>
          <p className="pg-muted mt-1.5 text-[11px] font-bold"><span dir="ltr" className="tabular-nums">#{shortId(repair.id)}</span> · {t.status[repair.status]}</p>
        </div>
        <div className="space-y-2.5 p-5">
          <p className="pg-muted text-[11px] font-bold uppercase">{m.choose}</p>
          {options.length
            ? options.map((s) => <StatusOption key={s} s={s} label={t.status[s]} busy={busy} onSelect={onSelect} />)
            : <p className="pg-muted py-6 text-center text-xs font-bold">{m.none}</p>}
        </div>
        <div className="px-5 pb-5">
          <button type="button" onClick={onClose} className="pg-btn h-11 w-full text-xs uppercase">{m.cancel}</button>
        </div>
      </div>
    </Overlay>
  );
});

const PriceModal = memo(({ repair, busy, L, fm, onClose, onSubmit }) => {
  useEscape(onClose);
  const m = L.repairs.priceModal;
  const nf = fm.number;
  const [value, setValue] = useState(repair.price ? String(repair.price) : '');
  const [error, setError] = useState('');

  const submit = useCallback((e) => {
    e.preventDefault();
    if (busy) return;
    if (value.includes('-')) { setError(m.negative); return; }
    const price = parsePrice(value);
    if (price === null) { setError(tpl(m.invalid, { n: nf.format(PRICE_MAX) })); return; }
    onSubmit(price);
  }, [busy, value, m.negative, m.invalid, nf, onSubmit]);

  const change = useCallback((e) => {
    setValue(e.target.value.replace(/[^\d.-]/g, '').slice(0, 10));
    setError('');
  }, []);

  return (
    <Overlay onClose={onClose}>
      <form data-panel onSubmit={submit} noValidate role="dialog" aria-modal="true" aria-label={m.title} style={SAFE_AREA_STYLE} className="pg-card relative w-full max-w-sm overflow-hidden">
        <ModalHeader icon={FiDollarSign} tone="em" title={m.title}>
          <p dir="ltr" className="pg-muted mt-1 text-start text-[11px] font-bold tabular-nums">#{shortId(repair.id)}</p>
        </ModalHeader>
        <div className="space-y-3 p-5">
          <label htmlFor="repair-price" className="text-xs font-extrabold uppercase">{m.label}</label>
          <input
            id="repair-price"
            type="text"
            inputMode="decimal"
            dir="ltr"
            autoComplete="off"
            maxLength={10}
            value={value}
            aria-invalid={!!error}
            aria-describedby={error ? 'repair-price-error' : undefined}
            onChange={change}
            className={`pg-field h-14 w-full text-center text-2xl font-extrabold tabular-nums ${error ? '!border-red-500' : ''}`}
          />
          {error && <p id="repair-price-error" role="alert" className="text-xs font-bold text-red-500">{error}</p>}
        </div>
        <div className="flex gap-2.5 px-5 pb-5">
          <button type="button" onClick={onClose} className="pg-btn h-11 flex-1 text-xs uppercase">{m.cancel}</button>
          <button type="submit" disabled={busy} className="pg-btn pg-btn-a h-11 flex-1 text-xs uppercase">{m.submit}</button>
        </div>
      </form>
    </Overlay>
  );
});

const FilterOption = memo(({ value, label, active, onSelect }) => {
  const click = useCallback(() => onSelect(value), [onSelect, value]);
  return (
    <button type="button" role="radio" aria-checked={active} onClick={click} className="pg-btn h-11 max-w-full px-3 text-xs md:h-10">
      <span className="truncate">{label}</span>
      {active && <FiCheck size={13} className="flex-shrink-0" aria-hidden="true" />}
    </button>
  );
});

const FilterPanel = memo(({ title, note, groups, onReset, onClose, labels }) => {
  useEscape(onClose);
  useBodyLock();
  const panelRef = useRef(null);
  useFocusTrap(panelRef);
  useLayoutEffect(() => {
    if (prefersReduced() || !panelRef.current) return undefined;
    const rtl = window.getComputedStyle(panelRef.current).direction === 'rtl';
    const tween = gsap.fromTo(
      panelRef.current,
      { autoAlpha: 0, x: rtl ? -48 : 48 },
      { autoAlpha: 1, x: 0, duration: 0.26, ease: 'power3.out', clearProps: 'transform,opacity,visibility' },
    );
    return () => { tween.kill(); };
  }, []);
  return (
    <div className="fixed inset-0 z-[1000] flex justify-end">
      <div className="pg-fade absolute inset-0 bg-black/60" onClick={onClose} aria-hidden="true" />
      <aside ref={panelRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className="pg-card relative flex h-full w-full max-w-sm flex-col border-y-0 border-e-0 outline-none !shadow-none">
        <div className="pg-gray pg-line flex items-center justify-between gap-3 border-b-2 px-5 py-4">
          <h3 className="text-sm font-extrabold uppercase">{title}</h3>
          <button type="button" onClick={onClose} aria-label={labels.close} className="pg-btn h-10 w-10"><FiX size={15} aria-hidden="true" /></button>
        </div>
        <div data-lenis-prevent className="pg-scroll flex-1 space-y-5 overflow-y-auto p-5 pb-24">
          {note && <p className="pg-muted text-xs font-semibold leading-relaxed">{note}</p>}
          {groups.map((g) => (
            <fieldset key={g.id} className="min-w-0 space-y-2">
              <legend className="mb-2 text-xs font-extrabold uppercase">{g.title}</legend>
              <div role="radiogroup" aria-label={g.title} className="flex flex-wrap gap-2">
                {g.options.map((o) => (
                  <FilterOption key={o.value} value={o.value} label={o.label} active={g.value === o.value} onSelect={g.onChange} />
                ))}
              </div>
            </fieldset>
          ))}
        </div>
        <div className="pg-line grid grid-cols-2 gap-2.5 border-t-2 p-4" style={SAFE_AREA_STYLE}>
          <button type="button" onClick={onReset} className="pg-btn h-11 text-xs uppercase">{labels.reset}</button>
          <button type="button" onClick={onClose} className="pg-btn pg-btn-a h-11 text-xs uppercase">{labels.apply}</button>
        </div>
      </aside>
    </div>
  );
});

const RepairRequests = () => {
  const darkMode = useDarkMode();
  const { language, isAr, dir, font, L, fm } = useShopLocale();
  const t = L.repairs;
  const nf = fm.number;
  const lang = isAr ? 'ar' : 'en';
  const tl = useMemo(() => mergeLabels(L.table, TABLE_FALLBACK[language] || (isAr ? TABLE_FALLBACK.ar : TABLE_FALLBACK.en)), [L.table, language, isAr]);
  const X = useMemo(() => ({ ...EXTRA.en, ...(EXTRA[language] || (isAr ? EXTRA.ar : {})) }), [language, isAr]);
  const isDesktop = useMediaQuery(DESKTOP_QUERY);

  useSmoothScroll();

  const [repairs, setRepairs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(readRows);
  const [statusFilter, setStatusFilter] = useState('all');
  const [deliveryFilter, setDeliveryFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [dateRange, setDateRange] = useState('all');
  const [priceFilter, setPriceFilter] = useState('all');
  const [shopFilter, setShopFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [showFilterPanel, setShowFilterPanel] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [statusModalId, setStatusModalId] = useState(null);
  const [priceModalId, setPriceModalId] = useState(null);
  const [busyIds, setBusyIds] = useState(() => new Set());

  const pageRef = useRef(null);
  const listRef = useRef(null);
  const searchRef = useRef(null);
  const repairsRef = useRef(repairs);
  const inflight = useRef(new Set());
  const abortRef = useRef(null);
  const fetchingRef = useRef(false);
  const mountedRef = useRef(true);
  const LRef = useRef(L);
  const fmRef = useRef(fm);
  useEffect(() => { repairsRef.current = repairs; }, [repairs]);
  useEffect(() => { LRef.current = L; fmRef.current = fm; }, [L, fm]);
  useEffect(() => { document.title = t.docTitle; }, [t.docTitle]);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const debouncedSearch = useDebouncedValue(search, SEARCH_DEBOUNCE_MS);
  const deferredSearch = useDeferredValue(debouncedSearch);
  const term = useMemo(() => deferredSearch.trim().toLowerCase(), [deferredSearch]);

  const fetchRepairs = useCallback(async ({ silent = false } = {}) => {
    if (silent && fetchingRef.current) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    fetchingRef.current = true;
    if (!silent) setLoading(true);
    try {
      const next = await requestRepairs(FETCH_SIZE, controller.signal);
      if (!controller.signal.aborted && mountedRef.current) {
        setRepairs((prev) => mergeRepairs(prev, next, inflight.current));
        setLastUpdated(new Date());
        setLoadError(false);
        setReady(true);
      }
    } catch (err) {
      if (!controller.signal.aborted && mountedRef.current) {
        setLoadError(true);
        if (!silent) toast({ icon: 'error', title: LRef.current.repairs.toasts.loadFail, text: errText(err) });
      }
    } finally {
      if (abortRef.current === controller) {
        fetchingRef.current = false;
        if (mountedRef.current) setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let fullDone = false;
    const live = () => !signal.aborted && mountedRef.current;

    requestRepairs(FAST_SIZE, signal).then((list) => {
      if (fullDone || !live() || list.length === 0) return;
      setRepairs((prev) => (prev.length ? prev : list));
      setLastUpdated(new Date());
      setLoading(false);
    }).catch(noop);

    requestRepairs(FETCH_SIZE, signal).then((list) => {
      fullDone = true;
      if (!live()) return;
      setRepairs((prev) => mergeRepairs(prev, list, inflight.current));
      setLastUpdated(new Date());
      setLoadError(false);
      setReady(true);
      setLoading(false);
    }).catch((err) => {
      if (!live()) return;
      setLoading(false);
      setLoadError(true);
      toast({ icon: 'error', title: LRef.current.repairs.toasts.loadFail, text: errText(err) });
    });

    const iv = setInterval(() => { if (!document.hidden) fetchRepairs({ silent: true }); }, POLL_MS);
    const onVisible = () => { if (!document.hidden) fetchRepairs({ silent: true }); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(iv);
      document.removeEventListener('visibilitychange', onVisible);
      controller.abort();
      abortRef.current?.abort();
    };
  }, [fetchRepairs]);

  const setBusy = useCallback(() => {
    if (mountedRef.current) setBusyIds(new Set(inflight.current));
  }, []);

  const updateRepairStatus = useCallback(async (repairId, newStatus) => {
    const x = LRef.current.repairs;
    const current = repairsRef.current.find((r) => r.id === repairId);
    if (!current || !isSafeId(repairId) || !(NEXT_STATUSES[current.status] || []).includes(newStatus)) {
      toast({ icon: 'error', title: x.toasts.notAllowed, text: x.toasts.badTransition });
      return;
    }
    if (inflight.current.has(repairId)) return;

    if (newStatus === 'CANCELLED' || newStatus === 'QUOTE_REJECTED') {
      const cancel = newStatus === 'CANCELLED';
      let isConfirmed = false;
      try {
        ({ isConfirmed } = await confirmDialog({
          title: cancel ? x.confirm.cancelTitle : x.confirm.rejectTitle,
          text: cancel ? x.confirm.cancelText : x.confirm.rejectText,
          icon: 'warning',
          confirmButtonText: x.confirm.yes,
          cancelButtonText: LRef.current.table.cancel,
          confirmButtonColor: '#ef4444',
        }));
      } catch {
        toast({ icon: 'error', title: x.toasts.confirmFail, text: x.toasts.confirmFailText });
        return;
      }
      if (!isConfirmed || inflight.current.has(repairId)) return;
    }

    const oldStatus = repairsRef.current.find((r) => r.id === repairId)?.status ?? current.status;
    inflight.current.add(repairId);
    setBusy();
    setRepairs((prev) => prev.map((r) => (r.id === repairId ? { ...r, status: newStatus } : r)));
    try {
      await api.put(`/api/shops/repair-request/${encodeURIComponent(repairId)}/status`, { status: newStatus });
      const y = LRef.current.repairs;
      const msg = newStatus === 'QUOTE_REJECTED'
        ? { title: y.toasts.rejected, text: y.toasts.rejectedText }
        : newStatus === 'CANCELLED'
          ? { title: y.toasts.cancelled, text: y.toasts.cancelledText }
          : { title: y.toasts.statusUpdated, text: tpl(y.toasts.statusUpdatedText, { s: y.status[newStatus] }) };
      toast({ icon: 'success', ...msg });
      inflight.current.delete(repairId);
      setBusy();
      fetchRepairs({ silent: true });
    } catch (err) {
      setRepairs((prev) => prev.map((r) => (r.id === repairId ? { ...r, status: oldStatus } : r)));
      toast({ icon: 'error', title: LRef.current.repairs.toasts.statusFail, text: errText(err) });
    } finally {
      if (inflight.current.delete(repairId)) setBusy();
    }
  }, [fetchRepairs, setBusy]);

  const submitPrice = useCallback(async (repairId, price) => {
    const x = LRef.current.repairs;
    const current = repairsRef.current.find((r) => r.id === repairId);
    if (!current || !isSafeId(repairId) || !PRICE_STATUSES.includes(current.status)) {
      toast({ icon: 'error', title: x.toasts.notAllowed, text: x.toasts.badPriceStage });
      return;
    }
    if (!Number.isFinite(price) || price <= 0 || price > PRICE_MAX) {
      toast({ icon: 'error', title: x.toasts.invalidPrice, text: x.toasts.invalidPriceText });
      return;
    }
    if (inflight.current.has(repairId)) return;

    const oldPrice = current.price;
    inflight.current.add(repairId);
    setBusy();
    setRepairs((prev) => prev.map((r) => (r.id === repairId ? { ...r, price } : r)));
    setPriceModalId(null);
    try {
      await api.put(`/api/shops/repair-request/${encodeURIComponent(repairId)}/price`, { price });
      const LL = LRef.current;
      toast({
        icon: 'success',
        title: LL.repairs.toasts.priceSet,
        text: tpl(LL.repairs.toasts.priceSetText, { p: formatPrice(price, LL.table.price, fmRef.current.number) }),
      });
      inflight.current.delete(repairId);
      setBusy();
      fetchRepairs({ silent: true });
    } catch (err) {
      setRepairs((prev) => prev.map((r) => (r.id === repairId ? { ...r, price: oldPrice } : r)));
      toast({ icon: 'error', title: LRef.current.repairs.toasts.priceFail, text: errText(err) });
    } finally {
      if (inflight.current.delete(repairId)) setBusy();
    }
  }, [fetchRepairs, setBusy]);

  const index = useMemo(() => repairs.map((r) => ({
    o: r,
    ts: toTs(r.createdAt),
    price: num(r.price),
    priced: r.price != null && r.price !== '' && Number.isFinite(num(r.price)),
    shop: shopKey(r.shopName),
    delivery: upper(r.deliveryMethod),
    payment: normPayment(r.paymentMethod),
    text: [r.id, r.description, r.shopName, r.deliveryAddressDetails, r.firstName, r.lastName, r.phoneNumber, t.status[r.status]]
      .filter(Boolean).join(' ').slice(0, INDEX_TEXT_MAX).toLowerCase(),
  })), [repairs, t.status]);

  const counts = useMemo(() => {
    const c = { all: repairs.length };
    for (const r of repairs) c[r.status] = (c[r.status] || 0) + 1;
    return c;
  }, [repairs]);

  const shopOptions = useMemo(() => {
    const names = new Set();
    for (const e of index) if (e.shop) names.add(e.shop);
    return [...names].sort((a, b) => a.localeCompare(b)).slice(0, SHOP_OPTIONS_MAX);
  }, [index]);

  const waitingCount = counts.SUBMITTED || 0;
  useEffect(() => {
    if (!ready) return;
    window.dispatchEvent(new CustomEvent(BADGE_EVENT, { detail: { repairs: waitingCount } }));
  }, [waitingCount, ready]);

  const filtered = useMemo(() => {
    const now = Date.now();
    const since = rangeStart(dateRange, now);
    const priceTest = PRICE_TESTS[priceFilter] || null;
    const list = [];
    for (const e of index) {
      if (
        (statusFilter === 'all' || e.o.status === statusFilter)
        && (deliveryFilter === 'all' || e.delivery === deliveryFilter)
        && (paymentFilter === 'all' || e.payment === paymentFilter)
        && (shopFilter === 'all' || e.shop === shopFilter)
        && (!since || e.ts >= since)
        && (!priceTest || priceTest(e))
        && (!term || e.text.includes(term))
      ) list.push(e);
    }
    list.sort(SORTERS[sortBy] || SORTERS.newest);
    return list.map((e) => e.o);
  }, [index, statusFilter, deliveryFilter, paymentFilter, shopFilter, dateRange, priceFilter, term, sortBy]);

  useEffect(() => { setCurrentPage(1); }, [statusFilter, deliveryFilter, paymentFilter, shopFilter, dateRange, priceFilter, term, sortBy, rowsPerPage]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / rowsPerPage));
  const page = Math.min(currentPage, totalPages);
  const paginated = useMemo(() => filtered.slice((page - 1) * rowsPerPage, page * rowsPerPage), [filtered, page, rowsPerPage]);
  const skeletonRows = useMemo(() => Array.from({ length: Math.min(rowsPerPage, 8) }, (_, i) => i), [rowsPerPage]);
  const listKey = `${page}|${statusFilter}|${term}|${sortBy}|${deliveryFilter}|${paymentFilter}|${shopFilter}|${dateRange}|${priceFilter}|${rowsPerPage}|${isDesktop}`;

  useLayoutEffect(() => {
    if (!pageRef.current || prefersReduced()) return undefined;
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
  }, [language]);

  useEffect(() => {
    if (loading || prefersReduced() || !listRef.current) return undefined;
    const nodes = Array.from(listRef.current.querySelectorAll('[data-row]')).slice(0, ANIMATED_ROWS_MAX);
    if (!nodes.length) return undefined;
    const tween = gsap.fromTo(
      nodes,
      { autoAlpha: 0, y: 8 },
      { autoAlpha: 1, y: 0, duration: 0.28, stagger: 0.02, ease: 'power2.out', clearProps: 'transform,opacity,visibility', overwrite: true },
    );
    return () => {
      tween.kill();
      gsap.set(nodes, { clearProps: 'transform,opacity,visibility' });
    };
  }, [listKey, loading]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target;
      const tag = el?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el?.isContentEditable) return;
      if (document.querySelector('[role="dialog"]')) return;
      e.preventDefault();
      searchRef.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const statCards = useMemo(() => [
    { label: t.stats.total.label, value: nf.format(counts.all), description: t.stats.total.desc, icon: FiPackage, tone: 'sky' },
    { label: t.stats.awaiting.label, value: nf.format((counts.SUBMITTED || 0) + (counts.QUOTE_SENT || 0)), description: t.stats.awaiting.desc, icon: FiClock, tone: 'am' },
    { label: t.stats.repairing.label, value: nf.format(counts.REPAIRING || 0), description: t.stats.repairing.desc, icon: FiTool, tone: 'te' },
    { label: t.stats.done.label, value: nf.format((counts.REPAIR_COMPLETED || 0) + (counts.DEVICE_DELIVERED || 0)), description: t.stats.done.desc, icon: FiCheckCircle, tone: 'em' },
  ], [counts, t, nf]);

  const selectedRepair = useMemo(() => (selectedId == null ? null : repairs.find((r) => r.id === selectedId) || null), [repairs, selectedId]);
  const statusRepair = useMemo(() => (statusModalId == null ? null : repairs.find((r) => r.id === statusModalId) || null), [repairs, statusModalId]);
  const priceRepair = useMemo(() => (priceModalId == null ? null : repairs.find((r) => r.id === priceModalId) || null), [repairs, priceModalId]);

  const handleDetails = useCallback((r) => setSelectedId(r.id), []);
  const handleStatus = useCallback((r) => setStatusModalId(r.id), []);
  const handlePrice = useCallback((r) => setPriceModalId(r.id), []);
  const handleCopy = useCallback(async (id) => {
    const x = LRef.current.repairs.toasts;
    try {
      await navigator.clipboard.writeText(String(id));
      toast({ icon: 'success', title: x.copied, text: x.copiedText, timer: 2000 });
    } catch {
      toast({ icon: 'error', title: x.copyFail, text: x.copyFailText });
    }
  }, []);

  const resetFilters = useCallback(() => {
    setDeliveryFilter('all');
    setPaymentFilter('all');
    setDateRange('all');
    setPriceFilter('all');
    setShopFilter('all');
    setSortBy('newest');
  }, []);
  const resetAll = useCallback(() => {
    setSearch('');
    setStatusFilter('all');
    resetFilters();
  }, [resetFilters]);

  const closeDetails = useCallback(() => setSelectedId(null), []);
  const closeStatus = useCallback(() => setStatusModalId(null), []);
  const closePrice = useCallback(() => setPriceModalId(null), []);
  const closeFilter = useCallback(() => setShowFilterPanel(false), []);
  const openFilter = useCallback(() => setShowFilterPanel(true), []);
  const openGuide = useCallback(() => setGuideOpen(true), []);
  const closeGuide = useCallback(() => setGuideOpen(false), []);
  const refresh = useCallback(() => { if (!loading) fetchRepairs(); }, [loading, fetchRepairs]);
  const handleSearch = useCallback((e) => setSearch(sanitizeSearch(e.target.value)), []);
  const clearSearch = useCallback(() => { setSearch(''); searchRef.current?.focus(); }, []);
  const showWaiting = useCallback(() => setStatusFilter('SUBMITTED'), []);
  const changeRows = useCallback((v) => {
    const n = Number(v);
    if (!ROW_OPTIONS.includes(n)) return;
    setRowsPerPage(n);
    writeRows(n);
  }, []);

  const guideTry = useCallback((act) => {
    setGuideOpen(false);
    if (act === 'waiting') setStatusFilter('SUBMITTED');
    else if (act === 'filter') setShowFilterPanel(true);
    else if (act === 'search') requestAnimationFrame(() => searchRef.current?.focus());
  }, []);

  const priceFromDetails = useCallback(() => { setPriceModalId(selectedId); closeDetails(); }, [selectedId, closeDetails]);
  const statusFromDetails = useCallback(() => { setStatusModalId(selectedId); closeDetails(); }, [selectedId, closeDetails]);
  const selectNextStatus = useCallback((s) => { updateRepairStatus(statusModalId, s); closeStatus(); }, [updateRepairStatus, statusModalId, closeStatus]);
  const submitPriceFromModal = useCallback((price) => submitPrice(priceModalId, price), [submitPrice, priceModalId]);
  const toggleDateSort = useCallback(() => setSortBy((s) => (s === 'newest' ? 'oldest' : 'newest')), []);
  const togglePriceSort = useCallback(() => setSortBy((s) => (s === 'highest' ? 'lowest' : 'highest')), []);

  const sortOptions = useMemo(() => SORT_KEYS.map((k) => ({ value: k, label: k === 'shop' ? X.sortShop : t.sort[k] })), [t.sort, X.sortShop]);
  const rowOptions = useMemo(() => ROW_OPTIONS.map((n) => ({ value: n, label: tpl(tl.rows, { n: nf.format(n) }) })), [tl.rows, nf]);

  const filterGroups = useMemo(() => {
    const rangeLabel = (k) => (k === 'quarter' ? X.quarter : k === 'year' ? X.year : t.ranges[k]);
    const priceLabel = (k) => {
      switch (k) {
        case 'all': return X.anyPrice;
        case 'priced': return X.priced;
        case 'unpriced': return X.unpriced;
        case 'lt100': return `${X.under} ${nf.format(100)}`;
        case 'r100_500': return `${nf.format(100)}–${nf.format(500)}`;
        case 'r500_1000': return `${nf.format(500)}–${nf.format(1000)}`;
        default: return `${X.over} ${nf.format(1000)}`;
      }
    };
    return [
      { id: 'sort', title: t.groups.sort, options: sortOptions, value: sortBy, onChange: setSortBy, def: 'newest', skipChip: true },
      { id: 'delivery', title: t.groups.delivery, options: [{ value: 'all', label: t.deliveryAll }, ...DELIVERY_KEYS.map((k) => ({ value: k, label: t.delivery[k] }))], value: deliveryFilter, onChange: setDeliveryFilter, def: 'all' },
      { id: 'payment', title: t.groups.payment, options: [{ value: 'all', label: t.paymentAll }, ...PAYMENT_KEYS.map((k) => ({ value: k, label: t.payment[k] }))], value: paymentFilter, onChange: setPaymentFilter, def: 'all' },
      { id: 'range', title: t.groups.range, options: RANGE_KEYS.map((k) => ({ value: k, label: rangeLabel(k) })), value: dateRange, onChange: setDateRange, def: 'all' },
      { id: 'price', title: X.groupPrice, options: PRICE_KEYS.map((k) => ({ value: k, label: priceLabel(k) })), value: priceFilter, onChange: setPriceFilter, def: 'all' },
      { id: 'shop', title: X.groupShop, options: [{ value: 'all', label: X.shopAll }, ...shopOptions.map((s) => ({ value: s, label: s }))], value: shopFilter, onChange: setShopFilter, def: 'all' },
    ];
  }, [t, X, nf, sortOptions, sortBy, deliveryFilter, paymentFilter, dateRange, priceFilter, shopFilter, shopOptions]);

  const activeChips = useMemo(() => {
    const out = [];
    for (const g of filterGroups) {
      if (g.skipChip || g.value === g.def) continue;
      const opt = g.options.find((o) => o.value === g.value);
      out.push({ key: g.id, label: `${g.title}: ${opt ? opt.label : g.value}`, onClear: () => g.onChange(g.def) });
    }
    return out;
  }, [filterGroups]);

  const activeFilterCount = activeChips.length + (sortBy !== 'newest' ? 1 : 0);
  const filtersActive = term !== '' || statusFilter !== 'all' || activeChips.length > 0;
  const from = filtered.length ? (page - 1) * rowsPerPage + 1 : 0;
  const to = Math.min(page * rowsPerPage, filtered.length);
  const noData = repairs.length === 0;
  const showSkeleton = loading && noData;
  const showError = loadError && noData && !loading;
  const showEmpty = !showSkeleton && !showError && paginated.length === 0;
  const hasFilteredEmpty = filtersActive && !noData;
  const emptyTitle = hasFilteredEmpty ? X.noResults : t.empty.title;
  const emptySub = hasFilteredEmpty ? X.noResultsHint : t.empty.sub;
  const emptyAction = hasFilteredEmpty ? X.clearFilters : '';
  const spin = 'animate-spin motion-reduce:animate-none';
  const bold = 'tabular-nums';
  const rowProps = { L, X, fm, isAr, onDetails: handleDetails, onCopy: handleCopy, onPrice: handlePrice, onStatus: handleStatus };

  const renderEmpty = () => <EmptyState title={emptyTitle} subtitle={emptySub} actionLabel={emptyAction} onAction={resetAll} />;
  const renderError = () => (
    <EmptyState icon={FiAlertTriangle} title={X.loadError} subtitle={X.loadErrorHint} actionLabel={X.retry} onAction={refresh} />
  );

  return (
    <div
      ref={pageRef}
      dir={dir}
      lang={language}
      style={font}
      className="pg mt-16 min-h-screen overflow-x-hidden py-5 text-start sm:py-6 lg:ps-52"
    >
      {STYLE_EL}
      <Toaster darkMode={darkMode} />

      <div key={language} className="mx-auto max-w-7xl space-y-4 px-3 sm:space-y-6 sm:px-6">
        <div data-intro className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <header className="min-w-0 px-0.5">
            <h1 className="text-2xl font-extrabold leading-[1.15] tracking-tight sm:text-4xl">{t.title[0]}{t.title[1]}</h1>
            <p className="pg-muted mt-2 text-sm font-medium">{t.subtitle}</p>
            {lastUpdated && (
              <p className="pg-muted mt-1 text-[11px] font-bold" role="status" aria-live="polite">
                {tpl(L.table.lastUpdated, { time: fmt(fm.time, lastUpdated), t: fmt(fm.time, lastUpdated) })}
              </p>
            )}
          </header>
          <div className="grid grid-cols-[auto_1fr] items-center gap-2 md:flex md:gap-2.5">
            <button type="button" onClick={openGuide} aria-label={X.help} title={X.help} className="pg-btn h-11 px-3 text-xs uppercase md:h-10">
              <FiHelpCircle size={15} aria-hidden="true" />
              <span className="hidden md:inline">{X.help}</span>
            </button>
            <button type="button" onClick={refresh} disabled={loading} aria-label={L.table.refresh} title={L.table.refresh} className="pg-btn pg-btn-a h-11 px-4 text-xs uppercase md:h-10">
              <FiRefreshCw size={14} className={loading ? spin : ''} aria-hidden="true" /> {L.table.refresh}
            </button>
          </div>
        </div>

        <AnnouncementStrip X={X} onOpen={openGuide} />

        <div data-intro className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4" aria-busy={!ready}>
          {ready
            ? statCards.map((s) => <StatCard key={s.label} {...s} />)
            : STAT_SKELETONS.map((i) => <StatCard key={i} label="" value="" description="" icon={FiPackage} tone="sky" skeleton />)}
        </div>

        {ready && waitingCount > 0 && statusFilter !== 'SUBMITTED' && (
          <div role="status" className="pg-card pg-in flex flex-wrap items-center gap-3 px-3 py-3 sm:px-4" style={BANNER_STYLE}>
            <span className="pg-tile pg-glow h-10 w-10" style={AMBER_STYLE}><FiAlertTriangle size={16} aria-hidden="true" /></span>
            <p className="min-w-0 flex-1 basis-40 text-xs font-extrabold sm:text-sm">
              {waitingCount === 1 ? X.attentionOne : tpl(X.attention, { n: nf.format(waitingCount) })}
            </p>
            <button type="button" onClick={showWaiting} className="pg-btn pg-btn-a h-11 px-3 text-xs uppercase md:h-10">{X.showThem}</button>
          </div>
        )}

        <section data-intro className="pg-card min-w-0 overflow-hidden">
          <div className="pg-line flex flex-wrap items-center gap-2.5 border-b-2 p-3 sm:p-4">
            <div className="pg-field flex h-11 min-w-0 basis-full items-center gap-2 px-3 md:h-10 md:min-w-[220px] md:flex-1 md:basis-auto">
              <FiSearch size={16} className="flex-shrink-0" aria-hidden="true" />
              <input
                ref={searchRef}
                type="search"
                value={search}
                maxLength={SEARCH_MAX}
                autoComplete="off"
                spellCheck={false}
                enterKeyHint="search"
                aria-label={t.searchAria}
                title={X.searchHint}
                placeholder={t.searchPlaceholder}
                onChange={handleSearch}
                className="min-w-0 flex-1 bg-transparent text-sm font-semibold outline-none [appearance:none] placeholder:font-medium placeholder:opacity-60 [&::-webkit-search-cancel-button]:hidden"
              />
              {search !== '' && (
                <button type="button" onClick={clearSearch} aria-label={X.clearSearch} title={X.clearSearch} className="pg-prev flex h-8 w-8 flex-shrink-0 items-center justify-center">
                  <FiX size={15} aria-hidden="true" />
                </button>
              )}
            </div>
            <SelectBox value={sortBy} options={sortOptions} onChange={setSortBy} ariaLabel={X.sortBy} className="min-w-0 flex-1 basis-[130px] md:min-w-[170px] md:flex-none md:basis-auto" />
            <SelectBox value={rowsPerPage} options={rowOptions} onChange={changeRows} ariaLabel={tpl(tl.rows, { n: '' }).trim()} className="min-w-0 flex-1 basis-[110px] md:min-w-[120px] md:flex-none md:basis-auto" />
            <button type="button" onClick={openFilter} className="pg-btn relative h-11 flex-shrink-0 px-3 text-xs uppercase md:h-10">
              <FiFilter size={14} aria-hidden="true" /> {L.table.filter}
              {activeFilterCount > 0 && (
                <span className="pg-line absolute -end-2 -top-2 grid h-5 w-5 place-items-center border-2 bg-[var(--pg-btn)] text-[11px] font-extrabold text-[var(--pg-on)]">{nf.format(activeFilterCount)}</span>
              )}
            </button>
          </div>

          <div role="tablist" aria-label={t.tabsAria} data-lenis-prevent className="pg-line pg-scroll flex gap-2 overflow-x-auto border-b-2 px-3 py-2.5 sm:px-4">
            {TABS.map((s) => (
              <TabBtn key={s} k={s} active={statusFilter === s} label={t.status[s]} count={ready ? nf.format(counts[s] || 0) : '…'} onSelect={setStatusFilter} />
            ))}
          </div>

          {activeChips.length > 0 && <ActiveChips chips={activeChips} label={X.activeFilters} clearLabel={X.clearAll} onClearAll={resetFilters} />}

          <div ref={listRef} aria-busy={loading}>
            {isDesktop ? (
              <div data-lenis-prevent className="pg-scroll overflow-x-auto">
                <table className="w-full min-w-[960px] border-separate border-spacing-0 text-start">
                  <thead>
                    <tr>
                      <th scope="col" className="pg-th">{t.columns.request}</th>
                      <th scope="col" className="pg-th">{t.columns.shop}</th>
                      <th scope="col" className="pg-th">{t.columns.payment}</th>
                      <SortTh label={t.columns.date} active={sortBy === 'newest' || sortBy === 'oldest'} dir={sortBy === 'oldest' ? 'asc' : 'desc'} onClick={toggleDateSort} />
                      <SortTh label={t.columns.price} active={sortBy === 'highest' || sortBy === 'lowest'} dir={sortBy === 'lowest' ? 'asc' : 'desc'} onClick={togglePriceSort} />
                      <th scope="col" className="pg-th">{t.columns.status}</th>
                      <th scope="col" className="pg-th">{t.columns.actions}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {showSkeleton ? (
                      skeletonRows.map((i) => <SkeletonRow key={i} />)
                    ) : showError ? (
                      <tr><td colSpan={7}>{renderError()}</td></tr>
                    ) : showEmpty ? (
                      <tr><td colSpan={7}>{renderEmpty()}</td></tr>
                    ) : (
                      paginated.map((r) => <RepairRow key={r.id} repair={r} busy={busyIds.has(r.id)} {...rowProps} />)
                    )}
                  </tbody>
                </table>
              </div>
            ) : showSkeleton ? (
              <div className="grid gap-3 p-3 sm:grid-cols-2">{skeletonRows.slice(0, 4).map((i) => <SkeletonCard key={i} />)}</div>
            ) : showError ? (
              renderError()
            ) : showEmpty ? (
              renderEmpty()
            ) : (
              <div className="grid gap-3 p-3 sm:grid-cols-2">
                {paginated.map((r) => <RepairCard key={r.id} repair={r} busy={busyIds.has(r.id)} {...rowProps} />)}
              </div>
            )}
          </div>

          {filtered.length > 0 && (
            <div className="pg-gray pg-line flex flex-col items-center justify-between gap-3 border-t-2 px-4 py-3 sm:flex-row">
              <p aria-live="polite" className="pg-muted text-center text-xs font-bold">
                {renderTpl(t.showing, {
                  range: <b className={bold}>{nf.format(from)}–{nf.format(to)}</b>,
                  total: <b className={bold}>{nf.format(filtered.length)}</b>,
                })}
              </p>
              {totalPages > 1 && <Pagination page={page} total={totalPages} onChange={setCurrentPage} labels={tl} formatNumber={nf.format} />}
            </div>
          )}
        </section>
      </div>

      {selectedRepair && (
        <DetailsModal
          repair={selectedRepair}
          busy={busyIds.has(selectedRepair.id)}
          L={L}
          fm={fm}
          isAr={isAr}
          tl={tl}
          onClose={closeDetails}
          onCopy={handleCopy}
          onPrice={priceFromDetails}
          onStatus={statusFromDetails}
        />
      )}

      {showFilterPanel && (
        <FilterPanel title={t.filterTitle} note={t.filterNote} groups={filterGroups} onReset={resetFilters} onClose={closeFilter} labels={tl} />
      )}

      {statusRepair && (
        <StatusModal repair={statusRepair} busy={busyIds.has(statusRepair.id)} L={L} onClose={closeStatus} onSelect={selectNextStatus} />
      )}

      {priceRepair && (
        <PriceModal
          key={priceRepair.id}
          repair={priceRepair}
          busy={busyIds.has(priceRepair.id)}
          L={L}
          fm={fm}
          onClose={closePrice}
          onSubmit={submitPriceFromModal}
        />
      )}

      {guideOpen && <GuideModal X={X} lang={lang} onClose={closeGuide} onTry={guideTry} />}
    </div>
  );
};

export default memo(RepairRequests);