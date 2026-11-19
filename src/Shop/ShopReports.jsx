import React, {
  useState, useEffect, useLayoutEffect, useMemo, useRef, useCallback, memo,
} from "react";
import { useNavigate } from "react-router-dom";
import {
  FiShoppingBag, FiTool, FiStar, FiTarget, FiBarChart2, FiRefreshCw, FiChevronLeft,
  FiChevronRight, FiAlertCircle, FiActivity, FiPieChart, FiInfo, FiX, FiCompass,
  FiCheckCircle, FiFilter, FiZap, FiCalendar,
} from "react-icons/fi";
import gsap from "gsap";
import Lenis from "lenis";
import { fetchPerformance } from "../common/api/shopReports";
import useAuthStore from "../common/store/Auth";
import { UI3D_CSS, Defs3D } from "../components/user/Ui3D";
import { EXTRAS_CSS, Toaster } from "../components/user/UiExtras";
import {
  SCROLL_CSS, useDarkMode, useShopLocale, useEscape, EmptyIllustration,
} from "../components/shop/TableKit";
import {
  LocaleCtx, useL, getFmt, toNum, pctOf, useMoney, useDateRange, useRangeResource,
  Panel, Metric, Delta, Meter, BreakdownRow, DateFilter, ScoreCard, InsightList,
  RetryBlock, SkeletonBlock,
} from "../components/shop/DashboardKit";
import { pickReportText } from "../components/shop/reportsText.js";
import { ensureShopAssets } from "../common/utils/shopFonts";

ensureShopAssets();

const DASHBOARD_PATH = "/shop/dashboard";
const LOGIN_PATH = "/login";
const TAB_KEYS = Object.freeze(["orders", "repairs"]);
const TAB_ICON = Object.freeze({ orders: FiShoppingBag, repairs: FiTool });
const STARS = Object.freeze([5, 4, 3, 2, 1]);
const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";
const TONES = Object.freeze({ sky: "#22d3ee", am: "#facc15", ro: "#fb7185", em: "#34d399", te: "#2dd4bf", vi: "#a78bfa" });
const SAFE_AREA_STYLE = Object.freeze({ paddingBottom: "env(safe-area-inset-bottom, 0px)" });
const GOOD = "text-emerald-600 dark:text-emerald-300";
const BAD = "text-red-500";

const PG_CSS = `
.pg{--pg-bg:#f9fafb;--pg-card:#ffffff;--pg-ink:#04261a;--pg-muted:#4b6b5c;--pg-line:#04261a;--pg-shadow:#04261a;--pg-gray:#e8ebe9;--pg-dot:#04261a;--pg-accent:#10b981;--pg-btn:#059669;--pg-on:#ffffff;color:var(--pg-ink)}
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
.pg-tile{display:inline-flex;align-items:center;justify-content:center;flex:none;border:2px solid var(--pg-line);background:var(--pg-accent);color:#04261a}
.pg-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;background:var(--pg-card);color:var(--pg-ink);border:2px solid var(--pg-line);box-shadow:1px 1px 0 var(--pg-shadow);font-weight:700;cursor:pointer;white-space:nowrap;touch-action:manipulation;transition:transform .12s ease,box-shadow .12s ease}
.pg-btn:hover:not(:disabled){transform:translate(-1px,-1px);box-shadow:2px 2px 0 var(--pg-shadow)}
.pg-btn:active:not(:disabled){transform:translate(1px,1px);box-shadow:0 0 0 var(--pg-shadow)}
.pg-btn:disabled{opacity:.45;cursor:not-allowed}
.pg-btn-a,.pg-btn[aria-selected="true"],.pg-btn[aria-expanded="true"]{background:var(--pg-btn);color:var(--pg-on)}
.pg-btn:focus-visible,.pg-focus:focus-visible{outline:3px solid var(--pg-accent);outline-offset:2px}
.pg-scroll{scrollbar-width:thin;scrollbar-color:var(--pg-accent) transparent}
.pg-scroll::-webkit-scrollbar{width:6px;height:6px}
.pg-scroll::-webkit-scrollbar-thumb{background:var(--pg-accent);border:1px solid var(--pg-line)}
@keyframes pgFade{from{opacity:0}to{opacity:1}}
@keyframes pgIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@keyframes pgFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
.pg-fade{animation:pgFade .2s ease-out both}
.pg-in{animation:pgIn .22s ease-out both}
.pg-float{animation:pgFloat 3.4s ease-in-out infinite}
.pg-float-b{animation:pgFloat 4.2s ease-in-out infinite reverse}
@media (prefers-reduced-motion:reduce){.pg-btn{transition:none}.pg-fade,.pg-in,.pg-float,.pg-float-b{animation:none}}
.il-blob{fill:var(--pg-accent);opacity:.14}
.il-card{fill:var(--pg-card);stroke:var(--pg-line);stroke-width:2}
.il-acc{fill:var(--pg-accent);stroke:var(--pg-line);stroke-width:2}
.il-amb{fill:#facc15;stroke:var(--pg-line);stroke-width:2}
.il-rose{fill:#fb7185;stroke:var(--pg-line);stroke-width:2}
.il-sky{fill:#22d3ee;stroke:var(--pg-line);stroke-width:2}
.il-vio{fill:#a78bfa;stroke:var(--pg-line);stroke-width:2}
.il-bar{fill:var(--pg-gray)}
.il-ink{fill:var(--pg-line)}
.il-sh{fill:var(--pg-shadow)}
.il-ln{fill:none;stroke:var(--pg-line);stroke-width:2.5;stroke-linecap:square;stroke-linejoin:round}
.il-dash{fill:none;stroke:var(--pg-muted);stroke-width:1.6;stroke-dasharray:3 3}
`;
const PAGE_CSS = UI3D_CSS + EXTRAS_CSS + SCROLL_CSS + PG_CSS + ".nb-page .nb-ul{text-decoration:none!important}";
const STYLE_EL = <style>{PAGE_CSS}</style>;

const UI_TEXT = {
  ar: {
    bannerTitle: "جديد: افهم أداء متجرك في مكان واحد",
    bannerText: "تقييم عام، رضا العملاء، وتفاصيل الطلبات والتصليحات. افتح جولة سريعة تشرح كل قسم.",
    bannerBtn: "جولة سريعة",
    guideTitle: "دليل التقارير",
    what: "ماذا ترى هنا",
    how: "كيف يفيدك",
    prev: "السابق",
    next: "التالي",
    done: "فهمت",
    close: "إغلاق",
    stepOf: "الخطوة {n} من {total}",
    steps: "خطوات الدليل",
  },
  en: {
    bannerTitle: "New: understand your shop performance in one place",
    bannerText: "Overall score, customer satisfaction, and orders and repairs in detail. Open a quick tour of every section.",
    bannerBtn: "Quick tour",
    guideTitle: "Reports guide",
    what: "What you see",
    how: "How it helps you",
    prev: "Back",
    next: "Next",
    done: "Got it",
    close: "Close",
    stepOf: "Step {n} of {total}",
    steps: "Guide steps",
  },
};

const GUIDE = [
  {
    key: "intro", art: "intro", icon: FiCompass, tone: "em",
    ar: {
      title: "أهلًا بك في التقارير",
      what: "تحليل مفصل لأداء متجرك: الطلبات والتصليحات ورضا العملاء، لأي فترة زمنية تختارها.",
      how: "تفهم ما الذي يجلب لك الدخل وأين يمكنك التحسين، بدل التخمين.",
    },
    en: {
      title: "Welcome to Reports",
      what: "A detailed analysis of your shop: orders, repairs and customer satisfaction, for any date range you choose.",
      how: "Understand what brings you income and where you can improve, instead of guessing.",
    },
  },
  {
    key: "filter", art: "filter", icon: FiFilter, tone: "ro",
    ar: {
      title: "فلتر التاريخ والتحديث",
      what: "اختر تاريخ بداية ونهاية أو نطاقًا جاهزًا، ثم اضغط تحديث لجلب أحدث الأرقام. يظهر وقت آخر تحديث أعلى الصفحة.",
      how: "قارن الأسبوع الحالي بالماضي، أو الشهر بالشهر السابق، وتأكد أن الأرقام حديثة.",
    },
    en: {
      title: "Date filter and refresh",
      what: "Pick a start and end date or a ready-made range, then refresh to load the latest numbers. The last update time is shown at the top.",
      how: "Compare this week with last week, or this month with the previous one, and be sure the numbers are current.",
    },
  },
  {
    key: "score", art: "score", icon: FiTarget, tone: "vi",
    ar: {
      title: "التقييم العام",
      what: "درجة واحدة تلخص صحة متجرك بناءً على المبيعات والطلبات والتصليحات ورضا العملاء.",
      how: "نظرة سريعة تخبرك هل أنت في الطريق الصحيح. تابع الدرجة مع الوقت لترى أثر قراراتك.",
    },
    en: {
      title: "Overall score",
      what: "One score that sums up your shop's health from sales, orders, repairs and customer satisfaction.",
      how: "A quick check that you are on the right track. Follow it over time to see the effect of your decisions.",
    },
  },
  {
    key: "stars", art: "stars", icon: FiStar, tone: "am",
    ar: {
      title: "رضا العملاء",
      what: "متوسط التقييم وعدد المراجعات وتوزيع النجوم، مع نسبة الإيجابي والسلبي ومؤشر الرضا ومؤشر التوصية ونسبة الرد على المراجعات.",
      how: "تعرف هل عملاؤك سعداء ولماذا. الرد على المراجعات وإصلاح الشكاوى المتكررة يرفع تقييمك ويجلب عملاء جدد.",
    },
    en: {
      title: "Customer satisfaction",
      what: "Average rating, number of reviews and star distribution, plus positive and negative share, satisfaction and recommendation scores and review response rate.",
      how: "Learn whether your customers are happy and why. Replying to reviews and fixing repeated complaints raises your rating and brings new customers.",
    },
  },
  {
    key: "insights", art: "insights", icon: FiZap, tone: "te",
    ar: {
      title: "ملاحظات ذكية",
      what: "قائمة اقتراحات قصيرة وواضحة مبنية على بياناتك، مثل ارتفاع الإلغاء أو بطء التصليح.",
      how: "تعطيك خطوات عملية تبدأ بها اليوم دون الحاجة لتحليل الأرقام بنفسك.",
    },
    en: {
      title: "Smart insights",
      what: "A short list of clear suggestions based on your data, such as rising cancellations or slow repairs.",
      how: "Gives you practical steps to start with today, without analysing the numbers yourself.",
    },
  },
  {
    key: "orders", art: "orders", icon: FiShoppingBag, tone: "sky",
    ar: {
      title: "تبويب الطلبات",
      what: "إجمالي الطلبات مقارنة بالفترة السابقة، ومتوسط قيمة الطلب، ونسبتا الإكمال والإلغاء، والعملاء الجدد والمتكررون، وتوزيع حالات الطلبات.",
      how: "تعرف كم تربح من كل طلب، وهل يعود عملاؤك، وأين تضيع الطلبات بسبب الإلغاء.",
    },
    en: {
      title: "Orders tab",
      what: "Total orders compared with the previous period, average order value, completion and cancellation rates, new and returning customers and the status breakdown.",
      how: "See how much you earn per order, whether customers come back, and where orders are lost to cancellations.",
    },
  },
  {
    key: "repairs", art: "repairs", icon: FiTool, tone: "ro",
    ar: {
      title: "تبويب التصليحات",
      what: "إجمالي التصليحات، ومتوسط زمن الإنجاز، ونسبتا الإكمال والإلغاء، وتوزيع الحالات، وإيراد التصليحات مقارنة بالفترة السابقة.",
      how: "تعرف سرعة فريقك وأرباح قسم الصيانة، فتقلل زمن الانتظار وتزيد رضا العملاء.",
    },
    en: {
      title: "Repairs tab",
      what: "Total repairs, average turnaround time, completion and cancellation rates, status breakdown and repair revenue compared with the previous period.",
      how: "See how fast your team works and how much repairs earn, so you can cut waiting time and raise satisfaction.",
    },
  },
];

const ART = {
  intro: (
    <>
      <rect className="il-sh" x="46" y="26" width="132" height="96" />
      <rect className="il-card" x="40" y="20" width="132" height="96" />
      <rect className="il-acc" x="40" y="20" width="132" height="16" />
      <rect className="il-ink" x="48" y="25" width="28" height="5" />
      <rect className="il-acc" x="52" y="96" width="12" height="12" />
      <rect className="il-acc" x="70" y="84" width="12" height="24" />
      <rect className="il-acc" x="88" y="90" width="12" height="18" />
      <rect className="il-acc" x="106" y="74" width="12" height="34" />
      <polyline className="il-ln" points="52,70 78,58 100,64 124,46 160,40" />
      <g className="pg-float"><circle className="il-amb" cx="190" cy="52" r="14" /><circle className="il-dash" cx="190" cy="52" r="7" /></g>
      <g className="pg-float-b"><rect className="il-vio" x="184" y="92" width="30" height="22" /><rect className="il-bar" x="190" y="99" width="18" height="4" /></g>
    </>
  ),
  filter: (
    <>
      <rect className="il-sh" x="30" y="40" width="150" height="52" />
      <rect className="il-card" x="24" y="34" width="150" height="52" />
      <rect className="il-bar" x="38" y="56" width="122" height="8" />
      <rect className="il-acc" x="62" y="56" width="70" height="8" />
      <rect className="il-card" x="54" y="50" width="14" height="20" />
      <rect className="il-card" x="126" y="50" width="14" height="20" />
      <g className="pg-float"><circle className="il-amb" cx="198" cy="96" r="16" /><path className="il-ln" d="M190 96 a8 8 0 1 1 3 6 M190 90 v6 h6" /></g>
      <rect className="il-sky" x="40" y="104" width="48" height="12" />
    </>
  ),
  score: (
    <>
      <circle className="il-sh" cx="94" cy="76" r="48" />
      <circle className="il-card" cx="90" cy="72" r="48" />
      <path className="il-ln" style={{ stroke: "var(--pg-accent)", strokeWidth: 12 }} d="M52 98 A44 44 0 1 1 128 98" />
      <path className="il-ln" d="M90 72 L112 50" />
      <circle className="il-ink" cx="90" cy="72" r="6" />
      <rect className="il-card" x="150" y="40" width="64" height="12" />
      <rect className="il-acc" x="156" y="44" width="20" height="4" />
      <rect className="il-card" x="150" y="60" width="64" height="12" />
      <rect className="il-amb" x="156" y="64" width="30" height="4" />
      <g className="pg-float"><path className="il-amb" d="M30 36 l4 -10 l4 10 l10 4 l-10 4 l-4 10 l-4 -10 l-10 -4 z" /></g>
    </>
  ),
  stars: (
    <>
      <rect className="il-sh" x="30" y="26" width="160" height="98" />
      <rect className="il-card" x="24" y="20" width="160" height="98" />
      {[0, 1, 2, 3, 4].map((i) => (
        <path key={i} className={i < 4 ? "il-amb" : "il-bar"} style={i < 4 ? undefined : { stroke: "var(--pg-line)", strokeWidth: 2 }} transform={`translate(${46 + i * 28} 42)`} d="M0 -12 L3.5 -4 L12 -3 L5.5 3 L7.5 12 L0 7.5 L-7.5 12 L-5.5 3 L-12 -3 L-3.5 -4 Z" />
      ))}
      {[[62, 96], [48, 80], [30, 64]].map(([w, y], i) => (
        <g key={y}><rect className="il-bar" x="38" y={y - 20} width="120" height="7" /><rect className={i === 0 ? "il-acc" : i === 1 ? "il-amb" : "il-rose"} x="38" y={y - 20} width={w + 40 - i * 10} height="7" /></g>
      ))}
      <g className="pg-float"><circle className="il-rose" cx="204" cy="50" r="12" /><path className="il-ln" d="M198 52 q6 6 12 0" /></g>
    </>
  ),
  insights: (
    <>
      {[26, 62, 98].map((y, i) => (
        <g key={y}>
          <rect className="il-sh" x="46" y={y + 5} width="140" height="28" />
          <rect className="il-card" x="40" y={y} width="140" height="28" />
          <circle className={i === 0 ? "il-acc" : i === 1 ? "il-amb" : "il-rose"} cx="58" cy={y + 14} r="8" />
          <rect className="il-bar" x="74" y={y + 7} width="80" height="5" />
          <rect className="il-bar" x="74" y={y + 17} width="52" height="4" />
        </g>
      ))}
      <g className="pg-float"><path className="il-amb" d="M204 26 a14 14 0 1 1 -10 24 v8 h-8 v-8 a14 14 0 0 1 18 -24 z" /><rect className="il-ink" x="190" y="62" width="14" height="5" /></g>
    </>
  ),
  orders: (
    <>
      <rect className="il-sh" x="30" y="24" width="160" height="98" />
      <rect className="il-card" x="24" y="18" width="160" height="98" />
      <rect className="il-sky" x="34" y="28" width="46" height="26" />
      <rect className="il-amb" x="88" y="28" width="46" height="26" />
      <rect className="il-acc" x="142" y="28" width="34" height="26" />
      <rect className="il-bar" x="34" y="66" width="142" height="8" />
      <rect className="il-acc" x="34" y="66" width="86" height="8" />
      <rect className="il-bar" x="34" y="82" width="142" height="8" />
      <rect className="il-rose" x="34" y="82" width="34" height="8" />
      <rect className="il-bar" x="34" y="98" width="142" height="8" />
      <rect className="il-amb" x="34" y="98" width="52" height="8" />
      <g className="pg-float"><rect className="il-vio" x="190" y="66" width="28" height="26" /><path className="il-ln" d="M196 72 q8 -8 16 0" /></g>
    </>
  ),
  repairs: (
    <>
      <rect className="il-sh" x="30" y="24" width="150" height="98" />
      <rect className="il-card" x="24" y="18" width="150" height="98" />
      <circle className="il-amb" cx="68" cy="66" r="26" />
      <circle className="il-card" cx="68" cy="66" r="10" />
      {[0, 45, 90, 135].map((a) => <rect key={a} className="il-ink" x="64" y="34" width="8" height="64" transform={`rotate(${a} 68 66)`} opacity=".18" />)}
      <rect className="il-bar" x="108" y="38" width="56" height="6" />
      <rect className="il-acc" x="108" y="38" width="40" height="6" />
      <rect className="il-bar" x="108" y="56" width="56" height="6" />
      <rect className="il-sky" x="108" y="56" width="26" height="6" />
      <rect className="il-bar" x="108" y="74" width="56" height="6" />
      <rect className="il-rose" x="108" y="74" width="12" height="6" />
      <g className="pg-float-b"><ellipse className="il-amb" cx="204" cy="86" rx="20" ry="6" /><rect className="il-amb" x="184" y="86" width="40" height="10" /><ellipse className="il-amb" cx="204" cy="96" rx="20" ry="6" /></g>
    </>
  ),
};

const rateTone = (rate, goodAbove) => (toNum(rate) >= goodAbove ? GOOD : BAD);
const asObj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : null);
const own = (o, k) => (o && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : 0);
const clampPct = (v) => Math.min(100, Math.max(0, toNum(v)));
const tpl = (str, vars) => String(str).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");
const prefersReduced = () => typeof window !== "undefined" && !!window.matchMedia && window.matchMedia(REDUCED_QUERY).matches;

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
    document.body.style.overflow = "hidden";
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

const GuideArt = memo(({ kind, className = "" }) => (
  <svg viewBox="0 0 240 140" className={className} role="presentation" aria-hidden="true" focusable="false">
    <ellipse className="il-blob" cx="120" cy="76" rx="108" ry="58" />
    {ART[kind] || ART.intro}
  </svg>
));

const Overlay = memo(({ onClose, children }) => {
  useBodyLock();
  const ref = useRef(null);
  useLayoutEffect(() => {
    if (prefersReduced() || !ref.current) return undefined;
    const panel = ref.current.querySelector("[data-panel]");
    if (!panel) return undefined;
    const tween = gsap.fromTo(
      panel,
      { autoAlpha: 0, y: 20, scale: 0.97 },
      { autoAlpha: 1, y: 0, scale: 1, duration: 0.26, ease: "power3.out", clearProps: "transform,opacity,visibility" },
    );
    return () => { tween.kill(); };
  }, []);
  return (
    <div ref={ref} className="pg fixed inset-0 z-[1000] flex items-end justify-center p-0 sm:items-center sm:p-4">
      <div className="pg-fade absolute inset-0 bg-black/60" onClick={onClose} aria-hidden="true" />
      {children}
    </div>
  );
});

const GuideModal = memo(({ x, lang, onClose }) => {
  useEscape(onClose);
  const [step, setStep] = useState(0);
  const total = GUIDE.length;
  const s = GUIDE[step];
  const c = s[lang] || s.ar;
  const Icon = s.icon;
  const prev = useCallback(() => setStep((i) => Math.max(0, i - 1)), []);
  const next = useCallback(() => setStep((i) => Math.min(GUIDE.length - 1, i + 1)), []);
  const last = step === total - 1;

  return (
    <Overlay onClose={onClose}>
      <div data-panel role="dialog" aria-modal="true" aria-label={x.guideTitle} style={SAFE_AREA_STYLE} className="pg-card relative flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden">
        <div className="pg-gray pg-line flex flex-shrink-0 items-center justify-between gap-3 border-b-2 px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="pg-tile h-9 w-9" style={{ background: TONES.em }}><FiCompass size={16} aria-hidden="true" /></span>
            <div className="min-w-0">
              <h3 className="truncate text-sm font-extrabold uppercase">{x.guideTitle}</h3>
              <p className="pg-muted text-[11px] font-bold tabular-nums">{tpl(x.stepOf, { n: step + 1, total })}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label={x.close} className="pg-btn h-9 w-9 flex-shrink-0"><FiX size={15} aria-hidden="true" /></button>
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
                <p className="pg-muted mb-1 text-[11px] font-extrabold uppercase">{x.what}</p>
                <p className="text-xs font-semibold leading-relaxed sm:text-sm">{c.what}</p>
              </div>
              <div className="pg-dot p-3" style={{ borderColor: "var(--pg-accent)" }}>
                <p className="mb-1 flex items-center gap-1.5 text-[11px] font-extrabold uppercase">
                  <FiCheckCircle size={13} className="text-[var(--pg-accent)]" aria-hidden="true" /> {x.how}
                </p>
                <p className="text-xs font-semibold leading-relaxed sm:text-sm">{c.how}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="pg-line flex flex-shrink-0 flex-wrap items-center justify-between gap-3 border-t-2 px-4 py-3 sm:px-5">
          <div role="group" aria-label={x.steps} className="flex items-center gap-1.5">
            {GUIDE.map((g, i) => (
              <button
                key={g.key}
                type="button"
                aria-label={tpl(x.stepOf, { n: i + 1, total })}
                aria-current={i === step ? "step" : undefined}
                onClick={() => setStep(i)}
                className="pg-focus pg-line h-3 border-2 transition-all motion-reduce:transition-none"
                style={{ width: i === step ? 28 : 12, background: i === step ? "var(--pg-accent)" : "var(--pg-gray)" }}
              />
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={prev} disabled={step === 0} className="pg-btn h-11 px-3 text-xs uppercase md:h-10">
              <FiChevronLeft size={14} className="rtl:rotate-180" aria-hidden="true" /> {x.prev}
            </button>
            {last ? (
              <button type="button" onClick={onClose} className="pg-btn pg-btn-a h-11 px-4 text-xs uppercase md:h-10">{x.done}</button>
            ) : (
              <button type="button" onClick={next} className="pg-btn pg-btn-a h-11 px-4 text-xs uppercase md:h-10">
                {x.next} <FiChevronRight size={14} className="rtl:rotate-180" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>
    </Overlay>
  );
});

const AnnouncementStrip = memo(({ x, onOpen }) => (
  <section data-intro aria-label={x.bannerTitle} className="pg-card flex items-center gap-3 overflow-hidden px-3 py-3 sm:px-4" style={{ borderInlineStart: "8px solid var(--pg-accent)" }}>
    <span className="pg-tile hidden h-10 w-10 sm:inline-flex" style={{ background: TONES.am }}><FiBarChart2 size={18} aria-hidden="true" /></span>
    <div className="min-w-0 flex-1">
      <p className="text-xs font-extrabold leading-snug sm:text-sm">{x.bannerTitle}</p>
      <p className="pg-muted mt-0.5 line-clamp-2 text-[11px] font-semibold leading-relaxed sm:text-xs">{x.bannerText}</p>
    </div>
    <button type="button" onClick={onOpen} aria-label={x.bannerBtn} title={x.bannerBtn} className="pg-btn pg-btn-a h-11 flex-shrink-0 px-3 text-xs uppercase md:h-10">
      <FiInfo size={16} aria-hidden="true" />
      <span className="hidden sm:inline">{x.bannerBtn}</span>
    </button>
  </section>
));

const EmptyBlock = memo(({ text, className = "" }) => (
  <div role="status" className={`flex h-full flex-col items-center justify-center gap-1 py-2 text-center ${className}`}>
    <EmptyIllustration className="h-28 w-auto max-h-full" />
    <p className="pg-muted text-[11px] font-extrabold uppercase">{text}</p>
  </div>
));

const Tabs = memo(({ value, onChange, labels, ariaLabel }) => {
  const refs = useRef({});
  const onKeyDown = useCallback((e, i) => {
    let next = null;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (i + 1) % TAB_KEYS.length;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (i - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = TAB_KEYS.length - 1;
    if (next === null) return;
    e.preventDefault();
    onChange(TAB_KEYS[next]);
    refs.current[TAB_KEYS[next]]?.focus();
  }, [onChange]);

  return (
    <div role="tablist" aria-label={ariaLabel} className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
      {TAB_KEYS.map((k, i) => {
        const Icon = TAB_ICON[k];
        return (
          <button
            key={k}
            ref={(el) => { refs.current[k] = el; }}
            id={`tab-${k}`}
            role="tab"
            type="button"
            aria-selected={value === k}
            aria-controls={`panel-${k}`}
            tabIndex={value === k ? 0 : -1}
            onClick={() => onChange(k)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className="pg-btn h-12 px-5 text-xs uppercase md:h-10"
          >
            <Icon size={14} aria-hidden="true" /> {labels[k]}
          </button>
        );
      })}
    </div>
  );
});

const Stars = memo(({ value }) => {
  const full = Math.round(Math.max(0, Math.min(5, toNum(value))));
  return (
    <span className="text-amber-400" aria-hidden="true" dir="ltr">
      {"★".repeat(full)}<span className="opacity-25">{"★".repeat(5 - full)}</span>
    </span>
  );
});

const SatisfactionPanel = memo(({ data }) => {
  const { r, f } = useL();
  const s = r.satisfaction;
  const total = Math.max(0, toNum(data?.totalReviews));
  const dist = asObj(data?.ratingDistribution);
  const change = toNum(data?.ratingChange);

  return (
    <Panel title={s.title} subtitle={s.subtitle} icon={FiStar} className="h-full">
      {!data || total === 0 ? <EmptyBlock text={s.empty} /> : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-4">
            <p className="text-4xl font-extrabold tabular-nums">{f.dec.format(toNum(data.averageRating))}</p>
            <div className="min-w-0">
              <Stars value={data.averageRating} />
              <p className="pg-muted text-[11px] font-semibold tabular-nums">{f.num.format(total)} {s.reviews}</p>
              <p className="text-[11px] font-extrabold tabular-nums">
                <span className="pg-muted">{s.previous}: {f.dec.format(toNum(data.previousAverageRating))} </span>
                <span className={change >= 0 ? GOOD : BAD} dir="ltr">({change >= 0 ? "+" : "-"}{f.dec.format(Math.abs(change))})</span>
              </p>
            </div>
          </div>

          <div>
            <p className="pg-muted mb-2 text-[11px] font-bold uppercase">{s.distribution}</p>
            <ul className="space-y-1.5">
              {STARS.map((star) => {
                const count = toNum(own(dist, String(star)));
                const pct = clampPct(pctOf(count, total));
                return (
                  <li key={star} className="flex items-center gap-2 text-xs font-bold tabular-nums">
                    <span className="w-7 text-end" dir="ltr">{star}★</span>
                    <Meter pct={pct} color={star >= 4 ? "#34d399" : star === 3 ? "#fbbf24" : "#ef4444"} className="h-2.5 flex-1" />
                    <span className="w-9 text-end">{f.num.format(count)}</span>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <Metric label={s.positive} value={`${f.pct.format(toNum(data.positiveRate))}%`} tone={GOOD} />
            <Metric label={s.negative} value={`${f.pct.format(toNum(data.negativeRate))}%`} tone={toNum(data.negativeRate) > 15 ? BAD : ""} />
            <Metric label={s.csat} value={`${f.pct.format(toNum(data.satisfactionScore))}%`} tone={rateTone(data.satisfactionScore, 70)} />
            <Metric label={s.nps} value={<span dir="ltr">{f.pct.format(toNum(data.netPromoterScore))}</span>} tone={toNum(data.netPromoterScore) >= 0 ? GOOD : BAD} />
            <div className="col-span-2">
              <Metric label={s.response} value={`${f.pct.format(toNum(data.reviewResponseRate))}%`} />
            </div>
          </div>
        </div>
      )}
    </Panel>
  );
});

const OrdersTab = memo(({ data }) => {
  const { r, f } = useL();
  const money = useMoney();
  const c = r.orders;
  const total = Math.max(0, toNum(data.totalOrders));

  const rows = useMemo(() => [
    { key: "completed", label: c.completed, count: toNum(data.completedOrders), color: "#34d399" },
    { key: "pending", label: c.pending, count: toNum(data.pendingOrders), color: "#f59e0b" },
    { key: "cancelled", label: c.cancelled, count: toNum(data.cancelledOrders), color: "#ef4444" },
  ].map((x) => ({ ...x, pct: clampPct(pctOf(x.count, total)) })), [data, c, total]);

  const pct = (v) => `${f.pct.format(toNum(v))}%`;

  return (
    <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-3">
      <Panel title={c.title} icon={FiActivity} className="lg:col-span-2">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          <Metric label={c.total} value={f.num.format(total)} extra={<Delta value={data.ordersPercentChange} />} />
          <Metric label={c.previous} value={f.num.format(toNum(data.previousTotalOrders))} />
          <Metric label={c.avgValue} value={money(data.averageOrderValue)} />
          <Metric label={c.completionRate} value={pct(data.completionRate)} tone={rateTone(data.completionRate, 70)} />
          <Metric label={c.cancellationRate} value={pct(data.cancellationRate)} tone={toNum(data.cancellationRate) > 15 ? BAD : ""} />
          <Metric label={c.unique} value={f.num.format(toNum(data.uniqueCustomers))} />
          <Metric label={c.repeat} value={f.num.format(toNum(data.repeatCustomers))} />
          <Metric label={c.repeatRate} value={pct(data.repeatCustomerRate)} tone={rateTone(data.repeatCustomerRate, 20)} />
        </div>
      </Panel>

      <Panel title={c.breakdown} icon={FiPieChart}>
        {total === 0 ? <EmptyBlock text={r.common.noData} /> : (
          <ul className="space-y-2.5">{rows.map((row) => <BreakdownRow key={row.key} row={row} />)}</ul>
        )}
      </Panel>
    </div>
  );
});

const RepairsTab = memo(({ data }) => {
  const { r, f } = useL();
  const money = useMoney();
  const c = r.repairs;
  const total = Math.max(0, toNum(data.totalRepairs));
  const rev = asObj(data.revenue);
  const diff = toNum(rev?.difference);

  const rows = useMemo(() => [
    { key: "completed", label: c.completed, count: toNum(data.completedRepairs), color: "#34d399" },
    { key: "progress", label: c.inProgress, count: toNum(data.inProgressRepairs), color: "#3b82f6" },
    { key: "cancelled", label: c.cancelled, count: toNum(data.cancelledRepairs), color: "#ef4444" },
  ].map((x) => ({ ...x, pct: clampPct(pctOf(x.count, total)) })), [data, c, total]);

  const pct = (v) => `${f.pct.format(toNum(v))}%`;

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-3">
        <Panel title={c.title} icon={FiActivity} className="lg:col-span-2">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            <Metric label={c.total} value={f.num.format(total)} extra={<Delta value={data.repairsPercentChange} />} />
            <Metric label={c.previous} value={f.num.format(toNum(data.previousTotalRepairs))} />
            <Metric label={c.turnaround} value={`${f.pct.format(toNum(data.averageTurnaroundHours))} ${c.hours}`} />
            <Metric label={c.completionRate} value={pct(data.completionRate)} tone={rateTone(data.completionRate, 70)} />
            <Metric label={c.cancellationRate} value={pct(data.cancellationRate)} tone={toNum(data.cancellationRate) > 15 ? BAD : ""} />
            <Metric label={c.inProgress} value={f.num.format(toNum(data.inProgressRepairs))} />
          </div>
        </Panel>

        <Panel title={c.breakdown} icon={FiPieChart}>
          {total === 0 ? <EmptyBlock text={r.common.noData} /> : (
            <ul className="space-y-2.5">{rows.map((row) => <BreakdownRow key={row.key} row={row} />)}</ul>
          )}
        </Panel>
      </div>

      <Panel title={c.revenue} icon={FiBarChart2}>
        {!rev ? <EmptyBlock text={r.common.noData} /> : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <Metric label={c.revenueTotal} value={money(rev.totalSales)} extra={<Delta value={rev.percentChange} />} />
            <Metric label={c.revenuePrevious} value={money(rev.previousSales)} />
            <Metric label={c.revenueDiff} value={<span dir="ltr">{diff >= 0 ? "+" : "-"}{money(Math.abs(diff))}</span>} tone={diff >= 0 ? GOOD : BAD} />
          </div>
        )}
      </Panel>
    </div>
  );
});

const ShopReports = ({ darkMode: darkModeProp }) => {
  const navigate = useNavigate();
  const accessToken = useAuthStore((s) => s.accessToken);
  const hookDark = useDarkMode();
  const darkMode = darkModeProp ?? hookDark;
  const loc = useShopLocale();
  const { language, L, dir, font } = loc;
  const isAr = loc.isAr ?? language === "ar";
  const lang = language === "en" ? "en" : "ar";
  const t = L.dashboard;
  const r = pickReportText(loc);
  const x = UI_TEXT[lang];
  const f = getFmt(L.locale || (isAr ? "ar-EG" : "en-US"));
  const fontFamily = font?.fontFamily;
  const ctx = useMemo(() => ({ t, r, f, fontFamily, darkMode }), [t, r, f, fontFamily, darkMode]);

  useSmoothScroll();

  useEffect(() => { document.title = r.docTitle; }, [r.docTitle]);
  useEffect(() => { if (!accessToken) navigate(LOGIN_PATH, { replace: true }); }, [accessToken, navigate]);

  const pageRef = useRef(null);
  const range = useDateRange(t);
  const report = useRangeResource(fetchPerformance, range.applied);
  const [tab, setTab] = useState("orders");
  const [guideOpen, setGuideOpen] = useState(false);
  const changeTab = useCallback((k) => { if (TAB_KEYS.includes(k)) setTab(k); }, []);
  const goDashboard = useCallback(() => navigate(DASHBOARD_PATH), [navigate]);
  const openGuide = useCallback(() => setGuideOpen(true), []);
  const closeGuide = useCallback(() => setGuideOpen(false), []);

  const raw = report.data;
  const data = useMemo(() => {
    const d = asObj(raw);
    if (!d) return null;
    return { ...d, orders: asObj(d.orders), repairs: asObj(d.repairs), satisfaction: asObj(d.satisfaction) };
  }, [raw]);

  const first = report.loading && !data;

  const tabContent = useMemo(() => {
    if (!data) return null;
    if (tab === "orders") return data.orders ? <OrdersTab data={data.orders} /> : <EmptyBlock text={r.common.noData} />;
    return data.repairs ? <RepairsTab data={data.repairs} /> : <EmptyBlock text={r.common.noData} />;
  }, [data, tab, r.common.noData]);

  useLayoutEffect(() => {
    if (!accessToken || !pageRef.current || prefersReduced()) return undefined;
    const ctxG = gsap.context(() => {
      gsap.from("[data-intro]", {
        autoAlpha: 0,
        y: 14,
        duration: 0.45,
        stagger: 0.07,
        ease: "power2.out",
        clearProps: "transform,opacity,visibility",
      });
    }, pageRef);
    return () => ctxG.revert();
  }, [language, accessToken]);

  useLayoutEffect(() => {
    if (!data || !pageRef.current || prefersReduced()) return undefined;
    const nodes = pageRef.current.querySelectorAll("[data-tab-body]");
    if (!nodes.length) return undefined;
    const tween = gsap.fromTo(
      nodes,
      { autoAlpha: 0, y: 10 },
      { autoAlpha: 1, y: 0, duration: 0.3, ease: "power2.out", clearProps: "transform,opacity,visibility", overwrite: true },
    );
    return () => { tween.kill(); gsap.set(nodes, { clearProps: "transform,opacity,visibility" }); };
  }, [tab, !!data]);

  if (!accessToken) return null;

  return (
    <LocaleCtx.Provider value={ctx}>
      <div ref={pageRef} dir={dir} lang={language} style={font} className="nb-page pg mt-16 min-h-screen overflow-x-hidden py-5 text-start sm:py-6 lg:ps-52">
        {STYLE_EL}
        <Defs3D />
        <Toaster darkMode={darkMode} />

        <div key={language} className="mx-auto max-w-7xl space-y-4 px-3 sm:space-y-6 sm:px-6">
          <div data-intro className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <header className="min-w-0 px-0.5">
              <button type="button" onClick={goDashboard} className="pg-btn mb-3 h-10 px-3 text-xs uppercase">
                <FiChevronLeft size={14} className="rtl:rotate-180" aria-hidden="true" /> {r.backToDashboard}
              </button>
              <h1 className="text-2xl font-extrabold leading-[1.15] tracking-tight sm:text-4xl">{r.title}</h1>
              <p className="pg-muted mt-2 text-sm font-medium">{r.subtitle}</p>
              <p className="pg-muted mt-1 flex items-center gap-1.5 text-[11px] font-bold" role="status" aria-live="polite">
                <FiCalendar size={12} aria-hidden="true" />
                {t.lastUpdated}: <span className="tabular-nums">{report.updatedAt ? f.time.format(report.updatedAt) : "..."}</span>
              </p>
            </header>
            <button type="button" onClick={report.reload} disabled={report.loading} aria-label={t.refresh} title={t.refresh} className="pg-btn h-11 px-4 text-xs uppercase md:h-10">
              <FiRefreshCw size={14} className={report.loading ? "animate-spin motion-reduce:animate-none" : ""} aria-hidden="true" /> {t.refresh}
            </button>
          </div>

          <AnnouncementStrip x={x} onOpen={openGuide} />

          <div data-intro>
            <DateFilter
              startDate={range.startDate}
              endDate={range.endDate}
              onStartChange={range.onStartChange}
              onEndChange={range.onEndChange}
              onRange={range.onRange}
              onReset={range.reset}
              error={range.error}
              loading={report.loading && !!data}
            />
          </div>

          {report.error && data && (
            <div role="alert" className="pg-card pg-in flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 !border-red-500">
              <p className="flex items-center gap-2 text-xs font-bold text-red-600 dark:text-red-300">
                <FiAlertCircle size={14} className="flex-shrink-0" aria-hidden="true" /> {t.errors.partial}
              </p>
              <button type="button" onClick={report.reload} className="pg-btn h-10 px-3 text-xs uppercase md:h-8">{t.retry}</button>
            </div>
          )}

          {first ? (
            <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-3" aria-busy="true">
              <SkeletonBlock className="h-72" /><SkeletonBlock className="h-72" /><SkeletonBlock className="h-72" />
            </div>
          ) : !data ? (
            <div className="pg-card p-5"><RetryBlock onRetry={report.reload} /></div>
          ) : (
            <>
              <div data-intro className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-3" aria-busy={report.loading}>
                <Panel title={r.score.title} icon={FiTarget}>
                  <ScoreCard score={data.overallScore} />
                </Panel>
                <SatisfactionPanel data={data.satisfaction} />
                <Panel title={r.insights.title} subtitle={r.insights.subtitle} icon={FiBarChart2}>
                  <div data-lenis-prevent className="pg-scroll max-h-[420px] overflow-y-auto pe-1">
                    <InsightList insights={Array.isArray(data.insights) ? data.insights : []} />
                  </div>
                </Panel>
              </div>

              <div data-intro className="space-y-4 sm:space-y-5">
                <Tabs value={tab} onChange={changeTab} labels={r.tabs} ariaLabel={r.tabsAria} />
                <div data-tab-body role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} tabIndex={0} className="pg-focus">
                  {tabContent}
                </div>
              </div>
            </>
          )}
        </div>

        {guideOpen && <GuideModal x={x} lang={lang} onClose={closeGuide} />}
      </div>
    </LocaleCtx.Provider>
  );
};

export default memo(ShopReports);