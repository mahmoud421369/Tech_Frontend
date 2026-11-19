import React, {
  useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef, useId, memo,
} from 'react';
import {
  FiSearch, FiDownload, FiUpload, FiPackage, FiBox, FiInfo, FiX, FiFilter, FiRefreshCw,
  FiLayers, FiAlertTriangle, FiXCircle, FiDollarSign, FiShield, FiChevronUp, FiChevronDown,
  FiChevronLeft, FiChevronRight, FiCheck, FiTag, FiList, FiMinus, FiPlus, FiCompass, FiZap,
  FiHelpCircle, FiCheckCircle, FiActivity, FiAlertCircle,
} from 'react-icons/fi';
import gsap from 'gsap';
import Lenis from 'lenis';
import api from '../common/api/api';
import { EXTRAS_CSS, Toaster, toast } from '../components/user/UiExtras';
import {
  SEARCH_MAX, getFormats, getCollator, tpl, renderTpl, fmt, num, formatPrice,
  sanitizeSearch, isSafeId, errText, confirmDialog, useDarkMode, useEscape, useShopLocale,
} from '../components/shop/TableKit';
import { ensureShopAssets } from '../common/utils/shopFonts';
import { useResolvedImage } from '../common/utils/productutils';

ensureShopAssets();

const API_BASE = '/api/shop/inventory';
const BADGE_EVENT = 'shopBadgeCounts';
const DEFAULT_THRESHOLD = 5;
const STOCK_MAX = 1_000_000;
const IMPORT_MAX_BYTES = 5 * 1024 * 1024;
const FIRST_SIZE = 25;
const FETCH_SIZE = 500;
const INDEX_TEXT_MAX = 1000;
const NO_CATEGORY = '__none__';
const ROW_OPTIONS = Object.freeze([5, 10, 25, 50]);
const IMPORT_SYNC_DELAYS = Object.freeze([0, 1500, 4000]);
const LIST_KEYS = Object.freeze(['content', 'items', 'data', 'products', 'inventory', 'results', 'rows']);
const ILLUSTRATION_ROWS = Object.freeze([58, 74, 90]);
const COIN_Y = Object.freeze([132, 122, 112]);
const STOCK_STEPS = Object.freeze([-10, -1, 1, 10]);
const ROWS_STORAGE_KEY = 'shopInventoryRows';
const ANIMATED_ROWS_MAX = 14;
const SEARCH_DEBOUNCE_MS = 300;
const UNSAFE_SCHEME = /^\s*(?:javascript|vbscript|file|blob):/i;
const DATA_URI = /^\s*data:/i;
const SAFE_DATA_URI = /^\s*data:image\/(?:png|jpe?g|webp|gif);base64,/i;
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
  fr: {
    showing: 'Affichage de {range} sur {total} {unit}',
    rows: '{n} lignes',
    prev: 'Précédent',
    next: 'Suivant',
    paginationAria: 'Pagination',
    close: 'Fermer',
    reset: 'Réinitialiser',
    apply: 'Appliquer',
  },
};

const EXTRA = {
  en: {
    pricing: 'Pricing',
    priceBefore: 'Price before discount',
    priceAfter: 'Price after discount',
    discountValue: 'Discount value',
    discountType: 'Discount type',
    percentage: 'Percentage',
    fixedAmount: 'Fixed amount',
    youSave: 'You save',
    noDiscount: 'No discount',
    specifications: 'Specifications',
    noSpecs: 'No specifications added',
    preview: 'Image preview',
    all: 'All',
    discountFilter: 'Discount',
    discounted: 'Discounted',
    categoryFilter: 'Category',
    allCategories: 'All categories',
    priceRange: 'Price range',
    stockRange: 'Stock range',
    min: 'Min',
    max: 'Max',
    loadingMore: 'Loading more…',
    attention: '{n} products need restocking',
    showOut: 'Out of stock',
    showLow: 'Low stock',
    sortBy: 'Sort by',
    clearFilters: 'Clear filters',
    clearAll: 'Clear all',
    noResults: 'No products match your filters',
    noResultsHint: 'Try a different search or clear the filters.',
    clearSearch: 'Clear search',
    change: 'Change',
    newStatus: 'New status',
    quickAdjust: 'Quick adjust',
    searchHint: 'Press / to search',
    activeFilters: 'Active filters',
    needsRestock: 'Restock',
    help: 'Page guide',
    bannerTitle: 'New: keep your stock under control from one clear page',
    bannerText: 'Restock what is running low first, then take a quick tour of search, filters, import and export.',
    bannerBtn: 'Quick tour',
    guideTitle: 'Inventory guide',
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
    pricing: 'التسعير',
    priceBefore: 'السعر قبل الخصم',
    priceAfter: 'السعر بعد الخصم',
    discountValue: 'قيمة الخصم',
    discountType: 'نوع الخصم',
    percentage: 'نسبة مئوية',
    fixedAmount: 'مبلغ ثابت',
    youSave: 'التوفير',
    noDiscount: 'لا يوجد خصم',
    specifications: 'المواصفات',
    noSpecs: 'لا توجد مواصفات',
    preview: 'معاينة الصورة',
    all: 'الكل',
    discountFilter: 'الخصم',
    discounted: 'عليه خصم',
    categoryFilter: 'التصنيف',
    allCategories: 'كل التصنيفات',
    priceRange: 'نطاق السعر',
    stockRange: 'نطاق المخزون',
    min: 'الأدنى',
    max: 'الأقصى',
    loadingMore: 'جارٍ تحميل المزيد…',
    attention: '{n} منتجات تحتاج إلى إعادة تخزين',
    showOut: 'نفد المخزون',
    showLow: 'مخزون منخفض',
    sortBy: 'ترتيب حسب',
    clearFilters: 'مسح الفلاتر',
    clearAll: 'مسح الكل',
    noResults: 'لا توجد منتجات مطابقة',
    noResultsHint: 'جرّب بحثًا مختلفًا أو امسح الفلاتر.',
    clearSearch: 'مسح البحث',
    change: 'التغيير',
    newStatus: 'الحالة الجديدة',
    quickAdjust: 'تعديل سريع',
    searchHint: 'اضغط / للبحث',
    activeFilters: 'الفلاتر النشطة',
    needsRestock: 'يحتاج تعويضًا',
    help: 'دليل الصفحة',
    bannerTitle: 'جديد: تحكم في مخزونك من صفحة واحدة واضحة',
    bannerText: 'ابدأ بتعويض ما يوشك على النفاد، ثم افتح جولة سريعة تشرح البحث والفلاتر والاستيراد والتصدير.',
    bannerBtn: 'جولة سريعة',
    guideTitle: 'دليل المخزون',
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
    pricing: 'Tarification',
    priceBefore: 'Prix avant remise',
    priceAfter: 'Prix après remise',
    discountValue: 'Valeur de la remise',
    discountType: 'Type de remise',
    percentage: 'Pourcentage',
    fixedAmount: 'Montant fixe',
    youSave: 'Vous économisez',
    noDiscount: 'Sans remise',
    specifications: 'Caractéristiques',
    noSpecs: 'Aucune caractéristique ajoutée',
    preview: "Aperçu de l'image",
    all: 'Tous',
    discountFilter: 'Remise',
    discounted: 'En promotion',
    categoryFilter: 'Catégorie',
    allCategories: 'Toutes les catégories',
    priceRange: 'Fourchette de prix',
    stockRange: 'Fourchette de stock',
    min: 'Min',
    max: 'Max',
    loadingMore: 'Chargement…',
    attention: '{n} produits à réapprovisionner',
    showOut: 'Rupture de stock',
    showLow: 'Stock faible',
    sortBy: 'Trier par',
    clearFilters: 'Effacer les filtres',
    clearAll: 'Tout effacer',
    noResults: 'Aucun produit ne correspond',
    noResultsHint: 'Essayez une autre recherche ou effacez les filtres.',
    clearSearch: 'Effacer la recherche',
    change: 'Écart',
    newStatus: 'Nouveau statut',
    quickAdjust: 'Ajustement rapide',
    searchHint: 'Appuyez sur / pour rechercher',
    activeFilters: 'Filtres actifs',
  },
};

const GUIDE = [
  {
    key: 'intro', art: 'intro', icon: FiCompass, tone: 'em', act: null,
    en: {
      title: 'Welcome to your inventory',
      what: 'Every product with its price, discount and how many are left, plus a clear status: in stock, low stock or out of stock.',
      how: 'You never need to count shelves in your head. Items that need restocking are always highlighted first.',
    },
    ar: {
      title: 'أهلًا بك في مخزونك',
      what: 'كل منتج مع سعره وخصمه وعدد القطع المتبقية، وحالة واضحة: متوفر أو مخزون منخفض أو نفد.',
      how: 'لا تحتاج لعدّ الرفوف في رأسك. المنتجات التي تحتاج تعويضًا تظهر دائمًا في المقدمة.',
    },
  },
  {
    key: 'stats', art: 'stats', icon: FiActivity, tone: 'te', act: 'low',
    en: {
      title: 'Summary cards and restock alert',
      what: 'Total products, low stock, out of stock and the total value of your stock. A yellow alert shows how many need restocking, with a button for each case.',
      how: 'See your stock health in a second. Tap the total value to see the exact amount. Tap Low stock or Out of stock to list exactly those products.',
    },
    ar: {
      title: 'بطاقات الملخص وتنبيه التعويض',
      what: 'إجمالي المنتجات والمخزون المنخفض والنافد وقيمة مخزونك الإجمالية. ويظهر تنبيه أصفر بعدد ما يحتاج تعويضًا مع زر لكل حالة.',
      how: 'تعرف صحة مخزونك في ثانية. اضغط على القيمة الإجمالية لرؤية المبلغ الدقيق. واضغط مخزون منخفض أو نفد المخزون لعرض هذه المنتجات فقط.',
    },
  },
  {
    key: 'search', art: 'search', icon: FiSearch, tone: 'sky', act: 'search',
    en: {
      title: 'Search, sort and rows',
      what: 'Search by name, category or specification. Sort by name, price or stock, and choose how many rows to show.',
      how: 'Find any product in seconds. Press the / key on a keyboard to jump to search. Your rows choice is remembered.',
    },
    ar: {
      title: 'البحث والترتيب والصفوف',
      what: 'ابحث بالاسم أو التصنيف أو المواصفات. رتّب حسب الاسم أو السعر أو المخزون، واختر عدد الصفوف.',
      how: 'تجد أي منتج في ثوانٍ. اضغط مفتاح / في لوحة المفاتيح للانتقال إلى البحث. ويُحفظ اختيارك لعدد الصفوف.',
    },
  },
  {
    key: 'filters', art: 'filters', icon: FiFilter, tone: 'am', act: 'filter',
    en: {
      title: 'Filters and status tabs',
      what: 'Tabs show all, in stock, low and out of stock products with a count. The Filter button adds discount, category, price and stock range filters, shown as chips you can remove.',
      how: 'Narrow a long list to exactly what you need, like discounted items with fewer than 10 left, then clear everything in one tap.',
    },
    ar: {
      title: 'الفلاتر وتبويبات الحالة',
      what: 'تعرض التبويبات الكل والمتوفر والمنخفض والنافد مع العدد. وزر الفلتر يضيف الخصم والتصنيف ونطاق السعر والمخزون كشارات يمكن إزالتها.',
      how: 'تضيّق القائمة الطويلة إلى ما تحتاجه فقط، مثل المنتجات المخفضة المتبقي منها أقل من 10، ثم تمسح كل شيء بضغطة.',
    },
  },
  {
    key: 'list', art: 'list', icon: FiList, tone: 'vi', act: null,
    en: {
      title: 'Products table and cards',
      what: 'On a computer you see a table. On a phone each product is a card. Low stock has a yellow edge and out of stock has a red edge.',
      how: 'Tap a product photo to see it larger. Tap the info button for pricing, discount, specifications and status.',
    },
    ar: {
      title: 'جدول المنتجات والبطاقات',
      what: 'على الكمبيوتر ترى جدولًا، وعلى الهاتف يظهر كل منتج في بطاقة. المخزون المنخفض له حافة صفراء والنافد له حافة حمراء.',
      how: 'اضغط على صورة المنتج لرؤيتها أكبر. واضغط زر المعلومات لرؤية التسعير والخصم والمواصفات والحالة.',
    },
  },
  {
    key: 'actions', art: 'actions', icon: FiZap, tone: 'ro', act: null,
    en: {
      title: 'Update stock in one tap',
      what: 'The Update stock button opens a window with plus and minus steps. It shows the change and the new status before you save.',
      how: 'Fix a count in seconds. Your screen updates instantly, and if saving fails the old number comes back by itself.',
    },
    ar: {
      title: 'حدّث المخزون بضغطة',
      what: 'يفتح زر تحديث المخزون نافذة بخطوات زائد وناقص. وتعرض التغيير والحالة الجديدة قبل الحفظ.',
      how: 'تصحح العدد في ثوانٍ. تتحدث شاشتك فورًا، وإذا فشل الحفظ يعود الرقم القديم تلقائيًا.',
    },
  },
  {
    key: 'transfer', art: 'transfer', icon: FiUpload, tone: 'em', act: null,
    en: {
      title: 'Import and export CSV',
      what: 'Export downloads your whole inventory as a CSV file. Import reads a CSV file of products, after you confirm.',
      how: 'Update hundreds of products in a spreadsheet, or keep a backup. The page refreshes by itself after an import.',
    },
    ar: {
      title: 'استيراد وتصدير CSV',
      what: 'يحمّل التصدير كل مخزونك كملف CSV. ويقرأ الاستيراد ملف CSV للمنتجات بعد أن تؤكد.',
      how: 'حدّث مئات المنتجات في جدول بيانات، أو احتفظ بنسخة احتياطية. وتتحدث الصفحة تلقائيًا بعد الاستيراد.',
    },
  },
];

const mergeLabels = (base, fallback) => {
  const out = { ...fallback };
  if (base) for (const k of Object.keys(base)) if (base[k] != null && base[k] !== '') out[k] = base[k];
  return out;
};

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
.pg-thumb{display:inline-flex;align-items:center;justify-content:center;flex:none;overflow:hidden;border:2px solid var(--pg-line);background:#ffffff}
.pg-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;background:var(--pg-card);color:var(--pg-ink);border:2px solid var(--pg-line);box-shadow:1px 1px 0 var(--pg-shadow);font-weight:700;cursor:pointer;white-space:nowrap;touch-action:manipulation;transition:transform .12s ease,box-shadow .12s ease}
.pg-btn:hover:not(:disabled){transform:translate(-1px,-1px);box-shadow:2px 2px 0 var(--pg-shadow)}
.pg-btn:active:not(:disabled){transform:translate(1px,1px);box-shadow:0 0 0 var(--pg-shadow)}
.pg-btn:disabled{opacity:.45;cursor:not-allowed}
.pg-btn-a,.pg-btn[aria-pressed="true"],.pg-btn[aria-selected="true"],.pg-btn[aria-current="page"]{background:var(--pg-btn);color:var(--pg-on)}
.pg-btn:focus-visible,.pg-sort:focus-visible,.pg-prev:focus-visible,.pg-focus:focus-visible{outline:3px solid var(--pg-accent);outline-offset:2px}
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
.pg-row-card{content-visibility:auto;contain-intrinsic-size:auto 180px}
.pg-card-low{border-inline-start:6px solid #facc15}
.pg-card-out{border-inline-start:6px solid #ef4444}
.pg-scroll{scrollbar-width:thin;scrollbar-color:var(--pg-accent) transparent}
.pg-scroll::-webkit-scrollbar{width:6px;height:6px}
.pg-scroll::-webkit-scrollbar-track{background:transparent}
.pg-scroll::-webkit-scrollbar-thumb{background:var(--pg-accent);border:1px solid var(--pg-line)}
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
.pg-float-b{animation:pgFloat 4.2s ease-in-out infinite reverse}
@keyframes pgFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
@media (prefers-reduced-motion:reduce){.pg-btn,.pg-lift,.pg-tr{transition:none}.pg-fade,.pg-in,.pg-skel,.pg-float,.pg-float-b,.pg-glow{animation:none}}
`;
const PAGE_CSS = PG_CSS + EXTRAS_CSS;
const STYLE_EL = <style>{PAGE_CSS}</style>;

const TABS = Object.freeze(['all', 'ok', 'low', 'out']);
const SORT_VALUES = Object.freeze(['name', 'highest_price', 'lowest_price', 'highest_stock', 'lowest_stock']);
const STATUS_DOT = Object.freeze({ ok: 'bg-emerald-500', low: 'bg-amber-400', out: 'bg-red-500' });
const TONES = Object.freeze({ sky: '#22d3ee', am: '#facc15', ro: '#fb7185', vi: '#2dd4bf', em: '#34d399', te: '#2dd4bf' });
const AMBER_STYLE = Object.freeze({ background: TONES.am });
const SKY_STYLE = Object.freeze({ background: TONES.sky });
const SAFE_AREA_STYLE = Object.freeze({ paddingBottom: 'env(safe-area-inset-bottom, 0px)' });
const BANNER_STYLE = Object.freeze({ borderInlineStart: '8px solid var(--pg-accent)' });
const ACCENT_BORDER_STYLE = Object.freeze({ borderColor: 'var(--pg-accent)' });

const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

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

const pickList = (raw) => {
  if (Array.isArray(raw)) return raw;
  if (!raw || typeof raw !== 'object') return [];
  for (const key of LIST_KEYS) {
    const v = raw[key];
    if (Array.isArray(v)) return v;
    if (v && typeof v === 'object' && Array.isArray(v.content)) return v.content;
  }
  return [];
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
  if (!s || (s.length > 2048 && !DATA_URI.test(s))) return '';
  if (/^https?%3A/i.test(s)) {
    try { s = decodeURIComponent(s); } catch {}
  }
  if (UNSAFE_SCHEME.test(s)) return '';
  if (DATA_URI.test(s)) return SAFE_DATA_URI.test(s) ? s : '';
  s = s.replace(/(https?:)\/+(?=[^/])/i, '$1//');
  const at = s.search(/https?:\/\//i);
  if (at > 0) s = s.slice(at);
  else if (s.startsWith('//')) s = `https:${s}`;
  return s;
};

const COVER_KEYS = Object.freeze([
  'imageUrl', 'imagePath', 'image', 'imageName', 'imageFileName', 'image_url', 'imageURL',
  'mainImage', 'primaryImage', 'coverImage', 'cover', 'thumbnail', 'thumbnailUrl', 'thumb', 'photo', 'picture', 'img',
]);
const IMAGE_LIST_KEYS = Object.freeze(['images', 'imageUrls', 'gallery', 'photos', 'pictures', 'imagePaths']);
const IMAGE_KEY = /(image|img|photo|picture|thumb|cover)/i;
const SKIP_KEY = /(count|size|width|height|type|alt|ratio|index|enabled|has)/i;

const firstFromList = (list) => {
  if (!Array.isArray(list)) return '';
  for (const item of list) {
    const v = cleanImage(item);
    if (v) return v;
  }
  return '';
};

const pickCover = (i) => {
  if (!i || typeof i !== 'object') return '';
  for (const k of COVER_KEYS) {
    const v = cleanImage(i[k]);
    if (v) return v;
  }
  for (const k of IMAGE_LIST_KEYS) {
    const v = firstFromList(i[k]);
    if (v) return v;
  }
  for (const k of Object.keys(i)) {
    if (!IMAGE_KEY.test(k) || SKIP_KEY.test(k)) continue;
    const raw = i[k];
    const v = Array.isArray(raw) ? firstFromList(raw) : cleanImage(raw);
    if (v) return v;
  }
  return '';
};

const makeCompactFormat = (nf) => {
  try {
    const o = nf.resolvedOptions();
    return new Intl.NumberFormat(o.locale, {
      notation: 'compact',
      compactDisplay: 'short',
      maximumFractionDigits: 1,
      numberingSystem: o.numberingSystem,
    });
  } catch {
    return nf;
  }
};

const statusOf = (i) => (i.stock <= 0 ? 'out' : i.stock < i.threshold ? 'low' : 'ok');
const hasDiscount = (i) => i.finalPrice < i.price;
const discountPct = (i) => (i.price > 0 ? ((i.price - i.finalPrice) / i.price) * 100 : 0);
const discountBadge = (i, nf, priceLabel) => {
  if (i.discountValue > 0 && i.discountType === 'FIXED_AMOUNT') {
    return `-${formatPrice(i.discountValue, priceLabel, nf)}`;
  }
  if (i.discountValue > 0 && i.discountType === 'PERCENTAGE') {
    return `-${nf.format(i.discountValue)}%`;
  }
  return i.discountType === 'FIXED_AMOUNT'
    ? `-${formatPrice(i.price - i.finalPrice, priceLabel, nf)}`
    : `-${nf.format(Math.max(1, Math.round(discountPct(i))))}%`;
};

const toSpecList = (v) => {
  if (Array.isArray(v)) return v.map((s) => String(s ?? '').trim().slice(0, 300)).filter(Boolean).slice(0, 100);
  if (typeof v === 'string') return v.split(/[\n,،]/).map((s) => s.trim().slice(0, 300)).filter(Boolean).slice(0, 100);
  return [];
};

const toCategory = (v) => {
  if (typeof v === 'string') return v.trim().slice(0, 120);
  if (v && typeof v === 'object' && typeof v.name === 'string') return v.name.trim().slice(0, 120);
  return '';
};

const computeFinal = (price, type, value) => {
  if (!(price > 0) || !(value > 0) || !type) return price;
  if (type === 'PERCENTAGE') return value < 100 ? Math.round((price - (price * value) / 100) * 100) / 100 : price;
  return value < price ? Math.round((price - value) * 100) / 100 : price;
};

const normalize = (raw, idx) => {
  const i = raw && typeof raw === 'object' ? raw : {};
  const price = num(i.price);
  const apiFinal = num(i.finalPrice);
  const discountType = i.discountType || null;
  const discountValue = num(i.discountValue);
  const finalPrice = apiFinal > 0 && apiFinal < price ? apiFinal : computeFinal(price, discountType, discountValue);
  const id = i.id ?? i.productId ?? i._id ?? i.sku ?? i.code ?? `row-${idx}`;
  return {
    ...i,
    id,
    name: String(i.name ?? i.productName ?? i.title ?? ''),
    category: toCategory(i.category ?? i.categoryName),
    stock: Math.max(0, num(i.stock ?? i.stockQuantity ?? i.quantity)),
    price,
    finalPrice,
    discountType,
    discountValue,
    cover: pickCover(i),
    specifications: toSpecList(i.specifications),
    threshold: num(i.threshold) > 0 ? num(i.threshold) : DEFAULT_THRESHOLD,
  };
};

const normalizeList = (list) => {
  const seen = new Set();
  const out = [];
  list.forEach((raw, idx) => {
    const n = normalize(raw, idx);
    const key = String(n.id);
    if (seen.has(key)) return;
    seen.add(key);
    out.push(n);
  });
  return out;
};

const mergeInventory = (prev, next, locked) => {
  if (!locked.size) return next;
  const byId = new Map(prev.map((i) => [i.id, i]));
  const out = [];
  for (const n of next) {
    if (locked.has(n.id)) {
      const kept = byId.get(n.id);
      if (kept) out.push(kept);
    } else out.push(n);
  }
  return out;
};

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const toDigits = (v) => v.replace(/[٠-٩]/g, (d) => ARABIC_DIGITS.indexOf(d)).replace(/\D/g, '');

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

const InventoryIllustration = memo(() => (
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
          <rect className={['pg-il-sky', 'pg-il-amber', 'pg-il-rose', 'pg-il-accent'][i]} x={30 + (i % 2) * 84} y={24 + Math.floor(i / 2) * 52} width="76" height="42" />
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
      <rect className="pg-il-shadow" x="56" y="30" width="110" height="96" />
      <rect className="pg-il-card" x="50" y="24" width="110" height="96" />
      <rect className="pg-il-accent" x="50" y="24" width="110" height="16" />
      <rect className="pg-il-card" x="62" y="52" width="86" height="26" />
      <rect className="pg-il-bar" x="68" y="62" width="40" height="7" />
      <rect className="pg-il-sky" x="62" y="88" width="20" height="20" />
      <rect className="pg-il-sky" x="88" y="88" width="20" height="20" />
      <rect className="pg-il-amber" x="114" y="88" width="34" height="20" />
      <g className="pg-float"><circle className="pg-il-amber" cx="196" cy="48" r="12" /></g>
    </>
  ),
  transfer: (
    <>
      <rect className="pg-il-shadow" x="36" y="34" width="90" height="84" />
      <rect className="pg-il-card" x="30" y="28" width="90" height="84" />
      <rect className="pg-il-bar" x="40" y="40" width="70" height="8" />
      <rect className="pg-il-bar" x="40" y="56" width="70" height="8" />
      <rect className="pg-il-bar" x="40" y="72" width="50" height="8" />
      <path className="pg-il-ln" d="M150 48 v36 M138 72 l12 14 l12 -14" />
      <path className="pg-il-ln" d="M190 86 v-36 M178 62 l12 -14 l12 14" />
      <g className="pg-float"><rect className="pg-il-accent" x="140" y="98" width="62" height="20" /></g>
    </>
  ),
};

const GuideArt = memo(({ kind, className = '' }) => (
  <svg viewBox="0 0 240 140" className={className} role="presentation" aria-hidden="true" focusable="false">
    <ellipse className="pg-il-blob" cx="120" cy="76" rx="108" ry="58" />
    {ART[kind] || ART.intro}
  </svg>
));

const EmptyInventory = memo(({ title, subtitle, actionLabel, onAction }) => (
  <div className="flex flex-col items-center gap-3 px-4 py-10 text-center sm:py-14">
    <InventoryIllustration />
    <p className="text-base font-extrabold">{title}</p>
    <p className="pg-muted max-w-sm text-xs font-semibold leading-relaxed sm:text-sm">{subtitle}</p>
    {actionLabel && (
      <button type="button" onClick={onAction} className="pg-btn pg-btn-a mt-1 h-11 px-4 text-xs uppercase">
        <FiRefreshCw size={14} aria-hidden="true" /> {actionLabel}
      </button>
    )}
  </div>
));

const ErrorState = memo(({ t, onRetry }) => (
  <div className="px-6 py-14 text-center">
    <p role="alert" className="text-sm font-extrabold text-red-500">{t.loadError.title}</p>
    <p className="pg-muted mt-1 text-xs font-semibold">{t.loadError.hint}</p>
    <button type="button" onClick={onRetry} className="pg-btn pg-btn-a mt-4 h-11 px-4 text-xs uppercase">
      <FiRefreshCw size={14} aria-hidden="true" /> {t.loadError.retry}
    </button>
  </div>
));

const StatusPill = memo(({ status, label }) => (
  <span className="pg-chip !py-0.5">
    <span className={`pg-line h-2.5 w-2.5 border ${STATUS_DOT[status]}`} />
    {label}
  </span>
));

const ProductThumb = memo(({ raw, className, iconSize, icon: Icon = FiBox, onPreview, previewLabel }) => {
  const { src, failed, onError } = useResolvedImage(raw);
  if (!src || failed) {
    return <span className={`pg-tile rounded-full ${className}`}><Icon size={iconSize} aria-hidden="true" /></span>;
  }
  const img = (
    <span className={`pg-thumb rounded-full ${className}`}>
      <img
        key={src}
        src={src}
        alt=""
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        draggable={false}
        onError={onError}
        className="h-full w-full object-cover"
      />
    </span>
  );
  if (!onPreview) return img;
  return (
    <button
      type="button"
      onClick={onPreview}
      aria-label={previewLabel}
      title={previewLabel}
      className="pg-prev flex-none cursor-zoom-in rounded-full transition-transform hover:scale-105 motion-reduce:transition-none motion-reduce:hover:scale-100"
    >
      {img}
    </button>
  );
});

const VALUE_CLS = 'text-2xl font-extrabold tracking-tight leading-tight tabular-nums truncate';

const StatCard = memo(({ label, value, description, icon: Icon, tone, full, skeleton }) => {
  const [hovered, setHovered] = useState(false);
  const [pinned, setPinned] = useState(false);
  const wrapRef = useRef(null);
  const show = hovered || pinned;

  useEffect(() => {
    if (!pinned) return undefined;
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setPinned(false);
    };
    const onKey = (e) => { if (e.key === 'Escape') setPinned(false); };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [pinned]);

  const togglePin = useCallback(() => setPinned((p) => !p), []);
  const enter = useCallback(() => setHovered(true), []);
  const leave = useCallback(() => setHovered(false), []);

  return (
    <div className="pg-card pg-lift flex min-w-0 items-center gap-2.5 p-3 sm:gap-3 sm:p-5">
      <span className="pg-tile h-10 w-10 sm:h-12 sm:w-12" style={{ background: TONES[tone] || TONES.em }}>
        <Icon size={18} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="pg-muted truncate text-[11px] font-bold uppercase sm:text-xs">{label}</p>
        {skeleton ? (
          <div className="py-1" aria-hidden="true"><div className="pg-skel h-6 w-20 sm:h-7" /></div>
        ) : full ? (
          <div ref={wrapRef} className="relative" onMouseEnter={enter} onMouseLeave={leave}>
            <button
              type="button"
              onClick={togglePin}
              onFocus={enter}
              onBlur={leave}
              aria-expanded={show}
              aria-label={full}
              className={`${VALUE_CLS} pg-focus block w-full cursor-pointer text-start`}
            >
              {value}
            </button>
            {show && (
              <span
                role="tooltip"
                className="pg-card pg-in absolute start-0 top-full z-20 mt-1.5 max-w-[80vw] whitespace-nowrap px-2.5 py-1.5 text-sm font-extrabold tabular-nums"
              >
                {full}
              </span>
            )}
          </div>
        ) : (
          <p className={VALUE_CLS}>{value}</p>
        )}
        <p className="pg-muted truncate text-[11px] font-semibold sm:text-xs">{description}</p>
      </div>
    </div>
  );
});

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
      {pages.map((p) =>
        typeof p === 'string' ? (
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
        )
      )}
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
    <div ref={ref} tabIndex={-1} className="fixed inset-0 z-[1000] flex items-end justify-center p-0 outline-none sm:items-center sm:p-4">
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
        <span className="pg-skel h-10 w-10 flex-none rounded-full" />
        <div className="space-y-1.5">
          <div className="pg-skel h-3 w-32" />
          <div className="pg-skel h-2.5 w-20" />
        </div>
      </div>
    </td>
    <td className="pg-td px-3 py-3"><div className="pg-skel h-3.5 w-20" /></td>
    <td className="pg-td px-3 py-3"><div className="pg-skel h-3.5 w-12" /></td>
    <td className="pg-td px-3 py-3"><div className="pg-skel h-5 w-16" /></td>
    <td className="pg-td px-3 py-3">
      <div className="flex items-center gap-1.5">
        <span className="pg-skel h-9 w-24" />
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
      <div className="pg-skel h-10" />
      <div className="pg-skel h-10" />
    </div>
    <div className="grid grid-cols-2 gap-2">
      <div className="pg-skel h-10" />
      <div className="pg-skel h-10" />
    </div>
  </div>
));

const rowClassOf = (status) => (status === 'out' ? 'pg-out' : status === 'low' ? 'pg-low' : '');
const cardClassOf = (status) => (status === 'out' ? 'pg-card-out' : status === 'low' ? 'pg-card-low' : '');

const InventoryRow = memo(({ item, busy, L, X, fm, onDetails, onUpdateStock, onPreview }) => {
  const t = L.inventory;
  const status = statusOf(item);
  const discounted = hasDiscount(item);
  const details = useCallback(() => onDetails(item), [onDetails, item]);
  const stock = useCallback(() => onUpdateStock(item), [onUpdateStock, item]);
  const preview = useCallback(() => onPreview(item), [onPreview, item]);
  return (
    <tr className={`pg-tr ${rowClassOf(status)}`} data-row>
      <td className="pg-td whitespace-nowrap px-3 py-3">
        <div className="flex items-center gap-2.5">
          <ProductThumb
            raw={item.cover}
            className="h-11 w-11"
            iconSize={15}
            onPreview={preview}
            previewLabel={`${X.preview}: ${item.name}`}
          />
          <div className="min-w-0">
            <p className="max-w-[240px] truncate text-xs font-extrabold leading-tight">{item.name || '—'}</p>
            <p className="pg-muted mt-0.5 max-w-[240px] truncate text-[11px] font-semibold leading-tight">{item.category || t.row.uncategorized}</p>
          </div>
        </div>
      </td>
      <td className="pg-td whitespace-nowrap px-3 py-3">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-extrabold tabular-nums">{formatPrice(item.finalPrice, L.table.price, fm.number)}</span>
          {discounted && (
            <>
              <span className="pg-muted text-[11px] font-semibold tabular-nums line-through">{formatPrice(item.price, L.table.price, fm.number)}</span>
              <span dir="ltr" className="pg-chip pg-chip-a !gap-1 !px-1.5 !py-0"><FiTag size={10} aria-hidden="true" />{discountBadge(item, fm.number, L.table.price)}</span>
            </>
          )}
        </div>
      </td>
      <td className="pg-td whitespace-nowrap px-3 py-3">
        <span className={`text-xs font-extrabold tabular-nums ${item.stock > 0 ? '' : 'text-red-500'}`}>{fm.number.format(item.stock)}</span>
        <span className="pg-muted ms-1 text-[11px] font-semibold">{t.row.unit}</span>
      </td>
      <td className="pg-td whitespace-nowrap px-3 py-3">
        <div className="flex flex-col items-start gap-1">
          <StatusPill status={status} label={t.status[status]} />
          {status !== 'ok' && <span className="pg-chip pg-chip-warn pg-glow"><FiAlertCircle size={11} aria-hidden="true" /> {X.needsRestock}</span>}
        </div>
      </td>
      <td className="pg-td whitespace-nowrap px-3 py-3">
        <div className="flex items-center gap-1.5">
          <button type="button" disabled={busy} onClick={stock} className={`pg-btn h-9 px-2.5 text-xs uppercase ${status !== 'ok' ? 'pg-btn-a' : ''}`}><FiLayers size={12} aria-hidden="true" /> {t.row.updateStock}</button>
          <button type="button" title={t.row.details} aria-label={tpl(t.row.detailsOf, { name: item.name || t.row.fallbackName })} onClick={details} className="pg-btn h-9 w-9"><FiInfo size={13} aria-hidden="true" /></button>
        </div>
      </td>
    </tr>
  );
});

const InventoryCard = memo(({ item, busy, L, X, fm, onDetails, onUpdateStock, onPreview }) => {
  const t = L.inventory;
  const status = statusOf(item);
  const discounted = hasDiscount(item);
  const details = useCallback(() => onDetails(item), [onDetails, item]);
  const stock = useCallback(() => onUpdateStock(item), [onUpdateStock, item]);
  const preview = useCallback(() => onPreview(item), [onPreview, item]);
  return (
    <article data-row className={`pg-card pg-row-card space-y-3 p-3 ${cardClassOf(status)}`}>
      <div className="flex items-center gap-3">
        <ProductThumb
          raw={item.cover}
          className="h-14 w-14"
          iconSize={20}
          onPreview={preview}
          previewLabel={`${X.preview}: ${item.name}`}
        />
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 break-words text-sm font-extrabold leading-tight">{item.name || '—'}</h3>
          <p className="pg-muted mt-0.5 truncate text-[11px] font-semibold">{item.category || t.row.uncategorized}</p>
        </div>
        <StatusPill status={status} label={t.status[status]} />
      </div>

      {status !== 'ok' && <span className="pg-chip pg-chip-warn pg-glow"><FiAlertCircle size={11} aria-hidden="true" /> {X.needsRestock}</span>}

      <div className="grid grid-cols-2 gap-2">
        <div className="pg-gray pg-dot min-w-0 p-2.5">
          <p className="pg-muted mb-1 truncate text-[11px] font-bold uppercase">{t.columns.price}</p>
          <p className="truncate text-sm font-extrabold tabular-nums">{formatPrice(item.finalPrice, L.table.price, fm.number)}</p>
          {discounted && (
            <p className="mt-1 flex flex-wrap items-center gap-1.5">
              <span className="pg-muted text-[11px] font-semibold tabular-nums line-through">{formatPrice(item.price, L.table.price, fm.number)}</span>
              <span dir="ltr" className="pg-chip pg-chip-a !gap-1 !px-1.5 !py-0">{discountBadge(item, fm.number, L.table.price)}</span>
            </p>
          )}
        </div>
        <div className="pg-gray pg-dot min-w-0 p-2.5">
          <p className="pg-muted mb-1 truncate text-[11px] font-bold uppercase">{t.columns.stock}</p>
          <p className={`text-sm font-extrabold tabular-nums ${item.stock > 0 ? '' : 'text-red-500'}`}>
            {fm.number.format(item.stock)} <span className="pg-muted text-[11px] font-semibold">{t.row.unit}</span>
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button type="button" disabled={busy} onClick={stock} className="pg-btn pg-btn-a h-11 text-xs uppercase"><FiLayers size={14} aria-hidden="true" /> {t.row.updateStock}</button>
        <button type="button" onClick={details} aria-label={tpl(t.row.detailsOf, { name: item.name || t.row.fallbackName })} className="pg-btn h-11 text-xs uppercase"><FiInfo size={14} aria-hidden="true" /> {t.row.details}</button>
      </div>
    </article>
  );
});

const ImagePreview = memo(({ item, L, X, onClose }) => {
  useEscape(onClose);
  const { src, failed, onError } = useResolvedImage(item.cover);
  const t = L.inventory;
  return (
    <Overlay onClose={onClose}>
      <div data-panel role="dialog" aria-modal="true" aria-label={X.preview} style={SAFE_AREA_STYLE} className="pg-card relative flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden">
        <div className="pg-gray pg-line flex flex-shrink-0 items-center justify-between gap-3 border-b-2 px-4 py-2.5">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-extrabold uppercase">{item.name || '—'}</h3>
            <p className="pg-muted truncate text-[11px] font-semibold">{item.category || t.row.uncategorized}</p>
          </div>
          <button type="button" onClick={onClose} aria-label={L.table.close} className="pg-btn h-10 w-10 flex-shrink-0"><FiX size={15} aria-hidden="true" /></button>
        </div>
        <div data-lenis-prevent className="pg-scroll flex min-h-[220px] flex-1 items-center justify-center overflow-auto bg-white p-3">
          {src && !failed ? (
            <img
              key={src}
              src={src}
              alt={item.name || ''}
              decoding="async"
              referrerPolicy="no-referrer"
              draggable={false}
              onError={onError}
              className="max-h-[70vh] w-auto max-w-full object-contain"
            />
          ) : (
            <FiPackage size={56} className="pg-muted" aria-hidden="true" />
          )}
        </div>
      </div>
    </Overlay>
  );
});

const DetailsModal = memo(({ item, busy, L, X, fm, previewOpen, onPreview, onStock, onClose }) => {
  const escClose = useCallback(() => {
    if (!previewOpen) onClose();
  }, [previewOpen, onClose]);
  useEscape(escClose);
  const preview = useCallback(() => onPreview(item), [onPreview, item]);
  const stock = useCallback(() => onStock(item), [onStock, item]);
  const t = L.inventory;
  const status = statusOf(item);
  const discounted = hasDiscount(item);
  const saved = discounted ? item.price - item.finalPrice : 0;
  const typeLabel = item.discountType === 'FIXED_AMOUNT' ? X.fixedAmount : item.discountType === 'PERCENTAGE' ? X.percentage : '';
  const cells = [
    [t.details.quantity, `${fm.number.format(item.stock)} ${t.row.unit}`],
    [t.details.threshold, `${fm.number.format(item.threshold)} ${t.row.unit}`],
  ];
  return (
    <Overlay onClose={escClose}>
      <div data-panel role="dialog" aria-modal="true" aria-label={t.details.title} className="pg-card relative flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden">
        <div className="pg-gray pg-line flex flex-shrink-0 items-center justify-between border-b-2 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="pg-tile h-9 w-9" style={SKY_STYLE}><FiInfo size={16} aria-hidden="true" /></span>
            <h3 className="text-sm font-extrabold uppercase">{t.details.title}</h3>
          </div>
          <button type="button" onClick={onClose} aria-label={L.table.close} className="pg-btn h-10 w-10"><FiX size={15} aria-hidden="true" /></button>
        </div>

        <div data-lenis-prevent className="pg-scroll flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
          <div className="flex items-center gap-3">
            <ProductThumb
              raw={item.cover}
              className="h-20 w-20"
              iconSize={28}
              icon={FiPackage}
              onPreview={preview}
              previewLabel={`${X.preview}: ${item.name}`}
            />
            <div className="min-w-0">
              <h4 className="break-words text-sm font-extrabold">{item.name || '—'}</h4>
              <p className="pg-muted text-[11px] font-semibold">{item.category || t.row.uncategorized}</p>
            </div>
          </div>

          <div className="pg-gray pg-dot space-y-2.5 p-3">
            <p className="pg-muted flex items-center gap-2 text-[11px] font-bold uppercase">
              <FiTag size={13} className="text-[var(--pg-accent)]" aria-hidden="true" /> {X.pricing}
            </p>

            <div className="flex items-center justify-between gap-3">
              <span className="pg-muted text-[11px] font-bold uppercase">{X.priceBefore}</span>
              <span className={`text-xs font-extrabold tabular-nums ${discounted ? 'pg-muted line-through' : ''}`}>
                {formatPrice(item.price, L.table.price, fm.number)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3">
              <span className="pg-muted text-[11px] font-bold uppercase">{X.discountValue}</span>
              {discounted ? (
                <span className="flex items-center gap-2">
                  {typeLabel && <span className="pg-muted text-[11px] font-semibold">{typeLabel}</span>}
                  <span dir="ltr" className="pg-chip pg-chip-a">{discountBadge(item, fm.number, L.table.price)}</span>
                </span>
              ) : (
                <span className="pg-muted text-xs font-semibold">{X.noDiscount}</span>
              )}
            </div>

            <div className="pg-line flex items-center justify-between gap-3 border-t-2 border-dotted pt-2.5">
              <span className="text-[11px] font-extrabold uppercase">{X.priceAfter}</span>
              <span className="text-base font-extrabold tabular-nums">{formatPrice(item.finalPrice, L.table.price, fm.number)}</span>
            </div>

            {discounted && (
              <p className="pg-muted text-[11px] font-bold">
                {X.youSave}: <span className="tabular-nums text-[var(--pg-ink)]">{formatPrice(saved, L.table.price, fm.number)}</span>
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {cells.map(([label, value]) => (
              <div key={label} className="pg-gray pg-dot min-w-0 p-3">
                <p className="pg-muted mb-1 truncate text-[11px] font-bold uppercase">{label}</p>
                <p className="text-xs font-extrabold tabular-nums">{value}</p>
              </div>
            ))}
          </div>

          <div className="pg-gray pg-dot p-3">
            <p className="pg-muted mb-2 flex items-center gap-2 text-[11px] font-bold uppercase">
              <FiList size={13} className="text-[var(--pg-accent)]" aria-hidden="true" /> {X.specifications}
            </p>
            {item.specifications.length > 0 ? (
              <ul className="pg-scroll max-h-40 space-y-1 overflow-y-auto text-xs font-semibold">
                {item.specifications.map((s, i) => (
                  <li key={i} className="flex min-w-0 gap-1.5">
                    <span aria-hidden="true" className="flex-shrink-0">•</span>
                    <span className="min-w-0 flex-1 break-words">{s}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="pg-muted text-xs font-semibold">{X.noSpecs}</p>
            )}
          </div>

          <div className="pg-gray pg-dot flex items-center justify-between p-3">
            <span className="flex items-center gap-2 text-[11px] font-bold uppercase"><FiShield size={14} className="text-[var(--pg-accent)]" aria-hidden="true" /> {t.details.status}</span>
            <StatusPill status={status} label={t.status[status]} />
          </div>
        </div>

        <div className="pg-line grid flex-shrink-0 grid-cols-2 gap-2.5 border-t-2 px-5 py-3.5" style={SAFE_AREA_STYLE}>
          <button type="button" disabled={busy} onClick={stock} className="pg-btn pg-btn-a h-11 text-xs uppercase"><FiLayers size={14} aria-hidden="true" /> {t.row.updateStock}</button>
          <button type="button" onClick={onClose} className="pg-btn h-11 text-xs uppercase">{L.table.close}</button>
        </div>
      </div>
    </Overlay>
  );
});

const StockModal = memo(({ item, busy, L, X, nf, onClose, onSubmit }) => {
  useEscape(onClose);
  const t = L.inventory;
  const [value, setValue] = useState(String(item.stock));
  const [error, setError] = useState('');

  const parsed = value === '' ? NaN : Number(value);
  const valid = Number.isInteger(parsed) && parsed >= 0 && parsed <= STOCK_MAX;
  const nextStatus = valid ? statusOf({ stock: parsed, threshold: item.threshold }) : null;
  const delta = valid ? parsed - item.stock : 0;

  const adjust = useCallback((d) => {
    setValue((v) => String(Math.min(STOCK_MAX, Math.max(0, (Number(v) || 0) + d))));
    setError('');
  }, []);

  const change = useCallback((e) => {
    setValue(toDigits(e.target.value).slice(0, 7));
    setError('');
  }, []);

  const submit = (e) => {
    e.preventDefault();
    if (busy) return;
    if (!valid) {
      setError(tpl(t.stockModal.error, { max: nf.format(STOCK_MAX) }));
      return;
    }
    if (parsed === item.stock) {
      onClose();
      return;
    }
    onSubmit(parsed);
  };

  return (
    <Overlay onClose={onClose}>
      <form data-panel onSubmit={submit} noValidate role="dialog" aria-modal="true" aria-label={t.stockModal.title} style={SAFE_AREA_STYLE} className="pg-card relative w-full max-w-sm overflow-hidden">
        <div className="pg-gray pg-line flex items-center gap-3 border-b-2 px-5 py-4">
          <span className="pg-tile h-10 w-10"><FiLayers size={16} aria-hidden="true" /></span>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-extrabold uppercase">{t.stockModal.title}</h3>
            <p className="pg-muted mt-1 truncate text-[11px] font-semibold">{tpl(t.stockModal.current, { name: item.name, n: nf.format(item.stock) })}</p>
          </div>
          <button type="button" onClick={onClose} aria-label={L.table.close} className="pg-btn h-10 w-10 flex-shrink-0"><FiX size={15} aria-hidden="true" /></button>
        </div>
        <div className="space-y-3 p-5">
          <label htmlFor="inv-stock" className="text-xs font-extrabold uppercase">{t.stockModal.newQty}</label>
          <input
            id="inv-stock"
            type="text"
            inputMode="numeric"
            dir="ltr"
            autoFocus
            autoComplete="off"
            maxLength={7}
            value={value}
            aria-invalid={!!error}
            aria-describedby={error ? 'inv-stock-err' : undefined}
            onChange={change}
            className="pg-field h-14 w-full text-center text-2xl font-extrabold tabular-nums"
          />
          {error && <p id="inv-stock-err" role="alert" className="text-xs font-bold text-red-500">{error}</p>}

          <div role="group" aria-label={X.quickAdjust} dir="ltr" className="grid grid-cols-4 gap-2">
            {STOCK_STEPS.map((d) => (
              <button key={d} type="button" onClick={() => adjust(d)} className="pg-btn h-11 text-xs tabular-nums">
                {d < 0 ? <FiMinus size={11} aria-hidden="true" /> : <FiPlus size={11} aria-hidden="true" />}
                {Math.abs(d)}
              </button>
            ))}
          </div>

          <div className="pg-gray pg-dot flex items-center justify-between gap-3 p-3">
            <div className="min-w-0">
              <p className="pg-muted text-[11px] font-bold uppercase">{X.change}</p>
              <p dir="ltr" className={`text-sm font-extrabold tabular-nums ${delta < 0 ? 'text-red-500' : ''}`}>
                {delta > 0 ? '+' : ''}{nf.format(delta)}
              </p>
            </div>
            {nextStatus && (
              <div className="flex flex-col items-end gap-1">
                <p className="pg-muted text-[11px] font-bold uppercase">{X.newStatus}</p>
                <StatusPill status={nextStatus} label={t.status[nextStatus]} />
              </div>
            )}
          </div>
        </div>
        <div className="flex gap-2.5 px-5 pb-5">
          <button type="button" onClick={onClose} className="pg-btn h-11 flex-1 text-xs uppercase">{L.table.cancel}</button>
          <button type="submit" disabled={busy} className="pg-btn pg-btn-a h-11 flex-1 text-xs uppercase">{t.stockModal.submit}</button>
        </div>
      </form>
    </Overlay>
  );
});

const Inventory = () => {
  const darkMode = useDarkMode();
  const { language, isAr, dir, font, L, fm } = useShopLocale();
  const t = L.inventory;
  const nf = fm.number;
  const lang = isAr ? 'ar' : 'en';
  const compactNf = useMemo(() => makeCompactFormat(nf), [nf]);
  const tl = useMemo(() => mergeLabels(L.table, TABLE_FALLBACK[language] || (isAr ? TABLE_FALLBACK.ar : TABLE_FALLBACK.en)), [L.table, language, isAr]);
  const X = useMemo(() => ({ ...EXTRA.en, ...(EXTRA[language] || (isAr ? EXTRA.ar : {})) }), [language, isAr]);
  const isDesktop = useMediaQuery(DESKTOP_QUERY);

  useSmoothScroll();

  const tRef = useRef(L);
  useEffect(() => { tRef.current = L; }, [L]);

  const [inventory, setInventory] = useState([]);
  const [totalValue, setTotalValue] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [truncated, setTruncated] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(readRows);
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('name');
  const [discountFilter, setDiscountFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [priceMin, setPriceMin] = useState('');
  const [priceMax, setPriceMax] = useState('');
  const [stockMin, setStockMin] = useState('');
  const [stockMax, setStockMax] = useState('');
  const [showFilterPanel, setShowFilterPanel] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [detailsId, setDetailsId] = useState(null);
  const [stockId, setStockId] = useState(null);
  const [previewId, setPreviewId] = useState(null);
  const [busyIds, setBusyIds] = useState(() => new Set());
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);

  const pageRef = useRef(null);
  const listRef = useRef(null);
  const searchRef = useRef(null);
  const inventoryRef = useRef(inventory);
  const inflight = useRef(new Set());
  const abortRef = useRef(null);
  const totalAbortRef = useRef(null);
  const fileInputRef = useRef(null);
  const mountedRef = useRef(true);
  const syncTokenRef = useRef(0);
  const importingRef = useRef(false);
  const exportingRef = useRef(false);
  useEffect(() => { inventoryRef.current = inventory; }, [inventory]);
  useEffect(() => { document.title = t.docTitle; }, [t.docTitle]);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const debouncedSearch = useDebouncedValue(search, SEARCH_DEBOUNCE_MS);
  const term = useMemo(() => debouncedSearch.trim().toLowerCase(), [debouncedSearch]);

  const fetchTotalValue = useCallback(async () => {
    totalAbortRef.current?.abort();
    const controller = new AbortController();
    totalAbortRef.current = controller;
    try {
      const res = await api.get(`${API_BASE}/total-value`, {
        params: { _t: Date.now() },
        signal: controller.signal,
      });
      if (!controller.signal.aborted && mountedRef.current) setTotalValue(num(res.data?.totalValue ?? res.data));
    } catch {
      setTotalValue((v) => v);
    }
  }, []);

  const fetchInventory = useCallback(async ({ silent = false } = {}) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const { signal } = controller;
    const progressive = !silent && inventoryRef.current.length === 0;
    let partial = false;
    if (!silent) setLoading(true);
    setLoadingMore(false);

    const request = (size) => api.get(`${API_BASE}/search`, {
      params: { query: '', page: 0, size, _t: Date.now() },
      signal,
    });

    const commit = (res, size) => {
      const raw = res.data;
      const list = pickList(raw).slice(0, FETCH_SIZE);
      const total = num(raw?.totalElements ?? raw?.total);
      const next = normalizeList(list);
      setInventory((prev) => mergeInventory(prev, next, inflight.current));
      setLoadError(false);
      return { count: next.length, more: total > list.length || (!total && list.length >= size) };
    };

    try {
      const size = progressive ? FIRST_SIZE : FETCH_SIZE;
      const res = await request(size);
      if (signal.aborted || !mountedRef.current) return -1;
      const first = commit(res, size);

      if (!(progressive && first.more)) {
        setTruncated(first.more);
        setLastUpdated(new Date());
        return first.count;
      }

      partial = true;
      setLoading(false);
      setLoadingMore(true);
      const full = await request(FETCH_SIZE);
      if (signal.aborted || !mountedRef.current) return -1;
      const second = commit(full, FETCH_SIZE);
      partial = false;
      setTruncated(second.more);
      setLastUpdated(new Date());
      return second.count;
    } catch (err) {
      if (signal.aborted || !mountedRef.current) return -1;
      if (partial) {
        setTruncated(true);
        setLastUpdated(new Date());
        return -1;
      }
      setLoadError(true);
      if (!silent) toast({ icon: 'error', title: tRef.current.inventory.toasts.loadFail, text: errText(err) });
      return -1;
    } finally {
      if (!signal.aborted && mountedRef.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchInventory();
    fetchTotalValue();
    return () => { abortRef.current?.abort(); totalAbortRef.current?.abort(); };
  }, [fetchInventory, fetchTotalValue]);

  const setBusy = useCallback(() => {
    if (mountedRef.current) setBusyIds(new Set(inflight.current));
  }, []);

  const refreshAll = useCallback(() => {
    if (loading || loadingMore) return;
    fetchInventory();
    fetchTotalValue();
  }, [loading, loadingMore, fetchInventory, fetchTotalValue]);

  const syncAfterImport = useCallback(async () => {
    const token = ++syncTokenRef.current;
    const before = inventoryRef.current.length;
    for (const delay of IMPORT_SYNC_DELAYS) {
      if (delay) await sleep(delay);
      if (!mountedRef.current || token !== syncTokenRef.current) return;
      const n = await fetchInventory({ silent: true });
      if (!mountedRef.current || token !== syncTokenRef.current) return;
      fetchTotalValue();
      if (n > 0 && n !== before) return;
    }
  }, [fetchInventory, fetchTotalValue]);

  const updateStock = useCallback(async (id, next) => {
    if (!isSafeId(id) || inflight.current.has(id)) return;
    if (!Number.isInteger(next) || next < 0 || next > STOCK_MAX) return;
    const old = inventoryRef.current.find((i) => i.id === id)?.stock;
    inflight.current.add(id);
    setBusy();
    setInventory((prev) => prev.map((i) => (i.id === id ? { ...i, stock: next } : i)));
    setStockId(null);
    try {
      await api.patch(`/api/shops/products/${encodeURIComponent(id)}/stock`, { newStock: next });
      toast({ icon: 'success', title: tRef.current.inventory.toasts.stockUpdated });
      fetchTotalValue();
    } catch (err) {
      setInventory((prev) => prev.map((i) => (i.id === id ? { ...i, stock: old ?? i.stock } : i)));
      toast({ icon: 'error', title: tRef.current.inventory.toasts.stockFail, text: errText(err) });
    } finally {
      inflight.current.delete(id);
      setBusy();
    }
  }, [fetchTotalValue, setBusy]);

  const exportCSV = useCallback(async () => {
    if (exportingRef.current) return;
    exportingRef.current = true;
    setExporting(true);
    const tt = tRef.current.inventory.toasts;
    try {
      const res = await api.get(`${API_BASE}/export`, { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([res.data], { type: 'text/csv;charset=utf-8;' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `inventory_${new Date().toISOString().slice(0, 10)}.csv`;
      a.rel = 'noopener';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast({ icon: 'success', title: tt.exported });
    } catch (err) {
      toast({ icon: 'error', title: tt.exportFail, text: errText(err) });
    } finally {
      exportingRef.current = false;
      if (mountedRef.current) setExporting(false);
    }
  }, []);

  const resetFilters = useCallback(() => {
    setSortBy('name');
    setDiscountFilter('all');
    setCategoryFilter('all');
    setPriceMin('');
    setPriceMax('');
    setStockMin('');
    setStockMax('');
  }, []);

  const resetAll = useCallback(() => {
    setSearch('');
    setStatusFilter('all');
    resetFilters();
    setCurrentPage(1);
  }, [resetFilters]);

  const handleImport = useCallback(async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || importingRef.current) return;
    const cur = tRef.current;
    const tt = cur.inventory.toasts;
    if (!/\.csv$/i.test(file.name)) { toast({ icon: 'error', ...tt.unsupported }); return; }
    if (file.type && !/^(text\/csv|text\/plain|application\/vnd\.ms-excel|application\/csv)$/i.test(file.type)) {
      toast({ icon: 'error', ...tt.unsupported });
      return;
    }
    if (file.size === 0) { toast({ icon: 'error', title: tt.emptyFile }); return; }
    if (file.size > IMPORT_MAX_BYTES) {
      toast({ icon: 'error', title: tt.tooLarge.title, text: tpl(tt.tooLarge.text, { n: getFormats(cur.locale).number.format(IMPORT_MAX_BYTES / 1024 / 1024) }) });
      return;
    }

    importingRef.current = true;
    const c = cur.inventory.importConfirm;
    let isConfirmed = false;
    try {
      ({ isConfirmed } = await confirmDialog({
        title: c.title,
        text: tpl(c.text, { name: file.name.slice(0, 60) }),
        icon: 'question',
        confirmButtonText: c.button,
        cancelButtonText: cur.table.cancel,
        confirmButtonColor: '#059669',
      }));
    } catch {
      importingRef.current = false;
      return;
    }
    if (!isConfirmed) {
      importingRef.current = false;
      return;
    }

    setImporting(true);
    let ok = false;
    try {
      const fd = new FormData();
      fd.append('file', file, file.name);
      const res = await api.post('/api/shops/products/import', fd);
      ok = true;
      const msg = typeof res.data === 'string' ? res.data.slice(0, 120) : undefined;
      toast({ icon: 'success', title: tt.imported, text: msg });
    } catch (err) {
      toast({ icon: 'error', title: tt.importFail, text: errText(err) });
    } finally {
      importingRef.current = false;
      if (mountedRef.current) setImporting(false);
    }
    if (ok && mountedRef.current) {
      resetAll();
      syncAfterImport();
    }
  }, [syncAfterImport, resetAll]);

  const index = useMemo(() => inventory.map((i) => ({
    i,
    status: statusOf(i),
    cat: i.category,
    disc: hasDiscount(i),
    text: [i.name, i.category, ...i.specifications].filter(Boolean).join(' ').slice(0, INDEX_TEXT_MAX).toLowerCase(),
  })), [inventory]);

  const counts = useMemo(() => {
    const c = { all: inventory.length, ok: 0, low: 0, out: 0 };
    for (const { status } of index) c[status] += 1;
    return c;
  }, [index, inventory.length]);

  const lowStockCount = counts.low + counts.out;
  const loaded = lastUpdated !== null;
  useEffect(() => {
    if (!loaded) return;
    window.dispatchEvent(new CustomEvent(BADGE_EVENT, { detail: { stock: lowStockCount } }));
  }, [lowStockCount, loaded]);

  const computedValue = useMemo(() => inventory.reduce((s, i) => s + i.price * i.stock, 0), [inventory]);

  const categoryOptions = useMemo(() => {
    const collator = getCollator(L.locale);
    const names = new Set();
    let hasNone = false;
    for (const { cat } of index) {
      if (cat) names.add(cat);
      else hasNone = true;
    }
    const sorted = [...names].sort(collator.compare).slice(0, 200);
    const out = [{ value: 'all', label: X.allCategories }, ...sorted.map((n) => ({ value: n, label: n }))];
    if (hasNone && sorted.length) out.push({ value: NO_CATEGORY, label: t.row.uncategorized });
    return out;
  }, [index, L.locale, X.allCategories, t.row.uncategorized]);

  const effectiveCategory = categoryOptions.some((o) => o.value === categoryFilter) ? categoryFilter : 'all';

  const bounds = useMemo(() => ({
    pMin: parseBound(priceMin),
    pMax: parseBound(priceMax),
    sMin: parseBound(stockMin),
    sMax: parseBound(stockMax),
  }), [priceMin, priceMax, stockMin, stockMax]);

  const filtered = useMemo(() => {
    const collator = getCollator(L.locale);
    const { pMin, pMax, sMin, sMax } = bounds;
    const list = [];
    for (const { i, status, cat, disc, text } of index) {
      if (statusFilter !== 'all' && status !== statusFilter) continue;
      if (term && !text.includes(term)) continue;
      if (discountFilter === 'yes' && !disc) continue;
      if (discountFilter === 'no' && disc) continue;
      if (effectiveCategory === NO_CATEGORY) {
        if (cat) continue;
      } else if (effectiveCategory !== 'all' && cat !== effectiveCategory) continue;
      if (pMin !== null && i.finalPrice < pMin) continue;
      if (pMax !== null && i.finalPrice > pMax) continue;
      if (sMin !== null && i.stock < sMin) continue;
      if (sMax !== null && i.stock > sMax) continue;
      list.push(i);
    }
    list.sort((a, b) => {
      if (sortBy === 'highest_price') return b.finalPrice - a.finalPrice;
      if (sortBy === 'lowest_price') return a.finalPrice - b.finalPrice;
      if (sortBy === 'highest_stock') return b.stock - a.stock;
      if (sortBy === 'lowest_stock') return a.stock - b.stock;
      return collator.compare(String(a.name || ''), String(b.name || ''));
    });
    return list;
  }, [index, statusFilter, term, sortBy, discountFilter, effectiveCategory, bounds, L.locale]);

  useEffect(() => { setCurrentPage(1); }, [statusFilter, term, sortBy, discountFilter, effectiveCategory, bounds, rowsPerPage]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / rowsPerPage));
  const page = Math.min(currentPage, totalPages);
  const paginated = useMemo(() => filtered.slice((page - 1) * rowsPerPage, page * rowsPerPage), [filtered, page, rowsPerPage]);

  const listKey = `${page}|${statusFilter}|${term}|${sortBy}|${discountFilter}|${effectiveCategory}|${rowsPerPage}|${isDesktop}`;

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

  const statsReady = !loadingMore && (!loading || inventory.length > 0);

  const statCards = useMemo(() => {
    const value = totalValue ?? computedValue;
    const skeleton = !statsReady;
    return [
      { label: t.stats.total.label, value: nf.format(counts.all), description: t.stats.total.desc, icon: FiBox, tone: 'sky', skeleton },
      { label: t.stats.low.label, value: nf.format(counts.low), description: t.stats.low.desc, icon: FiAlertTriangle, tone: 'am', skeleton },
      { label: t.stats.out.label, value: nf.format(counts.out), description: t.stats.out.desc, icon: FiXCircle, tone: 'ro', skeleton },
      {
        label: t.stats.value.label,
        value: formatPrice(value, L.table.price, compactNf),
        full: formatPrice(value, L.table.price, nf),
        description: t.stats.value.desc,
        icon: FiDollarSign,
        tone: 'vi',
        skeleton: skeleton || (totalValue === null && loading),
      },
    ];
  }, [counts, totalValue, computedValue, statsReady, loading, t, nf, compactNf, L.table.price]);

  const sortOptions = useMemo(() => SORT_VALUES.map((v) => ({ value: v, label: t.sort[v] })), [t.sort]);
  const discountOptions = useMemo(() => [
    { value: 'all', label: X.all },
    { value: 'yes', label: X.discounted },
    { value: 'no', label: X.noDiscount },
  ], [X]);

  const filterGroups = useMemo(() => [
    { key: 'sort', kind: 'dropdown', title: t.filter.sortBy, options: sortOptions, value: sortBy, onChange: setSortBy },
    { key: 'discount', kind: 'options', title: X.discountFilter, options: discountOptions, value: discountFilter, onChange: setDiscountFilter },
    { key: 'category', kind: 'dropdown', title: X.categoryFilter, options: categoryOptions, value: effectiveCategory, onChange: setCategoryFilter },
    { key: 'price', kind: 'range', title: X.priceRange, min: priceMin, max: priceMax, onMin: setPriceMin, onMax: setPriceMax },
    { key: 'stock', kind: 'range', title: X.stockRange, min: stockMin, max: stockMax, onMin: setStockMin, onMax: setStockMax },
  ], [t.filter.sortBy, sortOptions, sortBy, X, discountOptions, discountFilter, categoryOptions, effectiveCategory, priceMin, priceMax, stockMin, stockMax]);

  const activeChips = useMemo(() => {
    const out = [];
    if (discountFilter !== 'all') {
      out.push({ key: 'discount', label: discountFilter === 'yes' ? X.discounted : X.noDiscount, onClear: () => setDiscountFilter('all') });
    }
    if (effectiveCategory !== 'all') {
      out.push({ key: 'category', label: effectiveCategory === NO_CATEGORY ? t.row.uncategorized : effectiveCategory, onClear: () => setCategoryFilter('all') });
    }
    if (priceMin !== '' || priceMax !== '') {
      out.push({ key: 'price', label: `${X.priceRange}: ${priceMin || '0'}–${priceMax || '∞'}`, onClear: () => { setPriceMin(''); setPriceMax(''); } });
    }
    if (stockMin !== '' || stockMax !== '') {
      out.push({ key: 'stock', label: `${X.stockRange}: ${stockMin || '0'}–${stockMax || '∞'}`, onClear: () => { setStockMin(''); setStockMax(''); } });
    }
    return out;
  }, [discountFilter, effectiveCategory, priceMin, priceMax, stockMin, stockMax, X, t.row.uncategorized]);

  const detailsItem = useMemo(() => (detailsId == null ? null : inventory.find((i) => i.id === detailsId) || null), [inventory, detailsId]);
  const stockItem = useMemo(() => (stockId == null ? null : inventory.find((i) => i.id === stockId) || null), [inventory, stockId]);
  const previewItem = useMemo(() => (previewId == null ? null : inventory.find((i) => i.id === previewId) || null), [inventory, previewId]);
  const skeletonCount = Math.min(rowsPerPage, 8);
  const skeletonRows = useMemo(() => Array.from({ length: skeletonCount }, (_, i) => i), [skeletonCount]);

  const handleDetails = useCallback((i) => setDetailsId(i.id), []);
  const handleStock = useCallback((i) => setStockId(i.id), []);
  const handleStockFromDetails = useCallback((i) => { setDetailsId(null); setStockId(i.id); }, []);
  const handlePreview = useCallback((i) => setPreviewId(i.id), []);
  const closeDetails = useCallback(() => setDetailsId(null), []);
  const closeStock = useCallback(() => setStockId(null), []);
  const closePreview = useCallback(() => setPreviewId(null), []);
  const closeFilter = useCallback(() => setShowFilterPanel(false), []);
  const openFilter = useCallback(() => setShowFilterPanel(true), []);
  const openGuide = useCallback(() => setGuideOpen(true), []);
  const closeGuide = useCallback(() => setGuideOpen(false), []);
  const showOut = useCallback(() => setStatusFilter('out'), []);
  const showLow = useCallback(() => setStatusFilter('low'), []);
  const togglePriceSort = useCallback(() => setSortBy((s) => (s === 'highest_price' ? 'lowest_price' : 'highest_price')), []);
  const toggleStockSort = useCallback(() => setSortBy((s) => (s === 'highest_stock' ? 'lowest_stock' : 'highest_stock')), []);
  const submitStock = useCallback((n) => { if (stockId != null) updateStock(stockId, n); }, [stockId, updateStock]);
  const handleSearch = useCallback((e) => setSearch(sanitizeSearch(e.target.value)), []);
  const clearSearch = useCallback(() => { setSearch(''); searchRef.current?.focus(); }, []);
  const openFilePicker = useCallback(() => fileInputRef.current?.click(), []);
  const changeRows = useCallback((n) => { setRowsPerPage(n); writeRows(n); }, []);

  const guideTry = useCallback((act) => {
    setGuideOpen(false);
    if (act === 'low') setStatusFilter(counts.low === 0 && counts.out > 0 ? 'out' : 'low');
    else if (act === 'filter') setShowFilterPanel(true);
    else if (act === 'search') requestAnimationFrame(() => searchRef.current?.focus());
  }, [counts.low, counts.out]);

  const activeFilterCount = activeChips.length + (sortBy !== 'name' ? 1 : 0);
  const filtersActive = term !== '' || statusFilter !== 'all' || activeChips.length > 0;
  const from = filtered.length ? (page - 1) * rowsPerPage + 1 : 0;
  const to = Math.min(page * rowsPerPage, filtered.length);
  const bold = 'tabular-nums';
  const unitLabel = t.unit ?? t.row?.unit ?? '';
  const spin = 'animate-spin motion-reduce:animate-none';
  const busyAny = loading || loadingMore;
  const noInventory = inventory.length === 0;
  const showSkeleton = loading && noInventory;
  const showError = loadError && noInventory && !loading;
  const showEmpty = !showSkeleton && !showError && paginated.length === 0;
  const emptyTitle = filtersActive && !noInventory ? X.noResults : t.empty.title;
  const emptySubtitle = filtersActive && !noInventory ? X.noResultsHint : t.empty.subtitle;
  const emptyAction = filtersActive && !noInventory ? X.clearFilters : '';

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
          <div className="grid grid-cols-[auto_auto_1fr_1fr] items-center gap-2 md:flex md:flex-wrap md:gap-2.5">
            <button type="button" onClick={openGuide} aria-label={X.help} title={X.help} className="pg-btn h-11 px-3 text-xs uppercase md:h-10">
              <FiHelpCircle size={15} aria-hidden="true" />
              <span className="hidden md:inline">{X.help}</span>
            </button>
            <button type="button" onClick={refreshAll} disabled={busyAny} aria-label={L.table.refresh} title={L.table.refresh} className="pg-btn h-11 px-3 text-xs uppercase md:h-10">
              <FiRefreshCw size={14} className={busyAny ? spin : ''} aria-hidden="true" />
              <span className="hidden md:inline">{L.table.refresh}</span>
            </button>
            <button type="button" disabled={importing} onClick={openFilePicker} className="pg-btn h-11 px-2.5 text-xs uppercase md:h-10 md:px-3">
              <FiUpload size={14} className="flex-shrink-0" aria-hidden="true" /> <span className="truncate">{importing ? t.importing : t.import}</span>
            </button>
            <input ref={fileInputRef} type="file" className="hidden" accept=".csv,text/csv" onChange={handleImport} tabIndex={-1} aria-hidden="true" />
            <button type="button" disabled={exporting} onClick={exportCSV} className="pg-btn pg-btn-a h-11 px-2.5 text-xs uppercase md:h-10 md:px-3">
              <FiDownload size={14} className="flex-shrink-0" aria-hidden="true" /> <span className="truncate">{exporting ? t.exporting : t.export}</span>
            </button>
          </div>
        </div>

        <AnnouncementStrip X={X} onOpen={openGuide} />

        <div data-intro className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {statCards.map((s) => <StatCard key={s.label} {...s} />)}
        </div>

        {statsReady && lowStockCount > 0 && (
          <div role="status" className="pg-card flex flex-wrap items-center gap-3 px-3 py-3 sm:px-4" style={BANNER_STYLE}>
            <span className="pg-tile pg-glow h-10 w-10" style={AMBER_STYLE}><FiAlertTriangle size={16} aria-hidden="true" /></span>
            <p className="min-w-0 flex-1 basis-40 text-xs font-extrabold sm:text-sm">{tpl(X.attention, { n: nf.format(lowStockCount) })}</p>
            <div className="flex flex-wrap gap-2">
              {counts.out > 0 && (
                <button type="button" onClick={showOut} className="pg-btn h-11 px-3 text-xs uppercase md:h-10">
                  <span className={`pg-line h-2.5 w-2.5 border ${STATUS_DOT.out}`} /> {X.showOut} <span className="tabular-nums opacity-80">{nf.format(counts.out)}</span>
                </button>
              )}
              {counts.low > 0 && (
                <button type="button" onClick={showLow} className="pg-btn h-11 px-3 text-xs uppercase md:h-10">
                  <span className={`pg-line h-2.5 w-2.5 border ${STATUS_DOT.low}`} /> {X.showLow} <span className="tabular-nums opacity-80">{nf.format(counts.low)}</span>
                </button>
              )}
            </div>
          </div>
        )}

        {truncated && (
          <div role="status" className="pg-card flex items-center gap-2.5 px-4 py-2.5 text-xs font-bold">
            <span className="pg-tile h-7 w-7 flex-shrink-0" style={AMBER_STYLE}><FiAlertTriangle size={14} aria-hidden="true" /></span>
            {tpl(t.truncated, { n: nf.format(FETCH_SIZE) })}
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
                <button type="button" onClick={clearSearch} aria-label={X.clearSearch} title={X.clearSearch} className="pg-prev flex h-8 w-8 flex-shrink-0 items-center justify-center">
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
              <TabBtn key={s} k={s} active={statusFilter === s} label={t.status[s]} count={nf.format(counts[s])} onSelect={setStatusFilter} />
            ))}
          </div>

          {activeChips.length > 0 && (
            <ActiveChips chips={activeChips} label={X.activeFilters} clearLabel={X.clearAll} onClearAll={resetFilters} />
          )}

          <div ref={listRef} aria-busy={busyAny}>
            {isDesktop ? (
              <div data-lenis-prevent className="pg-scroll overflow-x-auto">
                <table className="w-full min-w-[720px] border-separate border-spacing-0 text-start">
                  <thead>
                    <tr>
                      <th scope="col" className="pg-th">{t.columns.product}</th>
                      <SortTh label={t.columns.price} active={sortBy.endsWith('_price')} dir={sortBy === 'lowest_price' ? 'asc' : 'desc'} onClick={togglePriceSort} />
                      <SortTh label={t.columns.stock} active={sortBy.endsWith('_stock')} dir={sortBy === 'lowest_stock' ? 'asc' : 'desc'} onClick={toggleStockSort} />
                      <th scope="col" className="pg-th">{t.columns.status}</th>
                      <th scope="col" className="pg-th">{t.columns.actions}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {showSkeleton ? (
                      skeletonRows.map((i) => <SkeletonRow key={i} />)
                    ) : showError ? (
                      <tr><td colSpan={5}><ErrorState t={t} onRetry={refreshAll} /></td></tr>
                    ) : showEmpty ? (
                      <tr><td colSpan={5}><EmptyInventory title={emptyTitle} subtitle={emptySubtitle} actionLabel={emptyAction} onAction={resetAll} /></td></tr>
                    ) : (
                      paginated.map((i) => (
                        <InventoryRow
                          key={i.id}
                          item={i}
                          busy={busyIds.has(i.id)}
                          L={L}
                          X={X}
                          fm={fm}
                          onDetails={handleDetails}
                          onUpdateStock={handleStock}
                          onPreview={handlePreview}
                        />
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            ) : showSkeleton ? (
              <div className="grid gap-3 p-3 sm:grid-cols-2">
                {skeletonRows.slice(0, 4).map((i) => <SkeletonCard key={i} />)}
              </div>
            ) : showError ? (
              <ErrorState t={t} onRetry={refreshAll} />
            ) : showEmpty ? (
              <EmptyInventory title={emptyTitle} subtitle={emptySubtitle} actionLabel={emptyAction} onAction={resetAll} />
            ) : (
              <div className="grid gap-3 p-3 sm:grid-cols-2">
                {paginated.map((i) => (
                  <InventoryCard
                    key={i.id}
                    item={i}
                    busy={busyIds.has(i.id)}
                    L={L}
                    X={X}
                    fm={fm}
                    onDetails={handleDetails}
                    onUpdateStock={handleStock}
                    onPreview={handlePreview}
                  />
                ))}
              </div>
            )}
          </div>

          {filtered.length > 0 && (
            <div className="pg-gray pg-line flex flex-col items-center justify-between gap-3 border-t-2 px-4 py-3 sm:flex-row">
              <div className="flex flex-wrap items-center justify-center gap-3">
                <p aria-live="polite" className="pg-muted text-center text-xs font-bold">
                  {renderTpl(t.showing || tl.showing, {
                    range: <b className={bold}>{nf.format(from)}–{nf.format(to)}</b>,
                    total: <b className={bold}>{nf.format(filtered.length)}</b>,
                    unit: unitLabel,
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

      {detailsItem && (
        <DetailsModal
          item={detailsItem}
          busy={busyIds.has(detailsItem.id)}
          L={L}
          X={X}
          fm={fm}
          previewOpen={previewId != null}
          onPreview={handlePreview}
          onStock={handleStockFromDetails}
          onClose={closeDetails}
        />
      )}

      {showFilterPanel && (
        <FilterPanel
          title={t.filter.title}
          note={t.filter.note}
          groups={filterGroups}
          onReset={resetFilters}
          onClose={closeFilter}
          labels={tl}
          X={X}
        />
      )}

      {stockItem && (
        <StockModal
          key={stockItem.id}
          item={stockItem}
          busy={busyIds.has(stockItem.id)}
          L={L}
          X={X}
          nf={nf}
          onClose={closeStock}
          onSubmit={submitStock}
        />
      )}

      {previewItem && <ImagePreview item={previewItem} L={L} X={X} onClose={closePreview} />}

      {guideOpen && <GuideModal X={X} lang={lang} onClose={closeGuide} onTry={guideTry} />}
    </div>
  );
};

export default memo(Inventory);