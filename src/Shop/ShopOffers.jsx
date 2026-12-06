import React, {
  useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef, useId, useDeferredValue, memo, Suspense, lazy,
} from 'react';
import {
  FiSearch, FiInfo, FiX, FiCheck, FiFilter, FiCopy, FiPlus, FiEdit3, FiTrash2, FiTag,
  FiCalendar, FiRefreshCw, FiCheckCircle, FiPercent, FiDollarSign, FiPower, FiChevronDown,
  FiCompass, FiZap, FiList, FiActivity, FiChevronLeft, FiChevronRight, FiBarChart2,
  FiImage, FiUploadCloud, FiRotateCcw,
} from 'react-icons/fi';
import { ar, enUS } from 'date-fns/locale';
import gsap from 'gsap';
import Lenis from 'lenis';
import api from '../common/api/api';
import { UI3D_CSS, Defs3D } from '../components/user/Ui3D';
import { EXTRAS_CSS, Toaster, toast } from '../components/user/UiExtras';
import {
  SEARCH_MAX, BTN, BTN_MD, BTN_ICON, BTN_PRIMARY, CARD, PANEL, TH, SCROLL_CSS,
  toTs, fmt, num, tpl, renderTpl, sanitizeSearch, isSafeId, shortId, errText,
  confirmDialog, useDarkMode, useEscape, useShopLocale,
  StatCard, RowsDropdown, SortTh, Pagination, IconTile,
} from '../components/shop/TableKit';
import { ensureShopAssets } from '../common/utils/shopFonts';

ensureShopAssets();

const importPicker = () => Promise.all([
  import('react-datepicker'),
  import('react-datepicker/dist/react-datepicker.css'),
]).then(([m]) => ({ default: m.default }));

const DatePicker = lazy(importPicker);

const INK = '#04261a';
const STATUSES = ['ACTIVE', 'SCHEDULED', 'EXPIRED'];
const TABS = ['all', ...STATUSES];
const TYPE_KEYS = ['all', 'PERCENTAGE', 'FIXED_AMOUNT'];
const SORT_KEYS = ['newest', 'oldest', 'highest', 'lowest', 'name', 'endSoon'];
const VALIDITY_KEYS = ['all', 'endingSoon', 'startingSoon', 'recent'];
const VALUE_KEYS = ['all', 'lt10', 'r10_50', 'r50_100', 'gt100'];
const FIXED = 'FIXED_AMOUNT';
const PERCENT = 'PERCENTAGE';
const CURRENCY = 'EGP';
const STAT_SKELETONS = [0, 1, 2, 3];
const MOBILE_SKELETONS = [0, 1, 2];
const DAY_MS = 86_400_000;
const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';
const SAFE_AREA_STYLE = Object.freeze({ paddingBottom: 'env(safe-area-inset-bottom, 0px)' });
const FAB_STYLE = Object.freeze({ bottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))' });

const OFFERS_URL = '/api/shop/offers';
const PAGE_SIZE = 50;
const MAX_PAGES = 40;
const PAGE_CONCURRENCY = 4;

const IMAGE_TYPES = ['image/jpeg', 'image/png'];
const ACCEPT = 'image/png,image/jpeg';
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMG_MIN_W = 300;
const IMG_MAX_DIM = 6000;
const IMG_MAX_PIXELS = 12_000_000;
const IMG_URL_MAX = 400;
const IMG_PATH_RE = /^\/api\/public\/offers\/images\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(_thumb)?\.(jpe?g|png|webp)$/i;
const EXTRA_IMAGE_ORIGINS = [];
const MULTIPART = Object.freeze({ 'Content-Type': undefined });

const STATUS_STYLE = {
  ACTIVE:    { background: '#34d399', color: INK },
  SCHEDULED: { background: '#fbbf24', color: INK },
  EXPIRED:   { background: '#ef4444', color: '#ffffff' },
};
const FALLBACK_STATUS = { background: '#9ca3af', color: INK };

const EMPTY_FORM = {
  name: '', description: '', discountValue: '',
  discountType: FIXED,
  startDate: null, endDate: null,
  image: null, removeImage: false,
};

const MAX_FIXED = 1_000_000;
const NAME_MAX = 80;
const DESC_MAX = 300;

const GROUP_COLORS = {
  sort: '#38bdf8',
  type: '#a78bfa',
  validity: '#34d399',
  value: '#fb7185',
};

const EXTRA_TEXT = {
  en: {
    groupValidity: 'Validity',
    groupValue: 'Discount value',
    sortName: 'Name A–Z',
    sortEnd: 'Ending soonest',
    vAll: 'Any',
    vEnding: 'Ending in 7 days',
    vStarting: 'Starting in 7 days',
    vRecent: 'Started in last 30 days',
    anyValue: 'Any value',
    under: 'Under',
    over: 'Over',
    reset: 'Reset',
    done: 'Done',
    close: 'Close',
    noMatch: 'No matching offers',
    noMatchHint: 'Try different words or clear the filters.',
    clearFilters: 'Clear filters',
    descRequired: 'Description is required',
    percentMax: 'Percentage cannot exceed 100',
    banner: {
      label: 'Banner image (optional)',
      choose: 'Choose image',
      replace: 'Replace image',
      remove: 'Remove',
      keep: 'Keep current',
      drop: 'Drag an image here or tap to choose',
      hint: 'JPEG or PNG, up to 5 MB, at least 300 px wide.',
      checking: 'Checking image…',
      removed: 'The image will be removed when you save.',
      type: 'Only JPEG or PNG images are allowed',
      size: 'Image must be 5 MB or smaller',
      small: 'Image is too small (minimum width 300 px)',
      large: 'Image dimensions are too large',
      corrupt: 'Could not read this image',
      fail: 'Offer saved, but the banner image could not be updated',
      uploading: 'Uploading {n}%',
      preview: 'Preview banner',
    },
    guide: {
      bannerTitle: 'New: manage offers faster',
      bannerText: 'Create, pause and edit offers in a tap, add banners, then take a quick tour of this page.',
      bannerBtn: 'Quick tour',
      title: 'Offers guide',
      what: 'What you see',
      how: 'How it helps you',
      prev: 'Back',
      next: 'Next',
      done: 'Got it',
      close: 'Close',
      stepOf: 'Step {n} of {total}',
      steps: 'Guide steps',
    },
  },
  ar: {
    groupValidity: 'الصلاحية',
    groupValue: 'قيمة الخصم',
    sortName: 'الاسم (أ–ي)',
    sortEnd: 'الأقرب انتهاءً',
    vAll: 'الكل',
    vEnding: 'ينتهي خلال 7 أيام',
    vStarting: 'يبدأ خلال 7 أيام',
    vRecent: 'بدأ خلال آخر 30 يومًا',
    anyValue: 'أي قيمة',
    under: 'أقل من',
    over: 'أكثر من',
    reset: 'إعادة تعيين',
    done: 'تم',
    close: 'إغلاق',
    noMatch: 'لا توجد عروض مطابقة',
    noMatchHint: 'جرّب كلمات أخرى أو امسح الفلاتر.',
    clearFilters: 'مسح الفلاتر',
    descRequired: 'الوصف مطلوب',
    percentMax: 'لا يمكن أن تتجاوز النسبة 100',
    banner: {
      label: 'صورة البانر (اختياري)',
      choose: 'اختيار صورة',
      replace: 'استبدال الصورة',
      remove: 'إزالة',
      keep: 'إبقاء الحالية',
      drop: 'اسحب صورة هنا أو اضغط للاختيار',
      hint: 'JPEG أو PNG، حتى 5 ميجابايت، وعرض لا يقل عن 300 بكسل.',
      checking: 'جارٍ فحص الصورة…',
      removed: 'ستتم إزالة الصورة عند الحفظ.',
      type: 'يُسمح بصور JPEG أو PNG فقط',
      size: 'يجب ألا يتجاوز حجم الصورة 5 ميجابايت',
      small: 'الصورة صغيرة جدًا (الحد الأدنى للعرض 300 بكسل)',
      large: 'أبعاد الصورة كبيرة جدًا',
      corrupt: 'تعذّرت قراءة هذه الصورة',
      fail: 'تم حفظ العرض لكن تعذّر تحديث صورة البانر',
      uploading: 'جارٍ الرفع {n}%',
      preview: 'معاينة البانر',
    },
    guide: {
      bannerTitle: 'جديد: أدر عروضك بسرعة',
      bannerText: 'أنشئ العروض وأوقفها وعدّلها بضغطة واحدة، وأضف بانر، ثم افتح جولة سريعة تشرح الصفحة.',
      bannerBtn: 'جولة سريعة',
      title: 'دليل العروض',
      what: 'ماذا ترى هنا',
      how: 'كيف يفيدك',
      prev: 'السابق',
      next: 'التالي',
      done: 'فهمت',
      close: 'إغلاق',
      stepOf: 'الخطوة {n} من {total}',
      steps: 'خطوات الدليل',
    },
  },
};

const GUIDE = [
  {
    key: 'intro', art: 'intro', icon: FiCompass, tone: 'em',
    en: {
      title: 'Welcome to your offers',
      what: 'All the discounts of your shop in one place, with their value, dates and whether they are running now.',
      how: 'Good offers bring customers back. Here you start, pause and fix them without leaving the page.',
    },
    ar: {
      title: 'أهلًا بك في عروضك',
      what: 'كل خصومات متجرك في مكان واحد، مع قيمتها وتواريخها وهل هي فعّالة الآن.',
      how: 'العروض الجيدة تعيد العملاء إليك. من هنا تبدأ العروض وتوقفها وتصلحها دون مغادرة الصفحة.',
    },
  },
  {
    key: 'stats', art: 'stats', icon: FiActivity, tone: 'am',
    en: {
      title: 'Summary cards',
      what: 'Total offers, active offers, percentage offers and fixed amount offers.',
      how: 'Tap a card to filter the list to that group in one move.',
    },
    ar: {
      title: 'بطاقات الملخص',
      what: 'إجمالي العروض والعروض الفعّالة وعروض النسبة المئوية وعروض المبلغ الثابت.',
      how: 'اضغط على بطاقة لتصفية القائمة على هذه المجموعة فورًا.',
    },
  },
  {
    key: 'search', art: 'search', icon: FiSearch, tone: 'sky',
    en: {
      title: 'Search, sort and filters',
      what: 'Search by name or description, sort the list, choose rows per page and open Filters for type, validity and value.',
      how: 'Find an offer in seconds, or see which ones end soon.',
    },
    ar: {
      title: 'البحث والترتيب والفلاتر',
      what: 'ابحث بالاسم أو الوصف، ورتّب القائمة، واختر عدد الصفوف، وافتح الفلاتر للنوع والصلاحية والقيمة.',
      how: 'تجد أي عرض خلال ثوانٍ، أو تعرف أي العروض ينتهي قريبًا.',
    },
  },
  {
    key: 'list', art: 'list', icon: FiList, tone: 'vi',
    en: {
      title: 'Status tabs and list',
      what: 'Tabs split offers into Active, Scheduled and Expired. Each offer shows its banner, discount, dates and status. On phones every offer is a card.',
      how: 'Check what customers can use today and what is coming next.',
    },
    ar: {
      title: 'تبويبات الحالة والقائمة',
      what: 'تقسم التبويبات العروض إلى فعّال ومجدول ومنتهي. ويعرض كل عرض بانره وخصمه وتواريخه وحالته. وعلى الهاتف يظهر كل عرض كبطاقة.',
      how: 'تعرف ما يمكن للعملاء استخدامه اليوم وما سيأتي لاحقًا.',
    },
  },
  {
    key: 'actions', art: 'actions', icon: FiPower, tone: 'ro',
    en: {
      title: 'Offer actions',
      what: 'Stop an offer to end it now, activate a scheduled one to start it now, edit it, open its details, copy its ID or delete it after a confirmation.',
      how: 'Status follows the offer dates automatically. To run an expired offer again, pick a new end date. Changes show right away and roll back if saving fails.',
    },
    ar: {
      title: 'إجراءات العرض',
      what: 'أوقف العرض لإنهائه الآن، أو فعّل عرضًا مجدولًا لبدئه الآن، وعدّله، وافتح تفاصيله، وانسخ رقمه، أو احذفه بعد تأكيد.',
      how: 'تتبع الحالة تواريخ العرض تلقائيًا. ولتشغيل عرض منتهٍ من جديد اختر تاريخ انتهاء جديدًا. تظهر التغييرات مباشرة وتُلغى إذا فشل الحفظ.',
    },
  },
  {
    key: 'create', art: 'create', icon: FiPlus, tone: 'te',
    en: {
      title: 'Create an offer',
      what: 'Press Add offer, enter a name, the discount type and value, start and end dates, and a short description.',
      how: 'Schedule offers ahead of time so they start and end on their own.',
    },
    ar: {
      title: 'إنشاء عرض',
      what: 'اضغط إضافة عرض، وأدخل الاسم ونوع الخصم وقيمته وتاريخ البداية والنهاية ووصفًا قصيرًا.',
      how: 'جدول عروضك مسبقًا لتبدأ وتنتهي تلقائيًا.',
    },
  },
  {
    key: 'banner', art: 'banner', icon: FiImage, tone: 'sky',
    en: {
      title: 'Banner images',
      what: 'Add an optional banner from your device when you create or edit an offer. It shows in the list and in the offer details.',
      how: 'A clear banner makes your offer stand out, like on the big shopping apps.',
    },
    ar: {
      title: 'صور البانر',
      what: 'أضف بانر اختياريًا من جهازك عند إنشاء العرض أو تعديله. يظهر في القائمة وفي تفاصيل العرض.',
      how: 'البانر الواضح يجعل عرضك أبرز، مثل تطبيقات التسوق الكبيرة.',
    },
  },
];

const ART = {
  intro: (
    <>
      <rect className="nb-il-shadow" x="46" y="34" width="150" height="80" />
      <rect className="nb-il-card" x="40" y="28" width="150" height="80" />
      <line className="nb-il-dash" x1="140" y1="28" x2="140" y2="108" />
      <rect className="nb-il-bar" x="52" y="40" width="70" height="7" />
      <rect className="nb-il-bar" x="52" y="54" width="50" height="6" />
      <rect className="nb-il-accent" x="52" y="78" width="58" height="14" />
      <circle className="nb-il-amber" cx="165" cy="68" r="15" />
      <g className="nb-float"><circle className="nb-il-rose" cx="206" cy="40" r="12" /></g>
      <g className="nb-float-b"><rect className="nb-il-vio" x="190" y="96" width="28" height="22" /></g>
    </>
  ),
  stats: (
    <>
      {[0, 1].map((r) => [0, 1].map((c) => (
        <g key={`${r}${c}`}>
          <rect className="nb-il-shadow" x={40 + c * 72 + 5} y={22 + r * 54 + 5} width="64" height="44" />
          <rect className="nb-il-card" x={40 + c * 72} y={22 + r * 54} width="64" height="44" />
          <rect className={['nb-il-amber', 'nb-il-accent', 'nb-il-sky', 'nb-il-vio'][r * 2 + c]} x={48 + c * 72} y={30 + r * 54} width="14" height="14" />
          <rect className="nb-il-ink" x={48 + c * 72} y={52 + r * 54} width="30" height="6" />
        </g>
      )))}
      <g className="nb-float"><circle className="nb-il-amber" cx="204" cy="40" r="11" /></g>
    </>
  ),
  search: (
    <>
      <rect className="nb-il-shadow" x="36" y="30" width="150" height="30" />
      <rect className="nb-il-card" x="30" y="24" width="150" height="30" />
      <circle className="nb-il-stroke" cx="46" cy="39" r="6" />
      <rect className="nb-il-bar" x="62" y="35" width="70" height="8" />
      <rect className="nb-il-card" x="30" y="70" width="70" height="24" />
      <rect className="nb-il-card" x="110" y="70" width="40" height="24" />
      <rect className="nb-il-accent" x="160" y="70" width="20" height="24" />
      <rect className="nb-il-sky" x="30" y="104" width="150" height="12" />
      <g className="nb-float"><circle className="nb-il-amber" cx="204" cy="86" r="12" /></g>
    </>
  ),
  list: (
    <>
      <rect className="nb-il-shadow" x="36" y="26" width="160" height="96" />
      <rect className="nb-il-card" x="30" y="20" width="160" height="96" />
      {[30, 56, 82].map((y, i) => (
        <g key={y}>
          <rect className={['nb-il-amber', 'nb-il-sky', 'nb-il-rose'][i]} x="40" y={y} width="18" height="18" />
          <rect className="nb-il-bar" x="66" y={y + 2} width="60" height="5" />
          <rect className="nb-il-bar" x="66" y={y + 11} width="38" height="4" />
          <rect className={['nb-il-accent', 'nb-il-amber', 'nb-il-rose'][i]} x="140" y={y + 3} width="40" height="12" />
        </g>
      ))}
      <g className="nb-float"><rect className="nb-il-vio" x="196" y="76" width="26" height="22" /></g>
    </>
  ),
  actions: (
    <>
      {[26, 62, 98].map((y, i) => (
        <g key={y}>
          <rect className="nb-il-shadow" x="46" y={y + 5} width="140" height="28" />
          <rect className="nb-il-card" x="40" y={y} width="140" height="28" />
          <rect className={['nb-il-accent', 'nb-il-amber', 'nb-il-rose'][i]} x="48" y={y + 6} width="16" height="16" />
          <rect className="nb-il-bar" x="74" y={y + 7} width="64" height="5" />
          <rect className="nb-il-bar" x="74" y={y + 17} width="40" height="4" />
        </g>
      ))}
      <path className="nb-il-stroke" d="M150 112 l7 7 l14 -16" />
      <g className="nb-float"><circle className="nb-il-amber" cx="204" cy="86" r="9" /></g>
    </>
  ),
  create: (
    <>
      <rect className="nb-il-shadow" x="46" y="26" width="130" height="100" />
      <rect className="nb-il-card" x="40" y="20" width="130" height="100" />
      <rect className="nb-il-bar" x="52" y="32" width="106" height="12" />
      <rect className="nb-il-bar" x="52" y="52" width="48" height="12" />
      <rect className="nb-il-bar" x="110" y="52" width="48" height="12" />
      <rect className="nb-il-bar" x="52" y="72" width="106" height="20" />
      <rect className="nb-il-accent" x="52" y="100" width="106" height="12" />
      <g className="nb-float"><circle className="nb-il-amber" cx="198" cy="52" r="14" /><path className="nb-il-stroke" d="M198 45 v14 M191 52 h14" /></g>
    </>
  ),
  banner: (
    <>
      <rect className="nb-il-shadow" x="46" y="26" width="140" height="92" />
      <rect className="nb-il-card" x="40" y="20" width="140" height="92" />
      <rect className="nb-il-sky" x="48" y="28" width="124" height="46" />
      <circle className="nb-il-amber" cx="68" cy="44" r="8" />
      <path className="nb-il-stroke" d="M52 68 l22 -16 l16 12 l20 -18 l30 22" />
      <rect className="nb-il-bar" x="48" y="82" width="80" height="6" />
      <rect className="nb-il-accent" x="48" y="94" width="50" height="12" />
      <g className="nb-float"><circle className="nb-il-vio" cx="204" cy="50" r="12" /></g>
    </>
  ),
};

const GUIDE_CSS = `
.nb-il-sky{fill:#22d3ee;stroke:var(--nb-line);stroke-width:2}
.nb-il-rose{fill:#fb7185;stroke:var(--nb-line);stroke-width:2}
.nb-il-vio{fill:#a78bfa;stroke:var(--nb-line);stroke-width:2}
.nb-focus:focus-visible{outline:3px solid var(--nb-accent);outline-offset:2px}
[data-panel]:focus{outline:none}
html.lenis,html.lenis body{height:auto}
.lenis.lenis-smooth{scroll-behavior:auto!important}
.lenis.lenis-stopped{overflow:hidden}
.lenis.lenis-smooth [data-lenis-prevent]{overscroll-behavior:contain}
`;

const VALIDITY_TESTS = {
  all: null,
  endingSoon: (e, now) => e.o.status === 'ACTIVE' && e.end > now && e.end - now <= 7 * DAY_MS,
  startingSoon: (e, now) => e.ts > now && e.ts - now <= 7 * DAY_MS,
  recent: (e, now) => e.ts <= now && now - e.ts <= 30 * DAY_MS,
};

const VALUE_TESTS = {
  all: null,
  lt10: (e) => e.value < 10,
  r10_50: (e) => e.value >= 10 && e.value < 50,
  r50_100: (e) => e.value >= 50 && e.value < 100,
  gt100: (e) => e.value >= 100,
};

const INPUT = 'nb-input w-full px-3.5 py-2.5 text-base font-semibold sm:text-sm';
const BAR_SELECT_BTN = 'nb-input nb-focus flex h-11 w-full min-w-0 cursor-pointer items-center justify-between gap-2 px-3 text-xs font-bold sm:h-10';
const FIELD_SELECT_BTN = 'nb-input nb-focus flex w-full min-w-0 cursor-pointer items-center justify-between gap-2 px-3.5 py-2.5 text-start text-base font-semibold sm:text-sm';
const HEAD_CLS = 'sticky top-0 z-10 nb-gray shadow-[0_1px_0_0_var(--nb-line)]';
const ACTION_BTN = `${BTN} !h-7 !px-2 text-[10px] uppercase rtl:tracking-normal`;
const ICON_BTN_SM = `${BTN_ICON} !h-7 !w-7`;
const CELL = 'whitespace-nowrap px-2.5 py-1.5';
const TAB_CHIP_OFF = { background: 'var(--nb-gray)' };
const FILTER_BADGE = { background: 'var(--nb-accent)', color: INK };
const BOLD_STYLE = { color: 'var(--nb-ink)' };
const DISCOUNT_CHIP = { background: 'var(--nb-gray)' };
const SELECTED_STYLE = { background: 'var(--nb-btn)', color: 'var(--nb-on)' };
const ACCENT_EDGE = { borderInlineStart: '8px solid var(--nb-accent)' };

const FLOAT_BASE = 'nb-muted pointer-events-none absolute start-3 z-[1] max-w-[calc(100%-1.5rem)] -translate-y-1/2 truncate px-1 font-bold transition-all duration-150 motion-reduce:transition-none';
const FLOAT_REST = 'top-[21px] text-sm group-focus-within:top-0 group-focus-within:text-[10px] group-focus-within:uppercase group-focus-within:bg-[var(--nb-card)] group-focus-within:text-[color:var(--nb-accent)] rtl:group-focus-within:tracking-normal';
const FLOAT_UP = 'top-0 text-[10px] uppercase bg-[var(--nb-card)] rtl:tracking-normal group-focus-within:text-[color:var(--nb-accent)]';

const DATEPICKER_CSS = `
.react-datepicker-wrapper{width:100%}
.react-datepicker{font-family:inherit;background:var(--nb-card);color:var(--nb-ink);border:2px solid var(--nb-line);border-radius:0;box-shadow:2px 2px 0 var(--nb-shadow)}
.react-datepicker__header{background:var(--nb-gray);border-bottom:2px solid var(--nb-line);border-radius:0}
.react-datepicker__current-month,.react-datepicker__day-name,.react-datepicker-time__header,.react-datepicker__day,.react-datepicker__time-list-item{color:var(--nb-ink);font-weight:700}
.react-datepicker__day:hover,.react-datepicker__time-list-item:hover{background:var(--nb-gray)!important;border-radius:0}
.react-datepicker__day--selected,.react-datepicker__day--keyboard-selected,.react-datepicker__time-list-item--selected{background:var(--nb-btn)!important;color:var(--nb-on)!important;border-radius:0}
.react-datepicker__day--disabled{opacity:.35}
.react-datepicker__triangle{display:none}
.react-datepicker__time-container,.react-datepicker__time,.react-datepicker__time-box{background:var(--nb-card)}
.react-datepicker__time-container{border-inline-start:2px solid var(--nb-line)}
`;

const ILLUSTRATION_CSS = `
.nb-il-blob{fill:var(--nb-accent);opacity:.14}
.nb-il-shadow{fill:var(--nb-shadow)}
.nb-il-card{fill:var(--nb-card);stroke:var(--nb-line);stroke-width:2}
.nb-il-accent{fill:var(--nb-accent);stroke:var(--nb-line);stroke-width:2}
.nb-il-amber{fill:#facc15;stroke:var(--nb-line);stroke-width:2}
.nb-il-bar{fill:var(--nb-gray)}
.nb-il-ink{fill:var(--nb-line)}
.nb-il-stroke{fill:none;stroke:var(--nb-line);stroke-width:2.5;stroke-linecap:round}
.nb-il-dash{fill:none;stroke:var(--nb-muted);stroke-width:1.6;stroke-dasharray:3 3}
.nb-il-string{fill:none;stroke:var(--nb-line);stroke-width:1.5}
.nb-il-spark-a{fill:#facc15;stroke:var(--nb-line);stroke-width:1.5;stroke-linejoin:round}
.nb-il-spark-b{fill:#fb7185;stroke:var(--nb-line);stroke-width:1.5;stroke-linejoin:round}
.nb-il-box{fill:none;stroke:var(--nb-line);stroke-width:2}
.nb-float{animation:nbFloat 3.4s ease-in-out infinite}
.nb-float-b{animation:nbFloat 4.2s ease-in-out infinite reverse}
@keyframes nbFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
@media (prefers-reduced-motion:reduce){.nb-float,.nb-float-b{animation:none}}
`;

const SKELETON_CSS = `
.nb-sk{background:linear-gradient(90deg,var(--nb-gray) 25%,var(--nb-card) 50%,var(--nb-gray) 75%);background-size:200% 100%;animation:nbSk 1.1s linear infinite}
@keyframes nbSk{0%{background-position:200% 0}100%{background-position:-200% 0}}
@media (prefers-reduced-motion:reduce){.nb-sk{animation:none}}
`;

const SHADOW_CSS = `
.nb-card{box-shadow:3px 3px 0 0 var(--nb-line)!important}
[class*="nb-btn"]{box-shadow:2px 2px 0 0 var(--nb-line)!important}
[class*="nb-btn"]:hover:not(:disabled){box-shadow:1px 1px 0 0 var(--nb-line)!important;transform:translate(1px,1px)!important}
[class*="nb-btn"]:active:not(:disabled){box-shadow:0 0 0 0 var(--nb-line)!important;transform:translate(2px,2px)!important}
[class*="nb-btn"]:disabled{box-shadow:1px 1px 0 0 var(--nb-line)!important}
`;

const PAGE_CSS = `${UI3D_CSS}${EXTRAS_CSS}${SCROLL_CSS}${DATEPICKER_CSS}${ILLUSTRATION_CSS}${SKELETON_CSS}${SHADOW_CSS}${GUIDE_CSS}`;
const STYLE_EL = <style>{PAGE_CSS}</style>;

const SORTERS = {
  newest: (a, b) => b.ts - a.ts,
  oldest: (a, b) => a.ts - b.ts,
  highest: (a, b) => b.value - a.value,
  lowest: (a, b) => a.value - b.value,
  name: (a, b) => a.name.localeCompare(b.name),
  endSoon: (a, b) => a.end - b.end,
};

const noop = () => {};
const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isValidDate = (d) => d instanceof Date && !Number.isNaN(d.getTime());
const toDateOrNull = (v) => {
  if (v == null || v === '') return null;
  const d = new Date(v);
  return isValidDate(d) ? d : null;
};
const prefersReduced = () => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(REDUCED_QUERY).matches;

const pad = (n) => String(n).padStart(2, '0');
const toLocalIso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

const getApiOrigin = () => {
  const raw = String(api?.defaults?.baseURL || '').trim();
  try {
    return new URL(raw || '/', window.location.origin).origin;
  } catch {
    return window.location.origin;
  }
};

const imageUrl = (value, apiOrigin) => {
  if (typeof value !== 'string' || !value || value.length > IMG_URL_MAX) return null;
  let url;
  try {
    url = new URL(value.trim(), apiOrigin);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (url.username || url.password || url.search || url.hash) return null;
  if (url.origin !== apiOrigin && !EXTRA_IMAGE_ORIGINS.includes(url.origin)) return null;
  if (!IMG_PATH_RE.test(url.pathname)) return null;
  return `${url.origin}${url.pathname}`;
};

const sniffImage = async (file) => {
  const b = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  const jpeg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  const png = b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
  return jpeg || png;
};

const readDimensions = (file) => new Promise((resolve, reject) => {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    URL.revokeObjectURL(url);
    resolve({ w: img.naturalWidth, h: img.naturalHeight });
  };
  img.onerror = () => {
    URL.revokeObjectURL(url);
    reject(new Error('unreadable'));
  };
  img.src = url;
});

const validateImage = async (file, x) => {
  if (!(file instanceof File) || file.size === 0) return x.corrupt;
  if (file.type && !IMAGE_TYPES.includes(file.type)) return x.type;
  if (file.size > MAX_IMAGE_BYTES) return x.size;
  try {
    if (!(await sniffImage(file))) return x.type;
    const { w, h } = await readDimensions(file);
    if (w < IMG_MIN_W) return x.small;
    if (w > IMG_MAX_DIM || h > IMG_MAX_DIM || w * h > IMG_MAX_PIXELS) return x.large;
    return '';
  } catch {
    return x.corrupt;
  }
};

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

const normType = (v) => {
  const s = String(v ?? '').toUpperCase();
  if (s === 'PERCENTAGE' || s === 'PERCENT') return PERCENT;
  if (s === 'FIXED_AMOUNT' || s === 'FIXED_VALUE' || s === 'FIXED') return FIXED;
  return '';
};

const normalizeOffers = (raw) => {
  const apiOrigin = getApiOrigin();
  const seen = new Set();
  const out = [];
  for (const o of raw) {
    if (!isPlainObject(o) || !isSafeId(o.id) || seen.has(o.id)) continue;
    seen.add(o.id);
    const thumb = imageUrl(o.thumbnailUrl, apiOrigin);
    const banner = imageUrl(o.bannerImageUrl, apiOrigin);
    out.push({
      ...o,
      discountType: normType(o.discountType),
      thumb: thumb || banner,
      banner: banner || thumb,
    });
  }
  return out;
};

const shallowEqual = (a, b) => {
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  for (const k of ka) if (a[k] !== b[k]) return false;
  return true;
};

const mergeOffers = (prev, next, locked) => {
  const byId = new Map(prev.map((o) => [o.id, o]));
  let changed = prev.length !== next.length;
  const out = next.map((n, i) => {
    const p = byId.get(n.id);
    const item = p && (locked.has(n.id) || shallowEqual(p, n)) ? p : n;
    if (prev[i] !== item) changed = true;
    return item;
  });
  return changed ? out : prev;
};

const fetchOffersPage = (page, signal) => api.get(OFFERS_URL, {
  signal,
  params: { page, size: PAGE_SIZE, sort: 'createdAt,desc' },
});

const loadAllOffers = async (signal) => {
  const first = await fetchOffersPage(0, signal);
  const body = first.data;
  if (Array.isArray(body)) return body;
  const out = Array.isArray(body?.content) ? [...body.content] : [];
  const pages = Math.min(Number(body?.totalPages) || 1, MAX_PAGES);
  for (let start = 1; start < pages; start += PAGE_CONCURRENCY) {
    const count = Math.min(PAGE_CONCURRENCY, pages - start);
    const batch = await Promise.all(Array.from({ length: count }, (_, i) => fetchOffersPage(start + i, signal)));
    for (const r of batch) if (Array.isArray(r.data?.content)) out.push(...r.data.content);
  }
  return out;
};

const formatDiscount = (o, nf) => {
  const n = nf.format(num(o.discountValue));
  return o.discountType === PERCENT ? `${n}%` : `${n}\u00A0${CURRENCY}`;
};

const CLEAN_RE = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2066-\u2069<>]/g;
const cleanText = (v, max) => String(v ?? '').replace(CLEAN_RE, '').slice(0, max);
const sanitizeNumber = (v) => {
  const s = String(v ?? '').replace(/[^\d.]/g, '');
  const i = s.indexOf('.');
  return (i < 0 ? s : `${s.slice(0, i + 1)}${s.slice(i + 1).replace(/\./g, '')}`).slice(0, 10);
};

const validateForm = (f, v) => {
  const e = {};
  if (cleanText(f.name, NAME_MAX).trim().length < 2) e.name = v.name;
  if (!cleanText(f.description, DESC_MAX).trim()) e.description = v.descRequired;
  const n = Number(f.discountValue);
  if (!f.discountValue || !Number.isFinite(n) || n <= 0) e.discountValue = v.value;
  else if (f.discountType === PERCENT && n > 100) e.discountValue = v.percentMax;
  else if (f.discountType !== PERCENT && n > MAX_FIXED) e.discountValue = v.valueTooBig;
  if (!isValidDate(f.startDate)) e.startDate = v.startRequired;
  if (!isValidDate(f.endDate)) e.endDate = v.endRequired;
  else if (isValidDate(f.startDate) && f.endDate <= f.startDate) e.endDate = v.endAfter;
  return e;
};

const buildPayload = (f) => ({
  name: cleanText(f.name, NAME_MAX).trim(),
  description: cleanText(f.description, DESC_MAX).trim(),
  discountValue: Number(f.discountValue),
  discountType: f.discountType === PERCENT ? PERCENT : FIXED,
  startDate: toLocalIso(f.startDate),
  endDate: toLocalIso(f.endDate),
});

const buildCreateForm = (payload, file) => {
  const form = new FormData();
  form.append('offer', new Blob([JSON.stringify(payload)], { type: 'application/json' }));
  form.append('image', file);
  return form;
};

const buildImageForm = (file) => {
  const form = new FormData();
  form.append('image', file);
  return form;
};

const buildStopPatch = (offer, now) => {
  const end = new Date(now.getTime() - 1000);
  const start = toDateOrNull(offer.startDate);
  const patch = { endDate: toLocalIso(end) };
  if (start && start >= end) patch.startDate = toLocalIso(new Date(now.getTime() - 60000));
  return patch;
};

const Modal = memo(({ onClose, children }) => {
  useBodyLock();
  const ref = useRef(null);

  useEffect(() => {
    const previous = document.activeElement;
    const panel = ref.current?.querySelector('[data-panel]');
    if (panel) {
      panel.setAttribute('tabindex', '-1');
      panel.focus({ preventScroll: true });
    }
    return () => {
      if (previous instanceof HTMLElement && document.contains(previous)) previous.focus({ preventScroll: true });
    };
  }, []);

  useLayoutEffect(() => {
    if (prefersReduced() || !ref.current) return undefined;
    const panel = ref.current.querySelector('[data-panel]');
    const backdrop = ref.current.querySelector('[data-backdrop]');
    const tl = gsap.timeline();
    if (backdrop) tl.fromTo(backdrop, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2, ease: 'power1.out', clearProps: 'opacity,visibility' }, 0);
    if (panel) tl.fromTo(panel, { autoAlpha: 0, y: 20, scale: 0.97 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.26, ease: 'power3.out', clearProps: 'transform,opacity,visibility' }, 0);
    return () => { tl.kill(); };
  }, []);

  return (
    <div ref={ref} className="fixed inset-0 z-[1000] flex items-end justify-center p-0 sm:items-center sm:p-4">
      <div data-backdrop className="absolute inset-0 bg-black/60" onClick={onClose} aria-hidden="true" />
      {children}
    </div>
  );
});

const SelectMenu = memo(({ id, value, options, onChange, label, icon: Icon, align = 'start', className = '', variant = 'bar' }) => {
  const uid = useId();
  const field = variant === 'field';
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const rootRef = useRef(null);
  const btnRef = useRef(null);
  const listRef = useRef(null);
  const currentIndex = Math.max(0, options.findIndex((o) => o.value === value));
  const current = options[currentIndex];

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  useEffect(() => {
    if (open) listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  const openMenu = useCallback(() => { setActive(currentIndex); setOpen(true); }, [currentIndex]);
  const choose = useCallback((o) => {
    setOpen(false);
    btnRef.current?.focus();
    if (o && o.value !== value) onChange(o.value);
  }, [onChange, value]);

  const onKeyDown = (e) => {
    const n = options.length;
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); openMenu(); }
      return;
    }
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => (i + 1) % n); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => (i - 1 + n) % n); }
    else if (e.key === 'Home') { e.preventDefault(); setActive(0); }
    else if (e.key === 'End') { e.preventDefault(); setActive(n - 1); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(options[active]); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setOpen(false); btnRef.current?.focus(); }
    else if (e.key === 'Tab') setOpen(false);
  };

  return (
    <div ref={rootRef} className={`relative min-w-0 ${className}`} onKeyDown={onKeyDown}>
      <button
        ref={btnRef}
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${uid}-list`}
        aria-label={label}
        onClick={() => (open ? setOpen(false) : openMenu())}
        className={field ? FIELD_SELECT_BTN : BAR_SELECT_BTN}
      >
        <span className="flex min-w-0 items-center gap-1.5">
          {Icon && <Icon size={field ? 15 : 14} className="flex-shrink-0" aria-hidden="true" />}
          <span className="truncate">{current?.label}</span>
        </span>
        <FiChevronDown size={14} className={`flex-shrink-0 transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {open && (
        <div
          ref={listRef}
          id={`${uid}-list`}
          role="listbox"
          aria-label={label}
          data-lenis-prevent
          className={`nb-card slim-scroll absolute top-full z-30 mt-1.5 max-h-60 w-max min-w-full max-w-[80vw] overflow-y-auto ${align === 'end' ? 'end-0' : 'start-0'}`}
        >
          {options.map((o, i) => (
            <button
              key={String(o.value)}
              type="button"
              role="option"
              tabIndex={-1}
              aria-selected={o.value === value}
              onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(o)}
              style={o.value === value ? SELECTED_STYLE : undefined}
              className={`flex min-h-[42px] w-full items-center justify-between gap-2 px-3 text-start ${field ? 'text-sm font-semibold' : 'text-xs font-bold'} ${i === active && o.value !== value ? 'nb-gray' : ''}`}
            >
              <span className="truncate">{o.label}</span>
              {o.value === value && <FiCheck size={13} aria-hidden="true" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
});

const BannerImg = memo(({ url, className }) => {
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [url]);
  const onError = useCallback(() => setFailed(true), []);
  if (!url || failed) return null;
  return (
    <img
      src={url}
      alt=""
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={onError}
      className={className}
    />
  );
});

const OfferThumb = memo(({ url, label, onOpen, boxClass, tileClass, size }) => {
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [url]);
  const onError = useCallback(() => setFailed(true), []);
  if (!url || failed) return <IconTile icon={FiTag} tone="am" className={tileClass} size={size} />;
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={label}
      title={label}
      className={`nb-focus nb-line nb-gray ${boxClass} relative flex-shrink-0 overflow-hidden border-2 transition-transform hover:scale-105 motion-reduce:transition-none motion-reduce:hover:scale-100`}
    >
      <img
        src={url}
        alt=""
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={onError}
        className="h-full w-full object-cover"
      />
    </button>
  );
});

const OffersIllustration = memo(() => (
  <svg viewBox="0 0 240 180" className="h-40 w-auto sm:h-48" role="presentation" aria-hidden="true" focusable="false">
    <defs>
      <path id="nb-il-spark" d="M0 -9 L2.5 -2.5 L9 0 L2.5 2.5 L0 9 L-2.5 2.5 L-9 0 L-2.5 -2.5 Z" />
    </defs>
    <ellipse className="nb-il-blob" cx="120" cy="104" rx="104" ry="68" />
    <rect className="nb-il-shadow" x="43" y="61" width="160" height="76" />
    <rect className="nb-il-card" x="40" y="58" width="160" height="76" />
    <line className="nb-il-dash" x1="150" y1="58" x2="150" y2="134" />
    <rect className="nb-il-bar" x="54" y="72" width="72" height="7" />
    <rect className="nb-il-bar" x="54" y="86" width="52" height="6" />
    <rect className="nb-il-accent" x="54" y="106" width="60" height="14" />
    <circle className="nb-il-amber" cx="175" cy="96" r="17" />
    <circle className="nb-il-stroke" cx="169" cy="90" r="3" />
    <circle className="nb-il-stroke" cx="181" cy="102" r="3" />
    <line className="nb-il-stroke" x1="182" y1="88" x2="168" y2="104" />
    <g className="nb-float">
      <path className="nb-il-string" d="M196 18 C190 24 188 30 190 34" />
      <path className="nb-il-shadow" d="M192 24 H212 L224 36 L212 48 H192 Z" transform="translate(3 3)" />
      <path className="nb-il-accent" d="M192 24 H212 L224 36 L212 48 H192 Z" />
      <circle className="nb-il-card" cx="199" cy="36" r="3" />
    </g>
    <g className="nb-float-b">
      <use href="#nb-il-spark" className="nb-il-spark-a" transform="translate(30 38)" />
      <use href="#nb-il-spark" className="nb-il-spark-b" transform="translate(112 30) scale(.7)" />
      <use href="#nb-il-spark" className="nb-il-spark-a" transform="translate(222 100) scale(.5)" />
    </g>
    <rect className="nb-il-box" x="22" y="118" width="10" height="10" />
    <circle className="nb-il-accent" cx="44" cy="154" r="5" />
  </svg>
));

const EmptyOffers = memo(({ title, subtitle, action }) => (
  <div role="status" className="flex flex-col items-center gap-3 text-center">
    <OffersIllustration />
    <p className="text-base font-extrabold uppercase rtl:tracking-normal">{title}</p>
    <p className="nb-muted max-w-sm text-xs font-semibold leading-relaxed">{subtitle}</p>
    {action}
  </div>
));

const StatSkeleton = memo(() => (
  <div className={`${CARD} flex items-center gap-3 p-4`} aria-hidden="true">
    <div className="nb-sk nb-line h-10 w-10 flex-shrink-0 border-2" />
    <div className="min-w-0 flex-1 space-y-2">
      <div className="nb-sk nb-line h-2.5 w-1/2 border" />
      <div className="nb-sk nb-line h-5 w-1/3 border" />
    </div>
  </div>
));

const SkeletonRow = memo(() => (
  <tr aria-hidden="true">
    <td className="px-2.5 py-1.5">
      <div className="flex items-center gap-2">
        <div className="nb-sk nb-line h-9 w-9 flex-shrink-0 border-2" />
        <div className="space-y-1.5">
          <div className="nb-sk nb-line h-2.5 w-32 border" />
          <div className="nb-sk nb-line h-2 w-24 border" />
        </div>
      </div>
    </td>
    <td className={CELL}><div className="nb-sk nb-line h-5 w-16 border-2" /></td>
    <td className={CELL}>
      <div className="space-y-1.5">
        <div className="nb-sk nb-line h-2.5 w-20 border" />
        <div className="nb-sk nb-line h-2 w-16 border" />
      </div>
    </td>
    <td className={CELL}><div className="nb-sk nb-line h-5 w-20 border-2" /></td>
    <td className={CELL}>
      <div className="flex gap-1.5">
        <div className="nb-sk nb-line h-7 w-16 border-2" />
        <div className="nb-sk nb-line h-7 w-14 border-2" />
        <div className="nb-sk nb-line h-7 w-7 border-2" />
        <div className="nb-sk nb-line h-7 w-7 border-2" />
        <div className="nb-sk nb-line h-7 w-7 border-2" />
      </div>
    </td>
  </tr>
));

const SkeletonCard = memo(() => (
  <li className={`${CARD} space-y-3 p-3.5`} aria-hidden="true">
    <div className="flex items-center gap-2.5">
      <div className="nb-sk nb-line h-9 w-9 flex-shrink-0 border-2" />
      <div className="flex-1 space-y-1.5">
        <div className="nb-sk nb-line h-2.5 w-1/2 border" />
        <div className="nb-sk nb-line h-2 w-3/4 border" />
      </div>
    </div>
    <div className="nb-sk nb-line h-5 w-24 border-2" />
    <div className="nb-sk nb-line h-11 w-full border-2" />
  </li>
));

const StatusPill = memo(({ status, labels }) => (
  <span className="nb-chip !normal-case" style={STATUS_STYLE[status] || FALLBACK_STATUS}>
    {labels[status] || status || '—'}
  </span>
));

const TabBtn = memo(({ k, active, label, count, onSelect }) => {
  const click = useCallback(() => onSelect(k), [onSelect, k]);
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={click}
      className={`${BTN} h-10 flex-shrink-0 px-3 py-1.5 text-xs uppercase rtl:tracking-normal sm:h-9 ${active ? 'nb-btn-on' : ''}`}
    >
      {label}
      <span className="nb-chip !px-1.5" style={active ? undefined : TAB_CHIP_OFF}>{count}</span>
    </button>
  );
});

const GuideArt = memo(({ kind, className = '' }) => (
  <svg viewBox="0 0 240 140" className={className} role="presentation" aria-hidden="true" focusable="false">
    <ellipse className="nb-il-blob" cx="120" cy="76" rx="108" ry="58" />
    {ART[kind] || ART.intro}
  </svg>
));

const GuideModal = memo(({ x, lang, onClose }) => {
  useEscape(onClose);
  const [step, setStep] = useState(0);
  const total = GUIDE.length;
  const s = GUIDE[step];
  const c = s[lang] || s.en;
  const Icon = s.icon;
  const prev = useCallback(() => setStep((i) => Math.max(0, i - 1)), []);
  const next = useCallback(() => setStep((i) => Math.min(GUIDE.length - 1, i + 1)), []);
  const last = step === total - 1;

  return (
    <Modal onClose={onClose}>
      <div data-panel role="dialog" aria-modal="true" aria-label={x.title} style={SAFE_AREA_STYLE} className="nb-card relative flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden">
        <div className="nb-gray nb-line flex flex-shrink-0 items-center justify-between gap-3 border-b-2 px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <IconTile icon={FiCompass} tone="em" className="h-9 w-9 flex-shrink-0" size={16} />
            <div className="min-w-0">
              <h3 className="truncate text-sm font-extrabold uppercase rtl:tracking-normal">{x.title}</h3>
              <p className="nb-muted text-[11px] font-bold tabular-nums">{tpl(x.stepOf, { n: step + 1, total })}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label={x.close} className={`${BTN_ICON} flex-shrink-0`}><FiX size={15} /></button>
        </div>

        <div data-lenis-prevent className="slim-scroll min-h-0 flex-1 overflow-y-auto">
          <div key={s.key} className="grid gap-0 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
            <div className="nb-gray nb-line flex items-center justify-center border-b-2 p-4 md:border-b-0 md:border-e-2">
              <GuideArt kind={s.art} className="h-36 w-auto max-w-full sm:h-48 md:h-60" />
            </div>
            <div className="space-y-4 p-4 sm:p-5">
              <div className="flex items-center gap-2.5">
                <IconTile icon={Icon} tone={s.tone} className="h-10 w-10 flex-shrink-0" size={18} />
                <h4 className="min-w-0 break-words text-base font-extrabold leading-tight sm:text-lg">{c.title}</h4>
              </div>
              <div className={`${PANEL} p-3`}>
                <p className="nb-muted mb-1 text-[11px] font-extrabold uppercase rtl:tracking-normal">{x.what}</p>
                <p className="text-xs font-semibold leading-relaxed sm:text-sm">{c.what}</p>
              </div>
              <div className="border-2 border-dotted p-3" style={{ borderColor: 'var(--nb-accent)' }}>
                <p className="mb-1 flex items-center gap-1.5 text-[11px] font-extrabold uppercase rtl:tracking-normal">
                  <FiCheckCircle size={13} style={{ color: 'var(--nb-accent)' }} aria-hidden="true" /> {x.how}
                </p>
                <p className="text-xs font-semibold leading-relaxed sm:text-sm">{c.how}</p>
              </div>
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
                className="nb-focus nb-line h-3 border-2 transition-all motion-reduce:transition-none"
                style={{ width: i === step ? 28 : 12, background: i === step ? 'var(--nb-accent)' : 'var(--nb-gray)' }}
              />
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={prev} disabled={step === 0} className={`${BTN_MD} h-11 px-3 text-xs uppercase rtl:tracking-normal md:h-10`}>
              <FiChevronLeft size={14} className="rtl:rotate-180" aria-hidden="true" /> {x.prev}
            </button>
            {last ? (
              <button type="button" onClick={onClose} className={`${BTN_PRIMARY} h-11 px-4 text-xs uppercase rtl:tracking-normal md:h-10`}>{x.done}</button>
            ) : (
              <button type="button" onClick={next} className={`${BTN_PRIMARY} h-11 px-4 text-xs uppercase rtl:tracking-normal md:h-10`}>
                {x.next} <FiChevronRight size={14} className="rtl:rotate-180" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
});

const AnnouncementStrip = memo(({ x, onOpen }) => (
  <section data-intro aria-label={x.bannerTitle} className={`${CARD} flex items-center gap-3 overflow-hidden px-3 py-3 sm:px-4`} style={ACCENT_EDGE}>
    <IconTile icon={FiZap} tone="am" className="hidden h-10 w-10 flex-shrink-0 sm:inline-flex" size={18} />
    <div className="min-w-0 flex-1">
      <p className="text-xs font-extrabold leading-snug sm:text-sm">{x.bannerTitle}</p>
      <p className="nb-muted mt-0.5 line-clamp-2 text-[11px] font-semibold leading-relaxed sm:text-xs">{x.bannerText}</p>
    </div>
    <button type="button" onClick={onOpen} aria-label={x.bannerBtn} title={x.bannerBtn} className={`${BTN_PRIMARY} h-11 flex-shrink-0 px-3 text-xs uppercase rtl:tracking-normal md:h-10`}>
      <FiInfo size={16} aria-hidden="true" />
      <span className="hidden sm:inline">{x.bannerBtn}</span>
    </button>
  </section>
));

const OfferRow = memo(({ offer, busy, loc, onDetails, onCopy, onToggle, onEdit, onDelete, onPreview }) => {
  const { L, fm, isAr } = loc;
  const t = L.offers;
  const previewLabel = EXTRA_TEXT[isAr ? 'ar' : 'en'].banner.preview;
  const preview = useCallback(() => onPreview(offer), [onPreview, offer]);
  const isActive = offer.status === 'ACTIVE';
  const toggle = useCallback(() => onToggle(offer), [onToggle, offer]);
  const edit = useCallback(() => onEdit(offer), [onEdit, offer]);
  const details = useCallback(() => onDetails(offer), [onDetails, offer]);
  const copy = useCallback(() => onCopy(offer.id), [onCopy, offer.id]);
  const del = useCallback(() => onDelete(offer.id), [onDelete, offer.id]);
  return (
    <tr>
      <td className="px-2.5 py-1.5">
        <div className="flex min-w-0 items-center gap-2">
          <OfferThumb url={offer.thumb} label={previewLabel} onOpen={preview} boxClass="h-9 w-9" tileClass="h-9 w-9 flex-shrink-0" size={15} />
          <div className="min-w-0 leading-tight">
            <p className="max-w-[220px] truncate text-xs font-extrabold">{offer.name}</p>
            <p className="nb-muted max-w-[220px] truncate text-[10px] font-semibold">{offer.description || t.noDescription}</p>
          </div>
        </div>
      </td>
      <td className={CELL}>
        <span className="nb-chip !text-xs !normal-case tabular-nums" style={DISCOUNT_CHIP}>
          {formatDiscount(offer, fm.number)}
        </span>
      </td>
      <td className={CELL}>
        <div className="leading-tight">
          <p className="text-xs font-extrabold">{fmt(fm.date, offer.startDate)}</p>
          <p className="nb-muted text-[10px] font-semibold">{tpl(t.to, { d: fmt(fm.date, offer.endDate) })}</p>
        </div>
      </td>
      <td className={CELL}><StatusPill status={offer.status} labels={t.status} /></td>
      <td className={CELL}>
        <div className="flex items-center gap-1.5">
          <button type="button" disabled={busy} onClick={toggle} className={ACTION_BTN}>
            <FiPower size={11} aria-hidden="true" /> {isActive ? t.stop : t.activate}
          </button>
          <button type="button" disabled={busy} onClick={edit} className={ACTION_BTN}><FiEdit3 size={11} aria-hidden="true" /> {t.edit}</button>
          <button type="button" title={t.detailsAria} aria-label={t.detailsAria} onClick={details} className={ICON_BTN_SM}><FiInfo size={13} /></button>
          <button type="button" title={t.copyAria} aria-label={t.copyAria} onClick={copy} className={ICON_BTN_SM}><FiCopy size={12} /></button>
          <button type="button" title={t.deleteAria} aria-label={t.deleteAria} disabled={busy} onClick={del} className={`${ICON_BTN_SM} !text-red-600 dark:!text-red-300`}><FiTrash2 size={12} /></button>
        </div>
      </td>
    </tr>
  );
});

const OfferCard = memo(({ offer, busy, loc, onDetails, onCopy, onToggle, onEdit, onDelete, onPreview }) => {
  const { L, fm, isAr } = loc;
  const t = L.offers;
  const previewLabel = EXTRA_TEXT[isAr ? 'ar' : 'en'].banner.preview;
  const preview = useCallback(() => onPreview(offer), [onPreview, offer]);
  const isActive = offer.status === 'ACTIVE';
  const toggle = useCallback(() => onToggle(offer), [onToggle, offer]);
  const edit = useCallback(() => onEdit(offer), [onEdit, offer]);
  const details = useCallback(() => onDetails(offer), [onDetails, offer]);
  const copy = useCallback(() => onCopy(offer.id), [onCopy, offer.id]);
  const del = useCallback(() => onDelete(offer.id), [onDelete, offer.id]);
  return (
    <li className={`${CARD} space-y-3 p-3.5`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <OfferThumb url={offer.thumb} label={previewLabel} onOpen={preview} boxClass="h-11 w-11" tileClass="h-11 w-11 flex-shrink-0" size={18} />
          <div className="min-w-0 leading-tight">
            <p className="break-words text-sm font-extrabold">{offer.name}</p>
            <p className="nb-muted mt-0.5 line-clamp-2 break-words text-[11px] font-semibold">{offer.description || t.noDescription}</p>
          </div>
        </div>
        <StatusPill status={offer.status} labels={t.status} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="nb-chip !text-sm !normal-case tabular-nums" style={DISCOUNT_CHIP}>{formatDiscount(offer, fm.number)}</span>
        <div className="text-end leading-tight">
          <p className="text-xs font-extrabold">{fmt(fm.date, offer.startDate)}</p>
          <p className="nb-muted text-[10px] font-semibold">{tpl(t.to, { d: fmt(fm.date, offer.endDate) })}</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" disabled={busy} onClick={toggle} className={`${isActive ? BTN : BTN_PRIMARY} h-11 text-xs uppercase rtl:tracking-normal`}>
          <FiPower size={14} aria-hidden="true" /> {isActive ? t.stop : t.activate}
        </button>
        <button type="button" disabled={busy} onClick={edit} className={`${BTN} h-11 text-xs uppercase rtl:tracking-normal`}>
          <FiEdit3 size={14} aria-hidden="true" /> {t.edit}
        </button>
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={details} className={`${BTN} h-11 min-w-0 flex-1 px-2 text-[11px] rtl:tracking-normal`}>
          <FiInfo size={14} className="flex-shrink-0" aria-hidden="true" /> <span className="truncate">{t.detailsAria}</span>
        </button>
        <button type="button" title={t.copyAria} aria-label={t.copyAria} onClick={copy} className={`${BTN_ICON} !h-11 !w-11 flex-shrink-0`}><FiCopy size={14} /></button>
        <button type="button" title={t.deleteAria} aria-label={t.deleteAria} disabled={busy} onClick={del} className={`${BTN_ICON} !h-11 !w-11 flex-shrink-0 !text-red-600 dark:!text-red-300`}><FiTrash2 size={14} /></button>
      </div>
    </li>
  );
});

const OfferDetailsModal = memo(({ offer, busy, loc, onClose, onCopy, onToggle, onEdit, onPreview }) => {
  useEscape(onClose);
  const { L, fm, isAr } = loc;
  const previewLabel = EXTRA_TEXT[isAr ? 'ar' : 'en'].banner.preview;
  const preview = useCallback(() => onPreview(offer), [onPreview, offer]);
  const t = L.offers;
  const d = t.details;
  const isActive = offer.status === 'ACTIVE';
  const copy = useCallback(() => onCopy(offer.id), [onCopy, offer.id]);
  return (
    <Modal onClose={onClose}>
      <div data-panel role="dialog" aria-modal="true" aria-label={d.title} style={SAFE_AREA_STYLE} className="nb-card relative flex max-h-[94vh] w-full max-w-md flex-col overflow-hidden">
        <div className="nb-gray nb-line flex flex-shrink-0 items-center justify-between border-b-2 px-4 py-4 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <IconTile icon={FiTag} tone="am" className="h-9 w-9 flex-shrink-0" size={16} />
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold uppercase rtl:tracking-normal">{d.title}</h3>
              <p dir="ltr" className="nb-muted mt-1 flex items-center gap-1.5 text-[10px] font-bold tabular-nums">
                #{shortId(offer.id)}
                <button type="button" aria-label={t.copyAria} onClick={copy} className="nb-focus hover:text-[color:var(--nb-accent)]"><FiCopy size={11} /></button>
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label={d.close} className={BTN_ICON}><FiX size={15} /></button>
        </div>

        <div data-lenis-prevent className="slim-scroll space-y-4 overflow-y-auto px-4 py-4 sm:px-5">
          {offer.banner && (
            <button
              type="button"
              onClick={preview}
              aria-label={previewLabel}
              title={previewLabel}
              className="nb-focus nb-gray nb-line block aspect-[3/1] w-full overflow-hidden border-2"
            >
              <BannerImg url={offer.banner} className="h-full w-full object-cover" />
            </button>
          )}

          <div className={`${PANEL} p-3.5`}>
            {offer.shopName ? <p className="nb-muted mb-1 truncate text-[10px] font-bold uppercase rtl:tracking-normal">{offer.shopName}</p> : null}
            <p className="break-words text-sm font-extrabold">{offer.name}</p>
            <p className="nb-muted mt-1.5 break-words text-[11px] font-semibold leading-relaxed">{offer.description || d.noDescription}</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className={`${PANEL} p-3 text-center`}>
              <p className="nb-muted mb-1 text-[10px] font-bold uppercase rtl:tracking-normal">{d.value}</p>
              <p className="text-lg font-extrabold tabular-nums">{formatDiscount(offer, fm.number)}</p>
            </div>
            <div className={`${PANEL} p-3 text-center`}>
              <p className="nb-muted mb-1.5 text-[10px] font-bold uppercase rtl:tracking-normal">{d.status}</p>
              <StatusPill status={offer.status} labels={t.status} />
            </div>
          </div>

          <div className="nb-card overflow-hidden">
            <div className="nb-gray nb-line flex items-center gap-2 border-b-2 px-3.5 py-2.5">
              <FiCalendar className="nb-ic" size={12} aria-hidden="true" />
              <p className="text-[11px] font-extrabold uppercase rtl:tracking-normal">{d.period}</p>
            </div>
            <div className="nb-rows">
              <div className="flex items-center justify-between gap-3 border-b-2 border-dotted px-3.5 py-2.5" style={{ borderColor: 'var(--nb-dot)' }}>
                <span className="nb-muted text-[11px] font-bold">{d.from}</span>
                <span className="text-xs font-extrabold">{fmt(fm.full, offer.startDate)}</span>
              </div>
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <span className="nb-muted text-[11px] font-bold">{d.until}</span>
                <span className="text-xs font-extrabold text-red-500">{fmt(fm.full, offer.endDate)}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="nb-gray nb-line flex flex-shrink-0 flex-wrap gap-2.5 border-t-2 px-4 py-4 sm:px-5">
          <button type="button" disabled={busy} onClick={onToggle} className={`${BTN_PRIMARY} h-11 min-w-[120px] flex-1 uppercase rtl:tracking-normal`}>
            {isActive ? d.stopOffer : d.activateOffer}
          </button>
          <button type="button" disabled={busy} onClick={onEdit} className={`${BTN_MD} h-11 min-w-[100px] flex-1 uppercase rtl:tracking-normal`}>{d.editOffer}</button>
          <button type="button" onClick={onClose} className={`${BTN_MD} h-11 px-4 uppercase rtl:tracking-normal`}>{d.close}</button>
        </div>
      </div>
    </Modal>
  );
});

const ImagePreviewModal = memo(({ url, title, closeLabel, onClose }) => {
  useEscape(onClose);
  return (
    <Modal onClose={onClose}>
      <div data-panel role="dialog" aria-modal="true" aria-label={title} style={SAFE_AREA_STYLE} className="nb-card relative flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden">
        <div className="nb-gray nb-line flex flex-shrink-0 items-center justify-between gap-3 border-b-2 px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <IconTile icon={FiImage} tone="sky" className="h-9 w-9 flex-shrink-0" size={16} />
            <h3 className="truncate text-sm font-extrabold rtl:tracking-normal">{title}</h3>
          </div>
          <button type="button" onClick={onClose} aria-label={closeLabel} className={`${BTN_ICON} flex-shrink-0`}><FiX size={15} /></button>
        </div>
        <div data-lenis-prevent className="slim-scroll flex min-h-0 flex-1 items-center justify-center overflow-auto p-2 sm:p-4">
          <img
            src={url}
            alt={title}
            decoding="async"
            referrerPolicy="no-referrer"
            className="max-h-[78vh] w-auto max-w-full object-contain"
          />
        </div>
      </div>
    </Modal>
  );
});

const Field = ({ label, htmlFor, error, filled = false, className = '', children }) => (
  <div className={className}>
    <div className="group relative">
      {children}
      <label htmlFor={htmlFor} className={`${FLOAT_BASE} ${filled ? FLOAT_UP : FLOAT_REST}`}>{label}</label>
    </div>
    {error && <p role="alert" className="mt-1.5 text-[11px] font-bold text-red-500">{error}</p>}
  </div>
);

const PICKER_FALLBACK = <div className={`${INPUT} h-[42px]`} aria-hidden="true" />;
const POPPER_PROPS = { strategy: 'fixed' };

const PickerSlot = (props) => (
  <Suspense fallback={PICKER_FALLBACK}>
    <DatePicker {...props} />
  </Suspense>
);

const BannerField = memo(({ x, file, existingUrl, removed, disabled, onFile, onRemoveToggle }) => {
  const inputRef = useRef(null);
  const aliveRef = useRef(true);
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);
  const [over, setOver] = useState(false);

  useEffect(() => {
    aliveRef.current = true;
    return () => { aliveRef.current = false; };
  }, []);

  useEffect(() => {
    if (!file) { setPreview(null); return undefined; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const accept = useCallback(async (picked) => {
    if (!picked || disabled) return;
    setChecking(true);
    setError('');
    const problem = await validateImage(picked, x);
    if (!aliveRef.current) return;
    setChecking(false);
    if (problem) { setError(problem); return; }
    onFile(picked);
  }, [disabled, onFile, x]);

  const onInput = useCallback((e) => {
    const picked = e.target.files?.[0];
    e.target.value = '';
    accept(picked);
  }, [accept]);
  const openPicker = useCallback(() => inputRef.current?.click(), []);
  const onDragOver = useCallback((e) => { e.preventDefault(); setOver(true); }, []);
  const onDragLeave = useCallback(() => setOver(false), []);
  const onDrop = useCallback((e) => {
    e.preventDefault();
    setOver(false);
    accept(e.dataTransfer?.files?.[0]);
  }, [accept]);
  const clearFile = useCallback(() => { setError(''); onFile(null); }, [onFile]);
  const markRemove = useCallback(() => onRemoveToggle(true), [onRemoveToggle]);
  const keepCurrent = useCallback(() => onRemoveToggle(false), [onRemoveToggle]);

  const hasExisting = !!existingUrl;
  const shown = preview || (hasExisting && !removed ? existingUrl : null);
  const hasImage = !!file || (hasExisting && !removed);
  const btn = `${BTN_MD} h-10 px-3 text-xs uppercase rtl:tracking-normal`;

  return (
    <div>
      <p className="mb-1.5 text-[11px] font-extrabold uppercase rtl:tracking-normal">{x.label}</p>
      <div className={`${PANEL} p-3`}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch">
          <button
            type="button"
            onClick={openPicker}
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onDrop={onDrop}
            disabled={disabled}
            aria-label={hasImage ? x.replace : x.choose}
            className={`nb-focus nb-gray nb-line relative flex aspect-[3/1] w-full flex-shrink-0 items-center justify-center overflow-hidden border-2 border-dashed sm:w-72 ${over ? 'opacity-70' : ''}`}
          >
            {shown ? (
              <BannerImg url={shown} className="h-full w-full object-cover" />
            ) : (
              <span className="flex flex-col items-center gap-1 px-3 text-center">
                <FiUploadCloud size={22} aria-hidden="true" />
                <span className="nb-muted text-[11px] font-bold leading-snug">{x.drop}</span>
              </span>
            )}
          </button>
          <div className="flex min-w-0 flex-1 flex-col justify-between gap-2.5">
            <p className="nb-muted text-[11px] font-semibold leading-relaxed">{x.hint}</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={disabled || checking} onClick={openPicker} className={btn}>
                <FiImage size={13} aria-hidden="true" /> {hasImage ? x.replace : x.choose}
              </button>
              {file && (
                <button type="button" disabled={disabled} onClick={clearFile} className={btn}>
                  <FiX size={13} aria-hidden="true" /> {x.remove}
                </button>
              )}
              {!file && hasExisting && !removed && (
                <button type="button" disabled={disabled} onClick={markRemove} className={btn}>
                  <FiTrash2 size={13} aria-hidden="true" /> {x.remove}
                </button>
              )}
              {!file && hasExisting && removed && (
                <button type="button" disabled={disabled} onClick={keepCurrent} className={btn}>
                  <FiRotateCcw size={13} aria-hidden="true" /> {x.keep}
                </button>
              )}
            </div>
            {checking && <p role="status" className="nb-muted text-[11px] font-bold">{x.checking}</p>}
            {error && <p role="alert" className="text-[11px] font-bold text-red-500">{error}</p>}
            {removed && !file && <p className="nb-muted text-[11px] font-bold">{x.removed}</p>}
          </div>
        </div>
        <input ref={inputRef} type="file" accept={ACCEPT} onChange={onInput} className="hidden" tabIndex={-1} aria-hidden="true" />
      </div>
    </div>
  );
});

const AddEditModal = memo(({ editingOffer, formData, errors, saving, progress, loc, onChange, onClose, onSubmit }) => {
  useEscape(onClose);
  const { L, fm, isAr } = loc;
  const t = L.offers;
  const f = t.form;
  const nf = fm.number;
  const X = EXTRA_TEXT[isAr ? 'ar' : 'en'];
  const dateLocale = isAr ? ar : enUS;
  const isPercent = formData.discountType === PERCENT;
  const valueLabel = f.valueLabel[formData.discountType] || f.valueLabel.none;

  const setName = useCallback((e) => onChange((p) => ({ ...p, name: cleanText(e.target.value, NAME_MAX) })), [onChange]);
  const setValue = useCallback((e) => onChange((p) => ({ ...p, discountValue: sanitizeNumber(e.target.value) })), [onChange]);
  const setDesc = useCallback((e) => onChange((p) => ({ ...p, description: cleanText(e.target.value, DESC_MAX) })), [onChange]);
  const setStart = useCallback((v) => onChange((p) => ({ ...p, startDate: isValidDate(v) ? v : null })), [onChange]);
  const setEnd = useCallback((v) => onChange((p) => ({ ...p, endDate: isValidDate(v) ? v : null })), [onChange]);
  const setType = useCallback((v) => onChange((p) => {
    const next = v === PERCENT ? PERCENT : FIXED;
    return p.discountType === next ? p : { ...p, discountType: next };
  }), [onChange]);
  const setImage = useCallback((file) => onChange((p) => ({ ...p, image: file, removeImage: file ? false : p.removeImage })), [onChange]);
  const setRemoveImage = useCallback((flag) => onChange((p) => ({ ...p, removeImage: flag, image: flag ? null : p.image })), [onChange]);

  const typeOptions = useMemo(() => [
    { value: FIXED, label: f.typeFixed || t.discountTypes.FIXED_AMOUNT },
    { value: PERCENT, label: t.discountTypes.PERCENTAGE },
  ], [f.typeFixed, t.discountTypes]);
  const descLabel = useMemo(
    () => tpl(f.desc, { n: nf.format(formData.description.length), m: nf.format(DESC_MAX) }),
    [f.desc, nf, formData.description.length],
  );
  const handleFormSubmit = useCallback((e) => { e.preventDefault(); onSubmit(); }, [onSubmit]);

  const uploading = saving && progress > 0 && progress < 100;
  const submitLabel = uploading
    ? tpl(X.banner.uploading, { n: nf.format(progress) })
    : (editingOffer ? f.save : f.create);

  return (
    <Modal onClose={onClose}>
      <form
        data-panel
        noValidate
        onSubmit={handleFormSubmit}
        role="dialog"
        aria-modal="true"
        aria-label={editingOffer ? f.ariaEdit : f.ariaAdd}
        style={SAFE_AREA_STYLE}
        className="nb-card relative flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden"
      >
        <div className="nb-gray nb-line flex flex-shrink-0 items-center justify-between border-b-2 px-4 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <IconTile icon={FiTag} tone="am" className="h-10 w-10 flex-shrink-0" size={18} />
            <h3 className="truncate text-base font-extrabold uppercase rtl:tracking-normal">{editingOffer ? f.titleEdit : f.titleAdd}</h3>
          </div>
          <button type="button" onClick={onClose} aria-label={f.close} className={BTN_ICON}><FiX size={15} /></button>
        </div>

        <div data-lenis-prevent className="slim-scroll grid grid-cols-1 gap-5 overflow-y-auto p-4 pt-5 sm:p-6 md:grid-cols-2">
          <Field label={f.name} htmlFor="offer-name" error={errors.name} filled={formData.name.length > 0} className="md:col-span-2">
            <input id="offer-name" type="text" value={formData.name} maxLength={NAME_MAX} autoComplete="off" aria-invalid={!!errors.name} onChange={setName} className={`${INPUT} ${errors.name ? '!border-red-500' : ''}`} />
          </Field>
          <Field label={f.type} htmlFor="offer-type" error={errors.discountType} filled>
            <SelectMenu
              id="offer-type"
              variant="field"
              value={formData.discountType}
              onChange={setType}
              options={typeOptions}
              label={f.type}
              icon={isPercent ? FiPercent : FiDollarSign}
            />
          </Field>
          <Field label={valueLabel} htmlFor="offer-value" error={errors.discountValue} filled={formData.discountValue.length > 0}>
            <input id="offer-value" type="text" inputMode="decimal" value={formData.discountValue} autoComplete="off" aria-invalid={!!errors.discountValue} onChange={setValue} className={`${INPUT} ${errors.discountValue ? '!border-red-500' : ''}`} dir="ltr" />
          </Field>
          <Field label={f.start} htmlFor="offer-start" error={errors.startDate} filled={isValidDate(formData.startDate)}>
            <PickerSlot id="offer-start" selected={formData.startDate} onChange={setStart} showTimeSelect dateFormat="dd/MM/yyyy HH:mm" locale={dateLocale} autoComplete="off" popperProps={POPPER_PROPS} className={`${INPUT} ${errors.startDate ? '!border-red-500' : ''}`} />
          </Field>
          <Field label={f.end} htmlFor="offer-end" error={errors.endDate} filled={isValidDate(formData.endDate)}>
            <PickerSlot id="offer-end" selected={formData.endDate} onChange={setEnd} showTimeSelect minDate={formData.startDate || undefined} dateFormat="dd/MM/yyyy HH:mm" locale={dateLocale} autoComplete="off" popperProps={POPPER_PROPS} className={`${INPUT} ${errors.endDate ? '!border-red-500' : ''}`} />
          </Field>
          <Field label={descLabel} htmlFor="offer-desc" error={errors.description} filled={formData.description.length > 0} className="md:col-span-2">
            <textarea id="offer-desc" value={formData.description} maxLength={DESC_MAX} rows="3" aria-invalid={!!errors.description} onChange={setDesc} className={`${INPUT} resize-none ${errors.description ? '!border-red-500' : ''}`} />
          </Field>
          <div className="md:col-span-2">
            <BannerField
              x={X.banner}
              file={formData.image}
              existingUrl={editingOffer?.banner || null}
              removed={formData.removeImage}
              disabled={saving}
              onFile={setImage}
              onRemoveToggle={setRemoveImage}
            />
          </div>
        </div>

        <div className="nb-gray nb-line flex flex-shrink-0 gap-3 border-t-2 px-4 py-4 sm:px-6">
          <button type="button" onClick={onClose} className={`${BTN_MD} h-11 flex-1 uppercase rtl:tracking-normal`}>{f.cancel}</button>
          <button type="submit" disabled={saving} className={`${BTN_PRIMARY} h-11 flex-1 uppercase rtl:tracking-normal`}>
            {saving ? <FiRefreshCw size={13} className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <FiCheck size={13} aria-hidden="true" />}
            {submitLabel}
          </button>
        </div>
      </form>
    </Modal>
  );
});

const FilterOption = memo(({ value, label, active, hex, onSelect }) => {
  const click = useCallback(() => onSelect(value), [onSelect, value]);
  const style = useMemo(() => (active ? { background: hex, color: INK } : undefined), [active, hex]);
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={click}
      style={style}
      className={`${BTN} h-10 max-w-full px-3 text-[11px] !normal-case rtl:tracking-normal sm:h-9`}
    >
      <span className="truncate">{label}</span>
    </button>
  );
});

const FilterSection = memo(({ group }) => {
  const { id, title, hex, options, value, onChange } = group;
  const sectionStyle = useMemo(() => ({ borderInlineStart: `6px solid ${hex}` }), [hex]);
  const dotStyle = useMemo(() => ({ background: hex }), [hex]);
  return (
    <section className={`${PANEL} p-3`} style={sectionStyle} aria-labelledby={`flt-${id}`}>
      <div className="mb-2 flex items-center gap-2">
        <span className="nb-line block h-3 w-3 flex-shrink-0 border-2" style={dotStyle} aria-hidden="true" />
        <h4 id={`flt-${id}`} className="text-[11px] font-extrabold uppercase rtl:tracking-normal">{title}</h4>
      </div>
      <div role="radiogroup" aria-labelledby={`flt-${id}`} className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <FilterOption key={o.value} value={o.value} label={o.label} active={value === o.value} hex={hex} onSelect={onChange} />
        ))}
      </div>
    </section>
  );
});

const FilterDrawer = memo(({ title, note, groups, text, onReset, onClose }) => {
  useEscape(onClose);
  return (
    <Modal onClose={onClose}>
      <div data-panel role="dialog" aria-modal="true" aria-label={title} style={SAFE_AREA_STYLE} className="nb-card relative flex max-h-[94vh] w-full max-w-lg flex-col overflow-hidden">
        <div className="nb-gray nb-line flex flex-shrink-0 items-center justify-between gap-3 border-b-2 px-4 py-4 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <IconTile icon={FiFilter} tone="sky" className="h-9 w-9 flex-shrink-0" size={16} />
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold uppercase rtl:tracking-normal">{title}</h3>
              {note ? <p className="nb-muted mt-1 text-[10px] font-semibold">{note}</p> : null}
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label={text.close} className={`${BTN_ICON} flex-shrink-0`}><FiX size={15} /></button>
        </div>
        <div data-lenis-prevent className="slim-scroll min-h-0 flex-1 space-y-3 overflow-y-auto overflow-x-hidden px-4 py-4 sm:px-5">
          {groups.map((g) => <FilterSection key={g.id} group={g} />)}
        </div>
        <div className="nb-gray nb-line flex flex-shrink-0 gap-2.5 border-t-2 px-4 py-3 sm:px-5">
          <button type="button" onClick={onReset} className={`${BTN_MD} h-11 flex-1 uppercase rtl:tracking-normal`}>{text.reset}</button>
          <button type="button" onClick={onClose} className={`${BTN_PRIMARY} h-11 flex-1 uppercase rtl:tracking-normal`}>{text.done}</button>
        </div>
      </div>
    </Modal>
  );
});

const ShopOffers = () => {
  const darkMode = useDarkMode();
  const rawLoc = useShopLocale();
  const loc = useMemo(() => rawLoc, [rawLoc.language, rawLoc.L, rawLoc.fm, rawLoc.dir, rawLoc.font, rawLoc.isAr]);
  const { language, L, fm, dir, font, isAr } = loc;
  const t = L.offers;
  const tt = L.table;
  const nf = fm.number;
  const lang = isAr ? 'ar' : 'en';
  const X = EXTRA_TEXT[lang];

  useSmoothScroll();

  const pageRef = useRef(null);
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [ready, setReady] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [statusFilter, setStatusFilter] = useState('all');
  const [discountTypeFilter, setDiscountTypeFilter] = useState('all');
  const [validityFilter, setValidityFilter] = useState('all');
  const [valueFilter, setValueFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [showFilterPanel, setShowFilterPanel] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  const [showAddEdit, setShowAddEdit] = useState(false);
  const [editingOffer, setEditingOffer] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState(0);
  const [detailsId, setDetailsId] = useState(null);
  const [previewId, setPreviewId] = useState(null);
  const [busyIds, setBusyIds] = useState(() => new Set());

  const offersRef = useRef(offers);
  const inflight = useRef(new Set());
  const savingRef = useRef(false);
  const abortRef = useRef(null);
  const mountedRef = useRef(true);
  const locRef = useRef(loc);
  useEffect(() => { offersRef.current = offers; }, [offers]);
  useEffect(() => { locRef.current = loc; }, [loc]);
  useEffect(() => { document.title = t.docTitle; }, [t.docTitle]);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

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
    const warm = () => { importPicker().catch(noop); };
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(warm, { timeout: 2500 });
      return () => window.cancelIdleCallback?.(id);
    }
    const id = setTimeout(warm, 1200);
    return () => clearTimeout(id);
  }, []);

  const term = useDeferredValue(search).trim().toLowerCase();

  const fetchOffers = useCallback(async ({ silent = false } = {}) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    if (!silent) setLoading(true);
    try {
      const raw = await loadAllOffers(controller.signal);
      const data = normalizeOffers(raw);
      if (!controller.signal.aborted && mountedRef.current) {
        setOffers((prev) => mergeOffers(prev, data, inflight.current));
        setLastUpdated(new Date());
        setReady(true);
      }
    } catch (err) {
      if (!controller.signal.aborted && !silent) toast({ icon: 'error', title: locRef.current.L.offers.toasts.loadFail, text: errText(err) });
    } finally {
      if (!controller.signal.aborted && mountedRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOffers();
    return () => abortRef.current?.abort();
  }, [fetchOffers]);

  const handleEdit = useCallback((offer) => {
    setEditingOffer(offer);
    setFormData({
      name: cleanText(offer.name, NAME_MAX),
      description: cleanText(offer.description, DESC_MAX),
      discountValue: sanitizeNumber(offer.discountValue),
      discountType: offer.discountType === PERCENT ? PERCENT : FIXED,
      startDate: toDateOrNull(offer.startDate),
      endDate: toDateOrNull(offer.endDate),
      image: null,
      removeImage: false,
    });
    setFormErrors({});
    setShowAddEdit(true);
  }, []);

  const runOnOffer = useCallback(async (id, optimistic, rollback, request, successToast, failTitle) => {
    if (!isSafeId(id) || inflight.current.has(id)) return false;
    inflight.current.add(id);
    setBusyIds(new Set(inflight.current));
    setOffers(optimistic);
    try {
      await request();
      toast({ icon: 'success', ...successToast });
      inflight.current.delete(id);
      if (mountedRef.current) setBusyIds(new Set(inflight.current));
      fetchOffers({ silent: true });
      return true;
    } catch (err) {
      setOffers(rollback);
      toast({ icon: 'error', title: failTitle, text: errText(err) });
      return false;
    } finally {
      if (inflight.current.delete(id) && mountedRef.current) setBusyIds(new Set(inflight.current));
    }
  }, [fetchOffers]);

  const deleteOffer = useCallback(async (offerId) => {
    if (!isSafeId(offerId)) return;
    const offer = offersRef.current.find((o) => o.id === offerId);
    if (!offer) return;
    const { L: LL } = locRef.current;
    const x = LL.offers;
    let isConfirmed = false;
    try {
      ({ isConfirmed } = await confirmDialog({
        title: x.confirmDelete.title,
        text: x.confirmDelete.text,
        icon: 'warning',
        confirmButtonText: x.confirmDelete.yes,
        cancelButtonText: LL.table.cancel,
        confirmButtonColor: '#ef4444',
      }));
    } catch {
      toast({ icon: 'error', title: x.toasts.confirmFail, text: x.toasts.confirmFailText });
      return;
    }
    if (!isConfirmed) return;
    runOnOffer(
      offerId,
      (prev) => prev.filter((o) => o.id !== offerId),
      (prev) => (prev.some((o) => o.id === offerId) ? prev : [offer, ...prev]),
      () => api.delete(`${OFFERS_URL}/${encodeURIComponent(offerId)}`),
      { title: x.toasts.deleted, text: x.toasts.deletedText },
      x.toasts.deleteFail,
    );
  }, [runOnOffer]);

  const toggleOfferStatus = useCallback((offer) => {
    if (offer.status === 'EXPIRED') {
      handleEdit({ ...offer, endDate: null });
      return false;
    }
    const x = locRef.current.L.offers.toasts;
    const now = new Date();
    const stopping = offer.status === 'ACTIVE';
    const patch = stopping ? buildStopPatch(offer, now) : { startDate: toLocalIso(now) };
    const next = stopping ? 'EXPIRED' : 'ACTIVE';
    return runOnOffer(
      offer.id,
      (prev) => prev.map((o) => (o.id === offer.id ? { ...o, ...patch, status: next } : o)),
      (prev) => prev.map((o) => (o.id === offer.id ? offer : o)),
      () => api.put(`${OFFERS_URL}/${encodeURIComponent(offer.id)}`, patch),
      stopping
        ? { title: x.stopped, text: x.stoppedText }
        : { title: x.activated, text: x.activatedText },
      x.toggleFail,
    );
  }, [runOnOffer, handleEdit]);

  const handleSubmit = useCallback(async () => {
    if (savingRef.current) return;
    const { L: LL, isAr: ar2 } = locRef.current;
    const x = LL.offers;
    const bx = EXTRA_TEXT[ar2 ? 'ar' : 'en'];
    const errors = validateForm(formData, { ...x.validation, descRequired: bx.descRequired, percentMax: bx.percentMax });
    setFormErrors(errors);
    if (Object.keys(errors).length) return;
    if (editingOffer && !isSafeId(editingOffer.id)) return;
    savingRef.current = true;
    setSaving(true);
    setProgress(0);
    const onUploadProgress = (e) => {
      if (mountedRef.current && e.total) setProgress(Math.round((e.loaded / e.total) * 100));
    };
    const uploadConfig = { onUploadProgress, headers: MULTIPART };
    let imageError = null;
    try {
      const payload = buildPayload(formData);
      if (editingOffer) {
        const base = `${OFFERS_URL}/${encodeURIComponent(editingOffer.id)}`;
        await api.put(base, payload);
        if (formData.image) {
          try {
            await api.put(`${base}/image`, buildImageForm(formData.image), uploadConfig);
          } catch (err) {
            imageError = err;
          }
        } else if (formData.removeImage && editingOffer.banner) {
          try {
            await api.delete(`${base}/image`);
          } catch (err) {
            imageError = err;
          }
        }
        toast({ icon: 'success', title: x.toasts.edited, text: x.toasts.editedText });
      } else {
        if (formData.image) await api.post(OFFERS_URL, buildCreateForm(payload, formData.image), uploadConfig);
        else await api.post(OFFERS_URL, payload);
        toast({ icon: 'success', title: x.toasts.added, text: x.toasts.addedText });
      }
      if (imageError) toast({ icon: 'error', title: bx.banner.fail, text: errText(imageError) });
      setShowAddEdit(false);
      fetchOffers({ silent: true });
    } catch (err) {
      toast({ icon: 'error', title: x.toasts.saveFail, text: errText(err) });
    } finally {
      savingRef.current = false;
      if (mountedRef.current) {
        setSaving(false);
        setProgress(0);
      }
    }
  }, [formData, editingOffer, fetchOffers]);

  const index = useMemo(() => offers.map((o) => ({
    o,
    ts: toTs(o.startDate),
    end: toTs(o.endDate),
    value: num(o.discountValue),
    name: String(o.name || '').toLowerCase(),
    text: `${o.name || ''} ${o.description || ''}`.toLowerCase(),
  })), [offers]);

  const counts = useMemo(() => {
    const c = { all: offers.length, PERCENTAGE: 0, FIXED_AMOUNT: 0 };
    for (const o of offers) {
      c[o.status] = (c[o.status] || 0) + 1;
      if (o.discountType === PERCENT || o.discountType === FIXED) c[o.discountType] += 1;
    }
    return c;
  }, [offers]);

  const filtered = useMemo(() => {
    const now = Date.now();
    const validityTest = VALIDITY_TESTS[validityFilter] || null;
    const valueTest = VALUE_TESTS[valueFilter] || null;
    const list = [];
    for (const e of index) {
      const { o, text } = e;
      if (
        (statusFilter === 'all' || o.status === statusFilter)
        && (discountTypeFilter === 'all' || o.discountType === discountTypeFilter)
        && (!validityTest || validityTest(e, now))
        && (!valueTest || valueTest(e))
        && (!term || text.includes(term))
      ) list.push(e);
    }
    list.sort(SORTERS[sortBy] || SORTERS.newest);
    return list.map((e) => e.o);
  }, [index, statusFilter, discountTypeFilter, validityFilter, valueFilter, term, sortBy]);

  useEffect(() => { setCurrentPage(1); }, [statusFilter, discountTypeFilter, validityFilter, valueFilter, term, sortBy, rowsPerPage]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / rowsPerPage));
  const page = Math.min(currentPage, totalPages);
  const paginated = useMemo(() => filtered.slice((page - 1) * rowsPerPage, page * rowsPerPage), [filtered, page, rowsPerPage]);

  const showAllOffers = useCallback(() => { setStatusFilter('all'); setDiscountTypeFilter('all'); }, []);
  const showActiveOffers = useCallback(() => setStatusFilter('ACTIVE'), []);
  const showPercentOffers = useCallback(() => setDiscountTypeFilter(PERCENT), []);
  const showFixedOffers = useCallback(() => setDiscountTypeFilter(FIXED), []);

  const statCards = useMemo(() => [
    { key: 'total', label: t.stats.total.label, value: nf.format(counts.all), description: t.stats.total.desc, icon: FiTag, tone: 'am', onClick: showAllOffers },
    { key: 'active', label: t.stats.active.label, value: nf.format(counts.ACTIVE || 0), description: t.stats.active.desc, icon: FiCheckCircle, tone: 'em', onClick: showActiveOffers },
    { key: 'percent', label: t.stats.percent.label, value: nf.format(counts.PERCENTAGE), description: t.stats.percent.desc, icon: FiPercent, tone: 'sky', onClick: showPercentOffers },
    { key: 'fixed', label: t.stats.fixed.label, value: nf.format(counts.FIXED_AMOUNT), description: t.stats.fixed.desc, icon: FiDollarSign, tone: 'vi', onClick: showFixedOffers },
  ], [counts, t, nf, showAllOffers, showActiveOffers, showPercentOffers, showFixedOffers]);

  const sortOptions = useMemo(() => SORT_KEYS.map((k) => ({
    value: k,
    label: k === 'name' ? X.sortName : k === 'endSoon' ? X.sortEnd : t.sort[k],
  })), [t, X]);

  const filterGroups = useMemo(() => {
    const validityLabel = (k) => (k === 'all' ? X.vAll : k === 'endingSoon' ? X.vEnding : k === 'startingSoon' ? X.vStarting : X.vRecent);
    const valueLabel = (k) => {
      switch (k) {
        case 'all': return X.anyValue;
        case 'lt10': return `${X.under} ${nf.format(10)}`;
        case 'r10_50': return `${nf.format(10)}–${nf.format(50)}`;
        case 'r50_100': return `${nf.format(50)}–${nf.format(100)}`;
        default: return `${X.over} ${nf.format(100)}`;
      }
    };
    return [
      { id: 'sort', title: t.groups.sort, hex: GROUP_COLORS.sort, options: sortOptions, value: sortBy, onChange: setSortBy },
      { id: 'type', title: t.groups.type, hex: GROUP_COLORS.type, options: TYPE_KEYS.map((k) => ({ value: k, label: t.discountTypes[k] })), value: discountTypeFilter, onChange: setDiscountTypeFilter },
      { id: 'validity', title: X.groupValidity, hex: GROUP_COLORS.validity, options: VALIDITY_KEYS.map((k) => ({ value: k, label: validityLabel(k) })), value: validityFilter, onChange: setValidityFilter },
      { id: 'value', title: X.groupValue, hex: GROUP_COLORS.value, options: VALUE_KEYS.map((k) => ({ value: k, label: valueLabel(k) })), value: valueFilter, onChange: setValueFilter },
    ];
  }, [t, X, nf, sortOptions, sortBy, discountTypeFilter, validityFilter, valueFilter]);

  const filterText = useMemo(() => ({ reset: X.reset, done: X.done, close: X.close }), [X]);

  const detailsOffer = useMemo(() => (detailsId == null ? null : offers.find((o) => o.id === detailsId) || null), [offers, detailsId]);
  const previewOffer = useMemo(() => (previewId == null ? null : offers.find((o) => o.id === previewId) || null), [offers, previewId]);

  const handleDetails = useCallback((o) => setDetailsId(o.id), []);
  const closeDetails = useCallback(() => setDetailsId(null), []);
  const handlePreview = useCallback((o) => setPreviewId(o.id), []);
  const closePreview = useCallback(() => setPreviewId(null), []);
  const closeFilter = useCallback(() => setShowFilterPanel(false), []);
  const openFilter = useCallback(() => setShowFilterPanel(true), []);
  const openGuide = useCallback(() => setGuideOpen(true), []);
  const closeGuide = useCallback(() => setGuideOpen(false), []);
  const closeAddEdit = useCallback(() => { if (!savingRef.current) setShowAddEdit(false); }, []);
  const refresh = useCallback(() => fetchOffers(), [fetchOffers]);
  const handleCopy = useCallback(async (id) => {
    const x = locRef.current.L.offers.toasts;
    try {
      await navigator.clipboard.writeText(String(id));
      toast({ icon: 'success', title: x.copied, text: x.copiedText, timer: 2000 });
    } catch {
      toast({ icon: 'error', title: x.copyFail, text: x.copyFailText });
    }
  }, []);
  const openAdd = useCallback(() => {
    setEditingOffer(null); setFormData(EMPTY_FORM); setFormErrors({}); setShowAddEdit(true);
  }, []);
  const resetFilters = useCallback(() => {
    setDiscountTypeFilter('all');
    setValidityFilter('all');
    setValueFilter('all');
    setSortBy('newest');
  }, []);
  const clearAll = useCallback(() => {
    setSearch('');
    setStatusFilter('all');
    resetFilters();
  }, [resetFilters]);

  const toggleFromDetails = useCallback(() => {
    const o = offersRef.current.find((x) => x.id === detailsId);
    if (o) toggleOfferStatus(o);
    closeDetails();
  }, [detailsId, toggleOfferStatus, closeDetails]);
  const editFromDetails = useCallback(() => {
    const o = offersRef.current.find((x) => x.id === detailsId);
    if (o) handleEdit(o);
    closeDetails();
  }, [detailsId, handleEdit, closeDetails]);

  const toggleDateSort = useCallback(() => setSortBy((s) => (s === 'newest' ? 'oldest' : 'newest')), []);
  const toggleValueSort = useCallback(() => setSortBy((s) => (s === 'highest' ? 'lowest' : 'highest')), []);
  const onSearchChange = useCallback((e) => setSearch(sanitizeSearch(e.target.value)), []);

  const activeFilterCount = (discountTypeFilter !== 'all') + (validityFilter !== 'all') + (valueFilter !== 'all') + (sortBy !== 'newest');
  const from = filtered.length ? (page - 1) * rowsPerPage + 1 : 0;
  const to = Math.min(page * rowsPerPage, filtered.length);
  const skeletonRows = useMemo(() => Array.from({ length: Math.min(rowsPerPage, 8) }, (_, i) => i), [rowsPerPage]);
  const showSkeleton = loading && offers.length === 0;
  const isEmpty = !showSkeleton && paginated.length === 0;
  const narrowing = offers.length > 0;

  const rowProps = {
    loc,
    onDetails: handleDetails,
    onCopy: handleCopy,
    onToggle: toggleOfferStatus,
    onEdit: handleEdit,
    onDelete: deleteOffer,
    onPreview: handlePreview,
  };

  return (
    <div
      ref={pageRef}
      dir={dir}
      lang={language}
      style={font}
      className="nb-page mt-16 min-h-screen overflow-x-hidden pb-24 pt-5 text-start sm:pt-6 md:pb-6 lg:ps-52"
    >
      {STYLE_EL}
      <Defs3D />
      <Toaster darkMode={darkMode} />

      <div key={language} className="lang-fade mx-auto max-w-7xl space-y-4 px-3 sm:space-y-6 sm:px-6">
        <div data-intro className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <span className="nb-bar" aria-hidden="true" />
            <h1 className="mt-2 text-2xl font-extrabold leading-[1.15] tracking-tight rtl:tracking-normal sm:text-3xl">
              {t.title[0]}{t.title[1]}
            </h1>
            <p className="nb-muted mt-2 text-xs font-semibold">{t.subtitle}</p>
            {lastUpdated && (
              <p className="nb-muted mt-1 text-[11px] font-bold" role="status" aria-live="polite">
                {tpl(tt.lastUpdated, { t: fmt(fm.time, lastUpdated) })}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            <button type="button" onClick={refresh} aria-label={tt.refresh} title={tt.refresh} className={`${BTN_MD} h-11 uppercase rtl:tracking-normal md:h-10`}>
              <FiRefreshCw size={14} className={loading ? 'animate-spin motion-reduce:animate-none' : ''} aria-hidden="true" /> {tt.refresh}
            </button>
            <button type="button" onClick={openAdd} className={`${BTN_PRIMARY} hidden h-10 uppercase rtl:tracking-normal md:inline-flex`}>
              <FiPlus size={15} aria-hidden="true" /> {t.add}
            </button>
          </div>
        </div>

        <AnnouncementStrip x={X.guide} onOpen={openGuide} />

        <div data-intro className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4" aria-busy={!ready}>
          {ready
            ? statCards.map(({ key, onClick, ...s }) => (
              <button key={key} type="button" onClick={onClick} aria-label={`${s.label}: ${s.value}`} className="nb-focus block w-full text-start">
                <StatCard {...s} />
              </button>
            ))
            : STAT_SKELETONS.map((i) => <StatSkeleton key={i} />)}
        </div>

        <section data-intro className={`${CARD} min-w-0`}>
          <div className="nb-gray nb-line relative z-20 flex flex-col gap-2.5 border-b-2 p-3 sm:p-4 lg:flex-row lg:items-center">
            <div className="relative min-w-0 flex-1">
              <FiSearch className="nb-muted pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2" size={16} aria-hidden="true" />
              <input
                type="search"
                value={search}
                maxLength={SEARCH_MAX}
                autoComplete="off"
                spellCheck={false}
                enterKeyHint="search"
                aria-label={t.searchAria}
                placeholder={t.searchPlaceholder}
                onChange={onSearchChange}
                className="nb-input h-11 w-full ps-10 pe-3 text-base font-semibold sm:h-10 sm:text-sm"
              />
            </div>
            <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 sm:flex sm:flex-wrap sm:gap-2.5">
              <SelectMenu value={sortBy} options={sortOptions} onChange={setSortBy} label={t.groups.sort} icon={FiBarChart2} className="sm:min-w-[170px]" />
              <div className="min-w-0">
                <RowsDropdown value={rowsPerPage} onChange={setRowsPerPage} label={tt.rows} formatNumber={nf.format} />
              </div>
              <button type="button" onClick={openFilter} className={`${BTN_MD} relative h-11 uppercase rtl:tracking-normal sm:h-10`}>
                <FiFilter size={14} aria-hidden="true" /> <span className="hidden sm:inline">{tt.filter}</span>
                {activeFilterCount > 0 && (
                  <span className="nb-chip absolute -end-2 -top-2.5 !px-1.5" style={FILTER_BADGE}>{nf.format(activeFilterCount)}</span>
                )}
              </button>
            </div>
          </div>

          <div role="tablist" aria-label={t.tabsAria} data-lenis-prevent className="slim-scroll nb-line flex gap-2 overflow-x-auto border-b-2 p-2.5">
            {TABS.map((s) => (
              <TabBtn key={s} k={s} active={statusFilter === s} label={t.status[s]} count={ready ? nf.format(counts[s] || 0) : '…'} onSelect={setStatusFilter} />
            ))}
          </div>

          <div aria-busy={loading}>
            {showSkeleton && (
              <>
                <ul className="space-y-3 p-3 md:hidden">{MOBILE_SKELETONS.map((i) => <SkeletonCard key={i} />)}</ul>
                <div className="hidden md:block">
                  <table className="w-full min-w-[860px] border-collapse text-start">
                    <tbody className="nb-rows">{skeletonRows.map((i) => <SkeletonRow key={i} />)}</tbody>
                  </table>
                </div>
              </>
            )}

            {isEmpty && (
              <div className="px-6 py-12 sm:py-16">
                {narrowing ? (
                  <EmptyOffers
                    title={X.noMatch}
                    subtitle={X.noMatchHint}
                    action={<button type="button" onClick={clearAll} className={`${BTN_MD} h-11 px-4 text-xs uppercase rtl:tracking-normal`}>{X.clearFilters}</button>}
                  />
                ) : (
                  <EmptyOffers
                    title={t.empty.title}
                    subtitle={t.empty.sub}
                    action={<button type="button" onClick={openAdd} className={`${BTN_PRIMARY} h-11 px-4 text-xs uppercase rtl:tracking-normal`}><FiPlus size={14} aria-hidden="true" /> {t.add}</button>}
                  />
                )}
              </div>
            )}

            {!showSkeleton && !isEmpty && (
              <>
                <ul className="space-y-3 p-3 md:hidden">
                  {paginated.map((o) => <OfferCard key={o.id} offer={o} busy={busyIds.has(o.id)} {...rowProps} />)}
                </ul>
                <div data-lenis-prevent className="slim-scroll hidden max-h-[68vh] overflow-auto md:block">
                  <table className="w-full min-w-[860px] border-collapse text-start">
                    <thead className={HEAD_CLS}>
                      <tr>
                        <th scope="col" className={TH}>{t.columns.offer}</th>
                        <SortTh label={t.columns.discount} active={sortBy === 'highest' || sortBy === 'lowest'} dir={sortBy === 'lowest' ? 'asc' : 'desc'} onClick={toggleValueSort} />
                        <SortTh label={t.columns.validity} active={sortBy === 'newest' || sortBy === 'oldest'} dir={sortBy === 'oldest' ? 'asc' : 'desc'} onClick={toggleDateSort} />
                        <th scope="col" className={TH}>{t.columns.status}</th>
                        <th scope="col" className={TH}>{t.columns.actions}</th>
                      </tr>
                    </thead>
                    <tbody className="nb-rows">
                      {paginated.map((o) => <OfferRow key={o.id} offer={o} busy={busyIds.has(o.id)} {...rowProps} />)}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>

          {filtered.length > 0 && (
            <div className="nb-gray nb-line flex flex-col items-center justify-between gap-3 border-t-2 px-4 py-3 sm:flex-row">
              <p className="nb-muted text-xs font-semibold">
                {renderTpl(t.showing, {
                  range: <b className="tabular-nums" style={BOLD_STYLE}>{nf.format(from)}–{nf.format(to)}</b>,
                  total: <b className="tabular-nums" style={BOLD_STYLE}>{nf.format(filtered.length)}</b>,
                })}
              </p>
              {totalPages > 1 && <Pagination page={page} total={totalPages} onChange={setCurrentPage} labels={tt} formatNumber={nf.format} />}
            </div>
          )}
        </section>
      </div>

      <button
        type="button"
        onClick={openAdd}
        aria-label={t.add}
        style={FAB_STYLE}
        className={`${BTN_PRIMARY} fixed end-4 z-40 h-12 px-4 uppercase rtl:tracking-normal md:hidden`}
      >
        <FiPlus size={16} aria-hidden="true" /> {t.add}
      </button>

      {detailsOffer && (
        <OfferDetailsModal
          offer={detailsOffer}
          busy={busyIds.has(detailsOffer.id)}
          loc={loc}
          onClose={closeDetails}
          onCopy={handleCopy}
          onToggle={toggleFromDetails}
          onEdit={editFromDetails}
          onPreview={handlePreview}
        />
      )}

      {showFilterPanel && (
        <FilterDrawer
          title={t.filterTitle}
          note={t.filterNote}
          groups={filterGroups}
          text={filterText}
          onReset={resetFilters}
          onClose={closeFilter}
        />
      )}

      {showAddEdit && (
        <AddEditModal
          editingOffer={editingOffer}
          formData={formData}
          errors={formErrors}
          saving={saving}
          progress={progress}
          loc={loc}
          onChange={setFormData}
          onClose={closeAddEdit}
          onSubmit={handleSubmit}
        />
      )}

      {guideOpen && <GuideModal x={X.guide} lang={lang} onClose={closeGuide} />}

      {previewOffer?.banner && (
        <ImagePreviewModal
          url={previewOffer.banner}
          title={previewOffer.name || X.banner.preview}
          closeLabel={X.close}
          onClose={closePreview}
        />
      )}
    </div>
  );
};

export default memo(ShopOffers);