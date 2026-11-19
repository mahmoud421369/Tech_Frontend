import React, { useState, useEffect, useCallback, useMemo, memo, useRef, useId } from "react";
import {
  FiLogOut, FiMenu, FiX, FiBox, FiTool, FiSearch, FiBell,
  FiGrid, FiTag, FiMessageSquare, FiShoppingBag, FiCreditCard, FiPackage,
  FiCalendar, FiInfo, FiAlertTriangle, FiAlertCircle, FiChevronRight, FiUser,
  FiBarChart2, FiStar, FiCheckCircle,
} from "react-icons/fi";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { jwtDecode } from "jwt-decode";
import { ToastContainer, toast } from "react-toastify";
import api from "../../common/api/api";
import { chatApi, parseCount } from "../../common/services/chatApi";
import logo from "../../common/images/tech-restore-logo.webp";
import { useAppLanguage } from "../../common/utils/useAppLanguage";
import { getFontStyle, ensureShopAssets } from "../../common/utils/shopFonts";
import shopAr from "../../common/ShopLocales/shopAr";
import shopEn from "../../common/ShopLocales/shopEn";

ensureShopAssets();

const ICON = 18;
const NAV_ICON = 16;
const POLL_MS = 30_000;
const MAX_BACKOFF_STEPS = 4;
const MAX_RENDERED_NOTIFS = 50;
const MAX_STORED_NOTIFS = 200;
const SEARCH_MAX = 40;
const NOTIF_TITLE_MAX = 120;
const NOTIF_TEXT_MAX = 400;
const MAX_TIMEOUT = 2 ** 31 - 1;
const YEAR = new Date().getFullYear();
const UNREAD_EVENT = "shopChatUnread";
const BADGE_EVENT = "shopBadgeCounts";
const BADGE_KEYS = ["orders", "repairs", "stock"];
const INITIAL_BADGES = Object.freeze({ orders: 0, repairs: 0, stock: 0 });
const BADGES_POLL_MS = 60_000;
const DEFAULT_THRESHOLD = 5;
const ORDERS_PATH = "/api/shops/orders/control";
const REPAIRS_PATH = "/api/shops/repair-request";
const INVENTORY_PATH = "/api/shop/inventory/search";
const LIST_PARAMS = Object.freeze({ page: 0, size: 500, sort: "createdAt,desc" });
const INVENTORY_PARAMS = Object.freeze({ query: "", page: 0, size: 500 });
const SAFE_ID = /^[\w-]{1,64}$/;
const UNSAFE_CHARS = /[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2066-\u2069<>]/g;

const listOf = (d) => (Array.isArray(d) ? d : Array.isArray(d?.content) ? d.content : []);
const upperStatus = (s) => String(s ?? "").toUpperCase();

const countOrders = (d) => {
  let n = 0;
  for (const o of listOf(d)) if (upperStatus(o?.status) === "PENDING") n += 1;
  return n;
};
const countRepairs = (d) => {
  let n = 0;
  for (const r of listOf(d)) if (upperStatus(r?.status) === "SUBMITTED") n += 1;
  return n;
};
const countLowStock = (d) => {
  let n = 0;
  for (const i of listOf(d)) {
    const stock = Math.max(0, Number(i?.stock ?? i?.stockQuantity) || 0);
    const threshold = Number(i?.threshold) > 0 ? Number(i.threshold) : DEFAULT_THRESHOLD;
    if (stock < threshold) n += 1;
  }
  return n;
};

const applyBadges = (prev, patch) => {
  if (!patch || typeof patch !== "object") return prev;
  let next = prev;
  for (const k of BADGE_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(patch, k)) continue;
    const n = Number(patch[k]);
    if (!Number.isFinite(n)) continue;
    const v = Math.max(0, Math.floor(n));
    if (v !== next[k]) next = { ...next, [k]: v };
  }
  return next;
};

const CHATS_PATH = "/shop/chats";
const DASHBOARD_PATH = "/shop/dashboard";
const MOBILE_QUERY = "(max-width: 1023px)";
const THEME_EVENT = "appDarkModeChanged";
const REPORTS_LABEL = { ar: "التقارير", en: "Reports" };
const REVIEWS_LABEL = { ar: "التقييمات", en: "Reviews" };

const HDR_TEXT = {
  ar: {
    hi: "أهلًا، {name}",
    summaryTitle: "يحتاج انتباهك",
    summaryClear: "كل شيء جاهز",
    openDashboard: "افتح لوحة التحكم",
    orders: "الطلبات",
    repairs: "التصليح",
    stock: "المخزون",
    activities: "آخر الأنشطة",
    promoTitle: "طوّر اشتراكك",
    promoText: "احصل على أدوات أكثر لمتجرك مع باقة أعلى",
    promoBtn: "ترقية الآن",
    close: "إغلاق",
    panelAria: "الملخص والإشعارات",
  },
  en: {
    hi: "Hi, {name}",
    summaryTitle: "Needs your attention",
    summaryClear: "All clear",
    openDashboard: "Open dashboard",
    orders: "Orders",
    repairs: "Repairs",
    stock: "Stock",
    activities: "New activities",
    promoTitle: "Upgrade your plan",
    promoText: "Unlock more tools for your shop with a higher plan",
    promoBtn: "Upgrade now",
    close: "Close",
    panelAria: "Summary and notifications",
  },
};

const BADGE_BY_PATH = {
  "/shop/orders": { key: "orders", cls: "nb-badge-orders" },
  "/shop/repair-requests": { key: "repairs", cls: "nb-badge-repairs" },
  "/shop/inventory": { key: "stock", cls: "nb-badge-stock" },
};

const MENU_GROUPS = [
  {
    key: "main",
    items: [
      { key: "dashboard", path: DASHBOARD_PATH, icon: FiGrid },
      { key: "reports", path: "/shop/reports", icon: FiBarChart2 },
      { key: "chats", path: CHATS_PATH, icon: FiMessageSquare },
      { key: "reviews", path: "/shop/reviews", icon: FiStar },
    ],
  },
  {
    key: "sales",
    items: [
      { key: "orders", path: "/shop/orders", icon: FiShoppingBag },
      { key: "offers", path: "/shop/offers", icon: FiTag },
      { key: "transactions", path: "/shop/transactions", icon: FiCreditCard },
    ],
  },
  {
    key: "services",
    items: [
      { key: "repairRequests", path: "/shop/repair-requests", icon: FiTool },
      { key: "devices", path: "/shop/devices", icon: FiPackage },
      { key: "inventory", path: "/shop/inventory", icon: FiBox },
    ],
  },
  {
    key: "account",
    items: [{ key: "subscriptions", path: "/shop/subscriptions", icon: FiCalendar }],
  },
];
const ALL_ITEMS = MENU_GROUPS.flatMap((g) => g.items.map((i) => ({ ...i, group: g.key })));
const ALLOWED_PATHS = new Set(ALL_ITEMS.map((i) => i.path));
const PATH_KEY = Object.fromEntries(ALL_ITEMS.map((i) => [i.path, i.key]));
PATH_KEY["/shop/profile"] = "profile";

const cleanText = (v, max) =>
  String(v ?? "")
    .replace(UNSAFE_CHARS, "")
    .replace(/\s{2,}/g, " ")
    .trim()
    .slice(0, max);

const sanitizeSearch = (v) => cleanText(v, SEARCH_MAX);

const tpl = (str, vars) => String(str).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");

const dfCache = {};
const getShortDate = (locale) =>
  (dfCache[locale] ||= new Intl.DateTimeFormat(locale, { month: "short", day: "numeric" }));

const formatTime = (ts, t, locale) => {
  if (!ts) return "";
  const date = new Date(ts);
  if (Number.isNaN(date.getTime())) return "";
  const mins = Math.floor((Date.now() - date) / 60000);
  const hours = Math.floor(mins / 60);
  const days = Math.floor(hours / 24);
  if (mins < 1) return t.time.now;
  if (mins < 60) return tpl(t.time.min, { n: mins });
  if (hours < 24) return tpl(t.time.hour, { n: hours });
  if (days === 1) return t.time.yesterday;
  if (days < 7) return tpl(t.time.days, { n: days });
  return getShortDate(locale).format(date);
};

const readStorage = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const writeStorage = (key, value) => { try { localStorage.setItem(key, value); } catch {} };

const isTokenExpired = (token) => {
  if (!token || typeof token !== "string") return true;
  try {
    const d = jwtDecode(token);
    return !d.exp || d.exp < Date.now() / 1000;
  } catch {
    return true;
  }
};

const readTokenExpiryMs = (token) => {
  try {
    const exp = Number(jwtDecode(token).exp);
    return Number.isFinite(exp) ? exp * 1000 : 0;
  } catch {
    return 0;
  }
};

const readProfileName = (token) => {
  if (!token) return "";
  try {
    const d = jwtDecode(token);
    const name = d.name || d.fullName || d.username || d.sub || d.email || "";
    return cleanText(String(name).split("@")[0], 40);
  } catch {
    return "";
  }
};

const normalizeNotifs = (data) => {
  const out = [];
  for (const n of data) {
    if (out.length >= MAX_STORED_NOTIFS) break;
    if (!n || typeof n !== "object") continue;
    const id = String(n.id ?? "");
    if (!SAFE_ID.test(id)) continue;
    out.push({
      id,
      read: !!n.read,
      type: cleanText(n.type || n.category, 40),
      title: cleanText(n.title, NOTIF_TITLE_MAX),
      message: cleanText(n.message, NOTIF_TEXT_MAX),
      timestamp: n.timestamp || n.createdAt || null,
    });
  }
  return out;
};

const countUnread = (list) => {
  let c = 0;
  for (const n of list) if (!n.read) c += 1;
  return c;
};
const notifSignature = (list) => {
  let s = "";
  for (const n of list) s += `${n.id}:${n.read ? 1 : 0}|`;
  return s;
};
const badgeText = (n) => (n > 99 ? "99+" : String(n));

const useMediaQuery = (query) => {
  const [matches, setMatches] = useState(() =>
    typeof window !== "undefined" && typeof window.matchMedia === "function" ? window.matchMedia(query).matches : false
  );
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return undefined;
    const mq = window.matchMedia(query);
    const onChange = (e) => setMatches(e.matches);
    setMatches(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [query]);
  return matches;
};

const usePoller = (task, baseMs, enabled) => {
  const taskRef = useRef(task);
  taskRef.current = task;

  useEffect(() => {
    if (!enabled) return undefined;
    let timer;
    let stopped = false;
    let fails = 0;
    let generation = 0;
    let controller = null;

    const run = async () => {
      const mine = ++generation;
      if (!document.hidden) {
        controller?.abort();
        const c = new AbortController();
        controller = c;
        let ok = false;
        try {
          ok = await taskRef.current(c.signal);
        } catch {
          ok = false;
        }
        if (stopped || mine !== generation) return;
        fails = ok ? 0 : Math.min(fails + 1, MAX_BACKOFF_STEPS);
      }
      timer = setTimeout(run, baseMs * 2 ** fails);
    };

    const onVisible = () => {
      if (document.hidden) return;
      clearTimeout(timer);
      run();
    };

    run();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      controller?.abort();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [enabled, baseMs]);
};

const confirmDialog = async (opts, darkMode) => {
  const { default: Swal } = await import("sweetalert2");
  const { isConfirmed } = await Swal.fire({
    icon: "warning",
    showCancelButton: true,
    background: darkMode ? "#2a2a2a" : "#ffffff",
    color: darkMode ? "#ffffff" : "#04261a",
    ...opts,
  });
  return isConfirmed;
};

const META = {
  order: { Icon: FiShoppingBag, tone: "" },
  repair: { Icon: FiTool, tone: "" },
  payment: { Icon: FiCreditCard, tone: "" },
  warning: { Icon: FiAlertTriangle, tone: "nb-nt-yellow" },
  error: { Icon: FiAlertCircle, tone: "nb-nt-red" },
  message: { Icon: FiMessageSquare, tone: "" },
  info: { Icon: FiInfo, tone: "" },
};

const getNotifMeta = (type) => {
  const t = String(type || "").toLowerCase();
  if (t.includes("order") || t.includes("طلب")) return META.order;
  if (t.includes("repair") || t.includes("تصليح")) return META.repair;
  if (t.includes("payment") || t.includes("دفع") || t.includes("معاملة")) return META.payment;
  if (t.includes("warning") || t.includes("تحذير")) return META.warning;
  if (t.includes("error") || t.includes("خطأ")) return META.error;
  if (t.includes("message") || t.includes("رسالة") || t.includes("chat")) return META.message;
  return META.info;
};

const STYLES = `
html[lang="ar"] body{font-family:'Cairo',ui-sans-serif,system-ui,-apple-system,'Segoe UI',sans-serif}
html[lang="en"] body{font-family:'Space Grotesk',ui-sans-serif,system-ui,-apple-system,'Segoe UI',sans-serif}
html,body{overflow-x:hidden;max-width:100vw}
.nb{--nb-bg:#f9fafb;--nb-card:#ffffff;--nb-ink:#04261a;--nb-muted:#4b6b5c;--nb-line:#e6eae8;--nb-shadow:#e6eae8;--nb-gray:#f1f3f2;--nb-dot:#e6eae8;--nb-accent:#10b981;--nb-btn:#059669;--nb-on:#ffffff;--nb-g1:#10b981;--nb-g2:#047857;--nb-grad:linear-gradient(135deg,var(--nb-g1) 0%,var(--nb-g2) 100%);background:var(--nb-bg);color:var(--nb-ink)}
.nb-dark{--nb-bg:#141414;--nb-card:#2a2a2a;--nb-ink:#ffffff;--nb-muted:#a3a3a3;--nb-line:#000000;--nb-shadow:#000000;--nb-gray:#1e1e1e;--nb-dot:#3f3f3f;--nb-accent:#39ff88;--nb-btn:#39ff88;--nb-on:#022c22;--nb-g1:#6bffa8;--nb-g2:#22d36b;--nb-grad:linear-gradient(135deg,var(--nb-g1) 0%,var(--nb-g2) 100%)}
.nb[dir="rtl"] *{letter-spacing:0!important}
.nb-surface{background:var(--nb-card);color:var(--nb-ink)}
.nb-gray{background:var(--nb-gray)}
.nb-muted{color:var(--nb-muted)}
.nb-line{border-color:var(--nb-line)}
.nb-accent-bg{background:var(--nb-accent)}
.nb-accent-text{color:var(--nb-accent)}
:where(.nb-tile){display:inline-flex}
.nb-tile{align-items:center;justify-content:center;flex:none;border:2px solid var(--nb-line);color:var(--nb-on);background:var(--nb-btn)}
.nb-avatar{background:linear-gradient(135deg,#f472b6,#db2777);color:#fff;border-radius:9999px}
:where(.nb-btn){display:inline-flex}
.nb-btn{align-items:center;justify-content:center;gap:6px;background:var(--nb-card);color:var(--nb-ink);border:2px solid var(--nb-line);box-shadow:2px 2px 0 var(--nb-shadow);font-weight:700;cursor:pointer;transition:transform .12s ease,box-shadow .12s ease,background-color .12s ease}
.nb-btn:hover:not(:disabled){transform:translate(-1px,-1px);box-shadow:3px 3px 0 var(--nb-shadow)}
.nb-btn:active:not(:disabled){transform:translate(1px,1px);box-shadow:0 0 0 var(--nb-shadow)}
.nb-btn:disabled{opacity:.45;cursor:not-allowed}
.nb-btn-go,.nb-btn-go:hover:not(:disabled){background:var(--nb-grad);color:var(--nb-on);border:2px solid #000;box-shadow:3px 3px 0 #000}
.nb-btn-go:hover:not(:disabled){box-shadow:4px 4px 0 #000}
.nb-btn-go:active:not(:disabled){box-shadow:0 0 0 #000}
.nb-btn-logout,.nb-btn-logout:hover:not(:disabled){background:linear-gradient(135deg,#fb7185 0%,#e11d48 100%);color:#fff;border:2px solid #000;box-shadow:3px 3px 0 #000}
.nb-btn-logout:hover:not(:disabled){background:linear-gradient(135deg,#fda4af 0%,#f43f5e 100%);box-shadow:4px 4px 0 #000}
.nb-btn-logout:active:not(:disabled){box-shadow:0 0 0 #000}
.nb-bell,.nb-bell:hover:not(:disabled){background:linear-gradient(135deg,#818cf8,#6366f1);color:#fff;border-radius:9999px}
.nb-bell-open,.nb-bell-open:hover:not(:disabled){background:linear-gradient(135deg,#fbbf24,#f59e0b);color:#1f1300}
.nb-btn:focus-visible,.nb-field:focus-within,.nb-field:focus-visible,.nb-link:focus-visible,.nb-orb:focus-visible,.nb-summary-chip:focus-visible{outline:3px solid var(--nb-accent);outline-offset:2px}
.nb-field{background:var(--nb-card);color:var(--nb-ink);border:2px solid var(--nb-line);box-shadow:2px 2px 0 var(--nb-shadow)}
.nb-field-link{transition:transform .12s ease,box-shadow .12s ease}
.nb-field-link:hover{transform:translate(-1px,-1px);box-shadow:3px 3px 0 var(--nb-shadow)}
.nb-menu{background:var(--nb-card);color:var(--nb-ink);border:2px solid var(--nb-line);box-shadow:3px 3px 0 var(--nb-shadow)}
:where(.nb-opt){display:flex}
.nb-opt{width:100%;align-items:center;gap:10px;padding:9px 12px;font-size:12px;font-weight:700;text-transform:uppercase;text-align:start;cursor:pointer}
.nb-opt:hover{background:var(--nb-btn);color:var(--nb-on)}
:where(.nb-link){display:flex}
.nb-link{align-items:center;gap:10px;padding:7px 10px;border:2px solid transparent;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.02em;color:var(--nb-ink);transition:transform .12s ease,background-color .12s ease,box-shadow .12s ease}
.nb-link:hover{background:var(--nb-gray);border:2px dotted var(--nb-dot)}
.nb-link-on,.nb-link-on:hover{background:var(--nb-grad);color:var(--nb-on);border:2px solid #000;box-shadow:3px 3px 0 #000}
.nb-badge{display:inline-grid;place-items:center;min-width:20px;height:20px;padding:0 6px;border-radius:9999px;font-size:9px;font-weight:800;line-height:1;color:#fff;background:#ef4444;border:2px solid var(--nb-line);font-variant-numeric:tabular-nums}
.nb-badge-orders{background:#3b82f6;color:#fff}
.nb-badge-repairs{background:#f59e0b;color:#1f1300}
.nb-badge-stock{background:#8b5cf6;color:#fff}
.nb-summary{background:var(--nb-grad);color:var(--nb-on);border:2px solid #000;box-shadow:3px 3px 0 #000}
.nb-summary-chip{padding:6px 8px;text-align:start;min-width:0;background:color-mix(in srgb,var(--nb-on) 14%,transparent);border:2px solid color-mix(in srgb,var(--nb-on) 32%,transparent);color:inherit;cursor:pointer;transition:background-color .12s ease}
.nb-summary-chip:hover{background:color-mix(in srgb,var(--nb-on) 26%,transparent)}
.nb-skel{background:linear-gradient(90deg,color-mix(in srgb,var(--nb-ink) 8%,transparent) 25%,color-mix(in srgb,var(--nb-ink) 17%,transparent) 50%,color-mix(in srgb,var(--nb-ink) 8%,transparent) 75%);background-size:200% 100%;animation:nbShimmer 1.3s linear infinite}
.nb-skel-on{background:linear-gradient(90deg,color-mix(in srgb,var(--nb-on) 14%,transparent) 25%,color-mix(in srgb,var(--nb-on) 30%,transparent) 50%,color-mix(in srgb,var(--nb-on) 14%,transparent) 75%);background-size:200% 100%;animation:nbShimmer 1.3s linear infinite}
.nb-skel-light{background:linear-gradient(90deg,rgba(15,23,42,.07) 25%,rgba(15,23,42,.15) 50%,rgba(15,23,42,.07) 75%);background-size:200% 100%;animation:nbShimmer 1.3s linear infinite}
.nb-notif{position:relative;display:flex;align-items:flex-start;gap:12px;padding:12px 14px;background:#ffffff;color:#0f172a;border:1px solid #e2e8f0;border-radius:16px;box-shadow:0 1px 2px rgba(15,23,42,.06);content-visibility:auto;contain-intrinsic-size:auto 76px;transition:opacity .2s ease,transform .2s ease,box-shadow .15s ease}
.nb-notif:hover{box-shadow:0 6px 16px rgba(15,23,42,.1)}
.nb-notif-unread{border-color:var(--nb-accent);box-shadow:0 0 0 3px color-mix(in srgb,var(--nb-accent) 22%,transparent)}
.nb-notif-dot{display:inline-block;flex:none;width:8px;height:8px;border-radius:9999px;background:var(--nb-grad)}
.nb-notif-del{display:inline-grid;place-items:center;flex:none;width:26px;height:26px;border-radius:9999px;background:#f1f5f9;color:#64748b;border:0;cursor:pointer;transition:background-color .12s ease,color .12s ease}
.nb-notif-del:hover{background:#fee2e2;color:#dc2626}
.nb-notif-del:focus-visible{outline:3px solid var(--nb-accent);outline-offset:2px}
.nb-nt{display:inline-flex;align-items:center;justify-content:center;flex:none;width:36px;height:36px;border-radius:12px;background:var(--nb-grad);color:var(--nb-on);box-shadow:inset 0 -2px 0 rgba(0,0,0,.12)}
.nb-nt-yellow{background:linear-gradient(135deg,#fde047,#eab308);color:#422006}
.nb-nt-red{background:linear-gradient(135deg,#fb7185,#dc2626);color:#fff}
.custom-scrollbar-thin{scrollbar-width:thin;scrollbar-color:#d4d4d8 transparent}
.custom-scrollbar-thin::-webkit-scrollbar{width:6px;height:6px}
.custom-scrollbar-thin::-webkit-scrollbar-track{background:transparent}
.custom-scrollbar-thin::-webkit-scrollbar-thumb{background:#d4d4d8;border-radius:9999px}
.custom-scrollbar-thin::-webkit-scrollbar-thumb:hover{background:#a1a1aa}
.custom-scrollbar-thin::-webkit-scrollbar-button{display:none;width:0;height:0}
.custom-scrollbar-thin::-webkit-scrollbar-corner{background:transparent}
@keyframes nbIn{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}
@keyframes nbPop{0%{transform:scale(.4);opacity:0}65%{transform:scale(1.25)}100%{transform:scale(1);opacity:1}}
@keyframes nbWiggle{0%,100%{transform:rotate(0)}25%{transform:rotate(14deg)}75%{transform:rotate(-14deg)}}
@keyframes nbFade{from{opacity:0}to{opacity:1}}
@keyframes nbFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}
@keyframes nbShimmer{from{background-position:200% 0}to{background-position:-200% 0}}
.notif-panel{animation:nbIn .16s ease-out both;transform-origin:top}
.badge-pop{animation:nbPop .3s ease-out both}
.bell-ring{animation:nbWiggle .5s ease-in-out 3;transform-origin:50% 0}
.lang-fade{animation:nbFade .2s ease-out both}
.empty-float{animation:nbFloat 3.2s ease-in-out infinite}
@media (max-height:720px){.nb-promo{display:none}}
@media (prefers-reduced-motion:reduce){
  .nb-btn,.nb-link,.nb-field-link,.nb-notif,.nb-notif-del,.nb-summary-chip{transition:none}
  .notif-panel,.badge-pop,.bell-ring,.lang-fade,.empty-float,.nb-skel,.nb-skel-on,.nb-skel-light{animation:none}
}
`;

const ShopStyles = memo(() => <style>{STYLES}</style>);

const AllCaughtUp = memo(() => {
  const uid = useId().replace(/[^\w-]/g, "");
  const bell = `${uid}-bell`;
  return (
    <svg viewBox="0 0 160 160" fill="none" className="w-full h-full" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={bell} x1="52" y1="34" x2="112" y2="104" gradientUnits="userSpaceOnUse">
          <stop style={{ stopColor: "var(--nb-g1)" }} />
          <stop offset="1" style={{ stopColor: "var(--nb-g2)" }} />
        </linearGradient>
      </defs>
      <circle cx="80" cy="80" r="72" style={{ fill: "color-mix(in srgb, var(--nb-accent) 16%, var(--nb-gray))" }} />
      <ellipse cx="80" cy="128" rx="30" ry="5" style={{ fill: "var(--nb-ink)" }} opacity=".1" />
      <g className="empty-float">
        <circle cx="80" cy="33" r="5" style={{ fill: "color-mix(in srgb, var(--nb-g2) 60%, #000)" }} />
        <path
          d="M80 38c-18 0-30 13-30 31v18c0 6-3 11-8 15h76c-5-4-8-9-8-15V69c0-18-12-31-30-31z"
          fill={`url(#${bell})`}
        />
        <path d="M60 70c0-10 6-19 15-22" stroke="#fff" strokeOpacity=".55" strokeWidth="4" strokeLinecap="round" />
        <path d="M70 106a10 10 0 0020 0z" style={{ fill: "color-mix(in srgb, var(--nb-g2) 60%, #000)" }} />
        <circle cx="116" cy="52" r="17" style={{ fill: "var(--nb-card)" }} />
        <circle cx="116" cy="52" r="14" style={{ fill: "color-mix(in srgb, var(--nb-g2) 55%, #000)" }} />
        <path
          d="M109 52l5 5 9-10"
          style={{ stroke: "var(--nb-g1)" }}
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
      <path d="M32 54l2.4 6.1 6.1 2.4-6.1 2.4-2.4 6.1-2.4-6.1-6.1-2.4 6.1-2.4z" style={{ fill: "var(--nb-accent)" }} />
      <path d="M124 108l1.8 4.6 4.6 1.8-4.6 1.8-1.8 4.6-1.8-4.6-4.6-1.8 4.6-1.8z" style={{ fill: "var(--nb-btn)" }} />
      <circle cx="40" cy="104" r="3" style={{ fill: "var(--nb-accent)" }} opacity=".6" />
      <circle cx="132" cy="84" r="2.5" style={{ fill: "var(--nb-btn)" }} opacity=".6" />
    </svg>
  );
});

const PromoArt = memo(() => (
  <svg viewBox="0 0 80 64" className="h-full w-full" aria-hidden="true" focusable="false">
    <ellipse cx="40" cy="58" rx="22" ry="3.5" style={{ fill: "var(--nb-ink)" }} opacity=".1" />
    <g className="empty-float">
      <path d="M30 22v-4a10 10 0 0120 0v4" fill="none" style={{ stroke: "var(--nb-ink)" }} strokeWidth="3" strokeLinecap="round" />
      <rect x="20" y="22" width="40" height="32" style={{ fill: "var(--nb-btn)", stroke: "var(--nb-ink)" }} strokeWidth="2.5" />
      <circle cx="40" cy="38" r="7" style={{ fill: "var(--nb-card)" }} />
      <path d="M37 38l2.5 2.5 4.5-5" fill="none" style={{ stroke: "var(--nb-btn)" }} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </g>
    <path d="M10 20l1.6 4 4 1.6-4 1.6-1.6 4-1.6-4-4-1.6 4-1.6z" style={{ fill: "var(--nb-accent)" }} />
    <circle cx="68" cy="16" r="3" style={{ fill: "var(--nb-accent)" }} opacity=".7" />
  </svg>
));

const PromoCard = memo(({ x, onClick }) => (
  <div className="nb-promo nb-gray nb-line mx-2 mb-2 flex-shrink-0 border-2 p-3 text-center">
    <div className="mx-auto h-14 w-20"><PromoArt /></div>
    <p className="mt-1 text-xs font-extrabold">{x.promoTitle}</p>
    <p className="nb-muted mt-0.5 text-[10px] font-semibold leading-snug">{x.promoText}</p>
    <Link to="/shop/subscriptions" onClick={onClick} className="nb-btn nb-btn-go mt-2.5 h-9 w-full text-[11px] uppercase">
      {x.promoBtn}
    </Link>
  </div>
));

const SidebarLink = memo(({ item, label, active, badge, badgeCls, loading, onClick }) => {
  const Icon = item.icon;
  return (
    <Link
      to={item.path}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      title={label}
      className={`nb-link ${active ? "nb-link-on" : ""}`}
    >
      <Icon size={NAV_ICON} aria-hidden="true" className="flex-shrink-0" />
      <span className="flex-1 truncate">{label}</span>
      {loading && badge === 0 && <span aria-hidden="true" className="nb-skel h-5 w-5 flex-shrink-0 rounded-full" />}
      {badge > 0 && <span className={`nb-badge flex-shrink-0 ${badgeCls}`}>{badgeText(badge)}</span>}
    </Link>
  );
});

const SidebarNav = memo(({ t, pathname, chatUnread, badges, badgesLoading, onClick }) => (
  <nav
    aria-label={t.navAria}
    className="lang-fade flex-1 overflow-y-auto overscroll-contain px-2 py-3 flex flex-col gap-1 custom-scrollbar-thin"
  >
    {ALL_ITEMS.map((item) => {
      const b = BADGE_BY_PATH[item.path];
      const isChats = item.path === CHATS_PATH;
      return (
        <SidebarLink
          key={item.path}
          item={item}
          label={t.pages[item.key]}
          active={pathname === item.path}
          badge={isChats ? chatUnread : b ? badges[b.key] : 0}
          badgeCls={b ? b.cls : ""}
          loading={!!b && badgesLoading}
          onClick={onClick}
        />
      );
    })}
  </nav>
));

const SidebarFooter = memo(({ t, onLogout }) => (
  <div className="nb-line p-2.5 flex flex-col gap-2 flex-shrink-0 border-t-2">
    <button type="button" onClick={onLogout} className="nb-btn nb-btn-logout w-full py-1.5 text-xs uppercase">
      <FiLogOut size={14} aria-hidden="true" className="rtl:rotate-180" /> {t.logout}
    </button>
    <p className="nb-muted text-center text-[10px] font-semibold">© {YEAR} Tech &amp; Restore</p>
  </div>
));

const SEARCH_DEBOUNCE_MS = 250;

const useDebounced = (value, ms) => {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return debounced;
};

const findMatches = (items, query) => {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const out = [];
  for (let i = 0; i < items.length && out.length < 6; i++) {
    if (items[i].lower.includes(q)) out.push(items[i]);
  }
  return out;
};

const SearchBox = memo(({ t, onNavigate }) => {
  const [query, setQuery] = useState("");
  const debounced = useDebounced(query, SEARCH_DEBOUNCE_MS);
  const settled = debounced === query;
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  const items = useMemo(
    () => ALL_ITEMS.map((i) => ({ ...i, name: t.pages[i.key], lower: String(t.pages[i.key] ?? "").toLowerCase() })),
    [t]
  );
  const results = useMemo(() => findMatches(items, debounced), [debounced, items]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  const goTo = useCallback((path) => {
    onNavigate(path);
    setQuery("");
    setOpen(false);
  }, [onNavigate]);

  const onKeyDown = (e) => {
    if (e.key === "Enter") {
      const first = findMatches(items, query)[0];
      if (first) goTo(first.path);
    }
    if (e.key === "Escape") { setQuery(""); setOpen(false); }
  };

  return (
    <div ref={ref} role="search" className="relative w-full max-w-xl">
      <div className="nb-field flex h-10 items-center gap-2 rounded-full ps-4 pe-3">
        <FiSearch size={16} aria-hidden="true" className="flex-shrink-0" />
        <label htmlFor="shop-search" className="sr-only">{t.searchLabel}</label>
        <input
          id="shop-search"
          type="text"
          value={query}
          placeholder={t.searchPlaceholder}
          maxLength={SEARCH_MAX}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="search"
          onChange={(e) => { setQuery(sanitizeSearch(e.target.value)); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          className="min-w-0 flex-1 bg-transparent text-sm font-semibold outline-none placeholder:font-medium placeholder:opacity-60"
        />
      </div>

      {open && query.trim() && (settled || results.length > 0) && (
        <div className="nb-menu absolute inset-x-0 top-12 z-10 overflow-hidden rounded-2xl">
          {results.length ? results.map((r) => {
            const Icon = r.icon;
            return (
              <button key={r.path} type="button" onClick={() => goTo(r.path)} className="nb-opt">
                <Icon size={16} aria-hidden="true" className="flex-shrink-0" />
                <span className="flex-1 truncate">{r.name}</span>
                <span className="nb-muted hidden md:block text-[10px]">{t.groups[r.group]}</span>
                <FiChevronRight size={14} aria-hidden="true" className="rtl:rotate-180" />
              </button>
            );
          }) : (
            <p className="nb-muted px-4 py-3 text-sm font-semibold">{t.noResults}</p>
          )}
        </div>
      )}
    </div>
  );
});

const NotifSkeleton = memo(() => (
  <div className="nb-notif" aria-hidden="true">
    <div className="nb-skel-light h-9 w-9 flex-shrink-0 rounded-xl" />
    <div className="flex-1 space-y-2 pt-1">
      <div className="nb-skel-light h-2.5 w-2/3 rounded" />
      <div className="nb-skel-light h-2 w-full rounded" />
    </div>
  </div>
));

const NotifItem = memo(({ notif, t, locale, onDelete }) => {
  const { Icon, tone } = useMemo(() => getNotifMeta(notif.type), [notif.type]);
  const [exit, setExit] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const handleDelete = (e) => {
    e.stopPropagation();
    if (exit) return;
    setExit(true);
    timer.current = setTimeout(() => onDelete(notif.id), 200);
  };

  return (
    <div
      className={`nb-notif group ${notif.read ? "" : "nb-notif-unread"}
        ${exit ? "opacity-0 ltr:-translate-x-2 rtl:translate-x-2" : ""}`}
    >
      <span className={`nb-nt ${tone}`}>
        <Icon size={16} aria-hidden="true" />
      </span>

      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <p className={`flex items-center gap-1.5 min-w-0 text-[13px] leading-snug text-slate-900 ${notif.read ? "font-bold" : "font-extrabold"}`}>
            {!notif.read && <span aria-hidden="true" className="nb-notif-dot" />}
            <span className="truncate">{notif.title}</span>
          </p>
          <span className="shrink-0 text-[10px] font-bold text-slate-400">
            {formatTime(notif.timestamp, t, locale)}
          </span>
        </div>
        <p className="mt-0.5 text-xs font-medium leading-5 line-clamp-2 text-slate-500">{notif.message}</p>
      </div>

      <button
        type="button"
        onClick={handleDelete}
        title={t.notifications.delete}
        aria-label={t.notifications.delete}
        className="nb-notif-del sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100"
      >
        <FiX size={13} aria-hidden="true" />
      </button>
    </div>
  );
});

const SummaryCard = memo(({ x, badges, loading, onGo }) => {
  const total = badges.orders + badges.repairs + badges.stock;
  const rows = [
    { key: "orders", label: x.orders, path: "/shop/orders", n: badges.orders },
    { key: "repairs", label: x.repairs, path: "/shop/repair-requests", n: badges.repairs },
    { key: "stock", label: x.stock, path: "/shop/inventory", n: badges.stock },
  ];
  const openDashboard = useCallback(() => onGo(DASHBOARD_PATH), [onGo]);

  return (
    <section aria-busy={loading} className="nb-summary space-y-3 p-3.5">
      <div>
        <p className="text-[11px] font-extrabold uppercase opacity-80">{x.summaryTitle}</p>
        {loading ? (
          <span className="nb-skel-on mt-2 block h-8 w-24" aria-hidden="true" />
        ) : total > 0 ? (
          <p className="mt-1 text-3xl font-extrabold leading-none tabular-nums">{badgeText(total)}</p>
        ) : (
          <p className="mt-1 flex items-center gap-2 text-lg font-extrabold">
            <FiCheckCircle size={20} aria-hidden="true" /> {x.summaryClear}
          </p>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2">
        {rows.map((r) => (
          <button key={r.key} type="button" onClick={() => onGo(r.path)} className="nb-summary-chip">
            <span className="block truncate text-[10px] font-bold uppercase">{r.label}</span>
            {loading ? (
              <span className="nb-skel-on mt-1 block h-4 w-6" aria-hidden="true" />
            ) : (
              <span className="block text-base font-extrabold leading-tight tabular-nums">{badgeText(r.n)}</span>
            )}
          </button>
        ))}
      </div>

      <button type="button" onClick={openDashboard} className="nb-btn h-10 w-full text-xs uppercase">
        {x.openDashboard} <FiChevronRight size={14} aria-hidden="true" className="rtl:rotate-180" />
      </button>
    </section>
  );
});

const NotificationPanel = memo(({
  t, x, locale, name, notifications, loading, unreadCount, badges, badgesLoading, onDelete, onGo, onClose,
}) => {
  const n = t.notifications;
  const visible = useMemo(
    () => (notifications.length > MAX_RENDERED_NOTIFS ? notifications.slice(0, MAX_RENDERED_NOTIFS) : notifications),
    [notifications]
  );

  return (
    <div
      role="dialog"
      aria-label={x.panelAria}
      onClick={(e) => e.stopPropagation()}
      className="notif-panel nb-menu fixed top-[4.25rem] inset-x-3 sm:inset-x-auto sm:end-3 sm:w-[380px] max-h-[calc(100dvh-5.5rem)] flex flex-col overflow-hidden z-50"
    >
      <div className="nb-line flex flex-shrink-0 items-center justify-between gap-3 border-b-2 px-3.5 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="nb-tile nb-avatar h-9 w-9 text-sm font-extrabold uppercase">
            {name ? name.charAt(0) : <FiUser size={16} aria-hidden="true" />}
          </span>
          <p className="truncate text-sm font-extrabold">{tpl(x.hi, { name: name || t.owner })}</p>
        </div>
        <button type="button" onClick={onClose} aria-label={x.close} className="nb-btn h-8 w-8 flex-shrink-0">
          <FiX size={15} aria-hidden="true" />
        </button>
      </div>

      <div className="nb-gray min-h-0 flex-1 overflow-y-auto overscroll-contain custom-scrollbar-thin">
        <div className="space-y-4 p-3">
          <SummaryCard x={x} badges={badges} loading={badgesLoading} onGo={onGo} />

          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold uppercase">{x.activities}</h2>
              {unreadCount > 0 && (
                <span className="nb-muted text-[11px] font-bold">{tpl(n.newCount, { n: unreadCount })}</span>
              )}
            </div>

            {loading ? (
              <div className="space-y-2" role="status" aria-label={t.loadingAria}>
                {[0, 1, 2, 3].map((i) => <NotifSkeleton key={i} />)}
              </div>
            ) : notifications.length === 0 ? (
              <div className="flex flex-col items-center gap-1.5 py-6">
                <div className="h-28 w-28"><AllCaughtUp /></div>
                <p className="nb-muted text-sm font-extrabold uppercase">{n.empty}</p>
                <p className="nb-muted px-4 text-center text-xs font-semibold">{n.emptyHint}</p>
              </div>
            ) : (
              <div className="space-y-2">
                {visible.map((item) => (
                  <NotifItem key={item.id} notif={item} t={t} locale={locale} onDelete={onDelete} />
                ))}
                {notifications.length > visible.length && (
                  <p className="nb-muted px-3 py-1 text-center text-[10px] font-bold">
                    {tpl(n.onlyLatest, { n: MAX_RENDERED_NOTIFS })}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
});

const NotificationCenter = memo(({ t, x, locale, token, name, badges, badgesLoading, onNavigate }) => {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [badgeKey, setBadgeKey] = useState(0);
  const [ringing, setRinging] = useState(false);
  const unreadCount = useMemo(() => countUnread(notifications), [notifications]);

  const wrapRef = useRef(null);
  const prevUnreadRef = useRef(0);
  const ringTimer = useRef(null);
  const sigRef = useRef("");
  const busyRef = useRef(new Set());
  const tRef = useRef(t);
  tRef.current = t;

  useEffect(() => { prevUnreadRef.current = unreadCount; }, [unreadCount]);
  useEffect(() => () => clearTimeout(ringTimer.current), []);
  useEffect(() => { setOpen(false); }, [pathname]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const fetchNotifications = useCallback(async (signal) => {
    try {
      const res = await api.get("/api/notifications/shops", { signal });
      if (signal.aborted) return true;
      const data = normalizeNotifs(listOf(res.data));
      const sig = notifSignature(data);
      if (sig !== sigRef.current) {
        sigRef.current = sig;
        const newUnread = countUnread(data);
        setNotifications(data);
        if (newUnread > prevUnreadRef.current) {
          setBadgeKey((k) => k + 1);
          setRinging(true);
          clearTimeout(ringTimer.current);
          ringTimer.current = setTimeout(() => setRinging(false), 1800);
        }
      }
      return true;
    } catch {
      return signal.aborted;
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, []);

  usePoller(fetchNotifications, POLL_MS, !!token);

  const handleDelete = useCallback(async (id) => {
    if (!SAFE_ID.test(String(id))) return;
    const key = `del:${id}`;
    if (busyRef.current.has(key)) return;
    busyRef.current.add(key);
    try {
      await api.delete(`/api/notifications/shops/${encodeURIComponent(id)}`);
      setNotifications((prev) => {
        const next = prev.filter((n) => n.id !== id);
        sigRef.current = notifSignature(next);
        return next;
      });
      toast.success(tRef.current.toasts.deleted);
    } catch {
      toast.error(tRef.current.toasts.deleteFail);
    } finally {
      busyRef.current.delete(key);
    }
  }, []);

  const toggle = useCallback(() => setOpen((v) => !v), []);
  const close = useCallback(() => setOpen(false), []);

  return (
    <div className="relative flex-shrink-0" ref={wrapRef}>
      <button
        type="button"
        onClick={toggle}
        aria-label={unreadCount > 0 ? tpl(t.bellAria, { n: unreadCount }) : t.notifications.title}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={`nb-btn nb-bell relative w-10 h-10 ${open ? "nb-bell-open" : ""}`}
      >
        <FiBell size={ICON} aria-hidden="true" className={ringing ? "bell-ring" : ""} />
        {unreadCount > 0 && (
          <span
            key={badgeKey}
            aria-hidden="true"
            className="badge-pop nb-line absolute -top-2 -end-2 min-w-[20px] h-[20px] px-1.5 rounded-full grid place-items-center text-[9px] font-extrabold leading-none text-white bg-red-500 border-2"
          >
            {unreadCount > 9 ? "+9" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <NotificationPanel
          t={t}
          x={x}
          locale={locale}
          name={name}
          notifications={notifications}
          loading={loading}
          unreadCount={unreadCount}
          badges={badges}
          badgesLoading={badgesLoading}
          onDelete={handleDelete}
          onGo={onNavigate}
          onClose={close}
        />
      )}
    </div>
  );
});

const ShopHeader = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const language = useAppLanguage();
  const isAr = language === "ar";
  const L = isAr ? shopAr : shopEn;
  const base = L.header;
  const t = useMemo(
    () => ({
      ...base,
      pages: {
        reports: REPORTS_LABEL[language] || REPORTS_LABEL.en,
        reviews: REVIEWS_LABEL[language] || REVIEWS_LABEL.en,
        ...base.pages,
      },
    }),
    [base, language]
  );
  const x = HDR_TEXT[language] || HDR_TEXT.en;
  const locale = L.locale;
  const dir = isAr ? "rtl" : "ltr";
  const fontStyle = useMemo(() => getFontStyle(language), [language]);
  const isMobile = useMediaQuery(MOBILE_QUERY);

  const [darkMode, setDarkMode] = useState(() => readStorage("darkMode") === "true");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [chatUnread, setChatUnread] = useState(0);
  const [badges, setBadges] = useState(INITIAL_BADGES);
  const [badgesLoaded, setBadgesLoaded] = useState(false);
  const token = useMemo(() => {
    const stored = readStorage("authToken");
    return isTokenExpired(stored) ? null : stored;
  }, []);
  const shopId = useMemo(() => {
    const id = readStorage("id");
    return id && SAFE_ID.test(id) ? id : null;
  }, []);
  const profileName = useMemo(() => readProfileName(token), [token]);
  const busyRef = useRef(false);
  const tRef = useRef(t);
  const darkRef = useRef(darkMode);
  tRef.current = t;
  darkRef.current = darkMode;
  const onChatsPage = pathname === CHATS_PATH;
  const drawerOpen = sidebarOpen && isMobile;
  const menuBadgeTotal = chatUnread + badges.orders + badges.repairs + badges.stock;
  const badgesLoading = !!token && !badgesLoaded;

  useEffect(() => {
    if (!token) navigate("/login", { replace: true });
  }, [token, navigate]);

  useEffect(() => {
    if (!token) return undefined;
    const ms = readTokenExpiryMs(token) - Date.now();
    if (ms <= 0) {
      navigate("/login", { replace: true });
      return undefined;
    }
    const id = setTimeout(() => navigate("/login", { replace: true }), Math.min(ms, MAX_TIMEOUT));
    return () => clearTimeout(id);
  }, [token, navigate]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
    writeStorage("darkMode", String(darkMode));
  }, [darkMode]);

  useEffect(() => {
    const onTheme = (e) => setDarkMode(!!e.detail);
    window.addEventListener(THEME_EVENT, onTheme);
    return () => window.removeEventListener(THEME_EVENT, onTheme);
  }, []);

  useEffect(() => { setSidebarOpen(false); }, [pathname]);
  useEffect(() => { if (!isMobile) setSidebarOpen(false); }, [isMobile]);

  useEffect(() => {
    if (!drawerOpen) return undefined;
    const onKey = (e) => { if (e.key === "Escape") setSidebarOpen(false); };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [drawerOpen]);

  useEffect(() => {
    const onUnread = (e) => {
      const n = Number(e.detail);
      if (Number.isFinite(n)) setChatUnread(Math.max(0, Math.floor(n)));
    };
    window.addEventListener(UNREAD_EVENT, onUnread);
    return () => window.removeEventListener(UNREAD_EVENT, onUnread);
  }, []);

  useEffect(() => {
    const onBadges = (e) => setBadges((prev) => applyBadges(prev, e.detail));
    window.addEventListener(BADGE_EVENT, onBadges);
    return () => window.removeEventListener(BADGE_EVENT, onBadges);
  }, []);

  const loadBadges = useCallback(async (signal) => {
    const get = (path, params) => api.get(path, { params, signal });
    const [o, r, s] = await Promise.allSettled([
      get(ORDERS_PATH, LIST_PARAMS),
      get(REPAIRS_PATH, LIST_PARAMS),
      get(INVENTORY_PATH, INVENTORY_PARAMS),
    ]);
    if (signal.aborted) return true;
    const patch = {};
    if (o.status === "fulfilled") patch.orders = countOrders(o.value.data);
    if (r.status === "fulfilled") patch.repairs = countRepairs(r.value.data);
    if (s.status === "fulfilled") patch.stock = countLowStock(s.value.data);
    const got = Object.keys(patch).length > 0;
    if (got) setBadges((prev) => applyBadges(prev, patch));
    setBadgesLoaded(true);
    return got;
  }, []);

  const loadChatUnread = useCallback(async (signal) => {
    try {
      const { data } = await chatApi.unreadCount(shopId);
      if (!signal.aborted) setChatUnread(parseCount(data));
      return true;
    } catch {
      return signal.aborted;
    }
  }, [shopId]);

  usePoller(loadBadges, BADGES_POLL_MS, !!token);
  usePoller(loadChatUnread, POLL_MS, !!token && !!shopId && !onChatsPage);

  const handleLogout = useCallback(async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    try {
      const refreshToken = readStorage("refreshToken");
      const d = tRef.current.dialogs;
      const ok = await confirmDialog({
        title: d.logoutTitle,
        text: d.logoutText,
        confirmButtonColor: "#059669",
        cancelButtonColor: "#ef4444",
        confirmButtonText: d.logoutConfirm,
        cancelButtonText: d.cancel,
      }, darkRef.current);
      if (!ok) return;
      try {
        if (token && refreshToken)
          await api.post("/api/auth/logout", { refreshToken }, { headers: { Authorization: `Bearer ${token}` } });
      } catch {}
      const lang = readStorage("appLanguage");
      try { localStorage.clear(); sessionStorage.clear(); } catch {}
      writeStorage("darkMode", String(darkRef.current));
      if (lang) writeStorage("appLanguage", lang);
      navigate("/login", { replace: true });
    } finally {
      busyRef.current = false;
    }
  }, [token, navigate]);

  const closeSidebar = useCallback(() => setSidebarOpen(false), []);
  const openSidebar = useCallback(() => setSidebarOpen(true), []);
  const goTo = useCallback((path) => {
    if (ALLOWED_PATHS.has(path)) navigate(path);
  }, [navigate]);

  const toastStyle = useMemo(() => ({
    ...fontStyle,
    fontSize: 13,
    fontWeight: 600,
    borderRadius: 0,
    border: "2px solid var(--nb-line)",
    boxShadow: "3px 3px 0 var(--nb-shadow)",
    background: "var(--nb-card)",
    color: "var(--nb-ink)",
  }), [fontStyle]);

  const pageKey = PATH_KEY[pathname];
  const pageTitle = pathname === DASHBOARD_PATH
    ? t.dashboardTitle
    : (pageKey && t.pages[pageKey]) || t.pages.fallback;
  const greeting = tpl(x.hi, { name: profileName || t.owner });

  return (
    <div className={`nb ${darkMode ? "nb-dark" : ""} contents`} dir={dir} lang={language} style={fontStyle}>
      <ToastContainer
        position={isAr ? "top-left" : "top-right"}
        rtl={isAr}
        theme={darkMode ? "dark" : "light"}
        toastStyle={toastStyle}
      />

      {drawerOpen && (
        <div className="fixed inset-0 bg-black/60 z-[60]" onClick={closeSidebar} aria-hidden="true" />
      )}

      <aside
        aria-label={t.sidebarAria}
        className={`nb-surface nb-line fixed inset-y-0 start-0 z-[70] w-52 flex flex-col border-e-2 transition-[transform,visibility] duration-300 motion-reduce:transition-none
          ${drawerOpen ? "translate-x-0 visible" : "-translate-x-full rtl:translate-x-full invisible"}
          lg:translate-x-0 lg:rtl:translate-x-0 lg:visible`}
      >
        <div className="nb-line flex items-center justify-between gap-2 px-3 h-16 flex-shrink-0 border-b-2">
          <Link
            to={DASHBOARD_PATH}
            aria-label={t.logoAlt}
            onClick={closeSidebar}
            className="nb-link !border-transparent !bg-transparent !p-1 !shadow-none flex items-center gap-2 min-w-0"
          >
            <img
              src={logo}
              alt={t.logoAlt}
              width="36"
              height="36"
              decoding="async"
              fetchPriority="high"
              referrerPolicy="no-referrer"
              className="h-9 w-auto max-w-[56px] flex-shrink-0 object-contain"
            />
            <span key={language} className="lang-fade min-w-0 leading-tight normal-case">
              <span className="block text-lg font-extrabold tracking-tight truncate">
                {t.brand[0]}<span className="nb-accent-text">{t.brand[1]}</span>
              </span>
              <span className="nb-muted block text-[10px] font-semibold tracking-normal truncate">{t.brandSub}</span>
            </span>
          </Link>
          {drawerOpen && (
            <button
              type="button"
              onClick={closeSidebar}
              aria-label={t.closeMenu}
              className="nb-btn h-8 w-8 flex-shrink-0"
            >
              <FiX size={ICON} aria-hidden="true" />
            </button>
          )}
        </div>

        <SidebarNav
          key={language}
          t={t}
          pathname={pathname}
          chatUnread={chatUnread}
          badges={badges}
          badgesLoading={badgesLoading}
          onClick={closeSidebar}
        />

        <PromoCard x={x} onClick={closeSidebar} />

        <SidebarFooter t={t} onLogout={handleLogout} />
      </aside>

      <header
        role="banner"
        className="nb-surface nb-line fixed top-0 start-0 end-0 lg:start-52 h-16 z-40 border-b-2 flex items-center gap-3 px-4 sm:px-6"
      >
        {isMobile && (
          <button
            type="button"
            onClick={openSidebar}
            aria-label={t.openMenu}
            aria-expanded={sidebarOpen}
            className="nb-btn relative w-10 h-10 flex-shrink-0"
          >
            <FiMenu size={20} aria-hidden="true" />
            {menuBadgeTotal > 0 && (
              <span aria-hidden="true" className="nb-badge absolute -top-2 -end-2">{badgeText(menuBadgeTotal)}</span>
            )}
          </button>
        )}

        <h1
          key={`${language}-${pathname}`}
          className="lang-fade min-w-0 flex-1 truncate text-base sm:hidden xl:block xl:flex-none xl:max-w-[200px] font-extrabold uppercase tracking-tight"
        >
          {pageTitle}
        </h1>

        <div className="hidden sm:block min-w-0 flex-1">
          <SearchBox t={t} onNavigate={goTo} />
        </div>

        <div className="flex flex-shrink-0 items-center gap-2.5">
          <NotificationCenter
            t={t}
            x={x}
            locale={locale}
            token={token}
            name={profileName}
            badges={badges}
            badgesLoading={badgesLoading}
            onNavigate={goTo}
          />

          <Link
            to="/shop/profile"
            aria-label={profileName || t.owner}
            className="nb-field nb-field-link flex items-center gap-2.5 h-10 ps-1 pe-1 md:pe-4 rounded-full flex-shrink-0"
          >
            <span className="nb-tile nb-avatar w-8 h-8 text-sm font-extrabold uppercase">
              {profileName ? profileName.charAt(0) : <FiUser size={16} aria-hidden="true" />}
            </span>
            <span key={language} className="lang-fade hidden md:block leading-tight text-start">
              <span className="block text-xs font-extrabold truncate max-w-[130px]">{greeting}</span>
              <span className="nb-muted block text-[10px] font-bold">{t.businessProfile}</span>
            </span>
          </Link>
        </div>
      </header>

      <ShopStyles />
    </div>
  );
};

export default memo(ShopHeader);