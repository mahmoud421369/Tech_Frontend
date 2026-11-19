import React, {
  useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef, useId, memo,
} from 'react';
import {
  FiSearch, FiInfo, FiX, FiFilter, FiRefreshCw, FiChevronUp, FiChevronDown, FiChevronLeft,
  FiChevronRight, FiCheck, FiClock, FiTruck, FiCheckCircle, FiCopy, FiUser, FiPhone,
  FiPackage, FiDollarSign, FiCreditCard, FiAlertCircle, FiAlertTriangle, FiShoppingBag,
  FiXCircle, FiEdit2, FiBox, FiCompass, FiZap, FiHelpCircle, FiList, FiActivity, FiGitBranch,
} from 'react-icons/fi';
import gsap from 'gsap';
import Lenis from 'lenis';
import api from '../common/api/api';
import { EXTRAS_CSS, Toaster, toast } from '../components/user/UiExtras';
import {
  POLL_MS, SEARCH_MAX, tpl, renderTpl, toTs, fmt, num, formatPrice, timeAgo, sanitizeSearch,
  isSafeId, safePhone, shortId, errText, confirmDialog, useDarkMode, useEscape, useShopLocale,
} from '../components/shop/TableKit';
import { ensureShopAssets } from '../common/utils/shopFonts';

ensureShopAssets();

const BADGE_EVENT = 'shopBadgeCounts';
const API_BASE = '/api/shops/orders/control';
const FAST_SIZE = 30;
const FETCH_SIZE = 500;
const DAY_MS = 86_400_000;
const RANGE_DAYS = { week: 7, month: 30, quarter: 90, year: 365 };
const ROW_OPTIONS = Object.freeze([5, 10, 25, 50]);
const ROWS_STORAGE_KEY = 'shopOrdersRows';
const ANIMATED_ROWS_MAX = 14;
const SEARCH_DEBOUNCE_MS = 300;
const INDEX_TEXT_MAX = 1000;
const DESKTOP_QUERY = '(min-width: 768px)';
const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';
const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

const TABLE_FALLBACK = {
  en: {
    showing: 'Showing {range} of {total} {unit}',
    rows: '{n} rows',
    prev: 'Previous',
    next: 'Next',
    paginationAria: 'Pagination',
    close: 'Close',
    reset: 'Reset',
    apply: 'Apply',
  },
  ar: {
    showing: 'عرض {range} من {total} {unit}',
    rows: '{n} صفوف',
    prev: 'السابق',
    next: 'التالي',
    paginationAria: 'ترقيم الصفحات',
    close: 'إغلاق',
    reset: 'إعادة ضبط',
    apply: 'تطبيق',
  },
};

const EXTRA = {
  en: {
    groupAmount: 'Total',
    groupItems: 'Items',
    sortName: 'Customer A–Z',
    quarter: 'Last 90 days',
    year: 'Last year',
    anyAmount: 'Any total',
    under: 'Under',
    over: 'Over',
    itemsAll: 'Any',
    itemsSingle: 'Single item',
    itemsMulti: 'Multiple items',
    pendingBanner: '{n} orders are waiting for your reply',
    reviewNow: 'Review now',
    sortBy: 'Sort by',
    clearFilters: 'Clear filters',
    clearAll: 'Clear all',
    noResults: 'No orders match your filters',
    noResultsHint: 'Try a different search or clear the filters.',
    clearSearch: 'Clear search',
    loadingMore: 'Loading more…',
    activeFilters: 'Active filters',
    call: 'Call customer',
    searchHint: 'Press / to search',
    truncated: 'Showing the latest {n} orders only.',
    loadErrorTitle: 'Could not load orders',
    loadErrorHint: 'Check your connection and try again.',
    retry: 'Try again',
    newStatus: 'New status',
    needsReply: 'Needs reply',
    viewDetails: 'View order details',
    help: 'Page guide',
    bannerTitle: 'New: manage every order from one clear page',
    bannerText: 'Reply to new orders first, then take a quick tour of search, filters and status updates.',
    bannerBtn: 'Quick tour',
    guideTitle: 'Orders guide',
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
    groupAmount: 'الإجمالي',
    groupItems: 'المنتجات',
    sortName: 'العميل (أ–ي)',
    quarter: 'آخر 90 يومًا',
    year: 'آخر سنة',
    anyAmount: 'أي إجمالي',
    under: 'أقل من',
    over: 'أكثر من',
    itemsAll: 'الكل',
    itemsSingle: 'منتج واحد',
    itemsMulti: 'عدة منتجات',
    pendingBanner: '{n} طلبات بانتظار ردك',
    reviewNow: 'راجعها الآن',
    sortBy: 'ترتيب حسب',
    clearFilters: 'مسح الفلاتر',
    clearAll: 'مسح الكل',
    noResults: 'لا توجد طلبات مطابقة',
    noResultsHint: 'جرّب بحثًا مختلفًا أو امسح الفلاتر.',
    clearSearch: 'مسح البحث',
    loadingMore: 'جارٍ تحميل المزيد…',
    activeFilters: 'الفلاتر النشطة',
    call: 'اتصل بالعميل',
    searchHint: 'اضغط / للبحث',
    truncated: 'يتم عرض آخر {n} طلب فقط.',
    loadErrorTitle: 'تعذر تحميل الطلبات',
    loadErrorHint: 'تحقق من الاتصال وحاول مرة أخرى.',
    retry: 'إعادة المحاولة',
    newStatus: 'الحالة الجديدة',
    needsReply: 'يحتاج ردًا',
    viewDetails: 'عرض تفاصيل الطلب',
    help: 'دليل الصفحة',
    bannerTitle: 'جديد: أدر كل طلباتك من صفحة واحدة واضحة',
    bannerText: 'ابدأ بالرد على الطلبات الجديدة، ثم افتح جولة سريعة تشرح البحث والفلاتر وتحديث الحالة.',
    bannerBtn: 'جولة سريعة',
    guideTitle: 'دليل الطلبات',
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

const mergeLabels = (base, fallback) => {
  const out = { ...fallback };
  if (base) for (const k of Object.keys(base)) if (base[k] != null && base[k] !== '') out[k] = base[k];
  return out;
};

const GUIDE = [
  {
    key: 'intro', art: 'intro', icon: FiCompass, tone: 'em', act: null,
    en: {
      title: 'Welcome to your orders',
      what: 'Every customer order in one place: who ordered, what they bought, how much, how they pay and where the order stands.',
      how: 'You never need to hunt for an order. New ones that need a reply are always highlighted first.',
    },
    ar: {
      title: 'أهلًا بك في طلباتك',
      what: 'كل طلبات العملاء في مكان واحد: من طلب، وماذا اشترى، وكم المبلغ، وطريقة الدفع، وأين وصل الطلب.',
      how: 'لا تحتاج للبحث عن أي طلب. الطلبات الجديدة التي تحتاج ردًا تظهر دائمًا في المقدمة.',
    },
  },
  {
    key: 'stats', art: 'stats', icon: FiActivity, tone: 'te', act: 'pending',
    en: {
      title: 'Summary cards and reply alert',
      what: 'Total, pending, confirmed and delivered orders. When orders are waiting, a yellow alert shows how many.',
      how: 'See the size of your workload in a second. Tap Review now to jump straight to orders waiting for you.',
    },
    ar: {
      title: 'بطاقات الملخص وتنبيه الرد',
      what: 'إجمالي الطلبات والمعلقة والمؤكدة والمسلّمة. وعند وجود طلبات بانتظارك يظهر تنبيه أصفر بعددها.',
      how: 'تعرف حجم العمل في ثانية. اضغط راجعها الآن لتصل مباشرة إلى الطلبات التي تنتظرك.',
    },
  },
  {
    key: 'search', art: 'search', icon: FiSearch, tone: 'sky', act: 'search',
    en: {
      title: 'Search, sort and rows',
      what: 'Search by customer name, phone, product or order number. Sort by newest, highest total or name, and choose how many rows to show.',
      how: 'Find any order in seconds. Press the / key on a keyboard to jump to search. Your rows choice is remembered.',
    },
    ar: {
      title: 'البحث والترتيب والصفوف',
      what: 'ابحث باسم العميل أو الهاتف أو المنتج أو رقم الطلب. رتّب حسب الأحدث أو الأعلى مبلغًا أو الاسم، واختر عدد الصفوف.',
      how: 'تجد أي طلب في ثوانٍ. اضغط مفتاح / في لوحة المفاتيح للانتقال إلى البحث. ويُحفظ اختيارك لعدد الصفوف.',
    },
  },
  {
    key: 'filters', art: 'filters', icon: FiFilter, tone: 'am', act: 'filter',
    en: {
      title: 'Filters and status tabs',
      what: 'Tabs show orders by status with a live count. The Filter button adds payment, date, total and item filters, shown as chips you can remove.',
      how: 'Narrow a long list to exactly what you need, like cash orders this week or orders above 1000, then clear everything in one tap.',
    },
    ar: {
      title: 'الفلاتر وتبويبات الحالة',
      what: 'تعرض التبويبات الطلبات حسب الحالة مع عدد مباشر. وزر الفلتر يضيف الدفع والتاريخ والإجمالي والمنتجات كشارات يمكن إزالتها.',
      how: 'تضيّق القائمة الطويلة إلى ما تحتاجه فقط، مثل طلبات الدفع النقدي هذا الأسبوع، ثم تمسح كل شيء بضغطة.',
    },
  },
  {
    key: 'list', art: 'list', icon: FiList, tone: 'vi', act: null,
    en: {
      title: 'Orders table and cards',
      what: 'On a computer you see a table. On a phone each order is a card. Orders waiting for you have a yellow edge and a Needs reply tag.',
      how: 'Tap an order number or the info button to open the full details, including products, quantities and totals.',
    },
    ar: {
      title: 'جدول الطلبات والبطاقات',
      what: 'على الكمبيوتر ترى جدولًا، وعلى الهاتف يظهر كل طلب في بطاقة. الطلبات التي تنتظرك لها حافة صفراء ووسم يحتاج ردًا.',
      how: 'اضغط رقم الطلب أو زر المعلومات لفتح التفاصيل الكاملة بما فيها المنتجات والكميات والإجمالي.',
    },
  },
  {
    key: 'actions', art: 'actions', icon: FiZap, tone: 'ro', act: null,
    en: {
      title: 'Accept, reject and call',
      what: 'New orders have Accept and Reject. Every order has Details, Call customer and Copy order number buttons.',
      how: 'Answer a customer in one tap. You are asked to confirm before accepting or rejecting, so nothing happens by mistake.',
    },
    ar: {
      title: 'قبول ورفض واتصال',
      what: 'الطلبات الجديدة فيها زرا قبول ورفض. وكل طلب فيه أزرار التفاصيل والاتصال بالعميل ونسخ رقم الطلب.',
      how: 'تجيب العميل بضغطة واحدة. يُطلب منك التأكيد قبل القبول أو الرفض حتى لا يحدث شيء بالخطأ.',
    },
  },
  {
    key: 'status', art: 'status', icon: FiGitBranch, tone: 'em', act: null,
    en: {
      title: 'Order journey',
      what: 'An accepted order moves step by step: Confirmed, Processing, Finished processing, Shipped and Delivered. The details window shows a timeline.',
      how: 'Use Update status to move the order forward. Customers always see the real stage, and the page refreshes by itself every minute.',
    },
    ar: {
      title: 'رحلة الطلب',
      what: 'الطلب المقبول يتنقل خطوة بخطوة: مؤكد، قيد المعالجة، انتهت المعالجة، تم الشحن، ثم تم التسليم. وتعرض نافذة التفاصيل مخططًا زمنيًا.',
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
.pg-chip-warn{background:#facc15;color:#04261a}
.pg-tile{display:inline-flex;align-items:center;justify-content:center;flex:none;border:2px solid var(--pg-line);background:var(--pg-accent);color:#04261a}
.pg-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;background:var(--pg-card);color:var(--pg-ink);border:2px solid var(--pg-line);box-shadow:1px 1px 0 var(--pg-shadow);font-weight:700;cursor:pointer;white-space:nowrap;touch-action:manipulation;transition:transform .12s ease,box-shadow .12s ease}
.pg-btn:hover:not(:disabled){transform:translate(-1px,-1px);box-shadow:2px 2px 0 var(--pg-shadow)}
.pg-btn:active:not(:disabled){transform:translate(1px,1px);box-shadow:0 0 0 var(--pg-shadow)}
.pg-btn:disabled{opacity:.45;cursor:not-allowed}
.pg-btn-a,.pg-btn[aria-pressed="true"],.pg-btn[aria-selected="true"],.pg-btn[aria-current="page"],.pg-btn[aria-expanded="true"]{background:var(--pg-btn);color:var(--pg-on)}
.pg-btn-danger:hover:not(:disabled){background:#ef4444;color:#fff}
.pg-btn:focus-visible,.pg-sort:focus-visible,.pg-link:focus-visible,.pg-focus:focus-visible{outline:3px solid var(--pg-accent);outline-offset:2px}
.pg-link{cursor:pointer;text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:3px}
.pg-field{background:var(--pg-card);color:var(--pg-ink);border:2px solid var(--pg-line);box-shadow:1px 1px 0 var(--pg-shadow)}
.pg-field:focus,.pg-field:focus-within{outline:3px solid var(--pg-accent);outline-offset:2px}
.pg-field::placeholder{color:var(--pg-muted);opacity:.8}
.pg-th{background:var(--pg-gray);border-bottom:2px solid var(--pg-line);padding:12px;text-align:start;font-size:12px;font-weight:800;text-transform:uppercase;white-space:nowrap}
.pg-td{border-top:2px dotted var(--pg-dot)}
tbody tr:first-child .pg-td{border-top:0}
.pg-tr{transition:background-color .12s ease;content-visibility:auto;contain-intrinsic-size:auto 64px}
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
const STYLE_EL = <style>{PG_CSS + EXTRAS_CSS}</style>;

const TONES = Object.freeze({ sky: '#22d3ee', am: '#facc15', ro: '#fb7185', vi: '#a3e635', te: '#2dd4bf', em: '#34d399' });
const AMBER_STYLE = Object.freeze({ background: TONES.am });
const SKY_STYLE = Object.freeze({ background: TONES.sky });
const SAFE_AREA_STYLE = Object.freeze({ paddingBottom: 'env(safe-area-inset-bottom, 0px)' });
const BANNER_STYLE = Object.freeze({ borderInlineStart: '8px solid var(--pg-accent)' });
const ACCENT_BORDER_STYLE = Object.freeze({ borderColor: 'var(--pg-accent)' });

const STATUSES = Object.freeze(['PENDING', 'CONFIRMED', 'PROCESSING', 'FINISHPROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED']);
const LIFECYCLE_STATUSES = STATUSES.slice(0, 6);
const TABS = Object.freeze(['all', ...STATUSES]);
const PAYMENT_VALUES = Object.freeze(['all', 'CASH', 'CARD']);
const SORT_VALUES = Object.freeze(['newest', 'oldest', 'highest', 'lowest', 'name']);
const DATE_VALUES = Object.freeze(['all', 'today', 'week', 'month', 'quarter', 'year']);
const AMOUNT_VALUES = Object.freeze(['all', 'lt100', 'r100_500', 'r500_1000', 'gt1000']);
const ITEMS_VALUES = Object.freeze(['all', 'single', 'multi']);

const AMOUNT_TESTS = {
  all: null,
  lt100: (e) => e.price < 100,
  r100_500: (e) => e.price >= 100 && e.price < 500,
  r500_1000: (e) => e.price >= 500 && e.price < 1000,
  gt1000: (e) => e.price >= 1000,
};

const ITEMS_TESTS = {
  all: null,
  single: (e) => e.itemCount <= 1,
  multi: (e) => e.itemCount > 1,
};

const SORTERS = {
  newest: (a, b) => b.ts - a.ts,
  oldest: (a, b) => a.ts - b.ts,
  highest: (a, b) => b.price - a.price,
  lowest: (a, b) => a.price - b.price,
  name: (a, b) => a.name.localeCompare(b.name),
};

const NEXT_STATUSES = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PROCESSING'],
  PROCESSING: ['FINISHPROCESSING'],
  FINISHPROCESSING: ['SHIPPED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

const STATUS_META = {
  PENDING: { dot: 'bg-blue-500', icon: FiClock, tone: 'am' },
  CONFIRMED: { dot: 'bg-lime-500', icon: FiCheckCircle, tone: 'em' },
  PROCESSING: { dot: 'bg-yellow-400', icon: FiRefreshCw, tone: 'te' },
  FINISHPROCESSING: { dot: 'bg-amber-500', icon: FiCheck, tone: 'vi' },
  SHIPPED: { dot: 'bg-purple-500', icon: FiTruck, tone: 'sky' },
  DELIVERED: { dot: 'bg-emerald-500', icon: FiPackage, tone: 'em' },
  CANCELLED: { dot: 'bg-red-500', icon: FiXCircle, tone: 'ro' },
};
const FALLBACK_META = { dot: 'bg-gray-400', icon: FiInfo, tone: 'sky' };
const getMeta = (s) => STATUS_META[s] || FALLBACK_META;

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

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

const rangeStart = (key, now) => {
  if (key === 'today') {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }
  const days = RANGE_DAYS[key];
  return days ? now - days * DAY_MS : 0;
};

const shallowEqual = (a, b) => {
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  for (const k of ka) if (a[k] !== b[k]) return false;
  return true;
};

const sameOrder = (a, b) => {
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  for (const k of ka) {
    if (a[k] === b[k]) continue;
    if (
      k === 'orderItems'
      && Array.isArray(a[k]) && Array.isArray(b[k])
      && a[k].length === b[k].length
      && a[k].every((x, i) => isPlainObject(x) && isPlainObject(b[k][i]) && shallowEqual(x, b[k][i]))
    ) continue;
    return false;
  }
  return true;
};

const mergeOrders = (prev, next, locked) => {
  const byId = new Map(prev.map((o) => [o.id, o]));
  let changed = prev.length !== next.length;
  const out = next.map((n, i) => {
    const p = byId.get(n.id);
    const item = p && (locked.has(n.id) || sameOrder(p, n)) ? p : n;
    if (prev[i] !== item) changed = true;
    return item;
  });
  return changed ? out : prev;
};

const normalizeOrders = (data) => {
  const seen = new Set();
  const out = [];
  for (const o of data) {
    if (!isPlainObject(o) || !isSafeId(o.id) || seen.has(o.id)) continue;
    seen.add(o.id);
    out.push({ ...o, orderItems: Array.isArray(o.orderItems) ? o.orderItems.filter(isPlainObject) : [] });
  }
  return out;
};

const requestOrders = async (size, signal) => {
  const res = await api.get(API_BASE, {
    params: { page: 0, size, sort: 'createdAt,desc' },
    signal,
  });
  const raw = Array.isArray(res.data) ? res.data : res.data?.content;
  return normalizeOrders(Array.isArray(raw) ? raw : []);
};

const fullName = (o) => [o.firstName, o.lastName].filter(Boolean).join(' ') || '—';

const sumQty = (items) => {
  let total = 0;
  for (const i of items) total += num(i.quantity);
  return total;
};

const successToast = (t, status) => {
  if (status === 'CONFIRMED') return t.toasts.accepted;
  if (status === 'CANCELLED') return t.toasts.rejected;
  return { title: t.toasts.statusUpdated.title, text: tpl(t.toasts.statusUpdated.text, { status: t.status[status] }) };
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
      <rect className="pg-il-rose" x="108" y="58" width="60" height="20" />
      <path className="pg-il-ln" d="M56 68 l6 6 l10 -12" />
      <g className="pg-float"><circle className="pg-il-amber" cx="204" cy="40" r="12" /></g>
      <g className="pg-float-b"><rect className="pg-il-sky" x="190" y="86" width="30" height="24" /></g>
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

const OrdersIllustration = memo(() => (
  <svg viewBox="0 0 240 180" className="h-36 w-auto sm:h-48" role="presentation" aria-hidden="true" focusable="false">
    <ellipse className="pg-il-blob" cx="120" cy="104" rx="104" ry="68" />
    <rect className="pg-il-shadow" x="64" y="30" width="84" height="112" />
    <rect className="pg-il-card" x="58" y="24" width="84" height="112" />
    <rect className="pg-il-accent" x="58" y="24" width="84" height="20" />
    <rect className="pg-il-ink" x="68" y="31" width="30" height="6" />
    {[58, 74, 90].map((y) => (
      <g key={y}>
        <rect className="pg-il-bar" x="68" y={y} width="10" height="10" />
        <rect className="pg-il-bar" x="86" y={y + 2} width="46" height="6" />
      </g>
    ))}
    <rect className="pg-il-accent" x="68" y="114" width="64" height="12" />
    <g className="pg-float">
      <rect className="pg-il-shadow" x="159" y="101" width="52" height="40" />
      <rect className="pg-il-amber" x="156" y="98" width="52" height="40" />
      <rect className="pg-il-amber" x="152" y="88" width="60" height="14" />
      <rect className="pg-il-card" x="174" y="88" width="14" height="50" />
    </g>
  </svg>
));

const EmptyOrders = memo(({ title, subtitle, actionLabel, onAction }) => (
  <div className="flex flex-col items-center gap-3 px-4 py-10 text-center sm:py-14">
    <OrdersIllustration />
    <p className="text-base font-extrabold">{title}</p>
    <p className="pg-muted max-w-sm text-xs font-semibold leading-relaxed sm:text-sm">{subtitle}</p>
    {actionLabel && (
      <button type="button" onClick={onAction} className="pg-btn pg-btn-a mt-1 h-11 px-4 text-xs uppercase">
        <FiRefreshCw size={14} aria-hidden="true" /> {actionLabel}
      </button>
    )}
  </div>
));

const ErrorState = memo(({ X, onRetry }) => (
  <div className="px-6 py-14 text-center">
    <p role="alert" className="text-sm font-extrabold text-red-500">{X.loadErrorTitle}</p>
    <p className="pg-muted mt-1 text-xs font-semibold">{X.loadErrorHint}</p>
    <button type="button" onClick={onRetry} className="pg-btn pg-btn-a mt-4 h-11 px-4 text-xs uppercase">
      <FiRefreshCw size={14} aria-hidden="true" /> {X.retry}
    </button>
  </div>
));

const StatusPill = memo(({ status, label }) => (
  <span className="pg-chip !py-0.5">
    <span className={`pg-line h-2.5 w-2.5 border ${getMeta(status).dot}`} />
    {label || status || '—'}
  </span>
));

const StatCard = memo(({ label, value, description, icon: Icon, tone, skeleton }) => (
  <div className="pg-card pg-lift flex min-w-0 items-center gap-2.5 p-3 sm:gap-3 sm:p-5">
    <span className="pg-tile h-10 w-10 sm:h-12 sm:w-12" style={{ background: TONES[tone] || TONES.em }}>
      <Icon size={18} aria-hidden="true" />
    </span>
    <div className="min-w-0 flex-1">
      <p className="pg-muted truncate text-[11px] font-bold uppercase sm:text-xs">{label}</p>
      {skeleton ? (
        <div className="py-1" aria-hidden="true"><div className="pg-skel h-6 w-20 sm:h-7" /></div>
      ) : (
        <p className="truncate text-2xl font-extrabold leading-tight tracking-tight tabular-nums">{value}</p>
      )}
      <p className="pg-muted truncate text-[11px] font-semibold sm:text-xs">{description}</p>
    </div>
  </div>
));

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

const DropdownOption = memo(({ id, opt, selected, highlighted, onPick }) => {
  const click = useCallback(() => onPick(opt.value), [onPick, opt.value]);
  const keepFocus = useCallback((e) => e.preventDefault(), []);
  return (
    <li
      id={id}
      role="option"
      aria-selected={selected}
      onMouseDown={keepFocus}
      onClick={click}
      className={`flex min-h-[44px] cursor-pointer items-center justify-between gap-3 whitespace-nowrap px-3 py-2.5 text-xs font-extrabold uppercase md:min-h-0 ${selected ? 'bg-[var(--pg-btn)] text-[var(--pg-on)]' : highlighted ? 'bg-[var(--pg-gray)]' : 'hover:bg-[var(--pg-gray)]'}`}
    >
      <span className="truncate">{opt.label}</span>
      {selected && <FiCheck size={13} className="flex-shrink-0" aria-hidden="true" />}
    </li>
  );
});

const Dropdown = memo(({ value, options, onChange, ariaLabel, className = '', alignEnd = false }) => {
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const rootRef = useRef(null);
  const listRef = useRef(null);

  const selectedIdx = useMemo(
    () => Math.max(0, options.findIndex((o) => o.value === value)),
    [options, value],
  );
  const current = options[selectedIdx];

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  useEffect(() => {
    if (open) listRef.current?.children[hi]?.scrollIntoView({ block: 'nearest' });
  }, [open, hi]);

  const toggle = useCallback(() => {
    if (!open) setHi(selectedIdx);
    setOpen(!open);
  }, [open, selectedIdx]);

  const pick = useCallback((v) => {
    onChange(v);
    setOpen(false);
  }, [onChange]);

  const onKeyDown = useCallback((e) => {
    const last = options.length - 1;
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        if (!open) { setHi(selectedIdx); setOpen(true); } else setHi((i) => Math.min(last, i + 1));
        break;
      case 'ArrowUp':
        e.preventDefault();
        if (!open) { setHi(selectedIdx); setOpen(true); } else setHi((i) => Math.max(0, i - 1));
        break;
      case 'Home':
        if (open) { e.preventDefault(); setHi(0); }
        break;
      case 'End':
        if (open) { e.preventDefault(); setHi(last); }
        break;
      case 'Enter':
      case ' ':
        if (open) {
          e.preventDefault();
          const opt = options[hi];
          if (opt) pick(opt.value);
        }
        break;
      case 'Escape':
        if (open) { e.preventDefault(); e.stopPropagation(); setOpen(false); }
        break;
      case 'Tab':
        setOpen(false);
        break;
      default:
    }
  }, [open, options, hi, selectedIdx, pick]);

  const onKeyUp = useCallback((e) => {
    if (e.key === ' ' && open) e.preventDefault();
  }, [open]);

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${uid}-list` : undefined}
        aria-activedescendant={open ? `${uid}-${hi}` : undefined}
        aria-label={ariaLabel}
        onClick={toggle}
        onKeyDown={onKeyDown}
        onKeyUp={onKeyUp}
        className="pg-btn h-11 w-full !justify-between gap-2 px-3 text-xs uppercase md:h-10"
      >
        <span className="truncate">{current?.label}</span>
        <FiChevronDown size={14} aria-hidden="true" className={`flex-shrink-0 transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <ul
          ref={listRef}
          id={`${uid}-list`}
          role="listbox"
          aria-label={ariaLabel}
          data-lenis-prevent
          className={`pg-card pg-scroll pg-in absolute top-full z-30 mt-1.5 max-h-56 w-max min-w-full max-w-[80vw] overflow-auto ${alignEnd ? 'end-0' : 'start-0'}`}
        >
          {options.map((o, i) => (
            <DropdownOption
              key={o.value}
              id={`${uid}-${i}`}
              opt={o}
              selected={o.value === value}
              highlighted={i === hi}
              onPick={pick}
            />
          ))}
        </ul>
      )}
    </div>
  );
});

const RowsSelect = memo(({ value, onChange, label, formatNumber, className }) => {
  const options = useMemo(() => {
    const list = ROW_OPTIONS.includes(value) ? ROW_OPTIONS : [...ROW_OPTIONS, value].sort((a, b) => a - b);
    return list.map((n) => ({ value: n, label: tpl(label, { n: formatNumber(n) }) }));
  }, [value, label, formatNumber]);
  const handle = useCallback((n) => {
    if (ROW_OPTIONS.includes(n)) onChange(n);
  }, [onChange]);
  return (
    <Dropdown
      value={value}
      options={options}
      onChange={handle}
      ariaLabel={tpl(label, { n: '' }).trim()}
      className={className}
      alignEnd
    />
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
    <div ref={ref} tabIndex={-1} className="pg fixed inset-0 z-[1000] flex items-end justify-center p-0 outline-none sm:items-center sm:p-4">
      <div className="pg-fade absolute inset-0 bg-black/60" onClick={onClose} aria-hidden="true" />
      {children}
    </div>
  );
});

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
    <div className="pg fixed inset-0 z-[1000] flex justify-end">
      <div className="pg-fade absolute inset-0 bg-black/60" onClick={onClose} aria-hidden="true" />
      <aside ref={panelRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className="pg-card relative flex h-full w-full max-w-sm flex-col border-y-0 border-e-0 outline-none !shadow-none">
        <div className="pg-gray pg-line flex items-center justify-between gap-3 border-b-2 px-5 py-4">
          <h3 className="text-sm font-extrabold uppercase">{title}</h3>
          <button type="button" onClick={onClose} aria-label={labels.close} className="pg-btn h-10 w-10"><FiX size={15} aria-hidden="true" /></button>
        </div>
        <div data-lenis-prevent className="pg-scroll flex-1 space-y-5 overflow-y-auto p-5 pb-24">
          {note && <p className="pg-muted text-xs font-semibold leading-relaxed">{note}</p>}
          {groups.map((g) => (
            <fieldset key={g.key} className="min-w-0 space-y-2">
              <legend className="mb-2 text-xs font-extrabold uppercase">{g.title}</legend>
              {g.kind === 'options' && g.options.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  aria-pressed={g.value === o.value}
                  onClick={() => g.onChange(o.value)}
                  className="pg-btn h-11 w-full justify-between px-3 text-xs uppercase"
                >
                  {o.label}
                  {g.value === o.value && <FiCheck size={14} aria-hidden="true" />}
                </button>
              ))}
              {g.kind === 'dropdown' && (
                <Dropdown value={g.value} options={g.options} onChange={g.onChange} ariaLabel={g.title} />
              )}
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

const SkeletonRow = memo(() => (
  <tr aria-hidden="true">
    <td className="pg-td px-3 py-3">
      <div className="flex items-center gap-2">
        <span className="pg-skel h-8 w-8 flex-none" />
        <div className="space-y-1.5">
          <div className="pg-skel h-3 w-20" />
          <div className="pg-skel h-2.5 w-12" />
        </div>
      </div>
    </td>
    <td className="pg-td px-3 py-3"><div className="pg-skel h-3.5 w-28" /></td>
    <td className="pg-td px-3 py-3"><div className="pg-skel h-3.5 w-32" /></td>
    <td className="pg-td px-3 py-3"><div className="pg-skel h-3.5 w-14" /></td>
    <td className="pg-td px-3 py-3"><div className="pg-skel h-3.5 w-20" /></td>
    <td className="pg-td px-3 py-3"><div className="pg-skel h-3.5 w-14" /></td>
    <td className="pg-td px-3 py-3"><div className="pg-skel h-5 w-20" /></td>
    <td className="pg-td px-3 py-3"><div className="pg-skel h-8 w-28" /></td>
  </tr>
));

const SkeletonCard = memo(() => (
  <div className="pg-card space-y-3 p-3" aria-hidden="true">
    <div className="flex items-center gap-3">
      <span className="pg-skel h-10 w-10 flex-none" />
      <div className="flex-1 space-y-2">
        <div className="pg-skel h-3.5 w-3/4" />
        <div className="pg-skel h-3 w-1/3" />
      </div>
    </div>
    <div className="grid grid-cols-2 gap-2">
      <div className="pg-skel h-12" />
      <div className="pg-skel h-12" />
    </div>
    <div className="pg-skel h-11" />
  </div>
));

const OrderActions = memo(({ order, busy, big, t, callLabel, onDetails, onCopy, onAccept, onReject, onOpenStatusModal }) => {
  const isPending = order.status === 'PENDING';
  const canAdvance = (NEXT_STATUSES[order.status] || []).length > 0 && !isPending;
  const phone = safePhone(order.phoneNumber);
  const details = useCallback(() => onDetails(order), [onDetails, order]);
  const copy = useCallback(() => onCopy(order.id), [onCopy, order.id]);
  const accept = useCallback(() => onAccept(order), [onAccept, order]);
  const reject = useCallback(() => onReject(order), [onReject, order]);
  const advance = useCallback(() => onOpenStatusModal(order), [onOpenStatusModal, order]);
  const h = big ? 'h-11' : 'h-9';
  const sq = big ? 'h-11 w-11' : 'h-9 w-9';
  return (
    <div className={big ? 'flex flex-wrap gap-2' : 'flex items-center gap-1.5'}>
      {isPending && (
        <>
          <button type="button" disabled={busy} onClick={accept} className={`pg-btn pg-btn-a ${h} px-3 text-xs uppercase ${big ? 'flex-1' : ''}`}><FiCheck size={13} aria-hidden="true" /> {t.row.accept}</button>
          <button type="button" disabled={busy} onClick={reject} className={`pg-btn pg-btn-danger ${h} px-3 text-xs uppercase ${big ? 'flex-1' : ''}`}><FiX size={13} aria-hidden="true" /> {t.row.reject}</button>
        </>
      )}
      {canAdvance && (
        <button type="button" disabled={busy} onClick={advance} className={`pg-btn pg-btn-a ${h} px-3 text-xs uppercase ${big ? 'flex-1' : ''}`}><FiEdit2 size={12} aria-hidden="true" /> {t.row.updateStatus}</button>
      )}
      <button type="button" title={t.row.details} aria-label={t.row.details} onClick={details} className={`pg-btn ${sq}`}><FiInfo size={14} aria-hidden="true" /></button>
      {phone && (
        <a href={`tel:${phone}`} title={callLabel} aria-label={callLabel} className={`pg-btn ${sq}`}><FiPhone size={13} aria-hidden="true" /></a>
      )}
      <button type="button" title={t.row.copyId} aria-label={t.row.copyId} onClick={copy} className={`pg-btn ${sq}`}><FiCopy size={13} aria-hidden="true" /></button>
    </div>
  );
});

const OrderRow = memo(({ order, busy, L, X, fm, onDetails, onCopy, onAccept, onReject, onOpenStatusModal }) => {
  const t = L.orders;
  const items = order.orderItems || [];
  const totalQty = useMemo(() => sumQty(items), [items]);
  const first = items[0];
  const extra = items.length - 1;
  const pending = order.status === 'PENDING';
  const cell = 'pg-td whitespace-nowrap px-3 py-3';
  const open = useCallback(() => onDetails(order), [onDetails, order]);
  return (
    <tr className={`pg-tr ${pending ? 'pg-pending' : ''}`} data-row>
      <td className={cell}>
        <div className="flex items-center gap-2.5">
          <span className="pg-tile h-9 w-9"><FiBox size={14} aria-hidden="true" /></span>
          <div className="leading-tight">
            <button type="button" onClick={open} aria-label={`${X.viewDetails} #${shortId(order.id)}`} className="pg-link font-mono text-xs font-extrabold">#{shortId(order.id)}</button>
            <p className="pg-muted mt-0.5 text-[11px] font-semibold">{tpl(t.row.pieces, { n: fm.number.format(totalQty) })}</p>
          </div>
        </div>
      </td>
      <td className={cell}>
        <div className="leading-tight">
          <p className="max-w-[180px] truncate text-xs font-extrabold">{fullName(order)}</p>
          <p dir="ltr" className="pg-muted mt-0.5 text-start text-[11px] font-semibold rtl:text-end">{order.phoneNumber || t.row.noPhone}</p>
        </div>
      </td>
      <td className="pg-td max-w-[220px] px-3 py-3">
        <div className="leading-tight">
          <p className="truncate text-xs font-semibold">{first?.productName || '—'}</p>
          {extra > 0 && <p className="pg-muted mt-0.5 text-[11px] font-bold">{tpl(t.row.more, { n: fm.number.format(extra) })}</p>}
        </div>
      </td>
      <td className={cell}>
        <span className="inline-flex items-center gap-1.5 text-xs font-bold">
          {order.paymentMethod === 'CASH' ? <FiDollarSign size={12} aria-hidden="true" /> : <FiCreditCard size={12} aria-hidden="true" />}
          {t.payment[order.paymentMethod] || order.paymentMethod || '—'}
        </span>
      </td>
      <td className={cell}>
        <p className="text-xs font-bold leading-tight">
          {fmt(fm.date, order.createdAt)}
          <span className="pg-muted mt-0.5 block text-[11px] font-semibold">{fmt(fm.time, order.createdAt)}</span>
        </p>
      </td>
      <td className={`${cell} text-xs font-extrabold tabular-nums`}>{formatPrice(order.totalPrice, L.table.price, fm.number)}</td>
      <td className={cell}>
        <div className="flex flex-col items-start gap-1">
          <StatusPill status={order.status} label={t.status[order.status]} />
          {pending && <span className="pg-chip pg-chip-warn pg-glow"><FiAlertCircle size={11} aria-hidden="true" /> {X.needsReply}</span>}
        </div>
      </td>
      <td className={cell}>
        <OrderActions order={order} busy={busy} t={t} callLabel={X.call} onDetails={onDetails} onCopy={onCopy} onAccept={onAccept} onReject={onReject} onOpenStatusModal={onOpenStatusModal} />
      </td>
    </tr>
  );
});

const OrderCard = memo(({ order, busy, L, X, fm, onDetails, onCopy, onAccept, onReject, onOpenStatusModal }) => {
  const t = L.orders;
  const items = order.orderItems || [];
  const totalQty = useMemo(() => sumQty(items), [items]);
  const extra = items.length - 1;
  const pending = order.status === 'PENDING';
  return (
    <article data-row className={`pg-card pg-row-card space-y-3 p-3 ${pending ? 'pg-card-pending' : ''}`}>
      <div className="flex items-center gap-3">
        <span className="pg-tile h-10 w-10"><FiBox size={16} aria-hidden="true" /></span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-extrabold leading-tight">{fullName(order)}</h3>
          <p className="pg-muted mt-0.5 truncate font-mono text-[11px] font-semibold">#{shortId(order.id)}</p>
        </div>
        <StatusPill status={order.status} label={t.status[order.status]} />
      </div>

      {pending && (
        <span className="pg-chip pg-chip-warn pg-glow"><FiAlertCircle size={11} aria-hidden="true" /> {X.needsReply}</span>
      )}

      <p className="truncate text-xs font-semibold">
        {items[0]?.productName || '—'}
        {extra > 0 && <span className="pg-muted font-bold"> · {tpl(t.row.more, { n: fm.number.format(extra) })}</span>}
      </p>

      <div className="grid grid-cols-2 gap-2">
        <div className="pg-gray pg-dot min-w-0 p-2.5">
          <p className="pg-muted mb-1 truncate text-[11px] font-bold uppercase">{t.columns.total}</p>
          <p className="truncate text-sm font-extrabold tabular-nums">{formatPrice(order.totalPrice, L.table.price, fm.number)}</p>
          <p className="pg-muted mt-1 truncate text-[11px] font-semibold">{tpl(t.row.pieces, { n: fm.number.format(totalQty) })} · {t.payment[order.paymentMethod] || order.paymentMethod || '—'}</p>
        </div>
        <div className="pg-gray pg-dot min-w-0 p-2.5">
          <p className="pg-muted mb-1 truncate text-[11px] font-bold uppercase">{t.columns.date}</p>
          <p className="truncate text-xs font-extrabold">{fmt(fm.date, order.createdAt)}</p>
          <p className="pg-muted mt-1 truncate text-[11px] font-semibold">{fmt(fm.time, order.createdAt)}</p>
        </div>
      </div>

      <OrderActions order={order} busy={busy} big t={t} callLabel={X.call} onDetails={onDetails} onCopy={onCopy} onAccept={onAccept} onReject={onReject} onOpenStatusModal={onOpenStatusModal} />
    </article>
  );
});

const StatusTimeline = memo(({ status, labels }) => {
  if (status === 'CANCELLED') return null;
  const idx = LIFECYCLE_STATUSES.indexOf(status);
  const last = LIFECYCLE_STATUSES.length - 1;
  return (
    <ol className="flex flex-col gap-y-3 sm:grid sm:grid-cols-6 sm:gap-y-0">
      {LIFECYCLE_STATUSES.map((s, i) => {
        const done = i <= idx;
        return (
          <li key={s} aria-current={i === idx ? 'step' : undefined} className="relative flex min-w-0 items-center gap-3 sm:flex-col sm:gap-1.5 sm:text-center">
            {i < last && (
              <span
                aria-hidden="true"
                className={`pg-line absolute start-[4px] top-2 z-0 h-[calc(100%+0.75rem)] w-1.5 border-x-2 sm:start-1/2 sm:top-[4px] sm:h-1.5 sm:w-full sm:border-x-0 sm:border-y-2 ${i < idx ? 'bg-[var(--pg-accent)]' : 'pg-gray'}`}
              />
            )}
            <span className={`pg-line relative z-10 h-3.5 w-3.5 flex-shrink-0 border-2 ${done ? 'bg-[var(--pg-accent)]' : 'pg-gray'}`} />
            <span className={`min-w-0 break-words text-[11px] font-extrabold uppercase leading-tight sm:w-full sm:px-0.5 sm:text-[9px] ${done ? '' : 'pg-muted'}`}>{labels[s]}</span>
          </li>
        );
      })}
    </ol>
  );
});

const InfoTile = memo(({ icon: Icon, label, children }) => (
  <div className="pg-gray pg-dot flex min-w-0 items-center gap-2.5 p-3">
    <Icon size={15} className="flex-shrink-0 text-[var(--pg-accent)]" aria-hidden="true" />
    <div className="min-w-0">
      <p className="pg-muted text-[11px] font-bold uppercase">{label}</p>
      <div className="truncate text-xs font-extrabold">{children}</div>
    </div>
  </div>
));

const DetailsModal = memo(({ order, busy, L, X, fm, onClose, onCopy, onAccept, onReject, onOpenStatusModal }) => {
  useEscape(onClose);
  const t = L.orders;
  const meta = getMeta(order.status);
  const isPending = order.status === 'PENDING';
  const isDelivered = order.status === 'DELIVERED';
  const hasNext = (NEXT_STATUSES[order.status] || []).length > 0;
  const items = order.orderItems || [];
  const totalQty = useMemo(() => sumQty(items), [items]);
  const phone = safePhone(order.phoneNumber);
  const price = (v) => formatPrice(v, L.table.price, fm.number);
  const MetaIcon = meta.icon;

  return (
    <Overlay onClose={onClose}>
      <div data-panel role="dialog" aria-modal="true" aria-label={t.details.title} className="pg-card relative flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden">
        <div className="pg-gray pg-line flex flex-shrink-0 items-center justify-between gap-3 border-b-2 px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="pg-tile h-9 w-9" style={SKY_STYLE}><FiShoppingBag size={16} aria-hidden="true" /></span>
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold uppercase">{t.details.title}</h3>
              <p className="pg-muted mt-0.5 flex items-center gap-1.5 font-mono text-[11px] font-bold">
                #{shortId(order.id)}
                <button type="button" aria-label={t.row.copyId} onClick={() => onCopy(order.id)} className="pg-link p-1.5"><FiCopy size={12} aria-hidden="true" /></button>
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label={L.table.close} className="pg-btn h-10 w-10 flex-shrink-0"><FiX size={15} aria-hidden="true" /></button>
        </div>

        <div data-lenis-prevent className="pg-scroll flex-1 space-y-3.5 overflow-y-auto overflow-x-hidden px-5 py-4">
          <div className="pg-gray pg-dot p-3">
            <div className="flex items-center gap-3">
              <span className="pg-tile h-11 w-11" style={{ background: TONES[meta.tone] || TONES.em }}><MetaIcon size={20} aria-hidden="true" /></span>
              <div className="min-w-0">
                <p className="break-words text-sm font-extrabold uppercase">{t.status[order.status] || order.status}</p>
                <p className="pg-muted mt-0.5 break-words text-[11px] font-semibold">{timeAgo(order.createdAt, L.header.time, fm.number)} · {fmt(fm.full, order.createdAt)}</p>
              </div>
            </div>
            {order.status !== 'CANCELLED' && <div className="mt-3.5"><StatusTimeline status={order.status} labels={t.status} /></div>}
            {(isPending || isDelivered) && (
              <div className="pg-card mt-3 flex items-start gap-1.5 px-2.5 py-2 !shadow-none">
                <FiAlertCircle className="mt-0.5 flex-shrink-0 text-[var(--pg-accent)]" size={13} aria-hidden="true" />
                <p className="min-w-0 break-words text-xs font-bold">{isPending ? t.details.pendingNote : t.details.deliveredNote}</p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <InfoTile icon={FiUser} label={t.details.customer}>{fullName(order)}</InfoTile>
            {phone ? (
              <a href={`tel:${phone}`} aria-label={`${X.call}: ${order.phoneNumber}`} className="pg-focus min-w-0">
                <InfoTile icon={FiPhone} label={t.details.phone}><span dir="ltr" className="block text-start rtl:text-end">{order.phoneNumber}</span></InfoTile>
              </a>
            ) : (
              <InfoTile icon={FiPhone} label={t.details.phone}>—</InfoTile>
            )}
          </div>

          <div className="pg-card overflow-hidden !shadow-none">
            <div className="pg-gray pg-line flex items-center justify-between gap-2 border-b-2 px-3.5 py-2.5">
              <p className="text-[11px] font-extrabold uppercase">{t.details.items}</p>
              <span className="text-[11px] font-extrabold">{tpl(t.row.pieces, { n: fm.number.format(totalQty) })}</span>
            </div>
            <div>
              {items.map((item, idx) => (
                <div key={item.id ?? `${item.productName}-${idx}`} className="pg-td flex items-center justify-between gap-3 px-3.5 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-extrabold">{item.productName}</p>
                    <p className="pg-muted truncate text-[11px] font-semibold">{fm.number.format(num(item.quantity))} × {price(item.priceAtCheckout)}{item.shopName ? ` · ${item.shopName}` : ''}</p>
                  </div>
                  <p className="flex-shrink-0 font-mono text-xs font-extrabold">{price(item.subtotal)}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="pg-gray pg-dot min-w-0 p-3">
              <p className="pg-muted mb-1 text-[11px] font-bold uppercase">{t.details.payment}</p>
              <p className="break-words text-xs font-extrabold">{order.paymentMethod === 'CASH' ? t.cashFull : (t.payment[order.paymentMethod] || order.paymentMethod || '—')}</p>
            </div>
            <div className="pg-gray pg-dot min-w-0 p-3">
              <p className="pg-muted mb-1 text-[11px] font-bold uppercase">{t.details.finalTotal}</p>
              <p className="break-words text-base font-extrabold tabular-nums">{price(order.totalPrice)}</p>
            </div>
          </div>
        </div>

        <div className="pg-line flex flex-shrink-0 flex-wrap gap-2.5 border-t-2 px-5 py-3.5" style={SAFE_AREA_STYLE}>
          {isPending ? (
            <>
              <button type="button" disabled={busy} onClick={onReject} className="pg-btn pg-btn-danger h-11 min-w-[110px] flex-1 text-xs uppercase"><FiX size={14} aria-hidden="true" /> {t.details.reject}</button>
              <button type="button" disabled={busy} onClick={onAccept} className="pg-btn pg-btn-a h-11 min-w-[110px] flex-1 text-xs uppercase"><FiCheck size={14} aria-hidden="true" /> {t.details.accept}</button>
            </>
          ) : hasNext ? (
            <button type="button" disabled={busy} onClick={onOpenStatusModal} className="pg-btn pg-btn-a h-11 min-w-[110px] flex-1 text-xs uppercase">{t.row.updateStatus}</button>
          ) : (
            <p className="pg-muted min-w-[110px] flex-1 py-3 text-center text-xs font-bold">{t.details.noActions}</p>
          )}
          <button type="button" onClick={onClose} className="pg-btn h-11 px-4 text-xs uppercase">{L.table.close}</button>
        </div>
      </div>
    </Overlay>
  );
});

const StatusModal = memo(({ order, busy, L, onClose, onSelectStatus }) => {
  useEscape(onClose);
  const t = L.orders;
  const options = NEXT_STATUSES[order.status] || [];
  return (
    <Overlay onClose={onClose}>
      <div data-panel role="dialog" aria-modal="true" aria-label={t.statusModal.title} style={SAFE_AREA_STYLE} className="pg-card relative w-full max-w-sm overflow-hidden">
        <div className="pg-gray pg-line flex items-center gap-3 border-b-2 px-5 py-4">
          <span className="pg-tile h-10 w-10"><FiEdit2 size={16} aria-hidden="true" /></span>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-extrabold uppercase">{t.statusModal.title}</h3>
            <p className="pg-muted mt-1 truncate font-mono text-[11px] font-semibold">#{shortId(order.id)} · {t.status[order.status]}</p>
          </div>
          <button type="button" onClick={onClose} aria-label={L.table.close} className="pg-btn h-10 w-10 flex-shrink-0"><FiX size={15} aria-hidden="true" /></button>
        </div>
        <div className="space-y-2 p-5">
          <p className="text-xs font-extrabold uppercase">{t.statusModal.choose}</p>
          {options.length ? options.map((s) => (
            <button key={s} type="button" disabled={busy} onClick={() => onSelectStatus(s)} className="pg-btn h-12 w-full justify-between px-4 text-xs uppercase">
              <span className="flex items-center gap-2"><span className={`pg-line h-2.5 w-2.5 border ${getMeta(s).dot}`} />{t.status[s]}</span>
              <FiChevronRight size={14} className="rtl:rotate-180" aria-hidden="true" />
            </button>
          )) : <p className="pg-muted py-6 text-center text-xs font-bold">{t.statusModal.none}</p>}
        </div>
        <div className="px-5 pb-5">
          <button type="button" onClick={onClose} className="pg-btn h-11 w-full text-xs uppercase">{L.table.cancel}</button>
        </div>
      </div>
    </Overlay>
  );
});

const Orders = () => {
  const darkMode = useDarkMode();
  const { language, isAr, dir, font, L, fm } = useShopLocale();
  const t = L.orders;
  const nf = fm.number;
  const lang = isAr ? 'ar' : 'en';
  const tl = useMemo(() => mergeLabels(L.table, TABLE_FALLBACK[language] || (isAr ? TABLE_FALLBACK.ar : TABLE_FALLBACK.en)), [L.table, language, isAr]);
  const X = useMemo(() => ({ ...EXTRA.en, ...(EXTRA[language] || (isAr ? EXTRA.ar : {})) }), [language, isAr]);
  const isDesktop = useMediaQuery(DESKTOP_QUERY);

  useSmoothScroll();

  const tRef = useRef(L);
  useEffect(() => { tRef.current = L; }, [L]);

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [truncated, setTruncated] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(readRows);
  const [statusFilter, setStatusFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [dateRange, setDateRange] = useState('all');
  const [amountFilter, setAmountFilter] = useState('all');
  const [itemsFilter, setItemsFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [showFilterPanel, setShowFilterPanel] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [statusModalId, setStatusModalId] = useState(null);
  const [busyIds, setBusyIds] = useState(() => new Set());

  const pageRef = useRef(null);
  const listRef = useRef(null);
  const searchRef = useRef(null);
  const ordersRef = useRef(orders);
  const inflight = useRef(new Set());
  const abortRef = useRef(null);
  const mountedRef = useRef(true);
  useEffect(() => { ordersRef.current = orders; }, [orders]);
  useEffect(() => { document.title = t.docTitle; }, [t.docTitle]);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const debouncedSearch = useDebouncedValue(search, SEARCH_DEBOUNCE_MS);
  const term = useMemo(() => debouncedSearch.trim().toLowerCase(), [debouncedSearch]);

  const fetchOrders = useCallback(async ({ silent = false } = {}) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const { signal } = controller;
    const progressive = !silent && ordersRef.current.length === 0;
    let partial = false;
    if (!silent) setLoading(true);
    setLoadingMore(false);

    const commit = (list) => {
      setOrders((prev) => mergeOrders(prev, list, inflight.current));
      setLoadError(false);
    };

    try {
      const size = progressive ? FAST_SIZE : FETCH_SIZE;
      const first = await requestOrders(size, signal);
      if (signal.aborted || !mountedRef.current) return;
      commit(first);

      if (!(progressive && first.length >= FAST_SIZE)) {
        setTruncated(first.length >= FETCH_SIZE);
        setLastUpdated(new Date());
        return;
      }

      partial = true;
      setLoading(false);
      setLoadingMore(true);
      const full = await requestOrders(FETCH_SIZE, signal);
      if (signal.aborted || !mountedRef.current) return;
      commit(full);
      partial = false;
      setTruncated(full.length >= FETCH_SIZE);
      setLastUpdated(new Date());
    } catch (err) {
      if (signal.aborted || !mountedRef.current) return;
      if (partial) {
        setTruncated(true);
        setLastUpdated(new Date());
        return;
      }
      setLoadError(true);
      if (!silent) toast({ icon: 'error', title: tRef.current.orders.toasts.loadFail, text: errText(err) });
    } finally {
      if (!signal.aborted && mountedRef.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchOrders();
    const poll = () => { if (!document.hidden) fetchOrders({ silent: true }); };
    const iv = setInterval(poll, POLL_MS);
    document.addEventListener('visibilitychange', poll);
    return () => {
      clearInterval(iv);
      document.removeEventListener('visibilitychange', poll);
      abortRef.current?.abort();
    };
  }, [fetchOrders]);

  const setBusy = useCallback(() => {
    if (mountedRef.current) setBusyIds(new Set(inflight.current));
  }, []);

  const refreshAll = useCallback(() => {
    if (loading || loadingMore) return;
    fetchOrders();
  }, [loading, loadingMore, fetchOrders]);

  const updateOrderStatus = useCallback(async (orderId, newStatus) => {
    const tt = tRef.current.orders;
    const current = ordersRef.current.find((o) => o.id === orderId);
    if (!current || !isSafeId(orderId) || !(NEXT_STATUSES[current.status] || []).includes(newStatus)) {
      toast({ icon: 'error', ...tt.toasts.notAllowed });
      return false;
    }
    if (inflight.current.has(orderId)) return false;

    if (newStatus === 'CONFIRMED' || newStatus === 'CANCELLED') {
      const accept = newStatus === 'CONFIRMED';
      const c = accept ? tt.confirm.accept : tt.confirm.reject;
      let isConfirmed = false;
      try {
        ({ isConfirmed } = await confirmDialog({
          title: c.title,
          text: c.text,
          icon: accept ? 'question' : 'warning',
          confirmButtonText: c.button,
          cancelButtonText: tRef.current.table.cancel,
          confirmButtonColor: accept ? '#059669' : '#ef4444',
        }));
      } catch {
        toast({ icon: 'error', ...tt.toasts.confirmFail });
        return false;
      }
      if (!isConfirmed || inflight.current.has(orderId)) return false;
    }

    const id = encodeURIComponent(orderId);
    const fromStatus = current.status;
    inflight.current.add(orderId);
    setBusy();
    setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status: newStatus } : o)));
    try {
      if (newStatus === 'CONFIRMED') await api.post(`${API_BASE}/${id}/accept`);
      else if (newStatus === 'CANCELLED') await api.post(`${API_BASE}/${id}/reject`);
      else await api.put(`${API_BASE}/${id}/status`, { status: newStatus });
      toast({ icon: 'success', ...successToast(tRef.current.orders, newStatus) });
      inflight.current.delete(orderId);
      setBusy();
      fetchOrders({ silent: true });
      return true;
    } catch (err) {
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status: fromStatus } : o)));
      toast({ icon: 'error', title: tRef.current.orders.toasts.statusFail, text: errText(err) });
      return false;
    } finally {
      if (inflight.current.delete(orderId)) setBusy();
    }
  }, [fetchOrders, setBusy]);

  const index = useMemo(() => orders.map((o) => ({
    o,
    ts: toTs(o.createdAt),
    price: num(o.totalPrice),
    name: fullName(o).toLowerCase(),
    itemCount: (o.orderItems || []).length,
    text: [o.id, o.firstName, o.lastName, o.phoneNumber, ...(o.orderItems || []).map((i) => i.productName)]
      .filter(Boolean).join(' ').slice(0, INDEX_TEXT_MAX).toLowerCase(),
  })), [orders]);

  const counts = useMemo(() => {
    const c = { all: orders.length };
    for (const s of STATUSES) c[s] = 0;
    for (const o of orders) c[o.status] = (c[o.status] || 0) + 1;
    return c;
  }, [orders]);

  const pendingCount = counts.PENDING || 0;
  const loaded = lastUpdated !== null;
  useEffect(() => {
    if (!loaded) return;
    window.dispatchEvent(new CustomEvent(BADGE_EVENT, { detail: { orders: pendingCount } }));
  }, [pendingCount, loaded]);

  const filtered = useMemo(() => {
    const since = rangeStart(dateRange, Date.now());
    const amountTest = AMOUNT_TESTS[amountFilter] || null;
    const itemsTest = ITEMS_TESTS[itemsFilter] || null;
    const list = [];
    for (const e of index) {
      if (statusFilter !== 'all' && e.o.status !== statusFilter) continue;
      if (paymentFilter !== 'all' && e.o.paymentMethod !== paymentFilter) continue;
      if (since && e.ts < since) continue;
      if (amountTest && !amountTest(e)) continue;
      if (itemsTest && !itemsTest(e)) continue;
      if (term && !e.text.includes(term)) continue;
      list.push(e);
    }
    list.sort(SORTERS[sortBy] || SORTERS.newest);
    return list.map((e) => e.o);
  }, [index, statusFilter, paymentFilter, dateRange, amountFilter, itemsFilter, term, sortBy]);

  useEffect(() => { setCurrentPage(1); }, [statusFilter, paymentFilter, dateRange, amountFilter, itemsFilter, term, sortBy, rowsPerPage]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / rowsPerPage));
  const page = Math.min(currentPage, totalPages);
  const paginated = useMemo(() => filtered.slice((page - 1) * rowsPerPage, page * rowsPerPage), [filtered, page, rowsPerPage]);

  const listKey = `${page}|${statusFilter}|${term}|${sortBy}|${paymentFilter}|${dateRange}|${amountFilter}|${itemsFilter}|${rowsPerPage}|${isDesktop}`;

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

  const statsReady = !loadingMore && (!loading || orders.length > 0);

  const statCards = useMemo(() => {
    const skeleton = !statsReady;
    return [
      { label: t.stats.total.label, value: nf.format(counts.all), description: t.stats.total.desc, icon: FiShoppingBag, tone: 'sky', skeleton },
      { label: t.stats.pending.label, value: nf.format(counts.PENDING), description: t.stats.pending.desc, icon: FiClock, tone: 'am', skeleton },
      { label: t.stats.confirmed.label, value: nf.format(counts.CONFIRMED), description: t.stats.confirmed.desc, icon: FiCheckCircle, tone: 'em', skeleton },
      { label: t.stats.delivered.label, value: nf.format(counts.DELIVERED), description: t.stats.delivered.desc, icon: FiTruck, tone: 'vi', skeleton },
    ];
  }, [counts, statsReady, t, nf]);

  const sortOptions = useMemo(() => SORT_VALUES.map((v) => ({ value: v, label: v === 'name' ? X.sortName : t.sort[v] })), [t.sort, X.sortName]);
  const paymentOptions = useMemo(() => PAYMENT_VALUES.map((v) => ({ value: v, label: t.paymentFilter[v] })), [t.paymentFilter]);
  const dateOptions = useMemo(() => DATE_VALUES.map((v) => ({
    value: v,
    label: v === 'quarter' ? X.quarter : v === 'year' ? X.year : t.dateRanges[v],
  })), [t.dateRanges, X.quarter, X.year]);
  const amountOptions = useMemo(() => AMOUNT_VALUES.map((v) => {
    let label;
    switch (v) {
      case 'all': label = X.anyAmount; break;
      case 'lt100': label = `${X.under} ${nf.format(100)}`; break;
      case 'r100_500': label = `${nf.format(100)}–${nf.format(500)}`; break;
      case 'r500_1000': label = `${nf.format(500)}–${nf.format(1000)}`; break;
      default: label = `${X.over} ${nf.format(1000)}`;
    }
    return { value: v, label };
  }), [X, nf]);
  const itemsOptions = useMemo(() => ITEMS_VALUES.map((v) => ({
    value: v,
    label: v === 'all' ? X.itemsAll : v === 'single' ? X.itemsSingle : X.itemsMulti,
  })), [X]);

  const filterGroups = useMemo(() => [
    { key: 'sort', kind: 'dropdown', title: t.filter.sortBy, options: sortOptions, value: sortBy, onChange: setSortBy },
    { key: 'payment', kind: 'options', title: t.filter.payment, options: paymentOptions, value: paymentFilter, onChange: setPaymentFilter },
    { key: 'range', kind: 'dropdown', title: t.filter.dateRange, options: dateOptions, value: dateRange, onChange: setDateRange },
    { key: 'amount', kind: 'dropdown', title: X.groupAmount, options: amountOptions, value: amountFilter, onChange: setAmountFilter },
    { key: 'items', kind: 'options', title: X.groupItems, options: itemsOptions, value: itemsFilter, onChange: setItemsFilter },
  ], [t.filter, X, sortOptions, sortBy, paymentOptions, paymentFilter, dateOptions, dateRange, amountOptions, amountFilter, itemsOptions, itemsFilter]);

  const activeChips = useMemo(() => {
    const out = [];
    const find = (opts, v) => opts.find((o) => o.value === v)?.label ?? v;
    if (paymentFilter !== 'all') out.push({ key: 'payment', label: find(paymentOptions, paymentFilter), onClear: () => setPaymentFilter('all') });
    if (dateRange !== 'all') out.push({ key: 'range', label: find(dateOptions, dateRange), onClear: () => setDateRange('all') });
    if (amountFilter !== 'all') out.push({ key: 'amount', label: `${X.groupAmount}: ${find(amountOptions, amountFilter)}`, onClear: () => setAmountFilter('all') });
    if (itemsFilter !== 'all') out.push({ key: 'items', label: find(itemsOptions, itemsFilter), onClear: () => setItemsFilter('all') });
    return out;
  }, [paymentFilter, dateRange, amountFilter, itemsFilter, paymentOptions, dateOptions, amountOptions, itemsOptions, X.groupAmount]);

  const selectedOrder = useMemo(() => (selectedId == null ? null : orders.find((o) => o.id === selectedId) || null), [orders, selectedId]);
  const statusOrder = useMemo(() => (statusModalId == null ? null : orders.find((o) => o.id === statusModalId) || null), [orders, statusModalId]);
  const skeletonCount = Math.min(rowsPerPage, 8);
  const skeletonRows = useMemo(() => Array.from({ length: skeletonCount }, (_, i) => i), [skeletonCount]);

  const handleDetails = useCallback((o) => setSelectedId(o.id), []);
  const handleOpenStatusModal = useCallback((o) => setStatusModalId(o.id), []);
  const handleAccept = useCallback((o) => { updateOrderStatus(o.id, 'CONFIRMED'); }, [updateOrderStatus]);
  const handleReject = useCallback((o) => { updateOrderStatus(o.id, 'CANCELLED'); }, [updateOrderStatus]);
  const handleCopy = useCallback(async (id) => {
    const tt = tRef.current.orders.toasts;
    try {
      await navigator.clipboard.writeText(String(id));
      toast({ icon: 'success', ...tt.copied, timer: 2000 });
    } catch {
      toast({ icon: 'error', ...tt.copyFail });
    }
  }, []);

  const resetFilters = useCallback(() => {
    setPaymentFilter('all');
    setDateRange('all');
    setAmountFilter('all');
    setItemsFilter('all');
    setSortBy('newest');
  }, []);
  const resetAll = useCallback(() => {
    setSearch('');
    setStatusFilter('all');
    resetFilters();
    setCurrentPage(1);
  }, [resetFilters]);

  const closeDetails = useCallback(() => setSelectedId(null), []);
  const closeStatus = useCallback(() => setStatusModalId(null), []);
  const closeFilter = useCallback(() => setShowFilterPanel(false), []);
  const openFilter = useCallback(() => setShowFilterPanel(true), []);
  const openGuide = useCallback(() => setGuideOpen(true), []);
  const closeGuide = useCallback(() => setGuideOpen(false), []);
  const reviewPending = useCallback(() => setStatusFilter('PENDING'), []);
  const toggleDateSort = useCallback(() => setSortBy((s) => (s === 'newest' ? 'oldest' : 'newest')), []);
  const togglePriceSort = useCallback(() => setSortBy((s) => (s === 'highest' ? 'lowest' : 'highest')), []);
  const handleSearch = useCallback((e) => setSearch(sanitizeSearch(e.target.value)), []);
  const clearSearch = useCallback(() => { setSearch(''); searchRef.current?.focus(); }, []);
  const changeRows = useCallback((n) => { setRowsPerPage(n); writeRows(n); }, []);

  const guideTry = useCallback((act) => {
    setGuideOpen(false);
    if (act === 'pending') setStatusFilter('PENDING');
    else if (act === 'filter') setShowFilterPanel(true);
    else if (act === 'search') requestAnimationFrame(() => searchRef.current?.focus());
  }, []);

  const acceptSelected = useCallback(() => {
    updateOrderStatus(selectedId, 'CONFIRMED').then((ok) => { if (ok) closeDetails(); });
  }, [updateOrderStatus, selectedId, closeDetails]);
  const rejectSelected = useCallback(() => {
    updateOrderStatus(selectedId, 'CANCELLED').then((ok) => { if (ok) closeDetails(); });
  }, [updateOrderStatus, selectedId, closeDetails]);
  const openStatusFromDetails = useCallback(() => { setStatusModalId(selectedId); setSelectedId(null); }, [selectedId]);
  const selectNextStatus = useCallback((s) => { updateOrderStatus(statusModalId, s); closeStatus(); }, [updateOrderStatus, statusModalId, closeStatus]);

  const activeFilterCount = activeChips.length + (sortBy !== 'newest' ? 1 : 0);
  const filtersActive = term !== '' || statusFilter !== 'all' || activeChips.length > 0;
  const from = filtered.length ? (page - 1) * rowsPerPage + 1 : 0;
  const to = Math.min(page * rowsPerPage, filtered.length);
  const bold = 'tabular-nums';
  const spin = 'animate-spin motion-reduce:animate-none';
  const busyAny = loading || loadingMore;
  const noOrders = orders.length === 0;
  const showSkeleton = loading && noOrders;
  const showError = loadError && noOrders && !loading;
  const showEmpty = !showSkeleton && !showError && paginated.length === 0;
  const emptyTitle = filtersActive && !noOrders ? X.noResults : t.empty.title;
  const emptySubtitle = filtersActive && !noOrders ? X.noResultsHint : t.empty.subtitle;
  const emptyAction = filtersActive && !noOrders ? X.clearFilters : '';
  const rowProps = { L, X, fm, onDetails: handleDetails, onCopy: handleCopy, onAccept: handleAccept, onReject: handleReject, onOpenStatusModal: handleOpenStatusModal };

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
            <h1 className="text-2xl font-extrabold leading-[1.15] tracking-tight sm:text-4xl">
              {t.title[0]}{t.title[1]}
            </h1>
            <p className="pg-muted mt-2 text-sm font-medium">{t.subtitle}</p>
            {lastUpdated && (
              <p className="pg-muted mt-1 text-[11px] font-bold" role="status" aria-live="polite">{tpl(L.table.lastUpdated, { time: fmt(fm.time, lastUpdated), t: fmt(fm.time, lastUpdated) })}</p>
            )}
          </header>
          <div className="grid grid-cols-[auto_1fr] items-center gap-2 md:flex md:gap-2.5">
            <button type="button" onClick={openGuide} aria-label={X.help} title={X.help} className="pg-btn h-11 px-3 text-xs uppercase md:h-10">
              <FiHelpCircle size={15} aria-hidden="true" />
              <span className="hidden md:inline">{X.help}</span>
            </button>
            <button type="button" onClick={refreshAll} disabled={busyAny} aria-label={L.table.refresh} title={L.table.refresh} className="pg-btn pg-btn-a h-11 px-3 text-xs uppercase md:h-10">
              <FiRefreshCw size={14} className={busyAny ? spin : ''} aria-hidden="true" />
              <span>{L.table.refresh}</span>
            </button>
          </div>
        </div>

        <AnnouncementStrip X={X} onOpen={openGuide} />

        <div data-intro className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {statCards.map((s) => <StatCard key={s.label} {...s} />)}
        </div>

        {statsReady && pendingCount > 0 && statusFilter !== 'PENDING' && (
          <div role="status" className="pg-card flex flex-wrap items-center gap-3 px-3 py-3 sm:px-4" style={BANNER_STYLE}>
            <span className="pg-tile pg-glow h-10 w-10" style={AMBER_STYLE}><FiAlertTriangle size={16} aria-hidden="true" /></span>
            <p className="min-w-0 flex-1 basis-40 text-xs font-extrabold sm:text-sm">{tpl(X.pendingBanner, { n: nf.format(pendingCount) })}</p>
            <button type="button" onClick={reviewPending} className="pg-btn pg-btn-a h-11 px-3 text-xs uppercase md:h-10">{X.reviewNow}</button>
          </div>
        )}

        {truncated && (
          <div role="status" className="pg-card flex items-center gap-2.5 px-4 py-2.5 text-xs font-bold">
            <span className="pg-tile h-7 w-7 flex-shrink-0" style={AMBER_STYLE}><FiAlertTriangle size={14} aria-hidden="true" /></span>
            {tpl(X.truncated, { n: nf.format(FETCH_SIZE) })}
          </div>
        )}

        <section data-intro className="pg-card overflow-hidden">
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
                <button type="button" onClick={clearSearch} aria-label={X.clearSearch} title={X.clearSearch} className="pg-link flex h-8 w-8 flex-shrink-0 items-center justify-center">
                  <FiX size={15} aria-hidden="true" />
                </button>
              )}
            </div>
            <Dropdown
              value={sortBy}
              options={sortOptions}
              onChange={setSortBy}
              ariaLabel={X.sortBy}
              className="min-w-0 flex-1 basis-[130px] md:min-w-[170px] md:flex-none md:basis-auto"
            />
            <RowsSelect
              value={rowsPerPage}
              onChange={changeRows}
              label={tl.rows}
              formatNumber={nf.format}
              className="min-w-0 flex-1 basis-[110px] md:min-w-[120px] md:flex-none md:basis-auto"
            />
            <button type="button" onClick={openFilter} className="pg-btn relative h-11 flex-shrink-0 px-3 text-xs uppercase md:h-10">
              <FiFilter size={14} aria-hidden="true" /> {L.table.filter}
              {activeFilterCount > 0 && (
                <span className="pg-line absolute -end-2 -top-2 grid h-5 w-5 place-items-center border-2 bg-[var(--pg-btn)] text-[11px] font-extrabold text-[var(--pg-on)]">{nf.format(activeFilterCount)}</span>
              )}
            </button>
          </div>

          <div role="tablist" aria-label={t.tabsAria} data-lenis-prevent className="pg-line pg-scroll flex gap-2 overflow-x-auto border-b-2 px-3 py-2.5 sm:px-4">
            {TABS.map((s) => (
              <TabBtn key={s} k={s} active={statusFilter === s} label={t.status[s]} count={statsReady ? nf.format(counts[s] || 0) : '…'} onSelect={setStatusFilter} />
            ))}
          </div>

          {activeChips.length > 0 && (
            <ActiveChips chips={activeChips} label={X.activeFilters} clearLabel={X.clearAll} onClearAll={resetFilters} />
          )}

          <div ref={listRef} aria-busy={busyAny}>
            {isDesktop ? (
              <div data-lenis-prevent className="pg-scroll overflow-x-auto">
                <table className="w-full min-w-[1000px] border-separate border-spacing-0 text-start">
                  <thead>
                    <tr>
                      <th scope="col" className="pg-th">{t.columns.order}</th>
                      <th scope="col" className="pg-th">{t.columns.customer}</th>
                      <th scope="col" className="pg-th">{t.columns.products}</th>
                      <th scope="col" className="pg-th">{t.columns.payment}</th>
                      <SortTh label={t.columns.date} active={sortBy === 'newest' || sortBy === 'oldest'} dir={sortBy === 'oldest' ? 'asc' : 'desc'} onClick={toggleDateSort} />
                      <SortTh label={t.columns.total} active={sortBy === 'highest' || sortBy === 'lowest'} dir={sortBy === 'lowest' ? 'asc' : 'desc'} onClick={togglePriceSort} />
                      <th scope="col" className="pg-th">{t.columns.status}</th>
                      <th scope="col" className="pg-th">{t.columns.actions}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {showSkeleton ? (
                      skeletonRows.map((i) => <SkeletonRow key={i} />)
                    ) : showError ? (
                      <tr><td colSpan={8}><ErrorState X={X} onRetry={refreshAll} /></td></tr>
                    ) : showEmpty ? (
                      <tr><td colSpan={8}><EmptyOrders title={emptyTitle} subtitle={emptySubtitle} actionLabel={emptyAction} onAction={resetAll} /></td></tr>
                    ) : (
                      paginated.map((o) => <OrderRow key={o.id} order={o} busy={busyIds.has(o.id)} {...rowProps} />)
                    )}
                  </tbody>
                </table>
              </div>
            ) : showSkeleton ? (
              <div className="grid gap-3 p-3 sm:grid-cols-2">
                {skeletonRows.slice(0, 4).map((i) => <SkeletonCard key={i} />)}
              </div>
            ) : showError ? (
              <ErrorState X={X} onRetry={refreshAll} />
            ) : showEmpty ? (
              <EmptyOrders title={emptyTitle} subtitle={emptySubtitle} actionLabel={emptyAction} onAction={resetAll} />
            ) : (
              <div className="grid gap-3 p-3 sm:grid-cols-2">
                {paginated.map((o) => <OrderCard key={o.id} order={o} busy={busyIds.has(o.id)} {...rowProps} />)}
              </div>
            )}
          </div>

          {filtered.length > 0 && (
            <div className="pg-gray pg-line flex flex-col items-center justify-between gap-3 border-t-2 px-4 py-3 sm:flex-row">
              <div className="flex flex-wrap items-center justify-center gap-3">
                <p aria-live="polite" className="pg-muted text-center text-xs font-bold">
                  {renderTpl(tl.showing, {
                    range: <b className={bold}>{nf.format(from)}–{nf.format(to)}</b>,
                    total: <b className={bold}>{nf.format(filtered.length)}</b>,
                    unit: t.unit ?? '',
                  })}
                </p>
                {loadingMore && (
                  <p role="status" className="pg-muted flex items-center gap-1.5 text-[11px] font-bold">
                    <FiRefreshCw size={12} className={spin} aria-hidden="true" /> {X.loadingMore}
                  </p>
                )}
              </div>
              {totalPages > 1 && <Pagination page={page} total={totalPages} onChange={setCurrentPage} labels={tl} formatNumber={nf.format} />}
            </div>
          )}
        </section>
      </div>

      {selectedOrder && (
        <DetailsModal
          order={selectedOrder}
          busy={busyIds.has(selectedOrder.id)}
          L={L}
          X={X}
          fm={fm}
          onClose={closeDetails}
          onCopy={handleCopy}
          onAccept={acceptSelected}
          onReject={rejectSelected}
          onOpenStatusModal={openStatusFromDetails}
        />
      )}

      {showFilterPanel && (
        <FilterPanel title={t.filter.title} note={t.filter.note} groups={filterGroups} onReset={resetFilters} onClose={closeFilter} labels={tl} />
      )}

      {statusOrder && (
        <StatusModal order={statusOrder} busy={busyIds.has(statusOrder.id)} L={L} onClose={closeStatus} onSelectStatus={selectNextStatus} />
      )}

      {guideOpen && <GuideModal X={X} lang={lang} onClose={closeGuide} onTry={guideTry} />}
    </div>
  );
};

export default memo(Orders);