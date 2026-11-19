import React, {
  useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef, useId, memo, Suspense, lazy,
} from 'react';
import {
  FiPackage, FiPlus, FiMinus, FiSearch, FiFilter, FiEdit3, FiTrash2, FiRefreshCw, FiCheckCircle,
  FiTag, FiX, FiLayers, FiAlertCircle, FiImage, FiChevronLeft, FiChevronRight, FiChevronUp,
  FiChevronDown, FiCheck, FiInfo, FiCompass, FiZap, FiHelpCircle, FiList, FiActivity,
} from 'react-icons/fi';
import gsap from 'gsap';
import Lenis from 'lenis';
import api from '../common/api/api';
import { EXTRAS_CSS, Toaster, toast } from '../components/user/UiExtras';
import {
  SEARCH_MAX, fmt, num, formatPrice, tpl, renderTpl,
  getCollator, sanitizeSearch, isSafeId, errText, upper, confirmDialog, useDarkMode, useEscape,
  useShopLocale,
} from '../components/shop/TableKit';
import { ensureShopAssets } from '../common/utils/shopFonts';
import {
  CONDITIONS, EMPTY_PRODUCT, STOCK_MAX, MAX_GALLERY_IMAGES, DEFAULT_DISCOUNT_TYPE, GALLERY_FIELD,
  resolveImageSrc, useResolvedImage, useResolvedLogo, rawShopLogoOf, imageListOf, specsToText,
  validateProduct, buildFormData, validateImageFile, MEDIA_ORIGIN,
} from '../common/utils/productutils';

ensureShopAssets();

const ProductModal = lazy(() => import('../components/user/ProductModal'));

const PG_CSS = `
.pg{--pg-bg:#f9fafb;--pg-card:#ffffff;--pg-ink:#04261a;--pg-muted:#4b6b5c;--pg-line:#04261a;--pg-shadow:#04261a;--pg-gray:#e8ebe9;--pg-dot:#04261a;--pg-accent:#10b981;--pg-btn:#059669;--pg-on:#ffffff;background:var(--pg-bg);color:var(--pg-ink)}
.dark .pg{--pg-bg:#141414;--pg-card:#2a2a2a;--pg-ink:#ffffff;--pg-muted:#a3a3a3;--pg-line:#000000;--pg-shadow:#000000;--pg-gray:#1e1e1e;--pg-dot:#000000;--pg-accent:#39ff88;--pg-btn:#39ff88;--pg-on:#022c22}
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
.pg-thumb{display:inline-flex;align-items:center;justify-content:center;flex:none;overflow:hidden;border:2px solid var(--pg-line);background:#ffffff}
.pg-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;background:var(--pg-card);color:var(--pg-ink);border:2px solid var(--pg-line);box-shadow:1px 1px 0 var(--pg-shadow);font-weight:700;cursor:pointer;white-space:nowrap;touch-action:manipulation;transition:transform .12s ease,box-shadow .12s ease}
.pg-btn:hover:not(:disabled){transform:translate(-1px,-1px);box-shadow:2px 2px 0 var(--pg-shadow)}
.pg-btn:active:not(:disabled){transform:translate(1px,1px);box-shadow:0 0 0 var(--pg-shadow)}
.pg-btn:disabled{opacity:.45;cursor:not-allowed}
.pg-btn-a,.pg-btn[aria-pressed="true"],.pg-btn[aria-selected="true"],.pg-btn[aria-current="page"]{background:var(--pg-btn);color:var(--pg-on)}
.pg-btn-danger:hover:not(:disabled){background:#ef4444;color:#fff}
.pg-btn:focus-visible,.pg-sort:focus-visible,.pg-link:focus-visible,.pg-focus:focus-visible{outline:3px solid var(--pg-accent);outline-offset:2px}
.pg-field{background:var(--pg-card);color:var(--pg-ink);border:2px solid var(--pg-line);box-shadow:1px 1px 0 var(--pg-shadow)}
.pg-field:focus,.pg-field:focus-within{outline:3px solid var(--pg-accent);outline-offset:2px}
.pg-field::placeholder{color:var(--pg-muted);opacity:.8}
.pg-th{background:var(--pg-gray);border-bottom:2px solid var(--pg-line);padding:12px;text-align:start;font-size:12px;font-weight:800;text-transform:uppercase;white-space:nowrap}
.pg-td{border-top:2px dotted var(--pg-dot)}
tbody tr:first-child .pg-td{border-top:0}
.pg-tr{transition:background-color .12s ease;content-visibility:auto;contain-intrinsic-size:auto 60px}
.pg-tr:hover{background:var(--pg-gray)}
.pg-low td:first-child{box-shadow:inset 5px 0 0 #facc15}
.pg-out td:first-child{box-shadow:inset 5px 0 0 #ef4444}
.pg[dir="rtl"] .pg-low td:first-child{box-shadow:inset -5px 0 0 #facc15}
.pg[dir="rtl"] .pg-out td:first-child{box-shadow:inset -5px 0 0 #ef4444}
.pg-row-card{content-visibility:auto;contain-intrinsic-size:auto 200px}
.pg-card-low{border-inline-start:6px solid #facc15}
.pg-card-out{border-inline-start:6px solid #ef4444}
.pg-zoom{cursor:zoom-in;display:inline-flex;flex:none;border-radius:9999px}
.pg-zoom:disabled{cursor:default}
.pg-zoom:hover:not(:disabled) img{transform:scale(1.06)}
.pg-zoom img{transition:transform .15s ease}
.pg-link{cursor:pointer}
.pg-scroll{scrollbar-width:thin;scrollbar-color:var(--pg-accent) transparent}
.pg-scroll::-webkit-scrollbar{width:6px;height:6px}
.pg-scroll::-webkit-scrollbar-track{background:transparent}
.pg-scroll::-webkit-scrollbar-thumb{background:var(--pg-accent);border:1px solid var(--pg-line)}
.pg-spin{border:4px solid var(--pg-accent);border-top-color:transparent;border-radius:50%;animation:pgSpin .8s linear infinite}
@keyframes pgSpin{to{transform:rotate(360deg)}}
.pg-skel{background-color:var(--pg-gray);background-image:linear-gradient(90deg,transparent 0,rgba(255,255,255,.55) 50%,transparent 100%);background-repeat:no-repeat;background-size:60% 100%;background-position:-100% 0;animation:pgShimmer 1.2s ease-in-out infinite}
.dark .pg-skel{background-image:linear-gradient(90deg,transparent 0,rgba(255,255,255,.08) 50%,transparent 100%)}
@keyframes pgShimmer{from{background-position:-100% 0}to{background-position:200% 0}}
@keyframes pgFade{from{opacity:0}to{opacity:1}}
@keyframes pgIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@keyframes pgGlow{0%,100%{opacity:1}50%{opacity:.55}}
.pg-fade{animation:pgFade .2s ease-out both}
.pg-in{animation:pgIn .18s ease-out both}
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
.pg-il-dash{fill:none;stroke:var(--pg-muted);stroke-width:1.6;stroke-dasharray:3 3}
.pg-il-coin-dash{fill:none;stroke:var(--pg-line);stroke-width:1.5;stroke-dasharray:2.5 2.5}
.pg-il-spark-a{fill:#facc15;stroke:var(--pg-line);stroke-width:1.5;stroke-linejoin:round}
.pg-il-spark-b{fill:#fb7185;stroke:var(--pg-line);stroke-width:1.5;stroke-linejoin:round}
.pg-il-box{fill:none;stroke:var(--pg-line);stroke-width:2}
.pg-float{animation:pgFloat 3.4s ease-in-out infinite}
.pg-float-b{animation:pgFloat 4.4s ease-in-out infinite reverse}
@keyframes pgFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
@media (prefers-reduced-motion:reduce){.pg-btn,.pg-lift,.pg-tr,.pg-zoom img{transition:none}.pg-fade,.pg-in,.pg-spin,.pg-skel,.pg-float,.pg-float-b,.pg-glow{animation:none}}
`;

const STYLE_EL = <style>{PG_CSS + EXTRAS_CSS}</style>;

const TONES = { sky: '#22d3ee', am: '#facc15', ro: '#fb7185', vi: '#a3e635', te: '#2dd4bf', em: '#34d399' };
const AMBER_STYLE = Object.freeze({ background: TONES.am });
const SAFE_AREA_STYLE = Object.freeze({ paddingBottom: 'env(safe-area-inset-bottom, 0px)' });
const BANNER_STYLE = Object.freeze({ borderInlineStart: '8px solid var(--pg-accent)' });
const ACCENT_BORDER_STYLE = Object.freeze({ borderColor: 'var(--pg-accent)' });
const ROW_OPTIONS = [5, 10, 25, 50];
const EMPTY_LIST = [];
const IMAGES_ACCEPT = 'image/jpeg,image/png,image/webp';
const IMAGE_MB = 5;
const FIRST_SIZE = 25;
const PAGE_SIZE = 200;
const MAX_PAGES = 10;
const INDEX_TEXT_MAX = 1000;
const ILLUSTRATION_ROWS = [58, 74, 90];
const COIN_Y = [132, 122, 112];
const MAX_PRECONNECT = 3;
const ROW_KEYS = ['content', 'items', 'data', 'products', 'results', 'rows'];
const PRODUCTS_API = '/api/shops/products';
const SEARCH_DEBOUNCE_MS = 300;
const ANIMATED_ROWS_MAX = 14;
const ROWS_STORAGE_KEY = 'shopProductsRows';
const STOCK_STEPS = [-10, -1, 1, 10];
const DESKTOP_QUERY = '(min-width: 1100px)';
const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';
const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

const EXTRA = {
  en: {
    all: 'All',
    discountFilter: 'Discount',
    discounted: 'Discounted',
    noDiscount: 'No discount',
    imageFilter: 'Image',
    withImage: 'With image',
    withoutImage: 'Without image',
    priceRange: 'Price range',
    stockRange: 'Stock quantity',
    min: 'Min',
    max: 'Max',
    loadingMore: 'Loading more…',
    partialSaved: 'Product details were saved, but updating the images failed',
    attention: '{n} products need restocking',
    showOut: 'Out of stock',
    showLow: 'Low stock',
    sortBy: 'Sort by',
    clearAll: 'Clear all',
    clearFilters: 'Clear filters',
    searchHint: 'Press / to search',
    activeFilters: 'Active filters',
    help: 'Page guide',
    bannerTitle: 'New: manage all your products from one clear page',
    bannerText: 'Restock what is running low first, then take a quick tour of search, filters, images and stock.',
    bannerBtn: 'Quick tour',
    guideTitle: 'Products guide',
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
    all: 'الكل',
    discountFilter: 'الخصم',
    discounted: 'عليه خصم',
    noDiscount: 'بدون خصم',
    imageFilter: 'الصورة',
    withImage: 'بصورة',
    withoutImage: 'بدون صورة',
    priceRange: 'نطاق السعر',
    stockRange: 'كمية المخزون',
    min: 'الأدنى',
    max: 'الأقصى',
    loadingMore: 'جارٍ تحميل المزيد…',
    partialSaved: 'تم حفظ بيانات المنتج لكن تعذر تحديث الصور',
    attention: '{n} منتجات تحتاج إلى إعادة تخزين',
    showOut: 'نفد المخزون',
    showLow: 'مخزون منخفض',
    sortBy: 'ترتيب حسب',
    clearAll: 'مسح الكل',
    clearFilters: 'مسح الفلاتر',
    searchHint: 'اضغط / للبحث',
    activeFilters: 'الفلاتر النشطة',
    help: 'دليل الصفحة',
    bannerTitle: 'جديد: أدر كل منتجاتك من صفحة واحدة واضحة',
    bannerText: 'ابدأ بتعويض ما يوشك على النفاد، ثم افتح جولة سريعة تشرح البحث والفلاتر والصور والمخزون.',
    bannerBtn: 'جولة سريعة',
    guideTitle: 'دليل المنتجات',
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
  fr: {
    all: 'Tous',
    discountFilter: 'Remise',
    discounted: 'En promotion',
    noDiscount: 'Sans remise',
    imageFilter: 'Image',
    withImage: 'Avec image',
    withoutImage: 'Sans image',
    priceRange: 'Fourchette de prix',
    stockRange: 'Quantité en stock',
    min: 'Min',
    max: 'Max',
    loadingMore: 'Chargement…',
    partialSaved: "Les détails du produit ont été enregistrés, mais la mise à jour des images a échoué",
    attention: '{n} produits à réapprovisionner',
    showOut: 'Rupture de stock',
    showLow: 'Stock faible',
    sortBy: 'Trier par',
    clearAll: 'Tout effacer',
    clearFilters: 'Effacer les filtres',
    searchHint: 'Appuyez sur / pour rechercher',
    activeFilters: 'Filtres actifs',
  },
};

const GUIDE = [
  {
    key: 'intro', art: 'intro', icon: FiCompass, tone: 'em', act: null,
    en: {
      title: 'Welcome to your products',
      what: 'Every product in one place: photo, name, category, condition, price, discount and how many are left in stock.',
      how: 'You never need to hunt for a product. Items that are running low or sold out are always highlighted first.',
    },
    ar: {
      title: 'أهلًا بك في منتجاتك',
      what: 'كل منتجاتك في مكان واحد: الصورة والاسم والفئة والحالة والسعر والخصم وعدد القطع المتبقية في المخزون.',
      how: 'لا تحتاج للبحث عن أي منتج. المنتجات التي توشك على النفاد أو نفدت تظهر دائمًا في المقدمة.',
    },
  },
  {
    key: 'stats', art: 'stats', icon: FiActivity, tone: 'te', act: 'low',
    en: {
      title: 'Summary cards and restock alert',
      what: 'Total, in stock, new and used products. When items run low or sell out, a yellow alert shows how many, with buttons for each.',
      how: 'See what needs restocking in a second. Tap Low stock or Out of stock to list exactly those products.',
    },
    ar: {
      title: 'بطاقات الملخص وتنبيه المخزون',
      what: 'إجمالي المنتجات والمتوفرة والجديدة والمستعملة. وعندما توشك منتجات على النفاد أو تنفد يظهر تنبيه أصفر بعددها مع زر لكل حالة.',
      how: 'تعرف ما يحتاج تعويضًا في ثانية. اضغط مخزون منخفض أو نفد المخزون لعرض هذه المنتجات فقط.',
    },
  },
  {
    key: 'search', art: 'search', icon: FiSearch, tone: 'sky', act: 'search',
    en: {
      title: 'Search, sort and rows',
      what: 'Search by name, category, description or specification. Sort by name, price or stock, and choose how many rows to show.',
      how: 'Find any product in seconds. Press the / key on a keyboard to jump to search. Your rows choice is remembered.',
    },
    ar: {
      title: 'البحث والترتيب والصفوف',
      what: 'ابحث بالاسم أو الفئة أو الوصف أو المواصفات. رتّب حسب الاسم أو السعر أو المخزون، واختر عدد الصفوف.',
      how: 'تجد أي منتج في ثوانٍ. اضغط مفتاح / في لوحة المفاتيح للانتقال إلى البحث. ويُحفظ اختيارك لعدد الصفوف.',
    },
  },
  {
    key: 'filters', art: 'filters', icon: FiFilter, tone: 'am', act: 'filter',
    en: {
      title: 'Filters and condition tabs',
      what: 'Tabs show new, used and refurbished products with a count. The Filter button adds category, stock, discount, image, price and quantity filters, shown as chips you can remove.',
      how: 'Narrow a long list to exactly what you need, like discounted products without an image, then clear everything in one tap.',
    },
    ar: {
      title: 'الفلاتر وتبويبات الحالة',
      what: 'تعرض التبويبات المنتجات الجديدة والمستعملة والمجددة مع عددها. وزر الفلتر يضيف الفئة والمخزون والخصم والصورة والسعر والكمية كشارات يمكن إزالتها.',
      how: 'تضيّق القائمة الطويلة إلى ما تحتاجه فقط، مثل المنتجات المخفضة بلا صورة، ثم تمسح كل شيء بضغطة.',
    },
  },
  {
    key: 'list', art: 'list', icon: FiList, tone: 'vi', act: null,
    en: {
      title: 'Products table and cards',
      what: 'On a computer you see a table. On a phone each product is a card. Low stock has a yellow edge and sold out has a red edge.',
      how: 'Tap a product photo to see all its images in a large preview.',
    },
    ar: {
      title: 'جدول المنتجات والبطاقات',
      what: 'على الكمبيوتر ترى جدولًا، وعلى الهاتف يظهر كل منتج في بطاقة. المخزون المنخفض له حافة صفراء والنافد له حافة حمراء.',
      how: 'اضغط على صورة المنتج لرؤية كل صوره في معاينة كبيرة.',
    },
  },
  {
    key: 'actions', art: 'actions', icon: FiZap, tone: 'ro', act: null,
    en: {
      title: 'Stock, images, edit and delete',
      what: 'Each product has buttons to update stock quickly, manage images, edit details and delete it.',
      how: 'Change stock with plus and minus steps in one tap. Deleting asks you to confirm first, so nothing is lost by mistake.',
    },
    ar: {
      title: 'المخزون والصور والتعديل والحذف',
      what: 'لكل منتج أزرار لتحديث المخزون بسرعة وإدارة الصور وتعديل التفاصيل والحذف.',
      how: 'غيّر المخزون بخطوات زائد وناقص بضغطة واحدة. ويُطلب منك التأكيد قبل الحذف حتى لا يضيع شيء بالخطأ.',
    },
  },
  {
    key: 'add', art: 'add', icon: FiPlus, tone: 'em', act: 'add',
    en: {
      title: 'Add a new product',
      what: 'The Add product button opens a form for the name, description, price, category, stock, condition, discount and photos.',
      how: 'Add a product in a minute. The page refreshes by itself every time, so your new product shows up right away.',
    },
    ar: {
      title: 'إضافة منتج جديد',
      what: 'يفتح زر إضافة منتج نموذجًا للاسم والوصف والسعر والفئة والمخزون والحالة والخصم والصور.',
      how: 'تضيف منتجًا في دقيقة. وتتحدث الصفحة تلقائيًا بعد كل إضافة، فيظهر منتجك الجديد فورًا.',
    },
  },
];

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

const toDecimal = (v) => {
  const s = v
    .replace(/[٠-٩]/g, (d) => ARABIC_DIGITS.indexOf(d))
    .replace(/٫/g, '.')
    .replace(/[^\d.]/g, '');
  const dot = s.indexOf('.');
  const cleaned = dot === -1 ? s : `${s.slice(0, dot + 1)}${s.slice(dot + 1).replace(/\./g, '')}`;
  return cleaned.slice(0, 9);
};

const parseBound = (s) => {
  if (s === '' || s === '.') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

const rowsOf = (raw) => {
  if (Array.isArray(raw)) return raw;
  if (!raw || typeof raw !== 'object') return EMPTY_LIST;
  for (const k of ROW_KEYS) {
    const v = raw[k];
    if (Array.isArray(v)) return v;
    if (v && typeof v === 'object' && Array.isArray(v.content)) return v.content;
  }
  return EMPTY_LIST;
};

const isDeletedFlag = (v) => v === true || String(v).toLowerCase() === 'true';

const FLOAT_BASE = 'pg-muted pointer-events-none absolute start-3 z-[1] max-w-[calc(100%-1.5rem)] -translate-y-1/2 truncate px-1 font-bold transition-all duration-150 motion-reduce:transition-none';
const FLOAT_REST = 'top-1/2 text-sm group-focus-within:top-0 group-focus-within:text-[11px] group-focus-within:uppercase group-focus-within:bg-[var(--pg-card)] group-focus-within:text-[color:var(--pg-accent)]';
const FLOAT_UP = 'top-0 text-[11px] uppercase bg-[var(--pg-card)] group-focus-within:text-[color:var(--pg-accent)]';

const NEW_PRODUCT = { ...EMPTY_PRODUCT, images: [] };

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

const useLockScroll = () => {
  useEffect(() => {
    const prev = document.body.style.overflow;
    lockCount += 1;
    document.body.style.overflow = 'hidden';
    return () => {
      lockCount = Math.max(0, lockCount - 1);
      if (lockCount === 0) document.body.style.overflow = prev;
    };
  }, []);
};

const useFocusTrap = (ref) => {
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const prev = document.activeElement;
    const list = () => [...el.querySelectorAll(FOCUSABLE)];
    if (!el.contains(document.activeElement)) (list()[0] || el).focus({ preventScroll: true });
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

const confirmPaused = async (options) => {
  activeLenis?.stop();
  try {
    return await confirmDialog(options);
  } finally {
    activeLenis?.start();
  }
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

const originsOf = (srcs) => {
  const out = new Set();
  if (MEDIA_ORIGIN && MEDIA_ORIGIN !== window.location.origin) out.add(MEDIA_ORIGIN);
  for (const s of srcs) {
    if (out.size >= MAX_PRECONNECT) break;
    if (typeof s !== 'string' || !/^https?:\/\//i.test(s)) continue;
    try {
      const o = new URL(s).origin;
      if (o !== window.location.origin) out.add(o);
    } catch {}
  }
  return [...out];
};

const usePreconnect = (srcs) => {
  const key = useMemo(() => originsOf(srcs).join('|'), [srcs]);
  useEffect(() => {
    if (!key) return undefined;
    const links = key.split('|').map((href) => {
      const link = document.createElement('link');
      link.rel = 'preconnect';
      link.href = href;
      document.head.appendChild(link);
      return link;
    });
    return () => links.forEach((l) => l.remove());
  }, [key]);
};

const Tile = memo(({ icon: Icon, tone = 'em', className = 'h-9 w-9', size = 16 }) => (
  <span className={`pg-tile ${className}`} style={{ background: TONES[tone] || TONES.em }}>
    <Icon size={size} aria-hidden="true" />
  </span>
));

const ProductsIllustration = memo(() => (
  <svg
    viewBox="0 0 240 180"
    className="h-36 w-auto sm:h-48"
    role="presentation"
    aria-hidden="true"
    focusable="false"
  >
    <defs>
      <path id="pg-il-spark" d="M0 -9 L2.5 -2.5 L9 0 L2.5 2.5 L0 9 L-2.5 2.5 L-9 0 L-2.5 -2.5 Z" />
    </defs>

    <ellipse className="pg-il-blob" cx="120" cy="104" rx="104" ry="68" />

    <rect className="pg-il-shadow" x="64" y="30" width="84" height="112" />
    <rect className="pg-il-card" x="58" y="24" width="84" height="112" />
    <rect className="pg-il-accent" x="58" y="24" width="84" height="20" />
    <rect className="pg-il-ink" x="68" y="31" width="30" height="6" />

    {ILLUSTRATION_ROWS.map((y) => (
      <g key={y}>
        <rect className="pg-il-bar" x="68" y={y} width="36" height="6" />
        <rect className="pg-il-bar" x="112" y={y} width="22" height="6" />
      </g>
    ))}
    <line className="pg-il-dash" x1="68" y1="108" x2="132" y2="108" />
    <rect className="pg-il-accent" x="68" y="114" width="64" height="12" />

    <g className="pg-float">
      {COIN_Y.map((y) => (
        <rect key={y} className="pg-il-amber" x="162" y={y} width="48" height="10" />
      ))}
      <ellipse className="pg-il-amber" cx="186" cy="112" rx="24" ry="7" />
      <ellipse className="pg-il-coin-dash" cx="186" cy="112" rx="12" ry="3.5" />
    </g>

    <g className="pg-float-b">
      <circle className="pg-il-amber" cx="196" cy="78" r="11" />
      <circle className="pg-il-coin-dash" cx="196" cy="78" r="5.5" />
      <use href="#pg-il-spark" className="pg-il-spark-a" transform="translate(30 44)" />
      <use href="#pg-il-spark" className="pg-il-spark-b" transform="translate(172 36) scale(.7)" />
      <use href="#pg-il-spark" className="pg-il-spark-a" transform="translate(224 112) scale(.5)" />
    </g>

    <rect className="pg-il-box" x="24" y="112" width="10" height="10" />
    <circle className="pg-il-accent" cx="40" cy="150" r="5" />
  </svg>
));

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
          <rect className={['pg-il-amber', 'pg-il-rose', 'pg-il-accent'][i]} x="28" y={y} width="6" height="18" />
          <circle className="pg-il-sky" cx="52" cy={y + 9} r="7" />
          <rect className="pg-il-bar" x="66" y={y + 2} width="52" height="6" />
          <rect className="pg-il-bar" x="66" y={y + 11} width="30" height="4" />
          <rect className={['pg-il-amber', 'pg-il-rose', 'pg-il-accent'][i]} x="134" y={y + 3} width="44" height="12" />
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
      <rect className="pg-il-accent" x="40" y="58" width="48" height="20" />
      <rect className="pg-il-sky" x="94" y="58" width="24" height="20" />
      <rect className="pg-il-amber" x="124" y="58" width="24" height="20" />
      <rect className="pg-il-rose" x="154" y="58" width="20" height="20" />
      <g className="pg-float"><circle className="pg-il-amber" cx="204" cy="40" r="12" /></g>
      <g className="pg-float-b"><rect className="pg-il-vio" x="190" y="86" width="30" height="24" /></g>
    </>
  ),
  add: (
    <>
      <rect className="pg-il-shadow" x="56" y="30" width="110" height="96" />
      <rect className="pg-il-card" x="50" y="24" width="110" height="96" />
      <rect className="pg-il-accent" x="50" y="24" width="110" height="16" />
      <rect className="pg-il-bar" x="62" y="52" width="86" height="8" />
      <rect className="pg-il-bar" x="62" y="68" width="60" height="8" />
      <rect className="pg-il-sky" x="62" y="86" width="26" height="22" />
      <rect className="pg-il-amber" x="94" y="86" width="26" height="22" />
      <g className="pg-float"><circle className="pg-il-accent" cx="190" cy="52" r="16" /><path className="pg-il-ln" d="M190 44 v16 M182 52 h16" /></g>
    </>
  ),
};

const GuideArt = memo(({ kind, className = '' }) => (
  <svg viewBox="0 0 240 140" className={className} role="presentation" aria-hidden="true" focusable="false">
    <ellipse className="pg-il-blob" cx="120" cy="76" rx="108" ry="58" />
    {ART[kind] || ART.intro}
  </svg>
));

const Empty = memo(({ title, subtitle, actionLabel, onAction }) => (
  <div className="flex flex-col items-center gap-3 px-4 py-10 text-center sm:py-14">
    <ProductsIllustration />
    <p className="text-base font-extrabold">{title}</p>
    <p className="pg-muted max-w-sm text-xs font-semibold leading-relaxed sm:text-sm">{subtitle}</p>
    {actionLabel && (
      <button type="button" onClick={onAction} className="pg-btn pg-btn-a mt-1 h-11 px-4 text-xs uppercase">
        <FiRefreshCw size={14} aria-hidden="true" /> {actionLabel}
      </button>
    )}
  </div>
));

const StatCard = memo(({ label, value, description, icon, tone, skeleton }) => (
  <div className="pg-card pg-lift flex min-w-0 items-center gap-2.5 p-3 sm:gap-3 sm:p-5">
    <Tile icon={icon} tone={tone} className="h-10 w-10 sm:h-12 sm:w-12" size={18} />
    <div className="min-w-0">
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
  const text = label || '{n}';
  const options = useMemo(() => {
    const list = ROW_OPTIONS.includes(value) ? ROW_OPTIONS : [...ROW_OPTIONS, value].sort((a, b) => a - b);
    return list.map((n) => ({ value: n, label: tpl(text, { n: formatNumber(n) }) }));
  }, [value, text, formatNumber]);
  const handle = useCallback((n) => {
    if (ROW_OPTIONS.includes(n)) onChange(n);
  }, [onChange]);
  return (
    <Dropdown
      value={value}
      options={options}
      onChange={handle}
      ariaLabel={tpl(text, { n: '' }).trim()}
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
    <nav aria-label={labels.paginationAria || 'Pagination'} className="flex flex-wrap items-center justify-center gap-1.5">
      <button type="button" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label={labels.prev || 'Previous'} className="pg-btn h-10 w-10 md:h-9 md:w-9">
        <FiChevronLeft size={14} className="rtl:rotate-180" aria-hidden="true" />
      </button>
      {pages.map((p) => (typeof p === 'string'
        ? <span key={p} className="pg-muted px-1 text-xs font-bold" aria-hidden="true">…</span>
        : (
          <button key={p} type="button" onClick={() => onChange(p)} aria-current={p === page ? 'page' : undefined} className="pg-btn h-10 min-w-[40px] px-2 text-xs tabular-nums md:h-9 md:min-w-[36px]">
            {formatNumber(p)}
          </button>
        )))}
      <button type="button" disabled={page >= total} onClick={() => onChange(page + 1)} aria-label={labels.next || 'Next'} className="pg-btn h-10 w-10 md:h-9 md:w-9">
        <FiChevronRight size={14} className="rtl:rotate-180" aria-hidden="true" />
      </button>
    </nav>
  );
});

const Overlay = memo(({ onClose, children }) => {
  useLockScroll();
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
    <div ref={ref} tabIndex={-1} data-lenis-prevent className="fixed inset-0 z-[1000] flex items-end justify-center p-0 outline-none sm:items-center sm:p-4">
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

        <div className="pg-scroll min-h-0 flex-1 overflow-y-auto">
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

const RangeFields = memo(({ label, minValue, maxValue, onMin, onMax, X }) => {
  const changeMin = useCallback((e) => onMin(toDecimal(e.target.value)), [onMin]);
  const changeMax = useCallback((e) => onMax(toDecimal(e.target.value)), [onMax]);
  return (
    <div className="grid grid-cols-2 gap-2.5">
      <input
        type="text"
        inputMode="decimal"
        dir="ltr"
        autoComplete="off"
        maxLength={9}
        value={minValue}
        placeholder={X.min}
        aria-label={`${label}: ${X.min}`}
        onChange={changeMin}
        className="pg-field h-11 w-full px-3 text-center text-xs font-bold tabular-nums"
      />
      <input
        type="text"
        inputMode="decimal"
        dir="ltr"
        autoComplete="off"
        maxLength={9}
        value={maxValue}
        placeholder={X.max}
        aria-label={`${label}: ${X.max}`}
        onChange={changeMax}
        className="pg-field h-11 w-full px-3 text-center text-xs font-bold tabular-nums"
      />
    </div>
  );
});

const FilterPanel = memo(({ title, note, groups, onReset, onClose, labels, X }) => {
  useEscape(onClose);
  useLockScroll();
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
    <div data-lenis-prevent className="fixed inset-0 z-[1000] flex justify-end">
      <div className="pg-fade absolute inset-0 bg-black/60" onClick={onClose} aria-hidden="true" />
      <aside ref={panelRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className="pg-card relative flex h-full w-full max-w-sm flex-col border-y-0 border-e-0 outline-none !shadow-none">
        <div className="pg-gray pg-line flex items-center justify-between gap-3 border-b-2 px-5 py-4">
          <h3 className="text-sm font-extrabold uppercase">{title}</h3>
          <button type="button" onClick={onClose} aria-label={labels.close || 'Close'} className="pg-btn h-10 w-10"><FiX size={15} aria-hidden="true" /></button>
        </div>
        <div className="pg-scroll flex-1 space-y-5 overflow-y-auto p-5 pb-24">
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
              {g.kind === 'range' && (
                <RangeFields label={g.title} minValue={g.min} maxValue={g.max} onMin={g.onMin} onMax={g.onMax} X={X} />
              )}
            </fieldset>
          ))}
        </div>
        <div className="pg-line grid grid-cols-2 gap-2.5 border-t-2 p-4" style={SAFE_AREA_STYLE}>
          <button type="button" onClick={onReset} className="pg-btn h-11 text-xs uppercase">{labels.reset || 'Reset'}</button>
          <button type="button" onClick={onClose} className="pg-btn pg-btn-a h-11 text-xs uppercase">{labels.apply || 'Apply'}</button>
        </div>
      </aside>
    </div>
  );
});

const LOW_STOCK = 5;
const TABS = ['all', ...CONDITIONS];
const UPLOAD_CONFIG = { timeout: 120_000 };

const uploadErrText = (err, u) => {
  const status = err?.response?.status;
  if (status === 413) return u.tooLarge;
  if (status === 415) return u.unsupported;
  if (err?.code === 'ECONNABORTED') return u.timeout;
  return errText(err);
};

const COND_DOT = { NEW: 'bg-emerald-500', USED: 'bg-amber-400', REFURBISHED: 'bg-blue-500' };
const STOCK_FILTER_KEYS = ['all', 'in', 'low', 'out'];
const SORT_KEYS = ['name', 'highest_price', 'lowest_price', 'highest_stock', 'lowest_stock'];

const IMAGES_TEXT = {
  ar: {
    addImages: 'إدارة الصور',
    title: 'صور المنتج',
    current: 'الصور الحالية',
    none: 'لا توجد صور بعد',
    newImages: 'صور جديدة',
    choose: 'اختيار صور',
    drop: 'اسحب الصور هنا أو اختر ملفات',
    hint: 'JPG أو PNG أو WEBP — حتى {mb} ميجابايت للصورة',
    count: '{n} / {max} صور',
    remove: 'إزالة',
    removeCurrent: 'حذف الصورة',
    keepOne: 'يجب أن يحتفظ المنتج بصورة واحدة على الأقل',
    cover: 'الغلاف',
    imageN: 'صورة {n}',
    max: 'الحد الأقصى {n} صور للمنتج',
    upload: 'رفع الصور',
    uploading: 'جارٍ الرفع…',
    cancel: 'إلغاء',
    close: 'إغلاق',
    success: 'تمت إضافة الصور',
    fail: 'تعذر رفع الصور',
    removed: 'تم حذف الصورة',
    removeFail: 'تعذر حذف الصورة',
  },
  en: {
    addImages: 'Manage images',
    title: 'Product images',
    current: 'Current images',
    none: 'No images yet',
    newImages: 'New images',
    choose: 'Choose images',
    drop: 'Drag images here or choose files',
    hint: 'JPG, PNG or WEBP — up to {mb} MB each',
    count: '{n} / {max} images',
    remove: 'Remove',
    removeCurrent: 'Delete image',
    keepOne: 'A product must keep at least one image',
    cover: 'Cover',
    imageN: 'Image {n}',
    max: 'A product can have up to {n} images',
    upload: 'Upload images',
    uploading: 'Uploading…',
    cancel: 'Cancel',
    close: 'Close',
    success: 'Images added',
    fail: 'Could not upload images',
    removed: 'Image deleted',
    removeFail: 'Could not delete image',
  },
};

const stockMeta = (n, s) => {
  if (n <= 0) return { label: s.out, dot: 'bg-red-500' };
  if (n <= LOW_STOCK) return { label: s.low, dot: 'bg-amber-400' };
  return { label: s.in, dot: 'bg-emerald-500' };
};

const normalize = (p) => {
  const price = num(p.price);
  const apiFinal = num(p.finalPrice);
  const images = imageListOf(p);
  return {
    ...p,
    condition: upper(p.condition),
    stock: Math.max(0, num(p.stock ?? p.stockQuantity)),
    price,
    finalPrice: apiFinal > 0 && apiFinal < price ? apiFinal : price,
    discountType: p.discountType || null,
    discountValue: num(p.discountValue),
    specifications: Array.isArray(p.specifications)
      ? p.specifications.filter(Boolean)
      : typeof p.specifications === 'string'
        ? p.specifications.split(/[\n,،]/).map((s) => s.trim()).filter(Boolean)
        : [],
    images,
    image: images[0] || '',
    shopLogo: rawShopLogoOf(p),
  };
};

const normalizeList = (list) => {
  const seen = new Set();
  const out = [];
  for (const p of list) {
    if (!p || typeof p !== 'object' || !isSafeId(p.id) || isDeletedFlag(p.deleted)) continue;
    const key = String(p.id);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(normalize(p));
  }
  return out;
};

const mergeProducts = (prev, next, locked) => {
  if (!locked.size) return next;
  const byId = new Map(prev.map((p) => [p.id, p]));
  const out = [];
  for (const n of next) {
    if (locked.has(n.id)) {
      const kept = byId.get(n.id);
      if (kept) out.push(kept);
    } else out.push(n);
  }
  return out;
};

const productPath = (id) => `${PRODUCTS_API}/${encodeURIComponent(id)}`;

const ProductThumb = memo(({ raw, alt = '', className = 'w-12 h-12', iconSize = 18, round = true }) => {
  const { src, failed, onError } = useResolvedImage(raw);
  const shape = round ? 'rounded-full' : '';

  if (!src || failed) {
    return (
      <span className={`pg-tile ${shape} ${className}`}>
        <FiImage size={iconSize} aria-hidden="true" />
      </span>
    );
  }

  return (
    <span className={`pg-thumb ${shape} ${className}`}>
      <img
        key={src}
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        draggable={false}
        referrerPolicy="no-referrer"
        onError={onError}
        className={`h-full w-full ${round ? 'object-cover' : 'object-contain'}`}
      />
    </span>
  );
});

const ShopLogo = memo(({ raw, alt = '', className = 'w-14 h-14', iconSize = 22 }) => {
  const { src, failed, onError, onLoad } = useResolvedLogo(raw);

  if (!src || failed) {
    return (
      <span className={`pg-tile ${className}`}>
        <FiPackage size={iconSize} aria-hidden="true" />
      </span>
    );
  }

  return (
    <span className={`pg-thumb ${className}`}>
      <img
        key={src}
        src={src}
        alt={alt}
        decoding="async"
        draggable={false}
        referrerPolicy="no-referrer"
        onLoad={onLoad}
        onError={onError}
        className="h-full w-full object-contain"
      />
    </span>
  );
});

const ImagePreview = memo(({ product, labels, onClose }) => {
  useEscape(onClose);
  const images = product.images.length ? product.images : EMPTY_LIST;
  const [index, setIndex] = useState(0);
  const safeIndex = Math.min(index, Math.max(0, images.length - 1));
  const { src, failed, onError } = useResolvedImage(images[safeIndex]);
  const [loaded, setLoaded] = useState(false);
  const onLoad = useCallback(() => setLoaded(true), []);
  const imgRef = useCallback((el) => {
    if (el && el.complete && el.naturalWidth > 0) setLoaded(true);
  }, []);
  const title = product.name || '';
  const multiple = images.length > 1;

  const prev = useCallback(() => setIndex((i) => (i <= 0 ? images.length - 1 : i - 1)), [images.length]);
  const next = useCallback(() => setIndex((i) => (i >= images.length - 1 ? 0 : i + 1)), [images.length]);

  useEffect(() => { setLoaded(false); }, [src]);

  useEffect(() => {
    if (!multiple) return undefined;
    const onKey = (e) => {
      const rtl = document.documentElement.dir === 'rtl';
      if (e.key === 'ArrowLeft') (rtl ? next : prev)();
      else if (e.key === 'ArrowRight') (rtl ? prev : next)();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [multiple, prev, next]);

  return (
    <Overlay onClose={onClose}>
      <div data-panel role="dialog" aria-modal="true" aria-label={title} style={SAFE_AREA_STYLE} className="pg-card relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden">
        <div className="pg-gray pg-line flex flex-shrink-0 items-center justify-between gap-3 border-b-2 px-5 py-3">
          <h3 className="min-w-0 truncate text-sm font-extrabold uppercase">{title || '—'}</h3>
          <div className="flex flex-shrink-0 items-center gap-2">
            {multiple && <span className="pg-muted text-[11px] font-bold tabular-nums" dir="ltr">{safeIndex + 1} / {images.length}</span>}
            <button type="button" onClick={onClose} aria-label={labels.close || 'Close'} className="pg-btn h-10 w-10"><FiX size={15} aria-hidden="true" /></button>
          </div>
        </div>
        <div data-lenis-prevent className="relative flex min-h-[220px] flex-1 items-center justify-center overflow-auto bg-white p-3">
          {src && !failed ? (
            <img
              key={src}
              ref={imgRef}
              src={src}
              alt={title}
              decoding="async"
              draggable={false}
              referrerPolicy="no-referrer"
              onLoad={onLoad}
              onError={onError}
              className={`max-h-[72vh] max-w-full object-contain transition-opacity duration-200 motion-reduce:transition-none ${loaded ? 'opacity-100' : 'opacity-0'}`}
            />
          ) : (
            <span className="pg-tile h-20 w-20 rounded-full"><FiImage size={36} aria-hidden="true" /></span>
          )}
          {src && !failed && !loaded && <div className="pg-spin absolute h-8 w-8" aria-hidden="true" />}
          {multiple && (
            <>
              <button type="button" onClick={prev} aria-label={labels.prev || 'Previous'} className="pg-btn absolute start-2 top-1/2 h-11 w-11 -translate-y-1/2">
                <FiChevronLeft size={16} className="rtl:rotate-180" aria-hidden="true" />
              </button>
              <button type="button" onClick={next} aria-label={labels.next || 'Next'} className="pg-btn absolute end-2 top-1/2 h-11 w-11 -translate-y-1/2">
                <FiChevronRight size={16} className="rtl:rotate-180" aria-hidden="true" />
              </button>
            </>
          )}
        </div>
      </div>
    </Overlay>
  );
});

const Pill = memo(({ dot, children }) => (
  <span className="pg-chip !py-0.5">
    <span className={`pg-line h-2.5 w-2.5 border ${dot}`} />
    {children}
  </span>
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

const SkeletonRow = memo(() => (
  <tr aria-hidden="true">
    <td className="pg-td px-3 py-3">
      <div className="flex min-w-[220px] items-center gap-2.5">
        <span className="pg-skel h-10 w-10 flex-none rounded-full" />
        <div className="space-y-1.5">
          <div className="pg-skel h-3 w-32" />
          <div className="pg-skel h-2.5 w-20" />
        </div>
      </div>
    </td>
    <td className="pg-td px-3 py-3"><div className="pg-skel h-5 w-16" /></td>
    <td className="pg-td px-3 py-3"><div className="pg-skel h-3.5 w-20" /></td>
    <td className="pg-td px-3 py-3">
      <div className="flex items-center gap-2">
        <span className="pg-skel h-3.5 w-8" />
        <span className="pg-skel h-5 w-16" />
      </div>
    </td>
    <td className="pg-td px-3 py-3">
      <div className="flex items-center gap-1.5">
        <span className="pg-skel h-9 w-20" />
        <span className="pg-skel h-9 w-9" />
        <span className="pg-skel h-9 w-9" />
        <span className="pg-skel h-9 w-9" />
      </div>
    </td>
  </tr>
));

const SkeletonCard = memo(() => (
  <div className="pg-card space-y-3 p-3" aria-hidden="true">
    <div className="flex items-center gap-3">
      <span className="pg-skel h-14 w-14 flex-none rounded-full" />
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

const stockRowClass = (stock) => (stock <= 0 ? 'pg-out' : stock <= LOW_STOCK ? 'pg-low' : '');
const stockCardClass = (stock) => (stock <= 0 ? 'pg-card-out' : stock <= LOW_STOCK ? 'pg-card-low' : '');

const ProductRow = memo(({ product, busy, loc, onEdit, onDelete, onStock, onPreview, onImages }) => {
  const { L, fm, language } = loc;
  const t = L.products;
  const nf = fm.number;
  const sm = stockMeta(product.stock, t.stock);
  const hasImage = !!product.image;
  const discounted = product.finalPrice < product.price;
  const previewLabel = t.previewAria || t.imagePreview || 'Preview image';
  const imagesLabel = IMAGES_TEXT[language === 'ar' ? 'ar' : 'en'].addImages;
  const preview = useCallback(() => onPreview(product), [onPreview, product]);
  const edit = useCallback(() => onEdit(product), [onEdit, product]);
  const remove = useCallback(() => onDelete(product), [onDelete, product]);
  const stock = useCallback(() => onStock(product), [onStock, product]);
  const images = useCallback(() => onImages(product), [onImages, product]);
  return (
    <tr className={`pg-tr ${stockRowClass(product.stock)}`} data-row>
      <td className="pg-td px-3 py-3">
        <div className="flex min-w-[220px] items-center gap-2.5">
          <button
            type="button"
            disabled={!hasImage}
            onClick={preview}
            aria-label={hasImage ? previewLabel : undefined}
            title={hasImage ? previewLabel : undefined}
            className="pg-zoom pg-link"
          >
            <ProductThumb raw={product.image} alt="" className="h-11 w-11" iconSize={16} />
          </button>
          <div className="min-w-0">
            <p className="max-w-[240px] truncate text-xs font-extrabold leading-tight">{product.name || '—'}</p>
            <p className="pg-muted mt-0.5 max-w-[240px] truncate text-[11px] font-semibold leading-tight">{product.categoryName || t.uncategorized}</p>
          </div>
        </div>
      </td>
      <td className="pg-td whitespace-nowrap px-3 py-3">
        <Pill dot={COND_DOT[product.condition] || 'bg-gray-400'}>{t.conditions[product.condition] || product.condition || '—'}</Pill>
      </td>
      <td className="pg-td whitespace-nowrap px-3 py-3">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-extrabold tabular-nums">{formatPrice(product.finalPrice, L.table.price, nf)}</span>
          {discounted && (
            <span className="pg-muted text-[11px] font-semibold tabular-nums line-through">{formatPrice(product.price, L.table.price, nf)}</span>
          )}
        </div>
      </td>
      <td className="pg-td whitespace-nowrap px-3 py-3">
        <div className="flex items-center gap-2">
          <span className={`text-xs font-extrabold tabular-nums ${product.stock > 0 ? '' : 'text-red-500'}`}>{nf.format(product.stock)}</span>
          <Pill dot={sm.dot}>{sm.label}</Pill>
        </div>
      </td>
      <td className="pg-td whitespace-nowrap px-3 py-3">
        <div className="flex items-center gap-1.5">
          <button type="button" disabled={busy} onClick={stock} className={`pg-btn h-9 px-2.5 text-xs uppercase ${product.stock <= LOW_STOCK ? 'pg-btn-a' : ''}`}><FiLayers size={12} aria-hidden="true" /> {t.stockBtn}</button>
          <button type="button" disabled={busy} title={imagesLabel} aria-label={imagesLabel} onClick={images} className="pg-btn h-9 w-9"><FiImage size={13} aria-hidden="true" /></button>
          <button type="button" disabled={busy} title={t.editAria} aria-label={t.editAria} onClick={edit} className="pg-btn h-9 w-9"><FiEdit3 size={13} aria-hidden="true" /></button>
          <button type="button" disabled={busy} title={t.deleteAria} aria-label={t.deleteAria} onClick={remove} className="pg-btn pg-btn-danger h-9 w-9"><FiTrash2 size={13} aria-hidden="true" /></button>
        </div>
      </td>
    </tr>
  );
});

const ProductCard = memo(({ product, busy, loc, onEdit, onDelete, onStock, onPreview, onImages }) => {
  const { L, fm, language } = loc;
  const t = L.products;
  const nf = fm.number;
  const sm = stockMeta(product.stock, t.stock);
  const hasImage = !!product.image;
  const discounted = product.finalPrice < product.price;
  const previewLabel = t.previewAria || t.imagePreview || 'Preview image';
  const imagesLabel = IMAGES_TEXT[language === 'ar' ? 'ar' : 'en'].addImages;
  const preview = useCallback(() => onPreview(product), [onPreview, product]);
  const edit = useCallback(() => onEdit(product), [onEdit, product]);
  const remove = useCallback(() => onDelete(product), [onDelete, product]);
  const stock = useCallback(() => onStock(product), [onStock, product]);
  const images = useCallback(() => onImages(product), [onImages, product]);
  return (
    <article data-row className={`pg-card pg-row-card space-y-3 p-3 ${stockCardClass(product.stock)}`}>
      <div className="flex items-center gap-3">
        <button
          type="button"
          disabled={!hasImage}
          onClick={preview}
          aria-label={hasImage ? previewLabel : undefined}
          title={hasImage ? previewLabel : undefined}
          className="pg-zoom pg-link"
        >
          <ProductThumb raw={product.image} alt="" className="h-14 w-14" iconSize={20} />
        </button>
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 break-words text-sm font-extrabold leading-tight">{product.name || '—'}</h3>
          <p className="pg-muted mt-0.5 truncate text-[11px] font-semibold">{product.categoryName || t.uncategorized}</p>
        </div>
        <Pill dot={COND_DOT[product.condition] || 'bg-gray-400'}>{t.conditions[product.condition] || product.condition || '—'}</Pill>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="pg-gray pg-dot min-w-0 p-2.5">
          <p className="pg-muted mb-1 truncate text-[11px] font-bold uppercase">{t.columns.price}</p>
          <p className="truncate text-sm font-extrabold tabular-nums">{formatPrice(product.finalPrice, L.table.price, nf)}</p>
          {discounted && (
            <p className="pg-muted mt-0.5 text-[11px] font-semibold tabular-nums line-through">{formatPrice(product.price, L.table.price, nf)}</p>
          )}
        </div>
        <div className="pg-gray pg-dot min-w-0 p-2.5">
          <p className="pg-muted mb-1 truncate text-[11px] font-bold uppercase">{t.columns.stock}</p>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={`text-sm font-extrabold tabular-nums ${product.stock > 0 ? '' : 'text-red-500'}`}>{nf.format(product.stock)}</span>
            <Pill dot={sm.dot}>{sm.label}</Pill>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-[1fr_auto_auto_auto] gap-2">
        <button type="button" disabled={busy} onClick={stock} className="pg-btn pg-btn-a h-11 px-3 text-xs uppercase"><FiLayers size={14} aria-hidden="true" /> {t.stockBtn}</button>
        <button type="button" disabled={busy} title={imagesLabel} aria-label={imagesLabel} onClick={images} className="pg-btn h-11 w-11"><FiImage size={15} aria-hidden="true" /></button>
        <button type="button" disabled={busy} title={t.editAria} aria-label={t.editAria} onClick={edit} className="pg-btn h-11 w-11"><FiEdit3 size={15} aria-hidden="true" /></button>
        <button type="button" disabled={busy} title={t.deleteAria} aria-label={t.deleteAria} onClick={remove} className="pg-btn pg-btn-danger h-11 w-11"><FiTrash2 size={15} aria-hidden="true" /></button>
      </div>
    </article>
  );
});

const StockModal = memo(({ product, busy, loc, onClose, onSubmit }) => {
  useEscape(onClose);
  const t = loc.L.products.stockModal;
  const nf = loc.fm.number;
  const [value, setValue] = useState(String(product.stock));
  const [error, setError] = useState('');

  const change = useCallback((e) => {
    setValue(e.target.value.replace(/\D/g, '').slice(0, 7));
    setError('');
  }, []);

  const adjust = useCallback((d) => {
    setValue((v) => String(Math.min(STOCK_MAX, Math.max(0, (Number(v) || 0) + d))));
    setError('');
  }, []);

  const submit = useCallback((e) => {
    e.preventDefault();
    if (busy) return;
    const n = Number(value);
    if (value === '' || !Number.isInteger(n) || n < 0 || n > STOCK_MAX) { setError(tpl(t.invalid, { n: nf.format(STOCK_MAX) })); return; }
    onSubmit(n);
  }, [busy, value, t.invalid, nf, onSubmit]);

  return (
    <Overlay onClose={onClose}>
      <form data-panel onSubmit={submit} noValidate role="dialog" aria-modal="true" aria-label={t.title} style={SAFE_AREA_STYLE} className="pg-card relative w-full max-w-sm overflow-hidden">
        <div className="pg-gray pg-line flex items-center gap-3 border-b-2 px-5 py-4">
          <ProductThumb raw={product.image} alt="" className="h-10 w-10" iconSize={16} />
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-extrabold uppercase">{t.title}</h3>
            <p className="pg-muted mt-1 truncate text-[11px] font-semibold">{product.name} · {tpl(t.current, { n: nf.format(product.stock) })}</p>
          </div>
          <button type="button" onClick={onClose} aria-label={t.cancel} className="pg-btn h-10 w-10 flex-shrink-0"><FiX size={15} aria-hidden="true" /></button>
        </div>
        <div className="space-y-3 px-5 pb-2 pt-6">
          <div className="group relative">
            <input
              id="stock-new"
              type="text"
              inputMode="numeric"
              dir="ltr"
              autoFocus
              autoComplete="off"
              maxLength={7}
              value={value}
              aria-invalid={!!error}
              onChange={change}
              className={`pg-field h-14 w-full text-center text-2xl font-extrabold tabular-nums ${error ? '!border-red-500' : ''}`}
            />
            <label htmlFor="stock-new" className={`${FLOAT_BASE} ${value !== '' ? FLOAT_UP : FLOAT_REST}`}>{t.newQty}</label>
          </div>
          {error && <p role="alert" className="text-xs font-bold text-red-500">{error}</p>}
          <div dir="ltr" className="grid grid-cols-4 gap-2">
            {STOCK_STEPS.map((d) => (
              <button key={d} type="button" onClick={() => adjust(d)} className="pg-btn h-11 text-xs tabular-nums">
                {d < 0 ? <FiMinus size={11} aria-hidden="true" /> : <FiPlus size={11} aria-hidden="true" />}
                {Math.abs(d)}
              </button>
            ))}
          </div>
        </div>
        <div className="flex gap-2.5 px-5 pb-5 pt-3">
          <button type="button" onClick={onClose} className="pg-btn h-11 flex-1 text-xs uppercase">{t.cancel}</button>
          <button type="submit" disabled={busy} className="pg-btn pg-btn-a h-11 flex-1 text-xs uppercase">{t.update}</button>
        </div>
      </form>
    </Overlay>
  );
});

const fileSig = (f) => `${f.name}|${f.size}|${f.lastModified}`;

const PendingThumb = memo(({ file, index, label, removeLabel, disabled, onRemove }) => {
  const [src, setSrc] = useState('');
  useEffect(() => {
    const url = URL.createObjectURL(file);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const remove = useCallback(() => onRemove(file), [onRemove, file]);
  return (
    <li className="pg-card flex flex-col overflow-hidden !shadow-none">
      <div className="relative aspect-square w-full overflow-hidden bg-white">
        {src && <img src={src} alt={label} decoding="async" draggable={false} className="h-full w-full object-contain" />}
      </div>
      <button type="button" onClick={remove} disabled={disabled} aria-label={`${removeLabel} ${index + 1}`} title={removeLabel} className="pg-btn pg-btn-danger h-10 !border-0 !border-t-2 !shadow-none">
        <FiTrash2 size={13} aria-hidden="true" />
      </button>
    </li>
  );
});

const ExistingThumb = memo(({ url, index, label, coverLabel, removeLabel, disabled, onRemove }) => {
  const remove = useCallback(() => onRemove(url), [onRemove, url]);
  return (
    <li className="pg-card flex flex-col overflow-hidden !shadow-none">
      <div className="relative aspect-square w-full overflow-hidden">
        <ProductThumb raw={url} alt={label} className="h-full w-full !border-0" iconSize={18} round={false} />
        {index === 0 && (
          <span className="pg-chip absolute start-1 top-1 !px-1.5 !py-0 !text-[10px]">{coverLabel}</span>
        )}
      </div>
      <button type="button" onClick={remove} disabled={disabled} aria-label={removeLabel} title={removeLabel} className="pg-btn pg-btn-danger h-10 !border-0 !border-t-2 !shadow-none">
        <FiTrash2 size={13} aria-hidden="true" />
      </button>
    </li>
  );
});

const ImagesModal = memo(({ product, loc, onClose, onChanged }) => {
  const T = IMAGES_TEXT[loc.language === 'ar' ? 'ar' : 'en'];
  const uploadText = loc.L.products.upload || {};
  const [existing, setExisting] = useState(product.images);
  const [files, setFiles] = useState(EMPTY_LIST);
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef(null);
  const filesRef = useRef(files);
  const existingRef = useRef(existing);
  const workingRef = useRef(false);
  const changedRef = useRef(false);
  useEffect(() => { filesRef.current = files; }, [files]);
  useEffect(() => { existingRef.current = existing; }, [existing]);

  const close = useCallback(() => {
    if (workingRef.current) return;
    if (changedRef.current) onChanged();
    onClose();
  }, [onClose, onChanged]);
  useEscape(close);

  const room = MAX_GALLERY_IMAGES - existing.length - files.length;
  const maxText = tpl(T.max, { n: MAX_GALLERY_IMAGES });

  const addFiles = useCallback(async (list) => {
    const incoming = Array.from(list || []);
    if (!incoming.length) return;
    const space = MAX_GALLERY_IMAGES - existingRef.current.length - filesRef.current.length;
    if (space <= 0) { setError(maxText); return; }
    const known = new Set(filesRef.current.map(fileSig));
    const fresh = [];
    for (const f of incoming) {
      const sig = fileSig(f);
      if (!known.has(sig)) { known.add(sig); fresh.push(f); }
    }
    const picked = fresh.slice(0, space);
    const problems = await Promise.all(picked.map((f) => validateImageFile(f)));
    let firstProblem = '';
    const valid = [];
    picked.forEach((f, i) => {
      if (problems[i]) { if (!firstProblem) firstProblem = problems[i]; } else valid.push(f);
    });
    if (!firstProblem && fresh.length > space) firstProblem = maxText;
    setError(firstProblem);
    if (!valid.length) return;
    setFiles((prev) => {
      const sigs = new Set(prev.map(fileSig));
      const left = MAX_GALLERY_IMAGES - existingRef.current.length - prev.length;
      const add = valid.filter((f) => !sigs.has(fileSig(f))).slice(0, Math.max(0, left));
      return add.length ? [...prev, ...add] : prev;
    });
  }, [maxText]);

  const removeFile = useCallback((file) => {
    setError('');
    setFiles((prev) => prev.filter((f) => f !== file));
  }, []);

  const removeExisting = useCallback(async (url) => {
    if (workingRef.current || !isSafeId(product.id)) return;
    if (existingRef.current.length <= 1) { setError(T.keepOne); return; }
    workingRef.current = true;
    setWorking(true);
    setError('');
    try {
      const res = await api.delete(`${productPath(product.id)}/images`, { params: { imageUrl: url } });
      const next = imageListOf(res.data);
      setExisting(next.length ? next : existingRef.current.filter((u) => u !== url));
      changedRef.current = true;
      toast({ icon: 'success', title: T.removed });
    } catch (err) {
      const text = uploadErrText(err, uploadText);
      setError(text);
      toast({ icon: 'error', title: T.removeFail, text });
    } finally {
      workingRef.current = false;
      setWorking(false);
    }
  }, [product.id, T, uploadText]);

  const browse = useCallback(() => fileRef.current?.click(), []);
  const onPick = useCallback((e) => { addFiles(e.target.files); e.target.value = ''; }, [addFiles]);
  const onDragOver = useCallback((e) => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    setDragging(true);
  }, []);
  const onDragLeave = useCallback(() => setDragging(false), []);
  const onDrop = useCallback((e) => {
    e.preventDefault();
    setDragging(false);
    if (!workingRef.current) addFiles(e.dataTransfer?.files);
  }, [addFiles]);

  const submit = useCallback(async (e) => {
    e.preventDefault();
    if (workingRef.current || !filesRef.current.length) return;
    if (!isSafeId(product.id)) return;
    workingRef.current = true;
    setWorking(true);
    setError('');
    try {
      const fd = new FormData();
      for (const f of filesRef.current) fd.append(GALLERY_FIELD, f, f.name);
      await api.post(`${productPath(product.id)}/images`, fd, UPLOAD_CONFIG);
      toast({ icon: 'success', title: T.success });
      workingRef.current = false;
      onChanged();
      onClose();
    } catch (err) {
      workingRef.current = false;
      setWorking(false);
      const text = uploadErrText(err, uploadText);
      setError(text);
      toast({ icon: 'error', title: T.fail, text });
    }
  }, [product.id, T, uploadText, onChanged, onClose]);

  return (
    <Overlay onClose={close}>
      <form data-panel onSubmit={submit} noValidate role="dialog" aria-modal="true" aria-label={T.title} className="pg-card relative flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden">
        <div className="pg-gray pg-line flex flex-shrink-0 items-center justify-between gap-3 border-b-2 px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <ProductThumb raw={existing[0] || product.image} alt="" className="h-10 w-10" iconSize={16} />
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold uppercase">{T.title}</h3>
              <p className="pg-muted mt-1 truncate text-[11px] font-semibold">{product.name}</p>
            </div>
          </div>
          <button type="button" onClick={close} disabled={working} aria-label={T.close} className="pg-btn h-10 w-10 flex-shrink-0"><FiX size={15} aria-hidden="true" /></button>
        </div>

        <div data-lenis-prevent className="pg-scroll space-y-5 overflow-y-auto px-5 py-4">
          <section aria-label={T.current}>
            <div className="mb-2 flex items-center justify-between gap-2">
              <h4 className="text-xs font-extrabold uppercase">{T.current}</h4>
              <span className="pg-muted text-[11px] font-bold" dir="ltr">{tpl(T.count, { n: existing.length + files.length, max: MAX_GALLERY_IMAGES })}</span>
            </div>
            {existing.length === 0
              ? <p className="pg-muted text-xs font-bold">{T.none}</p>
              : (
                <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {existing.map((url, i) => (
                    <ExistingThumb
                      key={url}
                      url={url}
                      index={i}
                      label={tpl(T.imageN, { n: i + 1 })}
                      coverLabel={T.cover}
                      removeLabel={existing.length <= 1 ? T.keepOne : T.removeCurrent}
                      disabled={working || existing.length <= 1}
                      onRemove={removeExisting}
                    />
                  ))}
                </ul>
              )}
          </section>

          <section aria-label={T.newImages}>
            <h4 className="mb-2 text-xs font-extrabold uppercase">{T.newImages}</h4>
            <div
              onDragOver={onDragOver}
              onDragLeave={onDragLeave}
              onDrop={onDrop}
              className={`pg-gray pg-dot p-3 ${dragging ? 'ring-2 ring-[var(--pg-accent)]' : ''} ${error ? '!border-red-500' : ''}`}
            >
              {files.length === 0 ? (
                <div className="flex flex-col items-center gap-2 py-4 text-center">
                  <FiImage size={24} aria-hidden="true" />
                  <p className="pg-muted text-xs font-bold">{T.drop}</p>
                  <button type="button" onClick={browse} disabled={working || room <= 0} className="pg-btn h-11 px-3 text-xs uppercase">
                    <FiPlus size={12} aria-hidden="true" /> {T.choose}
                  </button>
                </div>
              ) : (
                <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {files.map((f, i) => (
                    <PendingThumb key={fileSig(f)} file={f} index={i} label={tpl(T.imageN, { n: existing.length + i + 1 })} removeLabel={T.remove} disabled={working} onRemove={removeFile} />
                  ))}
                  {room > 0 && (
                    <li className="flex">
                      <button type="button" onClick={browse} disabled={working} aria-label={T.choose} className="pg-btn min-h-[88px] w-full flex-col gap-1 text-[11px] uppercase">
                        <FiPlus size={18} aria-hidden="true" />
                        <span>{T.choose}</span>
                      </button>
                    </li>
                  )}
                </ul>
              )}
              <input ref={fileRef} type="file" accept={IMAGES_ACCEPT} multiple className="hidden" onChange={onPick} />
            </div>
            <p className="pg-muted mt-1.5 text-[11px] font-semibold">{tpl(T.hint, { mb: IMAGE_MB })}</p>
            {error && <p role="alert" className="mt-1.5 flex items-center gap-1 text-xs font-bold text-red-500"><FiAlertCircle size={12} aria-hidden="true" /> {error}</p>}
          </section>
        </div>

        <div className="pg-gray pg-line flex flex-shrink-0 gap-2.5 border-t-2 px-5 py-4" style={SAFE_AREA_STYLE}>
          <button type="button" onClick={close} disabled={working} className="pg-btn h-11 flex-1 text-xs uppercase">{T.cancel}</button>
          <button type="submit" disabled={working || files.length === 0} className="pg-btn pg-btn-a h-11 flex-1 text-xs uppercase">
            {working ? T.uploading : T.upload}
          </button>
        </div>
      </form>
    </Overlay>
  );
});

const ModalFallback = memo(({ label }) => (
  <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4" role="status" aria-label={label}>
    <div className="absolute inset-0 bg-black/60" />
    <div className="pg-spin relative h-10 w-10" />
  </div>
));

const Products = () => {
  const darkMode = useDarkMode();
  const loc = useShopLocale();
  const { language, L, fm, dir, font } = loc;
  const t = L.products;
  const tt = L.table;
  const nf = fm.number;
  const lang = language === 'ar' ? 'ar' : 'en';
  const X = useMemo(() => ({ ...EXTRA.en, ...(EXTRA[language] || {}) }), [language]);
  const isDesktop = useMediaQuery(DESKTOP_QUERY);

  useSmoothScroll();

  const rowLoc = useMemo(() => ({ L, fm, language }), [L, fm, language]);

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(readRows);
  const [conditionFilter, setConditionFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [stockFilter, setStockFilter] = useState('all');
  const [discountFilter, setDiscountFilter] = useState('all');
  const [imageFilter, setImageFilter] = useState('all');
  const [priceMin, setPriceMin] = useState('');
  const [priceMax, setPriceMax] = useState('');
  const [qtyMin, setQtyMin] = useState('');
  const [qtyMax, setQtyMax] = useState('');
  const [sortBy, setSortBy] = useState('name');
  const [showFilterPanel, setShowFilterPanel] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  const [newProduct, setNewProduct] = useState(NEW_PRODUCT);
  const [editingProduct, setEditingProduct] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [stockId, setStockId] = useState(null);
  const [previewId, setPreviewId] = useState(null);
  const [imagesId, setImagesId] = useState(null);
  const [busyIds, setBusyIds] = useState(() => new Set());

  const pageRef = useRef(null);
  const listRef = useRef(null);
  const searchRef = useRef(null);
  const productsRef = useRef(products);
  const inflight = useRef(new Set());
  const savingRef = useRef(false);
  const mountedRef = useRef(true);
  const abortRef = useRef(null);
  const categoriesAbortRef = useRef(null);
  const tRef = useRef(t);
  const ttRef = useRef(tt);
  const xRef = useRef(X);
  useEffect(() => { productsRef.current = products; }, [products]);
  useEffect(() => { tRef.current = t; ttRef.current = tt; xRef.current = X; }, [t, tt, X]);
  useEffect(() => { document.title = t.docTitle; }, [t.docTitle]);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const debouncedSearch = useDebouncedValue(search, SEARCH_DEBOUNCE_MS);
  const term = useMemo(() => debouncedSearch.trim().toLowerCase(), [debouncedSearch]);

  const fetchProducts = useCallback(async ({ silent = false } = {}) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const { signal } = controller;
    const progressive = !silent && productsRef.current.length === 0;
    let partial = false;
    if (!silent) setLoading(true);
    setLoadingMore(false);

    const getPage = (page, size) => api.get(PRODUCTS_API, { params: { page, size }, signal });

    try {
      if (progressive) {
        const quick = await getPage(0, FIRST_SIZE);
        if (signal.aborted || !mountedRef.current) return;
        setProducts((prev) => mergeProducts(prev, normalizeList(rowsOf(quick.data)), inflight.current));
        partial = true;
        setLoading(false);
        setLoadingMore(true);
      }

      let all = [];
      let page = 0;
      for (;;) {
        const res = await getPage(page, PAGE_SIZE);
        if (signal.aborted || !mountedRef.current) return;
        all = all.concat(rowsOf(res.data));
        const totalPages = Number(res.data?.totalPages) || 1;
        page += 1;
        if (res.data?.last === true || page >= totalPages || page >= MAX_PAGES) break;
      }

      setProducts((prev) => mergeProducts(prev, normalizeList(all), inflight.current));
      setLastUpdated(new Date());
      partial = false;
    } catch (err) {
      if (signal.aborted || !mountedRef.current) return;
      if (partial) {
        setLastUpdated(new Date());
        return;
      }
      if (!silent) toast({ icon: 'error', title: tRef.current.toasts.loadFail, text: errText(err) });
    } finally {
      if (!signal.aborted && mountedRef.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, []);

  const fetchCategories = useCallback(async () => {
    categoriesAbortRef.current?.abort();
    const controller = new AbortController();
    categoriesAbortRef.current = controller;
    try {
      const res = await api.get('/api/categories', { signal: controller.signal });
      if (!controller.signal.aborted) {
        const raw = Array.isArray(res.data) ? res.data : res.data?.content;
        setCategories(Array.isArray(raw) ? raw.filter((c) => c && typeof c === 'object' && c.id != null) : EMPTY_LIST);
      }
    } catch {}
  }, []);

  useEffect(() => {
    fetchProducts();
    fetchCategories();
    return () => {
      abortRef.current?.abort();
      categoriesAbortRef.current?.abort();
    };
  }, [fetchProducts, fetchCategories]);

  const setBusy = useCallback(() => {
    if (mountedRef.current) setBusyIds(new Set(inflight.current));
  }, []);

  const addProduct = useCallback(async () => {
    if (savingRef.current) return;
    const x = tRef.current;
    const problem = validateProduct(newProduct, categories);
    if (problem) { toast({ icon: 'error', title: x.toasts.invalidData, text: problem }); return; }
    savingRef.current = true;
    setSaving(true);
    try {
      await api.post(`${PRODUCTS_API}/v2`, buildFormData(newProduct), UPLOAD_CONFIG);
      toast({ icon: 'success', title: x.toasts.added });
      setShowAddModal(false);
      setNewProduct(NEW_PRODUCT);
      fetchProducts({ silent: true });
    } catch (err) {
      toast({ icon: 'error', title: x.toasts.addFail, text: uploadErrText(err, x.upload) });
    } finally {
      savingRef.current = false;
      if (mountedRef.current) setSaving(false);
    }
  }, [newProduct, categories, fetchProducts]);

  const updateProduct = useCallback(async () => {
    if (savingRef.current || !editingProduct) return;
    const x = tRef.current;
    const id = editingProduct.id;
    if (!isSafeId(id)) { toast({ icon: 'error', title: x.toasts.invalidId }); return; }
    const problem = validateProduct(editingProduct, categories);
    if (problem) { toast({ icon: 'error', title: x.toasts.invalidData, text: problem }); return; }

    const original = editingProduct.originalImages || EMPTY_LIST;
    const kept = editingProduct.images.filter((i) => typeof i === 'string');
    const newFiles = editingProduct.images.filter((i) => i instanceof File);
    const removed = original.filter((u) => !kept.includes(u));
    const path = productPath(id);

    savingRef.current = true;
    setSaving(true);
    let fieldsSaved = false;
    try {
      await api.put(path, buildFormData(editingProduct, { withFiles: false }), UPLOAD_CONFIG);
      fieldsSaved = true;

      const addNew = async () => {
        if (!newFiles.length) return;
        const fd = new FormData();
        for (const f of newFiles) fd.append(GALLERY_FIELD, f, f.name);
        await api.post(`${path}/images`, fd, UPLOAD_CONFIG);
      };
      const removeOld = async () => {
        for (const url of removed) {
          try {
            await api.delete(`${path}/images`, { params: { imageUrl: url } });
          } catch (err) {
            if (err?.response?.status !== 404) throw err;
          }
        }
      };

      if (original.length + newFiles.length <= MAX_GALLERY_IMAGES) {
        await addNew();
        await removeOld();
      } else {
        await removeOld();
        await addNew();
      }

      toast({ icon: 'success', title: x.toasts.updated });
      setEditingProduct(null);
      fetchProducts({ silent: true });
    } catch (err) {
      if (fieldsSaved) {
        toast({ icon: 'error', title: xRef.current.partialSaved, text: uploadErrText(err, x.upload) });
        setEditingProduct(null);
        fetchProducts({ silent: true });
      } else {
        toast({ icon: 'error', title: x.toasts.updateFail, text: uploadErrText(err, x.upload) });
      }
    } finally {
      savingRef.current = false;
      if (mountedRef.current) setSaving(false);
    }
  }, [editingProduct, categories, fetchProducts]);

  const updateStock = useCallback(async (id, next) => {
    if (!isSafeId(id) || inflight.current.has(id)) return;
    const x = tRef.current;
    const old = productsRef.current.find((p) => p.id === id)?.stock;
    inflight.current.add(id);
    setBusy();
    setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, stock: next } : p)));
    setStockId(null);
    try {
      await api.patch(`${productPath(id)}/stock`, { newStock: next });
      toast({ icon: 'success', title: x.toasts.stockUpdated });
    } catch (err) {
      setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, stock: old ?? p.stock } : p)));
      toast({ icon: 'error', title: x.toasts.stockFail, text: errText(err) });
    } finally {
      inflight.current.delete(id);
      setBusy();
    }
  }, [setBusy]);

  const deleteProduct = useCallback(async (product) => {
    const { id } = product;
    if (!isSafeId(id) || inflight.current.has(id)) return;
    const x = tRef.current;
    let isConfirmed = false;
    try {
      ({ isConfirmed } = await confirmPaused({
        title: x.confirmDelete.title,
        text: x.confirmDelete.text,
        icon: 'warning',
        confirmButtonText: x.confirmDelete.yes,
        cancelButtonText: ttRef.current.cancel,
        confirmButtonColor: '#ef4444',
      }));
    } catch {
      toast({ icon: 'error', title: x.toasts.confirmFail, text: x.toasts.confirmFailText });
      return;
    }
    if (!isConfirmed || inflight.current.has(id)) return;

    inflight.current.add(id);
    setBusy();
    setProducts((prev) => prev.filter((p) => p.id !== id));
    try {
      await api.delete(productPath(id));
      toast({ icon: 'success', title: x.toasts.deleted });
    } catch (err) {
      setProducts((prev) => (prev.some((p) => p.id === id) ? prev : [product, ...prev]));
      toast({ icon: 'error', title: x.toasts.deleteFail, text: errText(err) });
    } finally {
      inflight.current.delete(id);
      setBusy();
    }
  }, [setBusy]);

  const index = useMemo(() => products.map((p) => ({
    p,
    disc: p.finalPrice < p.price,
    hasImg: p.images.length > 0,
    text: [p.name, p.categoryName, p.description, ...p.specifications].filter(Boolean).join(' ').slice(0, INDEX_TEXT_MAX).toLowerCase(),
  })), [products]);

  const counts = useMemo(() => {
    const c = { all: products.length, inStock: 0, out: 0, low: 0 };
    for (const p of products) {
      c[p.condition] = (c[p.condition] || 0) + 1;
      if (p.stock > 0) c.inStock += 1;
      if (p.stock <= 0) c.out += 1;
      else if (p.stock <= LOW_STOCK) c.low += 1;
    }
    return c;
  }, [products]);

  const shopLogo = useMemo(() => {
    for (const p of products) if (p.shopLogo) return p.shopLogo;
    return '';
  }, [products]);

  const categoryOptions = useMemo(() => [
    { value: 'all', label: t.allCategories },
    ...categories.map((c) => ({ value: String(c.id), label: String(c.name ?? '').slice(0, 40) })),
  ], [categories, t]);

  const effectiveCategory = categoryOptions.some((o) => o.value === categoryFilter) ? categoryFilter : 'all';

  const bounds = useMemo(() => ({
    pMin: parseBound(priceMin),
    pMax: parseBound(priceMax),
    qMin: parseBound(qtyMin),
    qMax: parseBound(qtyMax),
  }), [priceMin, priceMax, qtyMin, qtyMax]);

  const filtered = useMemo(() => {
    const collator = getCollator(L.locale);
    const { pMin, pMax, qMin, qMax } = bounds;
    const list = [];
    for (const { p, disc, hasImg, text } of index) {
      if (conditionFilter !== 'all' && p.condition !== conditionFilter) continue;
      if (effectiveCategory !== 'all' && String(p.categoryId) !== effectiveCategory) continue;
      if (stockFilter === 'in' && !(p.stock > 0)) continue;
      if (stockFilter === 'low' && !(p.stock > 0 && p.stock <= LOW_STOCK)) continue;
      if (stockFilter === 'out' && p.stock > 0) continue;
      if (discountFilter === 'yes' && !disc) continue;
      if (discountFilter === 'no' && disc) continue;
      if (imageFilter === 'with' && !hasImg) continue;
      if (imageFilter === 'without' && hasImg) continue;
      if (pMin !== null && p.finalPrice < pMin) continue;
      if (pMax !== null && p.finalPrice > pMax) continue;
      if (qMin !== null && p.stock < qMin) continue;
      if (qMax !== null && p.stock > qMax) continue;
      if (term && !text.includes(term)) continue;
      list.push(p);
    }
    list.sort((a, b) => {
      if (sortBy === 'highest_price') return b.finalPrice - a.finalPrice;
      if (sortBy === 'lowest_price') return a.finalPrice - b.finalPrice;
      if (sortBy === 'highest_stock') return b.stock - a.stock;
      if (sortBy === 'lowest_stock') return a.stock - b.stock;
      return collator.compare(String(a.name || ''), String(b.name || ''));
    });
    return list;
  }, [index, conditionFilter, effectiveCategory, stockFilter, discountFilter, imageFilter, bounds, term, sortBy, L.locale]);

  useEffect(() => { setCurrentPage(1); }, [conditionFilter, effectiveCategory, stockFilter, discountFilter, imageFilter, bounds, term, sortBy, rowsPerPage]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / rowsPerPage));
  const page = Math.min(currentPage, totalPages);
  const paginated = useMemo(() => filtered.slice((page - 1) * rowsPerPage, page * rowsPerPage), [filtered, page, rowsPerPage]);

  const skeletonCount = Math.min(rowsPerPage, 8);
  const skeletonRows = useMemo(() => Array.from({ length: skeletonCount }, (_, i) => i), [skeletonCount]);

  const pageSrcs = useMemo(() => paginated.map((p) => resolveImageSrc(p.image)), [paginated]);
  usePreconnect(pageSrcs);

  const statsReady = !loadingMore && (!loading || products.length > 0);
  const attentionCount = counts.out + counts.low;

  const listKey = `${page}|${conditionFilter}|${term}|${sortBy}|${stockFilter}|${discountFilter}|${imageFilter}|${effectiveCategory}|${rowsPerPage}|${isDesktop}`;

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

  const statCards = useMemo(() => {
    const skeleton = !statsReady;
    return [
      { label: t.stats.total.label, value: nf.format(counts.all), description: t.stats.total.desc, icon: FiPackage, tone: 'sky', skeleton },
      { label: t.stats.inStock.label, value: nf.format(counts.inStock), description: t.stats.inStock.desc, icon: FiCheckCircle, tone: 'em', skeleton },
      { label: t.stats.fresh.label, value: nf.format(counts.NEW || 0), description: t.stats.fresh.desc, icon: FiTag, tone: 'vi', skeleton },
      { label: t.stats.used.label, value: nf.format((counts.USED || 0) + (counts.REFURBISHED || 0)), description: t.stats.used.desc, icon: FiRefreshCw, tone: 'am', skeleton },
    ];
  }, [counts, t, nf, statsReady]);

  const sortOptions = useMemo(() => SORT_KEYS.map((k) => ({ value: k, label: t.sort[k] })), [t]);
  const stockOptions = useMemo(
    () => STOCK_FILTER_KEYS.map((k) => ({ value: k, label: tpl(t.stockFilters[k], { n: nf.format(LOW_STOCK) }) })),
    [t, nf],
  );
  const discountOptions = useMemo(() => [
    { value: 'all', label: X.all },
    { value: 'yes', label: X.discounted },
    { value: 'no', label: X.noDiscount },
  ], [X]);
  const imageOptions = useMemo(() => [
    { value: 'all', label: X.all },
    { value: 'with', label: X.withImage },
    { value: 'without', label: X.withoutImage },
  ], [X]);

  const filterGroups = useMemo(() => [
    { key: 'sort', kind: 'dropdown', title: t.groups.sort, options: sortOptions, value: sortBy, onChange: setSortBy },
    ...(categories.length
      ? [{ key: 'category', kind: 'dropdown', title: t.groups.category, options: categoryOptions, value: effectiveCategory, onChange: setCategoryFilter }]
      : []),
    { key: 'stock', kind: 'options', title: t.groups.stock, options: stockOptions, value: stockFilter, onChange: setStockFilter },
    { key: 'discount', kind: 'options', title: X.discountFilter, options: discountOptions, value: discountFilter, onChange: setDiscountFilter },
    { key: 'image', kind: 'options', title: X.imageFilter, options: imageOptions, value: imageFilter, onChange: setImageFilter },
    { key: 'price', kind: 'range', title: X.priceRange, min: priceMin, max: priceMax, onMin: setPriceMin, onMax: setPriceMax },
    { key: 'qty', kind: 'range', title: X.stockRange, min: qtyMin, max: qtyMax, onMin: setQtyMin, onMax: setQtyMax },
  ], [
    t.groups, sortOptions, sortBy, categories.length, categoryOptions, effectiveCategory, stockOptions, stockFilter,
    X, discountOptions, discountFilter, imageOptions, imageFilter, priceMin, priceMax, qtyMin, qtyMax,
  ]);

  const activeChips = useMemo(() => {
    const out = [];
    if (stockFilter !== 'all') {
      out.push({ key: 'stock', label: stockOptions.find((o) => o.value === stockFilter)?.label || stockFilter, onClear: () => setStockFilter('all') });
    }
    if (effectiveCategory !== 'all') {
      out.push({ key: 'category', label: categoryOptions.find((o) => o.value === effectiveCategory)?.label || effectiveCategory, onClear: () => setCategoryFilter('all') });
    }
    if (discountFilter !== 'all') {
      out.push({ key: 'discount', label: discountFilter === 'yes' ? X.discounted : X.noDiscount, onClear: () => setDiscountFilter('all') });
    }
    if (imageFilter !== 'all') {
      out.push({ key: 'image', label: imageFilter === 'with' ? X.withImage : X.withoutImage, onClear: () => setImageFilter('all') });
    }
    if (priceMin !== '' || priceMax !== '') {
      out.push({ key: 'price', label: `${X.priceRange}: ${priceMin || '0'}–${priceMax || '∞'}`, onClear: () => { setPriceMin(''); setPriceMax(''); } });
    }
    if (qtyMin !== '' || qtyMax !== '') {
      out.push({ key: 'qty', label: `${X.stockRange}: ${qtyMin || '0'}–${qtyMax || '∞'}`, onClear: () => { setQtyMin(''); setQtyMax(''); } });
    }
    return out;
  }, [stockFilter, stockOptions, effectiveCategory, categoryOptions, discountFilter, imageFilter, priceMin, priceMax, qtyMin, qtyMax, X]);

  const stockProduct = useMemo(() => (stockId == null ? null : products.find((p) => p.id === stockId) || null), [products, stockId]);
  const imagesProduct = useMemo(() => (imagesId == null ? null : products.find((p) => p.id === imagesId) || null), [products, imagesId]);
  const previewProduct = useMemo(() => (previewId == null ? null : products.find((p) => p.id === previewId) || null), [products, previewId]);

  const handleEdit = useCallback((p) => {
    setEditingProduct({
      id: p.id,
      name: p.name || '',
      description: p.description || '',
      price: String(p.price ?? ''),
      categoryId: p.categoryId != null ? String(p.categoryId) : '',
      stockQuantity: String(p.stock ?? ''),
      condition: p.condition || 'NEW',
      images: [...p.images],
      originalImages: [...p.images],
      specifications: specsToText(p.specifications),
      discountType: p.discountType || DEFAULT_DISCOUNT_TYPE,
      discountValue: p.discountValue > 0 ? String(p.discountValue) : '',
    });
  }, []);
  const handleStock = useCallback((p) => setStockId(p.id), []);
  const handlePreview = useCallback((p) => setPreviewId(p.id), []);
  const handleImages = useCallback((p) => setImagesId(p.id), []);
  const closeImages = useCallback(() => setImagesId(null), []);
  const refreshSilently = useCallback(() => fetchProducts({ silent: true }), [fetchProducts]);
  const handleAddChange = useCallback((f, v) => setNewProduct((prev) => ({ ...prev, [f]: v })), []);
  const handleEditChange = useCallback((f, v) => setEditingProduct((prev) => (prev ? { ...prev, [f]: v } : prev)), []);
  const openAdd = useCallback(() => setShowAddModal(true), []);
  const closeAdd = useCallback(() => { if (!savingRef.current) { setShowAddModal(false); setNewProduct(NEW_PRODUCT); } }, []);
  const closeEdit = useCallback(() => {
    if (savingRef.current) return;
    setEditingProduct(null);
  }, []);
  const closeStock = useCallback(() => setStockId(null), []);
  const closePreview = useCallback(() => setPreviewId(null), []);
  const openFilter = useCallback(() => setShowFilterPanel(true), []);
  const closeFilter = useCallback(() => setShowFilterPanel(false), []);
  const openGuide = useCallback(() => setGuideOpen(true), []);
  const closeGuide = useCallback(() => setGuideOpen(false), []);
  const resetFilters = useCallback(() => {
    setStockFilter('all');
    setCategoryFilter('all');
    setDiscountFilter('all');
    setImageFilter('all');
    setPriceMin('');
    setPriceMax('');
    setQtyMin('');
    setQtyMax('');
    setSortBy('name');
  }, []);
  const resetAll = useCallback(() => {
    setSearch('');
    setConditionFilter('all');
    resetFilters();
    setCurrentPage(1);
  }, [resetFilters]);
  const clearChips = useCallback(() => {
    setStockFilter('all');
    setCategoryFilter('all');
    setDiscountFilter('all');
    setImageFilter('all');
    setPriceMin('');
    setPriceMax('');
    setQtyMin('');
    setQtyMax('');
  }, []);
  const refresh = useCallback(() => {
    if (loading || loadingMore) return;
    fetchProducts();
  }, [loading, loadingMore, fetchProducts]);
  const clearSearch = useCallback(() => { setSearch(''); searchRef.current?.focus(); }, []);
  const handleSearch = useCallback((e) => setSearch(sanitizeSearch(e.target.value)), []);
  const submitStock = useCallback((n) => { if (stockId != null) updateStock(stockId, n); }, [updateStock, stockId]);
  const togglePriceSort = useCallback(() => setSortBy((s) => (s === 'highest_price' ? 'lowest_price' : 'highest_price')), []);
  const toggleStockSort = useCallback(() => setSortBy((s) => (s === 'highest_stock' ? 'lowest_stock' : 'highest_stock')), []);
  const showOut = useCallback(() => setStockFilter('out'), []);
  const showLow = useCallback(() => setStockFilter('low'), []);
  const changeRows = useCallback((n) => { setRowsPerPage(n); writeRows(n); }, []);

  const guideTry = useCallback((act) => {
    setGuideOpen(false);
    if (act === 'low') setStockFilter(counts.out > 0 && counts.low === 0 ? 'out' : 'low');
    else if (act === 'filter') setShowFilterPanel(true);
    else if (act === 'add') setShowAddModal(true);
    else if (act === 'search') requestAnimationFrame(() => searchRef.current?.focus());
  }, [counts.out, counts.low]);

  const activeFilterCount = activeChips.length + (sortBy !== 'name' ? 1 : 0);
  const hasFilters = !!term || conditionFilter !== 'all' || activeFilterCount > 0;
  const from = filtered.length ? (page - 1) * rowsPerPage + 1 : 0;
  const to = Math.min(page * rowsPerPage, filtered.length);
  const spin = 'animate-spin motion-reduce:animate-none';
  const busyAny = loading || loadingMore;
  const showSkeleton = loading && products.length === 0;
  const showEmpty = !showSkeleton && paginated.length === 0;
  const emptyTitle = hasFilters ? t.empty.noResults : t.empty.none;
  const emptySubtitle = hasFilters ? t.empty.noResultsSub : t.empty.noneSub;
  const emptyAction = hasFilters && products.length > 0 ? X.clearFilters : '';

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
          <header className="flex min-w-0 items-center gap-3 px-0.5 sm:gap-4">
            {shopLogo && <ShopLogo raw={shopLogo} alt="" className="h-14 w-14 sm:h-16 sm:w-16" iconSize={24} />}
            <div className="min-w-0">
              <h1 className="text-2xl font-extrabold leading-[1.15] tracking-tight sm:text-4xl">{t.title[0]}{t.title[1]}</h1>
              <p className="pg-muted mt-2 text-sm font-medium">{t.subtitle}</p>
              {lastUpdated && <p className="pg-muted mt-1 text-[11px] font-bold" role="status" aria-live="polite">{tpl(tt.lastUpdated, { t: fmt(fm.time, lastUpdated), time: fmt(fm.time, lastUpdated) })}</p>}
            </div>
          </header>
          <div className="grid grid-cols-[auto_auto_1fr] items-center gap-2 md:flex md:flex-wrap md:gap-2.5">
            <button type="button" onClick={openGuide} aria-label={X.help} title={X.help} className="pg-btn h-11 px-3 text-xs uppercase md:h-10">
              <FiHelpCircle size={15} aria-hidden="true" />
              <span className="hidden md:inline">{X.help}</span>
            </button>
            <button type="button" onClick={refresh} disabled={busyAny} aria-label={tt.refresh} title={tt.refresh} className="pg-btn h-11 px-3 text-xs uppercase md:h-10">
              <FiRefreshCw size={14} className={busyAny ? spin : ''} aria-hidden="true" />
              <span className="hidden md:inline">{tt.refresh}</span>
            </button>
            <button type="button" onClick={openAdd} className="pg-btn pg-btn-a h-11 px-3 text-xs uppercase md:h-10">
              <FiPlus size={14} aria-hidden="true" /> {t.add}
            </button>
          </div>
        </div>

        <AnnouncementStrip X={X} onOpen={openGuide} />

        <div data-intro className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4 xl:gap-5">
          {statCards.map((s) => <StatCard key={s.label} {...s} />)}
        </div>

        {statsReady && attentionCount > 0 && (
          <div role="status" className="pg-card flex flex-wrap items-center gap-3 px-3 py-3 sm:px-4" style={BANNER_STYLE}>
            <span className="pg-tile pg-glow h-10 w-10" style={AMBER_STYLE}><FiAlertCircle size={16} aria-hidden="true" /></span>
            <p className="min-w-0 flex-1 basis-40 text-xs font-extrabold sm:text-sm">{tpl(X.attention, { n: nf.format(attentionCount) })}</p>
            <div className="flex flex-wrap gap-2">
              {counts.out > 0 && (
                <button type="button" onClick={showOut} className="pg-btn h-11 px-3 text-xs uppercase md:h-10">
                  <span className="pg-line h-2.5 w-2.5 border bg-red-500" /> {X.showOut} <span className="tabular-nums opacity-80">{nf.format(counts.out)}</span>
                </button>
              )}
              {counts.low > 0 && (
                <button type="button" onClick={showLow} className="pg-btn h-11 px-3 text-xs uppercase md:h-10">
                  <span className="pg-line h-2.5 w-2.5 border bg-amber-400" /> {X.showLow} <span className="tabular-nums opacity-80">{nf.format(counts.low)}</span>
                </button>
              )}
            </div>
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
                className="min-w-0 flex-1 bg-transparent text-sm font-semibold outline-none placeholder:font-medium placeholder:opacity-60 [&::-webkit-search-cancel-button]:hidden"
              />
              {search && (
                <button type="button" aria-label={t.clearSearch} title={t.clearSearch} onClick={clearSearch} className="pg-link flex h-8 w-8 flex-shrink-0 items-center justify-center"><FiX size={15} aria-hidden="true" /></button>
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
              label={tt.rows}
              formatNumber={nf.format}
              className="min-w-0 flex-1 basis-[110px] md:min-w-[120px] md:flex-none md:basis-auto"
            />
            <button type="button" onClick={openFilter} className="pg-btn relative h-11 flex-shrink-0 px-3 text-xs uppercase md:h-10">
              <FiFilter size={14} aria-hidden="true" /> {tt.filter}
              {activeFilterCount > 0 && (
                <span className="pg-line absolute -end-2 -top-2 grid h-5 w-5 place-items-center border-2 bg-[var(--pg-btn)] text-[11px] font-extrabold text-[var(--pg-on)]">{nf.format(activeFilterCount)}</span>
              )}
            </button>
          </div>

          <div role="tablist" aria-label={t.conditionsAria} data-lenis-prevent className="pg-line pg-scroll flex gap-2 overflow-x-auto border-b-2 px-3 py-2.5 sm:px-4">
            {TABS.map((s) => (
              <TabBtn key={s} k={s} active={conditionFilter === s} label={t.conditions[s] || s} count={nf.format(counts[s] || 0)} onSelect={setConditionFilter} />
            ))}
          </div>

          {activeChips.length > 0 && (
            <ActiveChips chips={activeChips} label={X.activeFilters} clearLabel={X.clearAll} onClearAll={clearChips} />
          )}

          <div ref={listRef} aria-busy={busyAny}>
            {isDesktop ? (
              <div data-lenis-prevent className="pg-scroll overflow-x-auto">
                <table className="w-full min-w-[820px] border-separate border-spacing-0 text-start">
                  <thead>
                    <tr>
                      <th scope="col" className="pg-th">{t.columns.product}</th>
                      <th scope="col" className="pg-th">{t.columns.condition}</th>
                      <SortTh label={t.columns.price} active={sortBy.endsWith('_price')} dir={sortBy === 'lowest_price' ? 'asc' : 'desc'} onClick={togglePriceSort} />
                      <SortTh label={t.columns.stock} active={sortBy.endsWith('_stock')} dir={sortBy === 'lowest_stock' ? 'asc' : 'desc'} onClick={toggleStockSort} />
                      <th scope="col" className="pg-th">{t.columns.actions}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {showSkeleton ? (
                      skeletonRows.map((i) => <SkeletonRow key={i} />)
                    ) : showEmpty ? (
                      <tr>
                        <td colSpan={5}>
                          <Empty title={emptyTitle} subtitle={emptySubtitle} actionLabel={emptyAction} onAction={resetAll} />
                        </td>
                      </tr>
                    ) : (
                      paginated.map((p) => (
                        <ProductRow
                          key={p.id}
                          product={p}
                          busy={busyIds.has(p.id)}
                          loc={rowLoc}
                          onEdit={handleEdit}
                          onDelete={deleteProduct}
                          onStock={handleStock}
                          onPreview={handlePreview}
                          onImages={handleImages}
                        />
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            ) : showSkeleton ? (
              <div className="grid gap-3 p-3 sm:grid-cols-2 xl:grid-cols-3">
                {skeletonRows.slice(0, 4).map((i) => <SkeletonCard key={i} />)}
              </div>
            ) : showEmpty ? (
              <Empty title={emptyTitle} subtitle={emptySubtitle} actionLabel={emptyAction} onAction={resetAll} />
            ) : (
              <div className="grid gap-3 p-3 sm:grid-cols-2 xl:grid-cols-3">
                {paginated.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    busy={busyIds.has(p.id)}
                    loc={rowLoc}
                    onEdit={handleEdit}
                    onDelete={deleteProduct}
                    onStock={handleStock}
                    onPreview={handlePreview}
                    onImages={handleImages}
                  />
                ))}
              </div>
            )}
          </div>

          {filtered.length > 0 && (
            <div className="pg-gray pg-line flex flex-col items-center justify-between gap-3 border-t-2 px-4 py-3 sm:flex-row">
              <div className="flex flex-wrap items-center justify-center gap-3">
                <p aria-live="polite" className="pg-muted text-center text-xs font-bold">
                  {renderTpl(t.showing, {
                    range: <b className="tabular-nums">{nf.format(from)}–{nf.format(to)}</b>,
                    total: <b className="tabular-nums">{nf.format(filtered.length)}</b>,
                  })}
                </p>
                {loadingMore && (
                  <p role="status" className="pg-muted flex items-center gap-1.5 text-[11px] font-bold">
                    <FiRefreshCw size={12} className={spin} aria-hidden="true" /> {X.loadingMore}
                  </p>
                )}
              </div>
              {totalPages > 1 && <Pagination page={page} total={totalPages} onChange={setCurrentPage} labels={tt} formatNumber={nf.format} />}
            </div>
          )}
        </section>

        <p className="pg-muted flex items-center gap-1.5 text-[11px] font-bold">
          <FiAlertCircle size={12} className="flex-shrink-0" aria-hidden="true" /> {t.lowNote}
        </p>
      </div>

      <Suspense fallback={<ModalFallback label={tt.loadingAria} />}>
        {showAddModal && (
          <ProductModal mode="add" data={newProduct} categories={categories} busy={saving} onChange={handleAddChange} onSubmit={addProduct} onClose={closeAdd} />
        )}
        {editingProduct && (
          <ProductModal mode="edit" data={editingProduct} categories={categories} busy={saving} onChange={handleEditChange} onSubmit={updateProduct} onClose={closeEdit} />
        )}
      </Suspense>

      {showFilterPanel && (
        <FilterPanel title={t.filterTitle} note={t.filterNote} groups={filterGroups} labels={tt} onReset={resetFilters} onClose={closeFilter} X={X} />
      )}

      {stockProduct && (
        <StockModal key={stockProduct.id} product={stockProduct} busy={busyIds.has(stockProduct.id)} loc={rowLoc} onClose={closeStock} onSubmit={submitStock} />
      )}

      {previewProduct && (
        <ImagePreview key={previewProduct.id} product={previewProduct} labels={tt} onClose={closePreview} />
      )}

      {imagesProduct && (
        <ImagesModal key={imagesProduct.id} product={imagesProduct} loc={rowLoc} onClose={closeImages} onChanged={refreshSilently} />
      )}

      {guideOpen && <GuideModal X={X} lang={lang} onClose={closeGuide} onTry={guideTry} />}
    </div>
  );
};

export default memo(Products);