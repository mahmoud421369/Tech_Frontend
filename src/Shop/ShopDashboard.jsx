import React, {
  useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef, memo, lazy, Suspense,
} from "react";
import { useNavigate } from "react-router-dom";
import {
  FiActivity, FiZap, FiShoppingBag, FiTool, FiRefreshCw, FiCalendar, FiAlertCircle,
  FiChevronLeft, FiChevronRight, FiPackage, FiBox, FiTag, FiCreditCard, FiBarChart2,
  FiTarget, FiFilter, FiDollarSign, FiAlertTriangle, FiMessageSquare, FiCheckCircle,
  FiInfo, FiX, FiCompass, FiList, FiGrid,
} from "react-icons/fi";
import gsap from "gsap";
import Lenis from "lenis";
import api from "../common/api/api";
import { chatApi, parseCount } from "../common/services/chatApi";
import { fetchOverview, fetchToday } from "../common/api/shopReports";
import useAuthStore from "../common/store/Auth";
import { UI3D_CSS, Defs3D } from "../components/user/Ui3D";
import { EXTRAS_CSS, Toaster } from "../components/user/UiExtras";
import {
  SCROLL_CSS, useDarkMode, useShopLocale, useEscape, EmptyIllustration,
} from "../components/shop/TableKit";
import {
  INK, REDUCED, LocaleCtx, useL, getFmt, toNum, normStatus,
  useDateRange, useRangeResource, useInView,
  Panel, Metric, StatTile, StatusChip, SkeletonBlock, LoadingBlock, RetryBlock,
  DateFilter, ScoreCard, InsightList, SectionTitle,
} from "../components/shop/DashboardKit";
import { pickReportText } from "../components/shop/reportsText";
import { ensureShopAssets } from "../common/utils/shopFonts";

ensureShopAssets();

const POLL_MS = 60000;
const REPORTS_PATH = "/shop/reports";
const UNREAD_EVENT = "shopChatUnread";
const DEFAULT_THRESHOLD = 5;
const ORDERS_PATH = "/api/shops/orders/control";
const REPAIRS_PATH = "/api/shops/repair-request";
const INVENTORY_PATH = "/api/shop/inventory/search";
const LIST_PARAMS = Object.freeze({ page: 0, size: 500, sort: "createdAt,desc" });
const INVENTORY_PARAMS = Object.freeze({ query: "", page: 0, size: 500 });
const EMPTY_RANGE = Object.freeze({ startDate: "", endDate: "" });
const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";
const TONES = Object.freeze({ sky: "#22d3ee", am: "#facc15", ro: "#fb7185", em: "#34d399", te: "#2dd4bf", vi: "#a78bfa" });
const SAFE_AREA_STYLE = Object.freeze({ paddingBottom: "env(safe-area-inset-bottom, 0px)" });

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
.pg-lift{transition:transform .15s ease,box-shadow .15s ease}
.pg-lift:hover{transform:translate(-1px,-1px)}
.pg-chip{display:inline-flex;align-items:center;gap:6px;background:var(--pg-card);color:var(--pg-ink);border:2px solid var(--pg-line);padding:1px 8px;font-size:11px;font-weight:800;line-height:1.6;white-space:nowrap}
.pg-tile{display:inline-flex;align-items:center;justify-content:center;flex:none;border:2px solid var(--pg-line);background:var(--pg-accent);color:#04261a}
.pg-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;background:var(--pg-card);color:var(--pg-ink);border:2px solid var(--pg-line);box-shadow:1px 1px 0 var(--pg-shadow);font-weight:700;cursor:pointer;white-space:nowrap;touch-action:manipulation;transition:transform .12s ease,box-shadow .12s ease}
.pg-btn:hover:not(:disabled){transform:translate(-1px,-1px);box-shadow:2px 2px 0 var(--pg-shadow)}
.pg-btn:active:not(:disabled){transform:translate(1px,1px);box-shadow:0 0 0 var(--pg-shadow)}
.pg-btn:disabled{opacity:.45;cursor:not-allowed}
.pg-btn-a,.pg-btn[aria-pressed="true"],.pg-btn[aria-expanded="true"]{background:var(--pg-btn);color:var(--pg-on)}
.pg-btn:focus-visible,.pg-focus:focus-visible{outline:3px solid var(--pg-accent);outline-offset:2px}
.pg-scroll{scrollbar-width:thin;scrollbar-color:var(--pg-accent) transparent}
.pg-scroll::-webkit-scrollbar{width:6px;height:6px}
.pg-scroll::-webkit-scrollbar-thumb{background:var(--pg-accent);border:1px solid var(--pg-line)}
@keyframes pgFade{from{opacity:0}to{opacity:1}}
@keyframes pgIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@keyframes pgFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
@keyframes pgGlow{0%,100%{opacity:1}50%{opacity:.55}}
.pg-fade{animation:pgFade .2s ease-out both}
.pg-in{animation:pgIn .22s ease-out both}
.pg-float{animation:pgFloat 3.4s ease-in-out infinite}
.pg-float-b{animation:pgFloat 4.2s ease-in-out infinite reverse}
.pg-glow{animation:pgGlow 1.8s ease-in-out infinite}
@media (prefers-reduced-motion:reduce){.pg-btn,.pg-lift{transition:none}.pg-fade,.pg-in,.pg-float,.pg-float-b,.pg-glow{animation:none}}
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
  en: {
    title: "Action center",
    subtitle: "Things that need your attention right now",
    needsAction: "Needs action",
    allClear: "All clear",
    open: "Open",
    pendingTotal: "{n} to handle",
    items: {
      orders: { label: "New orders", desc: "Waiting for your approval" },
      repairs: { label: "Repairs waiting", desc: "New requests that need a price quote" },
      quotes: { label: "Quotes", desc: "Sent or rejected quotes to follow up" },
      stock: { label: "Low stock", desc: "Products running low or out of stock" },
      messages: { label: "Unread messages", desc: "Customer chats waiting for a reply" },
    },
    statsTitle: "Performance",
    statsSubtitle: "Sales, orders and repairs at a glance",
    bannerTitle: "New: start your day from the Action center",
    bannerText: "See what needs you first, then open a quick tour of every section.",
    bannerBtn: "Quick tour",
    guideTitle: "Dashboard guide",
    what: "What you see",
    how: "How it helps you",
    prev: "Back",
    next: "Next",
    done: "Got it",
    close: "Close",
    stepOf: "Step {n} of {total}",
    goTo: "Open this page",
    steps: "Guide steps",
    ordersTitle: "Latest orders",
    repairsTitle: "Latest repairs",
  },
  ar: {
    title: "مركز الإجراءات",
    subtitle: "أمور تحتاج انتباهك الآن",
    needsAction: "يحتاج إجراء",
    allClear: "كل شيء جاهز",
    open: "فتح",
    pendingTotal: "{n} للمعالجة",
    items: {
      orders: { label: "طلبات جديدة", desc: "بانتظار موافقتك" },
      repairs: { label: "تصليحات بالانتظار", desc: "طلبات جديدة تحتاج عرض سعر" },
      quotes: { label: "عروض الأسعار", desc: "عروض مُرسلة أو مرفوضة للمتابعة" },
      stock: { label: "مخزون منخفض", desc: "منتجات على وشك النفاد أو نفدت" },
      messages: { label: "رسائل غير مقروءة", desc: "محادثات العملاء بانتظار الرد" },
    },
    statsTitle: "الأداء",
    statsSubtitle: "المبيعات والطلبات والتصليحات في لمحة",
    bannerTitle: "جديد: ابدأ يومك من مركز الإجراءات",
    bannerText: "اعرف ما يحتاج انتباهك أولًا، ثم افتح جولة سريعة تشرح كل قسم.",
    bannerBtn: "جولة سريعة",
    guideTitle: "دليل لوحة التحكم",
    what: "ماذا ترى هنا",
    how: "كيف يفيدك",
    prev: "السابق",
    next: "التالي",
    done: "فهمت",
    close: "إغلاق",
    stepOf: "الخطوة {n} من {total}",
    goTo: "افتح هذه الصفحة",
    steps: "خطوات الدليل",
    ordersTitle: "أحدث الطلبات",
    repairsTitle: "أحدث التصليحات",
  },
};

const GUIDE = [
  {
    key: "intro", art: "intro", icon: FiCompass, tone: "em", path: "",
    en: {
      title: "Welcome to your dashboard",
      what: "One screen that shows how your shop is doing today: sales, orders, repairs, stock and customer messages, all updated automatically.",
      how: "Instead of opening many pages, start here, see what needs you, and jump straight to it in one tap.",
    },
    ar: {
      title: "أهلًا بك في لوحة التحكم",
      what: "شاشة واحدة تعرض حال متجرك اليوم: المبيعات والطلبات والتصليحات والمخزون ورسائل العملاء، وكلها تتحدث تلقائيًا.",
      how: "بدل فتح صفحات كثيرة، ابدأ من هنا، اعرف ما يحتاجك، وانتقل إليه بضغطة واحدة.",
    },
  },
  {
    key: "actions", art: "actions", icon: FiZap, tone: "ro", path: "",
    en: {
      title: "Action center",
      what: "Five live counters: new orders waiting for approval, repair requests waiting for a price, quotes to follow up, low-stock products and unread customer messages. A card glows when something needs you.",
      how: "It tells you what to do first. Tap any card to open the exact page where you can handle it, so nothing gets forgotten and customers are not kept waiting.",
    },
    ar: {
      title: "مركز الإجراءات",
      what: "خمسة عدادات مباشرة: طلبات جديدة بانتظار الموافقة، وطلبات تصليح بانتظار السعر، وعروض أسعار للمتابعة، ومنتجات قليلة المخزون، ورسائل عملاء غير مقروءة. تتوهج البطاقة عندما يحتاج أمر ما انتباهك.",
      how: "يخبرك بما يجب فعله أولًا. اضغط على أي بطاقة لتفتح الصفحة المناسبة وتعالج الأمر، فلا يُنسى شيء ولا ينتظر العملاء طويلًا.",
    },
  },
  {
    key: "stats", art: "stats", icon: FiActivity, tone: "te", path: "/shop/transactions",
    en: {
      title: "Performance cards",
      what: "Total sales, today's sales, total orders, today's and total repairs. Cards show the change compared with the previous period or today's share of the total.",
      how: "Spot growth or a slow day in seconds. Tap a card to see the full records behind the number.",
    },
    ar: {
      title: "بطاقات الأداء",
      what: "إجمالي المبيعات ومبيعات اليوم وإجمالي الطلبات وتصليحات اليوم والإجمالي. تعرض البطاقات التغير عن الفترة السابقة أو نسبة اليوم من الإجمالي.",
      how: "تلاحظ النمو أو اليوم الضعيف خلال ثوانٍ. اضغط على بطاقة لترى السجلات الكاملة خلف الرقم.",
    },
  },
  {
    key: "calendar", art: "calendar", icon: FiCalendar, tone: "sky", path: "",
    en: {
      title: "Calendar",
      what: "A month calendar with today highlighted. Use the arrows to move between months.",
      how: "A quick reference for planning deliveries, repair deadlines and offers without leaving the dashboard.",
    },
    ar: {
      title: "التقويم",
      what: "تقويم شهري يميّز اليوم الحالي. استخدم الأسهم للتنقل بين الأشهر.",
      how: "مرجع سريع لتخطيط التسليم ومواعيد التصليح والعروض دون مغادرة لوحة التحكم.",
    },
  },
  {
    key: "score", art: "score", icon: FiTarget, tone: "vi", path: REPORTS_PATH,
    en: {
      title: "Business score and insights",
      what: "An overall score for your shop with short, plain suggestions based on your sales, orders and repairs.",
      how: "Shows what is working and what to improve next. Open Reports for the full analysis.",
    },
    ar: {
      title: "تقييم المتجر والملاحظات",
      what: "تقييم عام لمتجرك مع اقتراحات قصيرة وواضحة مبنية على مبيعاتك وطلباتك وتصليحاتك.",
      how: "يوضح ما ينجح وما يجب تحسينه لاحقًا. افتح التقارير للتحليل الكامل.",
    },
  },
  {
    key: "chart", art: "chart", icon: FiBarChart2, tone: "em", path: "/shop/orders",
    en: {
      title: "Orders chart",
      what: "Number of orders per day, month or year, with the busiest period, the trend and your completion rate.",
      how: "Learn when customers order most, so you can prepare stock and staff before busy days.",
    },
    ar: {
      title: "مخطط الطلبات",
      what: "عدد الطلبات يوميًا أو شهريًا أو سنويًا، مع أكثر الفترات ازدحامًا والاتجاه ونسبة الإكمال.",
      how: "تعرف متى يطلب العملاء أكثر، فتجهّز المخزون والفريق قبل أيام الذروة.",
    },
  },
  {
    key: "quick", art: "quick", icon: FiGrid, tone: "am", path: "",
    en: {
      title: "Quick links",
      what: "Shortcuts to orders, repair requests, products, inventory, offers and transactions.",
      how: "Reach any part of your shop in one tap, from any screen size.",
    },
    ar: {
      title: "روابط سريعة",
      what: "اختصارات إلى الطلبات وطلبات التصليح والمنتجات والمخزون والعروض والمعاملات.",
      how: "تصل إلى أي جزء من متجرك بضغطة واحدة، على أي حجم شاشة.",
    },
  },
  {
    key: "latest", art: "latest", icon: FiList, tone: "sky", path: "/shop/orders",
    en: {
      title: "Latest orders and repairs",
      what: "The five newest orders and repair requests with customer, status and amount.",
      how: "Catch a stuck order or an unpriced repair at a glance, without opening the full lists.",
    },
    ar: {
      title: "أحدث الطلبات والتصليحات",
      what: "أحدث خمسة طلبات وطلبات تصليح مع العميل والحالة والمبلغ.",
      how: "تلاحظ الطلب المتعطل أو التصليح بلا سعر بنظرة واحدة، دون فتح القوائم الكاملة.",
    },
  },
  {
    key: "filter", art: "filter", icon: FiFilter, tone: "ro", path: REPORTS_PATH,
    en: {
      title: "Date filter and refresh",
      what: "Choose a date range for the performance cards, refresh everything manually, and see when data was last updated. Data also refreshes by itself every minute.",
      how: "Compare periods such as this week and last week, and trust that the numbers on screen are current.",
    },
    ar: {
      title: "فلتر التاريخ والتحديث",
      what: "اختر نطاقًا زمنيًا لبطاقات الأداء، وحدّث كل شيء يدويًا، وشاهد وقت آخر تحديث. تتحدث البيانات تلقائيًا كل دقيقة أيضًا.",
      how: "قارن فترات مثل هذا الأسبوع والأسبوع الماضي، واطمئن أن الأرقام المعروضة حديثة.",
    },
  },
];

const ACTIONS = [
  { key: "orders", path: "/shop/orders", icon: FiShoppingBag, tone: "sky", hex: "#38bdf8" },
  { key: "repairs", path: "/shop/repair-requests", icon: FiTool, tone: "am", hex: "#fbbf24" },
  { key: "quotes", path: "/shop/repair-requests", icon: FiDollarSign, tone: "te", hex: "#2dd4bf" },
  { key: "stock", path: "/shop/inventory", icon: FiAlertTriangle, tone: "ro", hex: "#fb7185" },
  { key: "messages", path: "/shop/chats", icon: FiMessageSquare, tone: "vi", hex: "#a78bfa" },
];

const STAT_META = {
  totalSales: { icon: FiActivity, tone: "em", color: "#34d399", to: "/shop/transactions" },
  todaySales: { icon: FiZap, tone: "te", color: "#2dd4bf", to: "/shop/transactions" },
  totalOrders: { icon: FiShoppingBag, tone: "sky", color: "#38bdf8", to: "/shop/orders" },
  todayRepairs: { icon: FiTool, tone: "am", color: "#fbbf24", to: "/shop/repair-requests" },
  totalRepairs: { icon: FiTool, tone: "vi", color: "#a78bfa", to: "/shop/repair-requests" },
};

const QUICK_LINKS = [
  { key: "orders", path: "/shop/orders", icon: FiShoppingBag, tone: "sky" },
  { key: "repairs", path: "/shop/repair-requests", icon: FiTool, tone: "am" },
  { key: "products", path: "/shop/devices", icon: FiPackage, tone: "em" },
  { key: "inventory", path: "/shop/inventory", icon: FiBox, tone: "vi" },
  { key: "offers", path: "/shop/offers", icon: FiTag, tone: "ro" },
  { key: "transactions", path: "/shop/transactions", icon: FiCreditCard, tone: "te" },
];

const PERIOD_KEYS = ["DAILY", "MONTHLY", "YEARLY"];

const tpl = (str, vars) => String(str).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");
const readStorage = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const listOf = (d) => (Array.isArray(d) ? d : Array.isArray(d?.content) ? d.content : []);
const mapInventory = (d) => listOf(d).map((i) => ({
  stock: Math.max(0, toNum(i?.stock ?? i?.stockQuantity)),
  threshold: toNum(i?.threshold) > 0 ? toNum(i.threshold) : DEFAULT_THRESHOLD,
}));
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

const BarChart = lazy(async () => {
  const [cjs, rc] = await Promise.all([import("chart.js"), import("react-chartjs-2")]);
  cjs.Chart.register(cjs.CategoryScale, cjs.LinearScale, cjs.BarElement, cjs.Tooltip);
  return { default: rc.Bar };
});

const ChartFallback = () => <div className="pg-gray pg-line h-full w-full animate-pulse border-2 motion-reduce:animate-none" />;

const useList = (path, params, mapList, pollMs = POLL_MS) => {
  const [state, setState] = useState({ items: [], loading: true, error: false });
  const abortRef = useRef(null);

  const load = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const res = await api.get(path, { params, signal: controller.signal });
      if (!controller.signal.aborted) setState({ items: mapList(res.data), loading: false, error: false });
    } catch {
      if (!controller.signal.aborted) setState((s) => ({ ...s, loading: false, error: true }));
    }
  }, [path, params, mapList]);

  useEffect(() => {
    load();
    const id = setInterval(() => { if (!document.hidden) load(); }, pollMs);
    const onVisible = () => { if (!document.hidden) load(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
      abortRef.current?.abort();
    };
  }, [load, pollMs]);

  return { ...state, refresh: load };
};

const useUnread = () => {
  const shopId = useMemo(() => readStorage("id"), []);
  const [state, setState] = useState({ count: 0, loading: !!shopId, error: false });
  const alive = useRef(true);

  const load = useCallback(async () => {
    if (!shopId) { setState({ count: 0, loading: false, error: false }); return; }
    try {
      const { data } = await chatApi.unreadCount(shopId);
      if (alive.current) setState({ count: Math.max(0, Math.floor(toNum(parseCount(data)))), loading: false, error: false });
    } catch {
      if (alive.current) setState((s) => ({ ...s, loading: false, error: true }));
    }
  }, [shopId]);

  useEffect(() => {
    alive.current = true;
    load();
    const id = setInterval(() => { if (!document.hidden) load(); }, POLL_MS);
    const onUnread = (e) => {
      const n = Number(e.detail);
      if (Number.isFinite(n)) setState((s) => ({ ...s, count: Math.max(0, Math.floor(n)) }));
    };
    window.addEventListener(UNREAD_EVENT, onUnread);
    return () => {
      alive.current = false;
      clearInterval(id);
      window.removeEventListener(UNREAD_EVENT, onUnread);
    };
  }, [load]);

  return { ...state, refresh: load };
};

const ART = {
  intro: (
    <>
      <rect className="il-sh" x="46" y="26" width="132" height="96" />
      <rect className="il-card" x="40" y="20" width="132" height="96" />
      <rect className="il-acc" x="40" y="20" width="132" height="16" />
      <rect className="il-ink" x="48" y="25" width="28" height="5" />
      <rect className="il-sky" x="48" y="44" width="34" height="22" />
      <rect className="il-amb" x="88" y="44" width="34" height="22" />
      <rect className="il-rose" x="128" y="44" width="36" height="22" />
      <rect className="il-acc" x="52" y="96" width="12" height="12" />
      <rect className="il-acc" x="70" y="84" width="12" height="24" />
      <rect className="il-acc" x="88" y="90" width="12" height="18" />
      <rect className="il-acc" x="106" y="74" width="12" height="34" />
      <rect className="il-acc" x="124" y="80" width="12" height="28" />
      <g className="pg-float"><circle className="il-amb" cx="190" cy="52" r="14" /><circle className="il-dash" cx="190" cy="52" r="7" /></g>
      <g className="pg-float-b"><rect className="il-vio" x="184" y="92" width="30" height="22" /><rect className="il-bar" x="190" y="99" width="18" height="4" /></g>
    </>
  ),
  actions: (
    <>
      {[26, 62, 98].map((y, i) => (
        <g key={y}>
          <rect className="il-sh" x="46" y={y + 5} width="140" height="28" />
          <rect className="il-card" x="40" y={y} width="140" height="28" />
          <rect className={i === 0 ? "il-rose" : i === 1 ? "il-amb" : "il-acc"} x="48" y={y + 6} width="16" height="16" />
          <rect className="il-bar" x="74" y={y + 7} width="64" height="5" />
          <rect className="il-bar" x="74" y={y + 17} width="40" height="4" />
        </g>
      ))}
      <circle className="il-rose pg-glow" cx="176" cy="26" r="10" />
      <path className="il-ln" d="M150 112 l7 7 l14 -16" />
      <g className="pg-float"><circle className="il-amb" cx="204" cy="86" r="9" /></g>
    </>
  ),
  stats: (
    <>
      <rect className="il-sh" x="36" y="30" width="150" height="92" />
      <rect className="il-card" x="30" y="24" width="150" height="92" />
      <polyline className="il-ln" points="42,98 70,78 96,86 124,56 164,40" />
      {[[46, 98], [74, 78], [100, 86], [128, 56], [164, 40]].map(([x, y]) => <circle key={x} className="il-acc" cx={x} cy={y} r="4.5" />)}
      <rect className="il-acc" x="40" y="32" width="36" height="12" />
      <g className="pg-float"><rect className="il-amb" x="170" y="82" width="44" height="12" /><rect className="il-amb" x="170" y="94" width="44" height="12" /><ellipse className="il-amb" cx="192" cy="82" rx="22" ry="6" /></g>
    </>
  ),
  calendar: (
    <>
      <rect className="il-sh" x="46" y="30" width="130" height="96" />
      <rect className="il-card" x="40" y="24" width="130" height="96" />
      <rect className="il-sky" x="40" y="24" width="130" height="18" />
      <rect className="il-ink" x="62" y="16" width="8" height="16" />
      <rect className="il-ink" x="140" y="16" width="8" height="16" />
      {[0, 1, 2, 3].map((r) => [0, 1, 2, 3, 4].map((c) => (
        <rect key={`${r}${c}`} className={r === 1 && c === 2 ? "il-acc" : "il-bar"} x={52 + c * 22} y={52 + r * 16} width="14" height="10" />
      )))}
      <g className="pg-float-b"><circle className="il-amb" cx="196" cy="48" r="11" /></g>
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
      <rect className="il-card" x="150" y="80" width="64" height="12" />
      <rect className="il-vio" x="156" y="84" width="14" height="4" />
      <g className="pg-float"><path className="il-amb" d="M30 36 l4 -10 l4 10 l10 4 l-10 4 l-4 10 l-4 -10 l-10 -4 z" /></g>
    </>
  ),
  chart: (
    <>
      <rect className="il-sh" x="30" y="26" width="160" height="98" />
      <rect className="il-card" x="24" y="20" width="160" height="98" />
      {[[40, 40], [62, 64], [84, 30], [106, 74], [128, 50], [150, 22]].map(([x, h], i) => (
        <rect key={x} className={i === 5 ? "il-acc" : "il-bar"} style={i === 5 ? undefined : { stroke: "var(--pg-line)", strokeWidth: 2 }} x={x} y={106 - h} width="14" height={h} />
      ))}
      <line className="il-dash" x1="34" y1="62" x2="176" y2="62" />
      <g className="pg-float"><circle className="il-amb" cx="204" cy="40" r="11" /></g>
    </>
  ),
  quick: (
    <>
      {[0, 1, 2].map((r) => [0, 1].map((c) => {
        const cls = ["il-sky", "il-amb", "il-acc", "il-vio", "il-rose", "il-sky"][r * 2 + c];
        return (
          <g key={`${r}${c}`}>
            <rect className="il-sh" x={52 + c * 66 + 5} y={18 + r * 36 + 5} width="58" height="28" />
            <rect className={cls} x={52 + c * 66} y={18 + r * 36} width="58" height="28" />
            <rect className="il-ink" x={60 + c * 66} y={28 + r * 36} width="26" height="5" />
          </g>
        );
      }))}
      <g className="pg-float-b"><circle className="il-amb" cx="206" cy="30" r="9" /></g>
    </>
  ),
  latest: (
    <>
      <rect className="il-sh" x="30" y="24" width="160" height="98" />
      <rect className="il-card" x="24" y="18" width="160" height="98" />
      {[30, 56, 82].map((y, i) => (
        <g key={y}>
          <rect className={["il-sky", "il-amb", "il-acc"][i]} x="34" y={y} width="20" height="18" />
          <rect className="il-bar" x="62" y={y + 2} width="56" height="5" />
          <rect className="il-bar" x="62" y={y + 11} width="34" height="4" />
          <rect className={["il-acc", "il-amb", "il-rose"][i]} x="130" y={y + 3} width="42" height="12" />
        </g>
      ))}
      <g className="pg-float"><rect className="il-vio" x="190" y="70" width="30" height="24" /><rect className="il-bar" x="196" y="78" width="18" height="4" /></g>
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

const GuideModal = memo(({ x, lang, onClose, onGo }) => {
  useEscape(onClose);
  const [step, setStep] = useState(0);
  const total = GUIDE.length;
  const s = GUIDE[step];
  const c = s[lang] || s.en;
  const Icon = s.icon;
  const prev = useCallback(() => setStep((i) => Math.max(0, i - 1)), []);
  const next = useCallback(() => setStep((i) => Math.min(GUIDE.length - 1, i + 1)), []);
  const go = useCallback(() => { onGo(s.path); }, [onGo, s.path]);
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
              {s.path && (
                <button type="button" onClick={go} className="pg-btn h-11 w-full text-xs uppercase sm:w-auto sm:px-4">
                  {x.goTo} <FiChevronRight size={14} className="rtl:rotate-180" aria-hidden="true" />
                </button>
              )}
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
    <span className="pg-tile hidden h-10 w-10 sm:inline-flex" style={{ background: TONES.am }}><FiZap size={18} aria-hidden="true" /></span>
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

const ActionCard = memo(({ item, x, count, loading, failed, onOpen, wide }) => {
  const { f } = useL();
  const text = x.items[item.key];
  const Icon = item.icon;
  const urgent = !loading && !failed && count > 0;
  const click = useCallback(() => onOpen(item.path), [onOpen, item.path]);
  const shown = loading ? "…" : failed ? "—" : count > 999 ? `${f.num.format(999)}+` : f.num.format(count);
  return (
    <li className={wide ? "col-span-2 sm:col-span-1" : ""}>
      <button
        type="button"
        onClick={click}
        aria-label={`${text.label}: ${shown}`}
        className="pg-card pg-lift pg-focus flex h-full w-full min-w-0 flex-col gap-2.5 p-3 text-start sm:gap-3 sm:p-4"
        style={urgent ? { boxShadow: `4px 4px 0 ${item.hex}` } : undefined}
      >
        <div className="flex items-center gap-2.5 sm:gap-3">
          <span className={`pg-tile h-10 w-10 sm:h-11 sm:w-11 ${urgent ? "pg-glow" : ""}`} style={{ background: TONES[item.tone] }}><Icon size={18} aria-hidden="true" /></span>
          <div className="min-w-0 flex-1">
            <p className="pg-muted truncate text-[11px] font-bold uppercase">{text.label}</p>
            <p className="truncate text-2xl font-extrabold leading-tight tabular-nums">{shown}</p>
          </div>
        </div>
        <p className="pg-muted line-clamp-2 min-h-[2rem] text-[11px] font-semibold leading-snug">{text.desc}</p>
        <div className="mt-auto flex items-center justify-between gap-2">
          {loading || failed ? <span /> : urgent ? (
            <span className="pg-chip" style={{ background: item.hex, color: INK }}><FiAlertCircle size={11} aria-hidden="true" /> {x.needsAction}</span>
          ) : (
            <span className="pg-chip"><FiCheckCircle size={11} aria-hidden="true" /> {x.allClear}</span>
          )}
          <span className="pg-muted inline-flex items-center gap-1 text-[11px] font-extrabold uppercase">
            {x.open} <FiChevronRight size={12} className="rtl:rotate-180" aria-hidden="true" />
          </span>
        </div>
      </button>
    </li>
  );
});

const ActionCenter = memo(({ x, counts, loading, failed, onOpen }) => {
  const { f } = useL();
  const total = counts.orders + counts.repairs + counts.quotes + counts.stock + counts.messages;
  const busy = Object.values(loading).some(Boolean);
  return (
    <section data-intro aria-labelledby="action-center-title" className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="min-w-0">
          <div id="action-center-title"><SectionTitle icon={FiZap}>{x.title}</SectionTitle></div>
          <p className="pg-muted mt-1.5 text-xs font-semibold">{x.subtitle}</p>
        </div>
        {total > 0 && !busy && <span className="pg-chip" role="status">{tpl(x.pendingTotal, { n: f.num.format(total) })}</span>}
      </div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-5" aria-busy={busy}>
        {ACTIONS.map((a, i) => (
          <ActionCard
            key={a.key}
            item={a}
            x={x}
            count={counts[a.key]}
            loading={loading[a.key]}
            failed={failed[a.key]}
            onOpen={onOpen}
            wide={i === ACTIONS.length - 1}
          />
        ))}
      </ul>
    </section>
  );
});

const QuickLink = memo(({ item, title, desc, onOpen }) => {
  const Icon = item.icon;
  const click = useCallback(() => onOpen(item.path), [onOpen, item.path]);
  return (
    <li>
      <button type="button" onClick={click} className="pg-card pg-lift pg-focus flex min-h-[56px] w-full items-center gap-3 p-2.5 text-start">
        <span className="pg-tile h-10 w-10" style={{ background: TONES[item.tone] }}><Icon size={16} aria-hidden="true" /></span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-xs font-extrabold uppercase">{title}</span>
          <span className="pg-muted block truncate text-[11px] font-semibold">{desc}</span>
        </span>
        <FiChevronRight size={15} className="flex-shrink-0 rtl:rotate-180" aria-hidden="true" />
      </button>
    </li>
  );
});

const MiniCalendar = memo(() => {
  const { t, f } = useL();
  const [cursor, setCursor] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const today = useMemo(() => new Date(), []);

  const { title, cells } = useMemo(() => {
    const y = cursor.getFullYear(), m = cursor.getMonth();
    const first = new Date(y, m, 1).getDay();
    const days = new Date(y, m + 1, 0).getDate();
    const arr = Array.from({ length: first }, () => null);
    for (let d = 1; d <= days; d++) arr.push(d);
    return { title: f.longMonth.format(cursor), cells: arr };
  }, [cursor, f]);

  const shift = (n) => setCursor((c) => new Date(c.getFullYear(), c.getMonth() + n, 1));
  const isToday = (d) => d && d === today.getDate() && cursor.getMonth() === today.getMonth() && cursor.getFullYear() === today.getFullYear();

  return (
    <section className="pg-card flex h-full flex-col p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <button type="button" onClick={() => shift(-1)} aria-label={t.calendar.prev} className="pg-btn h-10 w-10"><FiChevronLeft size={15} className="rtl:rotate-180" aria-hidden="true" /></button>
        <h3 className="text-sm font-extrabold uppercase">{title}</h3>
        <button type="button" onClick={() => shift(1)} aria-label={t.calendar.next} className="pg-btn h-10 w-10"><FiChevronRight size={15} className="rtl:rotate-180" aria-hidden="true" /></button>
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-center">
        {t.weekdays.map((w) => <span key={w} className="pg-muted py-1 text-[11px] font-extrabold uppercase">{w}</span>)}
        {cells.map((d, i) => (
          <span
            key={i}
            className={`mx-auto flex h-8 w-8 items-center justify-center text-xs font-bold tabular-nums ${d ? "" : "invisible"}`}
            style={isToday(d) ? { background: "var(--pg-accent)", color: INK, border: `2px solid ${INK}`, boxShadow: "2px 2px 0 var(--pg-shadow)" } : undefined}
          >
            {d ? f.num.format(d) : ""}
          </span>
        ))}
      </div>
      <div className="mt-auto pt-4">
        <div className="pg-gray pg-dot px-4 py-3">
          <p className="pg-muted text-[11px] font-bold uppercase">{t.calendar.today}</p>
          <p className="mt-0.5 text-sm font-extrabold">{f.todayLong.format(today)}</p>
        </div>
      </div>
    </section>
  );
});

const bucketKey = (d, period) => {
  const p = (n) => String(n).padStart(2, "0");
  if (period === "DAILY") return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  if (period === "MONTHLY") return `${d.getFullYear()}-${p(d.getMonth() + 1)}`;
  return String(d.getFullYear());
};

const buildEmptyBuckets = (period, f) => {
  const now = new Date();
  const out = [];
  if (period === "DAILY") {
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      out.push({ key: bucketKey(d, period), label: f.day.format(d), value: 0 });
    }
  } else if (period === "MONTHLY") {
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      out.push({ key: bucketKey(d, period), label: f.monthYear.format(d), value: 0 });
    }
  } else {
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear() - i, 0, 1);
      out.push({ key: bucketKey(d, period), label: f.num.format(d.getFullYear()).replace(/[,٬]/g, ""), value: 0 });
    }
  }
  return out;
};

const aggregateByPeriod = (records, period, f) => {
  const buckets = buildEmptyBuckets(period, f);
  const map = new Map(buckets.map((b) => [b.key, b]));
  for (const r of records) {
    if (!r.createdAt) continue;
    const d = new Date(r.createdAt);
    if (Number.isNaN(d.getTime())) continue;
    const bucket = map.get(bucketKey(d, period));
    if (bucket) bucket.value += 1;
  }
  return buckets;
};

const OrdersChartCard = memo(({ orders, loading, doneRate }) => {
  const { t, f, fontFamily, darkMode } = useL();
  const c = t.ordersChart;
  const [period, setPeriod] = useState("DAILY");
  const [ref, seen] = useInView();

  const buckets = useMemo(() => aggregateByPeriod(orders, period, f), [orders, period, f]);
  const { total, best, max } = useMemo(() => {
    let sum = 0, top = null, mx = 0;
    for (const b of buckets) {
      sum += b.value;
      if (b.value > mx) { mx = b.value; top = b; }
    }
    return { total: sum, best: top, max: mx };
  }, [buckets]);

  const trend = useMemo(() => {
    const mid = Math.floor(buckets.length / 2);
    const a = buckets.slice(0, mid).reduce((s, d) => s + d.value, 0);
    const b = buckets.slice(mid).reduce((s, d) => s + d.value, 0);
    if (a === 0 && b === 0) return null;
    if (a === 0) return { pct: 100, up: true };
    return { pct: Math.round(((b - a) / a) * 100), up: b >= a };
  }, [buckets]);

  const edge = darkMode ? "rgba(236,253,245,0.9)" : INK;

  const data = useMemo(() => ({
    labels: buckets.map((b) => b.label),
    datasets: [{
      data: buckets.map((b) => b.value),
      backgroundColor: buckets.map((b) => (max > 0 && b.value === max ? "#34d399" : darkMode ? "rgba(52,211,153,0.35)" : "#a7f3d0")),
      borderColor: edge,
      borderWidth: 2,
      borderRadius: 0,
      borderSkipped: false,
      maxBarThickness: 36,
    }],
  }), [buckets, max, darkMode, edge]);

  const options = useMemo(() => {
    const text = darkMode ? "#d1d5db" : "#1f2937";
    const grid = darkMode ? "rgba(255,255,255,0.08)" : "rgba(4,38,26,0.1)";
    return {
      responsive: true,
      maintainAspectRatio: false,
      animation: REDUCED ? false : { duration: 300 },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: INK, titleColor: "#ecfdf5", bodyColor: "#ecfdf5",
          borderColor: "#34d399", borderWidth: 2, cornerRadius: 0, padding: 10,
          titleFont: { family: fontFamily, weight: "bold" },
          bodyFont: { family: fontFamily },
          callbacks: { label: (ctx) => ` ${f.num.format(toNum(ctx.parsed?.y))} ${c.unit}` },
        },
      },
      scales: {
        x: { grid: { display: false }, border: { color: edge, width: 2 }, ticks: { color: text, maxRotation: 0, autoSkip: true, font: { family: fontFamily, weight: "bold" } } },
        y: { beginAtZero: true, grid: { color: grid }, border: { color: edge, width: 2 }, ticks: { color: text, precision: 0, font: { family: fontFamily, weight: "bold" } } },
      },
    };
  }, [darkMode, f, c.unit, fontFamily, edge]);

  const periodToggle = (
    <div className="flex items-center gap-1.5" role="group" aria-label={c.periodAria}>
      {PERIOD_KEYS.map((k) => (
        <button key={k} type="button" aria-pressed={period === k} onClick={() => setPeriod(k)} className="pg-btn h-10 px-2.5 text-[11px] uppercase md:h-8">
          {c.periods[k]}
        </button>
      ))}
    </div>
  );

  return (
    <Panel title={c.title} subtitle={c.subtitle} icon={FiBarChart2} action={periodToggle}>
      <div ref={ref} className="relative h-56">
        {loading ? <LoadingBlock />
          : orders.length === 0 ? <EmptyBlock text={c.noData} />
          : seen ? <Suspense fallback={<ChartFallback />}><BarChart data={data} options={options} /></Suspense>
          : <ChartFallback />}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <Metric label={c.total} value={f.num.format(total)} />
        <Metric label={c.best} value={best ? best.label : "-"} />
        <Metric
          label={c.trend}
          value={trend ? `${trend.up ? "+" : "-"}${f.num.format(Math.abs(trend.pct))}%` : "-"}
          tone={trend ? (trend.up ? "text-emerald-600 dark:text-emerald-300" : "text-red-500") : undefined}
        />
        <Metric label={c.completion} value={`${f.num.format(doneRate)}%`} />
      </div>
    </Panel>
  );
});

const LatestCard = memo(({ icon: Icon, tone, title, viewAll, onViewAll, children }) => (
  <section className="pg-card min-w-0 overflow-hidden">
    <div className="pg-gray pg-line flex items-center justify-between gap-2.5 border-b-2 px-4 py-3 sm:px-5">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="pg-tile h-9 w-9" style={{ background: TONES[tone] }}><Icon size={16} aria-hidden="true" /></span>
        <h3 className="truncate text-sm font-extrabold uppercase">{title}</h3>
      </div>
      <button type="button" onClick={onViewAll} className="pg-btn h-10 flex-shrink-0 px-3 text-[11px] uppercase md:h-8">
        {viewAll} <FiChevronRight size={12} className="rtl:rotate-180" aria-hidden="true" />
      </button>
    </div>
    <div className="min-h-[240px]">{children}</div>
  </section>
));

const LatestRow = memo(({ title, subtitle, status, labels, amount, ltrSub }) => (
  <li className="pg-line flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b-2 border-dotted px-4 py-3 last:border-b-0 sm:px-5">
    <div className="min-w-0 flex-1 basis-40">
      <p className="truncate text-xs font-extrabold sm:text-sm">{title}</p>
      <p className="pg-muted mt-0.5 truncate text-[11px] font-semibold" dir={ltrSub ? "ltr" : undefined}>{subtitle}</p>
    </div>
    <div className="flex items-center gap-3">
      <StatusChip status={status} labels={labels} />
      <span className="whitespace-nowrap text-xs font-extrabold tabular-nums sm:text-sm">{amount}</span>
    </div>
  </li>
));

const LatestOrders = memo(({ orders: all, loading, error, onRetry, x, viewAll, onViewAll }) => {
  const { t, f } = useL();
  const d = t.latestOrders;
  const orders = useMemo(() => all.slice(0, 5), [all]);
  return (
    <LatestCard icon={FiShoppingBag} tone="sky" title={d.title || x.ordersTitle} viewAll={viewAll} onViewAll={onViewAll}>
      {loading ? <div className="p-6"><LoadingBlock /></div>
        : error && orders.length === 0 ? <div className="p-6"><RetryBlock onRetry={onRetry} /></div>
        : orders.length === 0 ? <div className="p-6"><EmptyBlock text={d.empty} /></div>
        : (
          <ul>
            {orders.map((o) => (
              <LatestRow
                key={o.id}
                title={[o.firstName, o.lastName].filter(Boolean).join(" ") || d.unknownCustomer}
                subtitle={o.phoneNumber || "-"}
                ltrSub
                status={o.status}
                labels={t.orderStatus}
                amount={`${f.num.format(toNum(o.totalPrice))} ${t.currency}`}
              />
            ))}
          </ul>
        )}
    </LatestCard>
  );
});

const LatestRepairs = memo(({ repairs: all, loading, error, onRetry, x, viewAll, onViewAll }) => {
  const { t, f } = useL();
  const d = t.latestRepairs;
  const repairs = useMemo(() => all.slice(0, 5), [all]);
  return (
    <LatestCard icon={FiTool} tone="am" title={d.title || x.repairsTitle} viewAll={viewAll} onViewAll={onViewAll}>
      {loading ? <div className="p-6"><LoadingBlock /></div>
        : error && repairs.length === 0 ? <div className="p-6"><RetryBlock onRetry={onRetry} /></div>
        : repairs.length === 0 ? <div className="p-6"><EmptyBlock text={d.empty} /></div>
        : (
          <ul>
            {repairs.map((r) => (
              <LatestRow
                key={r.id}
                title={r.description || d.noDescription}
                subtitle={r.shopName || "-"}
                status={r.status}
                labels={t.repairStatus}
                amount={`${f.num.format(toNum(r.price))} ${t.currency}`}
              />
            ))}
          </ul>
        )}
    </LatestCard>
  );
});

const ShopDashboard = ({ darkMode: darkModeProp }) => {
  const navigate = useNavigate();
  const accessToken = useAuthStore((s) => s.accessToken);
  const hookDark = useDarkMode();
  const darkMode = darkModeProp ?? hookDark;
  const loc = useShopLocale();
  const { language, L, dir, font } = loc;
  const isAr = loc.isAr ?? language === "ar";
  const lang = isAr ? "ar" : "en";
  const t = L.dashboard;
  const r = pickReportText(loc);
  const x = UI_TEXT[lang];
  const f = getFmt(L.locale || (isAr ? "ar-EG" : "en-US"));
  const fontFamily = font?.fontFamily;
  const ctx = useMemo(() => ({ t, r, f, fontFamily, darkMode }), [t, r, f, fontFamily, darkMode]);

  useSmoothScroll();

  useEffect(() => { document.title = t.docTitle; }, [t.docTitle]);
  useEffect(() => { if (!accessToken) navigate("/login"); }, [accessToken, navigate]);

  const pageRef = useRef(null);
  const range = useDateRange(t);
  const { onRange } = range;
  const [showFilter, setShowFilter] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const toggleFilter = useCallback(() => {
    if (showFilter) onRange("", "");
    setShowFilter(!showFilter);
  }, [showFilter, onRange]);

  const overview = useRangeResource(fetchOverview, range.applied, { pollMs: POLL_MS });
  const today = useRangeResource(fetchToday, EMPTY_RANGE, { pollMs: POLL_MS });

  const ordersQ = useList(ORDERS_PATH, LIST_PARAMS, listOf);
  const repairsQ = useList(REPAIRS_PATH, LIST_PARAMS, listOf);
  const stockQ = useList(INVENTORY_PATH, INVENTORY_PARAMS, mapInventory);
  const unreadQ = useUnread();

  const { reload: reloadOverview } = overview;
  const { reload: reloadToday } = today;
  const { refresh: refreshOrders } = ordersQ;
  const { refresh: refreshRepairs } = repairsQ;
  const { refresh: refreshStock } = stockQ;
  const { refresh: refreshUnread } = unreadQ;

  const refreshAll = useCallback(() => {
    reloadOverview();
    reloadToday();
    refreshOrders();
    refreshRepairs();
    refreshStock();
    refreshUnread();
  }, [reloadOverview, reloadToday, refreshOrders, refreshRepairs, refreshStock, refreshUnread]);

  const goTo = useCallback((to) => navigate(to), [navigate]);
  const openGuide = useCallback(() => setGuideOpen(true), []);
  const closeGuide = useCallback(() => setGuideOpen(false), []);
  const guideGo = useCallback((path) => { setGuideOpen(false); if (path) navigate(path); }, [navigate]);
  const goReports = useCallback(() => navigate(REPORTS_PATH), [navigate]);
  const goOrders = useCallback(() => navigate("/shop/orders"), [navigate]);
  const goRepairs = useCallback(() => navigate("/shop/repair-requests"), [navigate]);

  const ov = overview.data;
  const td = today.data;

  const counts = useMemo(() => {
    let orders = 0, repairs = 0, quotes = 0, stock = 0;
    for (const o of ordersQ.items) if (normStatus(o.status) === "PENDING") orders += 1;
    for (const rp of repairsQ.items) {
      const s = normStatus(rp.status);
      if (s === "SUBMITTED") repairs += 1;
      else if (s === "QUOTE_SENT" || s === "QUOTE_REJECTED") quotes += 1;
    }
    for (const i of stockQ.items) if (i.stock < i.threshold) stock += 1;
    return { orders, repairs, quotes, stock, messages: unreadQ.count };
  }, [ordersQ.items, repairsQ.items, stockQ.items, unreadQ.count]);

  const actionLoading = useMemo(() => ({
    orders: ordersQ.loading,
    repairs: repairsQ.loading,
    quotes: repairsQ.loading,
    stock: stockQ.loading,
    messages: unreadQ.loading,
  }), [ordersQ.loading, repairsQ.loading, stockQ.loading, unreadQ.loading]);

  const actionFailed = useMemo(() => ({
    orders: ordersQ.error && ordersQ.items.length === 0,
    repairs: repairsQ.error && repairsQ.items.length === 0,
    quotes: repairsQ.error && repairsQ.items.length === 0,
    stock: stockQ.error && stockQ.items.length === 0,
    messages: unreadQ.error && unreadQ.count === 0,
  }), [ordersQ.error, ordersQ.items.length, repairsQ.error, repairsQ.items.length, stockQ.error, stockQ.items.length, unreadQ.error, unreadQ.count]);

  const doneRate = useMemo(() => {
    if (ov?.orders) return Math.round(toNum(ov.orders.completionRate));
    const done = ordersQ.items.filter((o) => ["DELIVERED", "COMPLETED"].includes(normStatus(o.status))).length;
    return ordersQ.items.length ? Math.round((done / ordersQ.items.length) * 100) : 0;
  }, [ov, ordersQ.items]);

  const statCards = useMemo(() => {
    const price = (v) => `${f.num.format(toNum(v))} ${t.currency}`;
    const pct = (a, b) => (b > 0 ? Math.min(100, Math.round((a / b) * 100)) : 0);
    const totalSales = toNum(ov?.sales?.totalSales);
    const totalRepairs = toNum(ov?.repairs?.totalRepairs);
    const todaySales = toNum(td?.todaySales);
    const todayRepairs = toNum(td?.todayRepairs);
    return [
      { key: "totalSales", value: price(totalSales), delta: ov?.sales?.percentChange },
      { key: "todaySales", value: price(todaySales), percent: pct(todaySales, totalSales) },
      { key: "totalOrders", value: f.num.format(toNum(ov?.orders?.totalOrders)), delta: ov?.orders?.ordersPercentChange },
      { key: "todayRepairs", value: f.num.format(todayRepairs), percent: pct(todayRepairs, totalRepairs) },
      { key: "totalRepairs", value: f.num.format(totalRepairs), delta: ov?.repairs?.repairsPercentChange, wide: true },
    ].map((c) => ({
      ...c,
      meta: STAT_META[c.key],
      label: t.stats[c.key].label,
      caption: t.stats[c.key].caption,
    }));
  }, [ov, td, t, f]);

  useLayoutEffect(() => {
    if (!pageRef.current || prefersReduced()) return undefined;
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
  }, [language]);

  const showSkeleton = overview.loading && !ov;
  const hasError = overview.error || today.error || ordersQ.error || repairsQ.error || stockQ.error || unreadQ.error || (td && td.ok === false);
  const lastUpdated = overview.updatedAt;
  const refreshing = overview.loading || today.loading;
  const spin = "animate-spin motion-reduce:animate-none";

  return (
    <LocaleCtx.Provider value={ctx}>
      <div ref={pageRef} dir={dir} lang={language} style={font} className="nb-page pg mt-16 min-h-screen overflow-x-hidden py-5 text-start sm:py-6 lg:ps-52">
        {STYLE_EL}
        <Defs3D />
        <Toaster darkMode={darkMode} />

        <div key={language} className="mx-auto max-w-7xl space-y-4 px-3 sm:space-y-6 sm:px-6">
          <div data-intro className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <header className="min-w-0 px-0.5">
              <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase">
                <FiCalendar size={12} aria-hidden="true" /> {f.todayLong.format(new Date())}
              </p>
              <h1 className="mt-2 text-2xl font-extrabold leading-[1.15] tracking-tight sm:text-4xl">{t.title}</h1>
              <p className="pg-muted mt-2 text-sm font-medium">{t.subtitle}</p>
              <p className="pg-muted mt-1 text-[11px] font-bold" role="status" aria-live="polite">
                {t.lastUpdated}: <span className="tabular-nums">{lastUpdated ? f.time.format(lastUpdated) : "..."}</span>
              </p>
            </header>
            <div className="grid grid-cols-[auto_1fr_1fr] items-center gap-2 md:flex md:flex-wrap md:gap-2.5">
              <button type="button" onClick={refreshAll} aria-label={t.refresh} title={t.refresh} className="pg-btn h-11 px-3 text-xs uppercase md:h-10">
                <FiRefreshCw size={14} className={refreshing ? spin : ""} aria-hidden="true" />
                <span className="hidden md:inline">{t.refresh}</span>
              </button>
              <button type="button" onClick={toggleFilter} aria-expanded={showFilter} aria-controls="date-filter-panel" className="pg-btn h-11 px-2.5 text-xs uppercase md:h-10 md:px-3">
                <FiFilter size={14} className="flex-shrink-0" aria-hidden="true" /> <span className="truncate">{t.filter.title}</span>
              </button>
              <button type="button" onClick={goReports} className="pg-btn pg-btn-a h-11 px-2.5 text-xs uppercase md:h-10 md:px-3">
                <FiBarChart2 size={14} className="flex-shrink-0" aria-hidden="true" /> <span className="truncate">{r.openReports}</span>
              </button>
            </div>
          </div>

          <AnnouncementStrip x={x} onOpen={openGuide} />

          {showFilter && (
            <div id="date-filter-panel" className="pg-in">
              <DateFilter
                startDate={range.startDate}
                endDate={range.endDate}
                onStartChange={range.onStartChange}
                onEndChange={range.onEndChange}
                onRange={range.onRange}
                onReset={range.reset}
                error={range.error}
                loading={overview.loading && !!ov}
              />
            </div>
          )}

          {hasError && (
            <div role="alert" className="pg-card pg-in flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 !border-red-500">
              <p className="flex items-center gap-2 text-xs font-bold text-red-600 dark:text-red-300">
                <FiAlertCircle size={14} className="flex-shrink-0" aria-hidden="true" /> {t.errors.partial}
              </p>
              <button type="button" onClick={refreshAll} className="pg-btn h-10 px-3 text-xs uppercase md:h-8">{t.retry}</button>
            </div>
          )}

          <ActionCenter x={x} counts={counts} loading={actionLoading} failed={actionFailed} onOpen={goTo} />

          <section data-intro aria-labelledby="stats-title" className="space-y-3">
            <div>
              <div id="stats-title"><SectionTitle icon={FiActivity}>{x.statsTitle}</SectionTitle></div>
              <p className="pg-muted mt-1.5 text-xs font-semibold">{x.statsSubtitle}</p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-3">
              <div className="grid grid-cols-1 content-start gap-3 sm:grid-cols-2 sm:gap-4 lg:col-span-2" aria-busy={showSkeleton}>
                {showSkeleton
                  ? [...Array(5)].map((_, i) => <SkeletonBlock key={i} className={`h-[124px] ${i === 4 ? "sm:col-span-2" : ""}`} />)
                  : statCards.map(({ key, ...c }) => <StatTile key={key} {...c} onNavigate={goTo} />)}
              </div>
              <MiniCalendar />
            </div>
          </section>

          <div data-intro className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-3">
            <Panel
              title={r.score.title}
              subtitle={r.insights.subtitle}
              icon={FiTarget}
              action={<button type="button" onClick={goReports} className="pg-btn h-10 px-3 text-[11px] uppercase md:h-8">{r.insights.viewAll}</button>}
            >
              {showSkeleton ? <LoadingBlock />
                : !ov ? <RetryBlock onRetry={reloadOverview} />
                : (
                  <div className="space-y-4">
                    <ScoreCard score={ov.overallScore} />
                    <InsightList insights={ov.insights} limit={3} />
                  </div>
                )}
            </Panel>

            <OrdersChartCard orders={ordersQ.items} loading={ordersQ.loading} doneRate={doneRate} />

            <Panel title={t.quick.title} subtitle={t.quick.subtitle} icon={FiZap}>
              <ul className="space-y-2.5">
                {QUICK_LINKS.map((q) => (
                  <QuickLink key={q.path} item={q} title={t.quick.items[q.key].title} desc={t.quick.items[q.key].desc} onOpen={goTo} />
                ))}
              </ul>
            </Panel>
          </div>

          <div data-intro className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-2">
            <LatestOrders orders={ordersQ.items} loading={ordersQ.loading} error={ordersQ.error} onRetry={refreshOrders} x={x} viewAll={r.insights.viewAll} onViewAll={goOrders} />
            <LatestRepairs repairs={repairsQ.items} loading={repairsQ.loading} error={repairsQ.error} onRetry={refreshRepairs} x={x} viewAll={r.insights.viewAll} onViewAll={goRepairs} />
          </div>
        </div>

        {guideOpen && <GuideModal x={x} lang={lang} onClose={closeGuide} onGo={guideGo} />}
      </div>
    </LocaleCtx.Provider>
  );
};

export default memo(ShopDashboard);