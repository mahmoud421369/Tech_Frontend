import React, {
  useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef, useId, useDeferredValue, memo,
} from 'react';
import {
  FiSearch, FiFilter, FiDownload, FiRefreshCw, FiCopy, FiHash, FiX, FiCheck, FiInfo, FiZap,
  FiDollarSign, FiCreditCard, FiTool, FiShoppingCart, FiCheckCircle, FiChevronDown, FiChevronLeft,
  FiChevronRight, FiCompass, FiActivity, FiList, FiBarChart2,
} from 'react-icons/fi';
import gsap from 'gsap';
import Lenis from 'lenis';
import api from '../common/api/api';
import { UI3D_CSS, Defs3D } from '../components/user/Ui3D';
import { EXTRAS_CSS, Toaster, toast } from '../components/user/UiExtras';
import {
  POLL_MS, SEARCH_MAX, BTN, BTN_MD, BTN_ICON, BTN_PRIMARY, CARD, PANEL, TH, SCROLL_CSS,
  toTs, fmt, num, formatPrice, tpl, renderTpl, sanitizeSearch, shortId, errText, upper,
  csvCell, useDarkMode, useEscape, useShopLocale,
  StatCard, RowsDropdown, SortTh, Pagination, IconTile,
} from '../components/shop/TableKit';
import { ensureShopAssets } from '../common/utils/shopFonts';

ensureShopAssets();

const INK = '#04261a';
const TYPE_META = {
  ORDER_PAYMENT: { icon: FiShoppingCart, hex: '#38bdf8', ink: INK },
  REPAIR_PAYMENT: { icon: FiTool, hex: '#fbbf24', ink: INK },
};
const FALLBACK_TYPE = { icon: FiDollarSign, hex: '#9ca3af', ink: INK };
const TYPE_STYLES = Object.fromEntries(Object.entries(TYPE_META).map(([k, m]) => [k, { background: m.hex, color: m.ink }]));
const FALLBACK_STYLE = { background: FALLBACK_TYPE.hex, color: FALLBACK_TYPE.ink };
const TABS = ['all', 'ORDER_PAYMENT', 'REPAIR_PAYMENT'];
const METHOD_KEYS = ['CASH', 'CARD', 'ONLINE'];
const SORT_KEYS = ['newest', 'oldest', 'highest', 'lowest'];
const RANGE_KEYS = ['all', 'today', 'week', 'month', 'quarter', 'year'];
const AMOUNT_KEYS = ['all', 'lt100', 'r100_500', 'r500_1000', 'gt1000'];
const SKELETON_COLS = [0, 1, 2, 3, 4];
const STAT_SKELETONS = [0, 1, 2, 3];
const MOBILE_SKELETONS = [0, 1, 2];
const ILLUSTRATION_ROWS = [58, 74, 90];
const COIN_Y = [132, 122, 112];
const DAY_MS = 86_400_000;
const RANGE_DAYS = { week: 7, month: 30, quarter: 90, year: 365 };
const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';
const SAFE_AREA_STYLE = Object.freeze({ paddingBottom: 'env(safe-area-inset-bottom, 0px)' });

const AMOUNT_TESTS = {
  all: null,
  lt100: (e) => e.price < 100,
  r100_500: (e) => e.price >= 100 && e.price < 500,
  r500_1000: (e) => e.price >= 500 && e.price < 1000,
  gt1000: (e) => e.price >= 1000,
};

const GROUP_COLORS = {
  sort: '#38bdf8',
  method: '#a78bfa',
  range: '#34d399',
  amount: '#fb7185',
};

const EXTRA_TEXT = {
  en: {
    groupAmount: 'Amount',
    quarter: 'Last 90 days',
    year: 'Last year',
    anyAmount: 'Any amount',
    under: 'Under',
    over: 'Over',
    reset: 'Reset',
    done: 'Done',
    close: 'Close',
    noMatch: 'No matching transactions',
    noMatchHint: 'Try different words or clear the filters.',
    clearFilters: 'Clear filters',
    guide: {
      bannerTitle: 'New: track your money faster',
      bannerText: 'See what you earned, find any payment in seconds, then take a quick tour of this page.',
      bannerBtn: 'Quick tour',
      title: 'Transactions guide',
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
    groupAmount: 'المبلغ',
    quarter: 'آخر 90 يومًا',
    year: 'آخر سنة',
    anyAmount: 'أي مبلغ',
    under: 'أقل من',
    over: 'أكثر من',
    reset: 'إعادة تعيين',
    done: 'تم',
    close: 'إغلاق',
    noMatch: 'لا توجد معاملات مطابقة',
    noMatchHint: 'جرّب كلمات أخرى أو امسح الفلاتر.',
    clearFilters: 'مسح الفلاتر',
    guide: {
      bannerTitle: 'جديد: تابع أموالك بسرعة',
      bannerText: 'اعرف ما كسبته، وابحث عن أي دفعة خلال ثوانٍ، ثم افتح جولة سريعة تشرح الصفحة.',
      bannerBtn: 'جولة سريعة',
      title: 'دليل المعاملات',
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
      title: 'Welcome to your transactions',
      what: 'Every payment your shop received, from orders and from repairs, in one list.',
      how: 'Know exactly how much came in, when, and how it was paid.',
    },
    ar: {
      title: 'أهلًا بك في معاملاتك',
      what: 'كل دفعة استلمها متجرك، من الطلبات ومن التصليحات، في قائمة واحدة.',
      how: 'تعرف بالضبط كم دخل، ومتى، وبأي طريقة تم الدفع.',
    },
  },
  {
    key: 'stats', art: 'stats', icon: FiActivity, tone: 'am',
    en: {
      title: 'Summary cards',
      what: 'Total earnings, repair earnings, sales earnings and the number of completed payments.',
      how: 'Tap the repair or sales card to show only those payments.',
    },
    ar: {
      title: 'بطاقات الملخص',
      what: 'إجمالي الأرباح وأرباح التصليحات وأرباح المبيعات وعدد المدفوعات المكتملة.',
      how: 'اضغط على بطاقة التصليحات أو المبيعات لعرض هذه الدفعات فقط.',
    },
  },
  {
    key: 'search', art: 'search', icon: FiSearch, tone: 'sky',
    en: {
      title: 'Search, sort and filters',
      what: 'Search by reference or type, sort by date or amount, and open Filters for method, period and amount range.',
      how: 'Find one payment, or check a single day or week, in seconds.',
    },
    ar: {
      title: 'البحث والترتيب والفلاتر',
      what: 'ابحث بالرقم المرجعي أو النوع، ورتّب حسب التاريخ أو المبلغ، وافتح الفلاتر لطريقة الدفع والفترة ونطاق المبلغ.',
      how: 'تجد دفعة معينة، أو تراجع يومًا أو أسبوعًا محددًا، خلال ثوانٍ.',
    },
  },
  {
    key: 'list', art: 'list', icon: FiList, tone: 'vi',
    en: {
      title: 'Payment list',
      what: 'Each payment shows its date, type, payment method, reference and amount. On phones every payment is a card.',
      how: 'Tabs separate order payments from repair payments.',
    },
    ar: {
      title: 'قائمة المدفوعات',
      what: 'تعرض كل دفعة تاريخها ونوعها وطريقة الدفع والرقم المرجعي والمبلغ. وعلى الهاتف تظهر كل دفعة كبطاقة.',
      how: 'تفصل التبويبات مدفوعات الطلبات عن مدفوعات التصليحات.',
    },
  },
  {
    key: 'copy', art: 'copy', icon: FiCopy, tone: 'ro',
    en: {
      title: 'Copy a reference',
      what: 'Tap the copy button next to a payment reference to copy it.',
      how: 'Paste it into a message to a customer or your records without retyping.',
    },
    ar: {
      title: 'نسخ الرقم المرجعي',
      what: 'اضغط زر النسخ بجانب الرقم المرجعي للدفعة لنسخه.',
      how: 'الصقه في رسالة لعميل أو في سجلاتك دون إعادة كتابته.',
    },
  },
  {
    key: 'export', art: 'export', icon: FiDownload, tone: 'te',
    en: {
      title: 'Export to CSV',
      what: 'Download the payments you are currently seeing as a CSV file that opens in Excel.',
      how: 'Filter first, then export. Good for accounting and monthly reports.',
    },
    ar: {
      title: 'التصدير إلى CSV',
      what: 'نزّل المدفوعات المعروضة حاليًا كملف CSV يفتح في إكسل.',
      how: 'صفِّ أولًا ثم صدّر. مناسب للمحاسبة والتقارير الشهرية.',
    },
  },
];

const ART = {
  intro: (
    <>
      <rect className="nb-il-shadow" x="52" y="30" width="84" height="100" />
      <rect className="nb-il-card" x="46" y="24" width="84" height="100" />
      <rect className="nb-il-accent" x="46" y="24" width="84" height="18" />
      {[52, 68, 84].map((y) => <rect key={y} className="nb-il-bar" x="56" y={y} width="62" height="6" />)}
      <rect className="nb-il-accent" x="56" y="102" width="62" height="12" />
      <g className="nb-float"><circle className="nb-il-amber" cx="180" cy="50" r="16" /><circle className="nb-il-dash" cx="180" cy="50" r="8" /></g>
      <g className="nb-float-b"><rect className="nb-il-vio" x="164" y="92" width="34" height="24" /></g>
    </>
  ),
  stats: (
    <>
      {[0, 1].map((r) => [0, 1].map((c) => (
        <g key={`${r}${c}`}>
          <rect className="nb-il-shadow" x={40 + c * 72 + 5} y={22 + r * 54 + 5} width="64" height="44" />
          <rect className="nb-il-card" x={40 + c * 72} y={22 + r * 54} width="64" height="44" />
          <rect className={['nb-il-accent', 'nb-il-amber', 'nb-il-sky', 'nb-il-vio'][r * 2 + c]} x={48 + c * 72} y={30 + r * 54} width="14" height="14" />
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
          <rect className={['nb-il-sky', 'nb-il-amber', 'nb-il-sky'][i]} x="40" y={y} width="30" height="14" />
          <rect className="nb-il-bar" x="80" y={y + 2} width="50" height="5" />
          <rect className="nb-il-bar" x="80" y={y + 10} width="30" height="4" />
          <rect className="nb-il-accent" x="144" y={y + 1} width="36" height="12" />
        </g>
      ))}
      <g className="nb-float"><rect className="nb-il-vio" x="196" y="76" width="26" height="22" /></g>
    </>
  ),
  copy: (
    <>
      <rect className="nb-il-shadow" x="56" y="50" width="100" height="48" />
      <rect className="nb-il-card" x="50" y="44" width="100" height="48" />
      <rect className="nb-il-bar" x="60" y="58" width="60" height="7" />
      <rect className="nb-il-bar" x="60" y="72" width="40" height="6" />
      <rect className="nb-il-shadow" x="108" y="74" width="60" height="40" />
      <rect className="nb-il-accent" x="102" y="68" width="60" height="40" />
      <rect className="nb-il-ink" x="112" y="80" width="38" height="6" />
      <rect className="nb-il-ink" x="112" y="92" width="26" height="6" />
      <g className="nb-float"><circle className="nb-il-amber" cx="200" cy="48" r="12" /></g>
    </>
  ),
  export: (
    <>
      <rect className="nb-il-shadow" x="52" y="24" width="90" height="100" />
      <rect className="nb-il-card" x="46" y="18" width="90" height="100" />
      {[30, 46, 62, 78].map((y) => (
        <g key={y}>
          <rect className="nb-il-bar" x="56" y={y} width="30" height="8" />
          <rect className="nb-il-bar" x="92" y={y} width="34" height="8" />
        </g>
      ))}
      <path className="nb-il-stroke" d="M174 56 v34 m-12 -12 l12 12 l12 -12" />
      <rect className="nb-il-accent" x="154" y="98" width="40" height="12" />
      <g className="nb-float"><circle className="nb-il-amber" cx="206" cy="34" r="11" /></g>
    </>
  ),
};

const SORTERS = {
  newest: (a, b) => b.ts - a.ts,
  oldest: (a, b) => a.ts - b.ts,
  highest: (a, b) => b.price - a.price,
  lowest: (a, b) => a.price - b.price,
};

const ILLUSTRATION_CSS = `
.nb-il-blob{fill:var(--nb-accent);opacity:.14}
.nb-il-shadow{fill:var(--nb-shadow)}
.nb-il-card{fill:var(--nb-card);stroke:var(--nb-line);stroke-width:2}
.nb-il-accent{fill:var(--nb-accent);stroke:var(--nb-line);stroke-width:2}
.nb-il-amber{fill:#facc15;stroke:var(--nb-line);stroke-width:2}
.nb-il-sky{fill:#22d3ee;stroke:var(--nb-line);stroke-width:2}
.nb-il-rose{fill:#fb7185;stroke:var(--nb-line);stroke-width:2}
.nb-il-vio{fill:#a78bfa;stroke:var(--nb-line);stroke-width:2}
.nb-il-bar{fill:var(--nb-gray)}
.nb-il-ink{fill:var(--nb-line)}
.nb-il-stroke{fill:none;stroke:var(--nb-line);stroke-width:2.5;stroke-linecap:round;stroke-linejoin:round}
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

const MOTION_CSS = `
.nb-focus:focus-visible{outline:3px solid var(--nb-accent);outline-offset:2px}
html.lenis,html.lenis body{height:auto}
.lenis.lenis-smooth{scroll-behavior:auto!important}
.lenis.lenis-stopped{overflow:hidden}
.lenis.lenis-smooth [data-lenis-prevent]{overscroll-behavior:contain}
`;

const PAGE_CSS = UI3D_CSS + EXTRAS_CSS + SCROLL_CSS + ILLUSTRATION_CSS + SKELETON_CSS + SHADOW_CSS + MOTION_CSS;
const STYLE_EL = <style>{PAGE_CSS}</style>;
const HEAD_CLS = 'sticky top-0 z-10 nb-gray shadow-[0_1px_0_0_var(--nb-line)]';
const CELL = 'whitespace-nowrap px-2.5 py-1.5';
const TAB_CHIP_OFF = { background: 'var(--nb-gray)' };
const FILTER_BADGE = { background: 'var(--nb-accent)', color: INK };
const BOLD_STYLE = { color: 'var(--nb-ink)' };
const SELECTED_STYLE = { background: 'var(--nb-btn)', color: 'var(--nb-on)' };
const ACCENT_EDGE = { borderInlineStart: '8px solid var(--nb-accent)' };

const noop = () => {};
const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const normMethod = (m) => { const v = upper(m); return v === 'CREDIT_CARD' ? 'CARD' : v; };
const pick = (reported, fallback) => (reported != null && Number.isFinite(Number(reported)) ? Number(reported) : fallback);
const prefersReduced = () => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(REDUCED_QUERY).matches;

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

const rangeStart = (key, now) => {
  if (key === 'today') {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }
  const days = RANGE_DAYS[key];
  return days ? now - days * DAY_MS : 0;
};

const toList = (data, kind) => {
  const raw = Array.isArray(data) ? data : data?.content;
  if (!Array.isArray(raw)) return [];
  const out = [];
  raw.forEach((x, i) => {
    if (!isPlainObject(x)) return;
    out.push({ ...x, paymentType: x.paymentType || kind, _kind: kind, _key: `${kind}-${x.id ?? x.paymentReference ?? i}` });
  });
  return out;
};

const replaceKind = (prev, kind, list) => {
  const other = prev.filter((x) => x._kind !== kind);
  return kind === 'REPAIR_PAYMENT' ? [...list, ...other] : [...other, ...list];
};

const Modal = memo(({ onClose, children }) => {
  useBodyLock();
  const ref = useRef(null);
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

const SelectMenu = memo(({ value, options, onChange, label, icon: Icon, align = 'start', className = '' }) => {
  const uid = useId();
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
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${uid}-list`}
        aria-label={label}
        onClick={() => (open ? setOpen(false) : openMenu())}
        className="nb-input nb-focus flex h-11 w-full min-w-0 cursor-pointer items-center justify-between gap-2 px-3 text-xs font-bold sm:h-10"
      >
        <span className="flex min-w-0 items-center gap-1.5">
          {Icon && <Icon size={14} className="flex-shrink-0" aria-hidden="true" />}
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
              className={`flex min-h-[42px] w-full items-center justify-between gap-2 px-3 text-start text-xs font-bold ${i === active && o.value !== value ? 'nb-gray' : ''}`}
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

const TransactionsIllustration = memo(() => (
  <svg viewBox="0 0 240 180" className="h-40 w-auto sm:h-48" role="presentation" aria-hidden="true" focusable="false">
    <defs>
      <path id="nb-il-spark" d="M0 -9 L2.5 -2.5 L9 0 L2.5 2.5 L0 9 L-2.5 2.5 L-9 0 L-2.5 -2.5 Z" />
    </defs>
    <ellipse className="nb-il-blob" cx="120" cy="104" rx="104" ry="68" />
    <rect className="nb-il-shadow" x="61" y="27" width="84" height="112" />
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
      {COIN_Y.map((y) => <rect key={y} className="nb-il-amber" x="162" y={y} width="48" height="10" />)}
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

const EmptyTransactions = memo(({ title, subtitle, action }) => (
  <div role="status" className="flex flex-col items-center gap-3 text-center">
    <TransactionsIllustration />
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
    <td className={CELL}>
      <div className="space-y-1.5">
        <div className="nb-sk nb-line h-2.5 w-20 border" />
        <div className="nb-sk nb-line h-2 w-12 border" />
      </div>
    </td>
    <td className={CELL}><div className="nb-sk nb-line h-5 w-24 border-2" /></td>
    <td className={CELL}><div className="nb-sk nb-line h-2.5 w-16 border" /></td>
    <td className={CELL}><div className="nb-sk nb-line h-2.5 w-28 border" /></td>
    <td className={CELL}><div className="nb-sk nb-line h-3 w-16 border" /></td>
  </tr>
));

const SkeletonCard = memo(() => (
  <li className={`${CARD} space-y-3 p-3.5`} aria-hidden="true">
    <div className="flex items-center justify-between gap-3">
      <div className="nb-sk nb-line h-5 w-28 border-2" />
      <div className="nb-sk nb-line h-5 w-20 border" />
    </div>
    <div className="nb-sk nb-line h-2.5 w-1/2 border" />
    <div className="nb-sk nb-line h-11 w-full border-2" />
  </li>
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

const TxnRow = memo(({ txn, loc, onCopy }) => {
  const { L, fm } = loc;
  const t = L.transactions;
  const meta = TYPE_META[txn.type] || FALLBACK_TYPE;
  const TypeIcon = meta.icon;
  const MethodIcon = txn.method === 'CASH' ? FiDollarSign : FiCreditCard;
  const copy = useCallback(() => onCopy(txn.reference), [onCopy, txn.reference]);
  return (
    <tr>
      <td className={CELL}>
        <p className="text-xs font-extrabold leading-tight">
          {fmt(fm.date, txn.paidAt)} <span className="nb-muted text-[10px] font-semibold">{fmt(fm.time, txn.paidAt)}</span>
        </p>
      </td>
      <td className={CELL}>
        <span className="nb-chip !normal-case" style={TYPE_STYLES[txn.type] || FALLBACK_STYLE}>
          <TypeIcon size={12} aria-hidden="true" /> {t.types[txn.type] || txn.type || '—'}
        </span>
      </td>
      <td className={CELL}>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold">
          <MethodIcon size={12} className="nb-ic" aria-hidden="true" />
          {t.method[txn.method] || txn.method || '—'}
        </span>
      </td>
      <td className={CELL}>
        <div className="flex items-center gap-1.5">
          <FiHash size={12} className="nb-muted" aria-hidden="true" />
          <span dir="ltr" className="text-[11px] font-bold tabular-nums">{txn.reference}</span>
          <button type="button" title={t.copyAria} aria-label={t.copyAria} onClick={copy} className="nb-muted hover:text-[color:var(--nb-accent)]"><FiCopy size={11} /></button>
        </div>
      </td>
      <td className={`${CELL} text-xs font-extrabold tabular-nums`}>
        {formatPrice(txn.amount, L.table.price, fm.number)}
      </td>
    </tr>
  );
});

const TxnCard = memo(({ txn, loc, onCopy }) => {
  const { L, fm } = loc;
  const t = L.transactions;
  const meta = TYPE_META[txn.type] || FALLBACK_TYPE;
  const TypeIcon = meta.icon;
  const MethodIcon = txn.method === 'CASH' ? FiDollarSign : FiCreditCard;
  const copy = useCallback(() => onCopy(txn.reference), [onCopy, txn.reference]);
  return (
    <li className={`${CARD} space-y-3 p-3.5`}>
      <div className="flex items-start justify-between gap-3">
        <span className="nb-chip !normal-case" style={TYPE_STYLES[txn.type] || FALLBACK_STYLE}>
          <TypeIcon size={12} aria-hidden="true" /> {t.types[txn.type] || txn.type || '—'}
        </span>
        <p className="text-lg font-extrabold leading-tight tabular-nums">{formatPrice(txn.amount, L.table.price, fm.number)}</p>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-extrabold leading-tight">
          {fmt(fm.date, txn.paidAt)} <span className="nb-muted text-[10px] font-semibold">{fmt(fm.time, txn.paidAt)}</span>
        </p>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold">
          <MethodIcon size={12} className="nb-ic" aria-hidden="true" />
          {t.method[txn.method] || txn.method || '—'}
        </span>
      </div>
      <button type="button" onClick={copy} title={t.copyAria} aria-label={t.copyAria} className={`${BTN} h-11 w-full min-w-0 justify-between px-3 text-[11px]`}>
        <span className="flex min-w-0 items-center gap-1.5">
          <FiHash size={13} className="nb-muted flex-shrink-0" aria-hidden="true" />
          <span dir="ltr" className="truncate font-bold tabular-nums">{txn.reference}</span>
        </span>
        <FiCopy size={14} className="flex-shrink-0" aria-hidden="true" />
      </button>
    </li>
  );
});

const ModalHeader = memo(({ icon, tone, title, children, onClose, closeLabel }) => (
  <div className="nb-gray nb-line flex flex-shrink-0 items-center justify-between gap-3 border-b-2 px-4 py-4 sm:px-5">
    <div className="flex min-w-0 items-center gap-2.5">
      <IconTile icon={icon} tone={tone} className="h-9 w-9 flex-shrink-0" size={16} />
      <div className="min-w-0">
        <h3 className="text-sm font-extrabold uppercase rtl:tracking-normal">{title}</h3>
        {children}
      </div>
    </div>
    {onClose && <button type="button" onClick={onClose} aria-label={closeLabel} className={`${BTN_ICON} flex-shrink-0`}><FiX size={15} /></button>}
  </div>
));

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
        <ModalHeader icon={FiFilter} tone="sky" title={title} onClose={onClose} closeLabel={text.close}>
          {note ? <p className="nb-muted mt-1 text-[10px] font-semibold">{note}</p> : null}
        </ModalHeader>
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

const Transactions = () => {
  const darkMode = useDarkMode();
  const rawLoc = useShopLocale();
  const loc = useMemo(() => rawLoc, [rawLoc.language, rawLoc.L, rawLoc.fm, rawLoc.dir, rawLoc.font, rawLoc.isAr]);
  const { language, L, fm, dir, font, isAr } = loc;
  const t = L.transactions;
  const tt = L.table;
  const nf = fm.number;
  const lang = isAr ? 'ar' : 'en';
  const X = EXTRA_TEXT[lang];

  useSmoothScroll();

  const pageRef = useRef(null);
  const [rows, setRows] = useState([]);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [ready, setReady] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [typeFilter, setTypeFilter] = useState('all');
  const [methodFilter, setMethodFilter] = useState('all');
  const [dateRange, setDateRange] = useState('all');
  const [amountFilter, setAmountFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [showFilterPanel, setShowFilterPanel] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  const abortRef = useRef(null);
  const mountedRef = useRef(true);
  const locRef = useRef(loc);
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

  const term = useDeferredValue(search).trim().toLowerCase();

  const fetchAll = useCallback(async ({ silent = false } = {}) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const { signal } = controller;
    const live = () => !signal.aborted && mountedRef.current;
    if (!silent) setLoading(true);

    let failure = null;
    const load = (kind, url) => api.get(url, { signal }).then((res) => {
      if (!live()) return;
      const list = toList(res.data, kind);
      setRows((prev) => replaceKind(prev, kind, list));
      setLastUpdated(new Date());
      setLoading(false);
    }).catch((err) => {
      if (live()) failure = err;
    });

    await Promise.all([
      api.get('/api/shops/payments/financial-report', { signal }).then((res) => {
        if (live() && isPlainObject(res.data)) setReport(res.data);
      }).catch(noop),
      load('REPAIR_PAYMENT', '/api/shops/payments/repairs'),
      load('ORDER_PAYMENT', '/api/shops/payments/orders'),
    ]);
    if (!live()) return;

    if (!silent && failure) {
      toast({ icon: 'error', title: locRef.current.L.transactions.toasts.partialFail, text: errText(failure) });
    }
    setLoading(false);
    setReady(true);
  }, []);

  useEffect(() => {
    fetchAll();
    const iv = setInterval(() => { if (!document.hidden) fetchAll({ silent: true }); }, POLL_MS);
    return () => { clearInterval(iv); abortRef.current?.abort(); };
  }, [fetchAll]);

  const index = useMemo(() => rows.map((r) => {
    const type = upper(r.paymentType);
    const method = normMethod(r.paymentMethod);
    const reference = String(r.paymentReference || shortId(r.id) || '—');
    return {
      txn: { key: r._key, paidAt: r.paidAt, type, method, reference, amount: num(r.amount) },
      ts: toTs(r.paidAt),
      price: num(r.amount),
      text: [reference, r.details, t.types[type], t.method[method]].filter(Boolean).join(' ').toLowerCase(),
    };
  }), [rows, t.types, t.method]);

  const counts = useMemo(() => {
    const c = { all: index.length };
    for (const { txn } of index) c[txn.type] = (c[txn.type] || 0) + 1;
    return c;
  }, [index]);

  const stats = useMemo(() => {
    let total = 0; let repair = 0; let order = 0;
    for (const { txn } of index) {
      total += txn.amount;
      if (txn.type === 'REPAIR_PAYMENT') repair += txn.amount;
      else if (txn.type === 'ORDER_PAYMENT') order += txn.amount;
    }
    return {
      total: pick(report?.totalEarnings, total),
      repair: pick(report?.repairEarnings, repair),
      order: pick(report?.salesEarnings, order),
    };
  }, [report, index]);

  const filtered = useMemo(() => {
    const since = rangeStart(dateRange, Date.now());
    const amountTest = AMOUNT_TESTS[amountFilter] || null;
    const list = [];
    for (const e of index) {
      if (
        (typeFilter === 'all' || e.txn.type === typeFilter)
        && (methodFilter === 'all' || e.txn.method === methodFilter)
        && (!since || e.ts >= since)
        && (!amountTest || amountTest(e))
        && (!term || e.text.includes(term))
      ) list.push(e);
    }
    list.sort(SORTERS[sortBy] || SORTERS.newest);
    return list.map((e) => e.txn);
  }, [index, typeFilter, methodFilter, dateRange, amountFilter, term, sortBy]);

  useEffect(() => { setCurrentPage(1); }, [typeFilter, methodFilter, dateRange, amountFilter, term, sortBy, rowsPerPage]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / rowsPerPage));
  const page = Math.min(currentPage, totalPages);
  const paginated = useMemo(() => filtered.slice((page - 1) * rowsPerPage, page * rowsPerPage), [filtered, page, rowsPerPage]);
  const skeletonRows = useMemo(() => Array.from({ length: Math.min(rowsPerPage, 8) }, (_, i) => i), [rowsPerPage]);

  const showAllTypes = useCallback(() => setTypeFilter('all'), []);
  const showRepairs = useCallback(() => setTypeFilter('REPAIR_PAYMENT'), []);
  const showOrders = useCallback(() => setTypeFilter('ORDER_PAYMENT'), []);

  const statCards = useMemo(() => [
    { key: 'total', label: t.stats.total.label, value: formatPrice(stats.total, tt.price, nf), description: t.stats.total.desc, icon: FiDollarSign, tone: 'em', onClick: showAllTypes },
    { key: 'repair', label: t.stats.repair.label, value: formatPrice(stats.repair, tt.price, nf), description: t.stats.repair.desc, icon: FiTool, tone: 'am', onClick: showRepairs },
    { key: 'sales', label: t.stats.sales.label, value: formatPrice(stats.order, tt.price, nf), description: t.stats.sales.desc, icon: FiShoppingCart, tone: 'sky', onClick: showOrders },
    { key: 'done', label: t.stats.done.label, value: nf.format(counts.all), description: t.stats.done.desc, icon: FiCheckCircle, tone: 'vi', onClick: showAllTypes },
  ], [stats, counts.all, t, tt, nf, showAllTypes, showRepairs, showOrders]);

  const handleCopy = useCallback(async (value) => {
    const x = locRef.current.L.transactions.toasts;
    try {
      await navigator.clipboard.writeText(String(value));
      toast({ icon: 'success', title: x.copied, text: x.copiedText, timer: 2000 });
    } catch {
      toast({ icon: 'error', title: x.copyFail, text: x.copyFailText });
    }
  }, []);

  const exportToCSV = useCallback(() => {
    const { L: LL, fm: ff } = locRef.current;
    const x = LL.transactions;
    if (!filtered.length) { toast({ icon: 'info', title: x.toasts.noData }); return; }
    const header = [x.csv.date, x.csv.type, x.csv.method, x.csv.ref, x.csv.amount];
    const body = filtered.map((r) => [
      csvCell(fmt(ff.date, r.paidAt)),
      csvCell(x.types[r.type] || r.type),
      csvCell(x.method[r.method] || r.method),
      csvCell(r.reference),
      num(r.amount),
    ].join(','));
    const csv = `\uFEFF${[header.map(csvCell).join(','), ...body].join('\r\n')}`;
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `transactions_${new Date().toISOString().slice(0, 10)}.csv`;
    a.rel = 'noopener';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [filtered]);

  const resetFilters = useCallback(() => {
    setMethodFilter('all');
    setDateRange('all');
    setAmountFilter('all');
    setSortBy('newest');
  }, []);
  const clearAll = useCallback(() => {
    setSearch('');
    setTypeFilter('all');
    resetFilters();
  }, [resetFilters]);
  const closeFilter = useCallback(() => setShowFilterPanel(false), []);
  const openFilter = useCallback(() => setShowFilterPanel(true), []);
  const openGuide = useCallback(() => setGuideOpen(true), []);
  const closeGuide = useCallback(() => setGuideOpen(false), []);
  const refresh = useCallback(() => fetchAll(), [fetchAll]);
  const handleSearch = useCallback((e) => setSearch(sanitizeSearch(e.target.value)), []);
  const toggleDateSort = useCallback(() => setSortBy((s) => (s === 'newest' ? 'oldest' : 'newest')), []);
  const toggleAmountSort = useCallback(() => setSortBy((s) => (s === 'highest' ? 'lowest' : 'highest')), []);

  const sortOptions = useMemo(() => SORT_KEYS.map((k) => ({ value: k, label: t.sort[k] })), [t]);

  const filterGroups = useMemo(() => {
    const rangeLabel = (k) => (k === 'quarter' ? X.quarter : k === 'year' ? X.year : t.ranges[k]);
    const amountLabel = (k) => {
      switch (k) {
        case 'all': return X.anyAmount;
        case 'lt100': return `${X.under} ${nf.format(100)}`;
        case 'r100_500': return `${nf.format(100)}–${nf.format(500)}`;
        case 'r500_1000': return `${nf.format(500)}–${nf.format(1000)}`;
        default: return `${X.over} ${nf.format(1000)}`;
      }
    };
    return [
      { id: 'sort', title: t.groups.sort, hex: GROUP_COLORS.sort, options: sortOptions, value: sortBy, onChange: setSortBy },
      { id: 'method', title: t.groups.method, hex: GROUP_COLORS.method, options: [{ value: 'all', label: t.methodAll }, ...METHOD_KEYS.map((k) => ({ value: k, label: t.method[k] }))], value: methodFilter, onChange: setMethodFilter },
      { id: 'range', title: t.groups.range, hex: GROUP_COLORS.range, options: RANGE_KEYS.map((k) => ({ value: k, label: rangeLabel(k) })), value: dateRange, onChange: setDateRange },
      { id: 'amount', title: X.groupAmount, hex: GROUP_COLORS.amount, options: AMOUNT_KEYS.map((k) => ({ value: k, label: amountLabel(k) })), value: amountFilter, onChange: setAmountFilter },
    ];
  }, [t, X, nf, sortOptions, sortBy, methodFilter, dateRange, amountFilter]);

  const filterText = useMemo(() => ({ reset: X.reset, done: X.done, close: X.close }), [X]);

  const activeFilterCount = (methodFilter !== 'all') + (dateRange !== 'all') + (amountFilter !== 'all') + (sortBy !== 'newest');
  const from = filtered.length ? (page - 1) * rowsPerPage + 1 : 0;
  const to = Math.min(page * rowsPerPage, filtered.length);
  const showSkeleton = loading && rows.length === 0;
  const isEmpty = !showSkeleton && paginated.length === 0;
  const narrowing = rows.length > 0;

  return (
    <div
      ref={pageRef}
      dir={dir}
      lang={language}
      style={font}
      className="nb-page mt-16 min-h-screen overflow-x-hidden py-5 text-start sm:py-6 lg:ps-52"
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
          <div className="grid w-full grid-cols-[auto_1fr] items-center gap-2 sm:flex sm:w-auto sm:gap-2.5">
            <button type="button" onClick={refresh} aria-label={tt.refresh} title={tt.refresh} className={`${BTN_MD} h-11 px-3 uppercase rtl:tracking-normal md:h-10`}>
              <FiRefreshCw size={14} className={loading ? 'animate-spin motion-reduce:animate-none' : ''} aria-hidden="true" />
              <span className="hidden sm:inline">{tt.refresh}</span>
            </button>
            <button type="button" onClick={exportToCSV} className={`${BTN_PRIMARY} h-11 uppercase rtl:tracking-normal md:h-10`}>
              <FiDownload size={14} aria-hidden="true" /> {t.export}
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
                onChange={handleSearch}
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
              <TabBtn key={s} k={s} active={typeFilter === s} label={t.tabs[s]} count={ready ? nf.format(counts[s] || 0) : '…'} onSelect={setTypeFilter} />
            ))}
          </div>

          <div aria-busy={loading}>
            {showSkeleton && (
              <>
                <ul className="space-y-3 p-3 md:hidden">{MOBILE_SKELETONS.map((i) => <SkeletonCard key={i} />)}</ul>
                <div className="hidden md:block">
                  <table className="w-full min-w-[760px] border-collapse text-start">
                    <tbody className="nb-rows">{skeletonRows.map((i) => <SkeletonRow key={i} />)}</tbody>
                  </table>
                </div>
              </>
            )}

            {isEmpty && (
              <div className="px-6 py-12 sm:py-16">
                {narrowing ? (
                  <EmptyTransactions
                    title={X.noMatch}
                    subtitle={X.noMatchHint}
                    action={<button type="button" onClick={clearAll} className={`${BTN_MD} h-11 px-4 text-xs uppercase rtl:tracking-normal`}>{X.clearFilters}</button>}
                  />
                ) : (
                  <EmptyTransactions title={t.empty.title} subtitle={t.empty.sub} />
                )}
              </div>
            )}

            {!showSkeleton && !isEmpty && (
              <>
                <ul className="space-y-3 p-3 md:hidden">
                  {paginated.map((r) => <TxnCard key={r.key} txn={r} loc={loc} onCopy={handleCopy} />)}
                </ul>
                <div data-lenis-prevent className="slim-scroll hidden max-h-[68vh] overflow-auto md:block">
                  <table className="w-full min-w-[760px] border-collapse text-start">
                    <thead className={HEAD_CLS}>
                      <tr>
                        <SortTh label={t.columns.date} active={sortBy === 'newest' || sortBy === 'oldest'} dir={sortBy === 'oldest' ? 'asc' : 'desc'} onClick={toggleDateSort} />
                        <th scope="col" className={TH}>{t.columns.type}</th>
                        <th scope="col" className={TH}>{t.columns.method}</th>
                        <th scope="col" className={TH}>{t.columns.ref}</th>
                        <SortTh label={t.columns.amount} active={sortBy === 'highest' || sortBy === 'lowest'} dir={sortBy === 'lowest' ? 'asc' : 'desc'} onClick={toggleAmountSort} />
                      </tr>
                    </thead>
                    <tbody className="nb-rows">
                      {paginated.map((r) => <TxnRow key={r.key} txn={r} loc={loc} onCopy={handleCopy} />)}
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

      {guideOpen && <GuideModal x={X.guide} lang={lang} onClose={closeGuide} />}
    </div>
  );
};

export default memo(Transactions);