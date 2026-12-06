import React, { useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef, memo, lazy, Suspense } from 'react';
import { createPortal } from 'react-dom';
import { useParams, useNavigate, useNavigationType, Link } from 'react-router-dom';
import {
  FiChevronLeft, FiChevronRight, FiChevronDown, FiShoppingCart, FiCheck, FiTag,
  FiMinus, FiPlus, FiAlertCircle, FiHeart, FiStar, FiMaximize2, FiX, FiEye,
} from 'react-icons/fi';
import { RiStoreLine } from 'react-icons/ri';
import { useQuery, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { gsap } from 'gsap';
import Lenis from 'lenis';
import api from '../common/api/api';
import useAuthStore from '../common/store/Auth';
import { resolveImageSrc, useResolvedImage } from '../common/utils/productutils';
import { useAppLanguage, languageDirection } from '../common/utils/useAppLanguage';
import { warmImages } from '../common/utils/imageCache';
import enTranslations from '../locales/en/translation.json';
import arTranslations from '../locales/ar/translation.json';
import frTranslations from '../locales/fr/translation.json';
import { EXTRAS_CSS, Toaster, toast } from '../components/user/UiExtras';
import { readStorage, clean, loadSwal, useHScroll } from '../components/user/ListingKit';

const loadProductModal = () => import('../components/user/ProductModal');
const ProductModal = lazy(loadProductModal);

const queryClient = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false, retry: false, gcTime: 10 * 60 * 1000 } } });

const RELATED_LIMIT = 10;
const SPEC_COLLAPSED = 12;
const CARD_IMG = 480;
const MAIN_IMG = 900;
const SAVED_KEY = 'nb_saved_devices';
const SAVED_MAX = 500;
const SPEC_MAX = 50;
const LOW_STOCK = 5;
const SWIPE_MIN = 40;
const ZOOM = 1.8;
const ZOOM_EASE = 0.055;
const GALLERY_MAX = 9;
const DOTS_MAX = 6;
const MAX_PRECONNECT = 3;
const LENIS_KEY = '__trLenis';
const CLEAR_PROPS = 'transform,opacity,visibility';
const TAB_IDS = ['overview', 'info'];
const TAB_KEYS = { overview: 'tabDescription', info: 'productInfo' };
const EMPTY_LIST = Object.freeze([]);
const SLIDER_SK = [0, 1, 2, 3, 4];
const INFO_SK = [0, 1, 2, 3, 4];
const THUMB_SK = [0, 1, 2, 3];
const ALL_KEY = ['productsAll'];
const PRODUCT_STALE = 5 * 60 * 1000;
const PRODUCT_CACHE_MAX = 80;
const IMG_CACHE_MAX = 400;
const IMG_TTL = 30 * 60 * 1000;
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const ABSOLUTE_SRC = /^https?:\/\//i;
const UNSAFE_SCHEME = /^\s*(javascript|data|blob|vbscript|file):/i;
const REDUCED_Q = '(prefers-reduced-motion: reduce)';
const FONT_URL = 'https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&family=Cairo:wght@400;600;700;800&display=swap';
const SLIDE_W = 'w-44 sm:w-[calc((100%_-_2rem)/3)] md:w-[calc((100%_-_3rem)/4)] lg:w-[calc((100%_-_4rem)/5)]';
const TRUST_ITEMS = [
  ['shield', 'securePayments'],
  ['card', 'cashOnDelivery'],
  ['award', 'authentic'],
];

const T = {
  micro: 'text-[11px] leading-4 font-medium tracking-[0.01em] rtl:tracking-normal',
  caption: 'text-xs leading-[1.125rem] font-semibold',
  body: 'text-sm leading-[1.375rem] font-medium',
  strong: 'text-sm leading-5 font-semibold',
  title: 'text-base leading-6 font-bold tracking-[-0.01em] rtl:tracking-normal',
  h2: 'text-lg leading-7 font-bold tracking-[-0.01em] rtl:tracking-normal sm:text-xl sm:leading-7',
  h1: 'text-2xl leading-8 font-bold tracking-[-0.02em] rtl:tracking-normal sm:text-3xl sm:leading-9',
};

const categoryPath = (id) => `/products/category/${encodeURIComponent(id)}`;
const devicePath = (id) => `/device/${encodeURIComponent(id)}`;
const shopPath = (id) => `/shops/${encodeURIComponent(id)}`;
const catKey = (id) => ['detailCategory', String(id)];

const CSS = `
@font-face{font-family:'Poppins Fallback';src:local('Arial'),local('Helvetica');size-adjust:112.6%;ascent-override:93.4%;descent-override:35.2%;line-gap-override:7.4%}
html.lenis,html.lenis body{height:auto}
.lenis.lenis-smooth{scroll-behavior:auto!important}
.lenis.lenis-smooth [data-lenis-prevent]{overscroll-behavior:contain}
.lenis.lenis-stopped{overflow:clip}
.dv{--dx:1;--nb:#f3f4f6;--nbh:#e5e7eb;--nba:#d1d5db;--nbt:#052e1e;--pg:#f9fafb;--card:#ffffff;--menu:#ffffff;--soft:#f3f4f6;--hover:#eceef1;--txt:#052e1e;--mut:rgba(5,46,30,.72);--line:#e5e7eb;--bd:#e5e7eb;--shd:rgba(16,24,40,.08);--acc:#059669;--ring:#047857;--good:#047857;--warn:#b45309;--bad:#be123c;--sale:#c2410c;--ink:#052e1e;--hi:rgba(255,255,255,.8);--scrim:rgba(0,0,0,.6);background:var(--pg);color:var(--txt);color-scheme:light;line-height:1.55;font-family:'Poppins','Poppins Fallback',ui-sans-serif,system-ui,-apple-system,'Segoe UI','Cairo',sans-serif;font-kerning:normal;font-synthesis:none;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;-webkit-text-size-adjust:100%;text-size-adjust:100%;text-rendering:optimizeLegibility;-webkit-tap-highlight-color:transparent}
.dv[dir=rtl]{--dx:-1}
.dv-dark{--nb:#1a2b22;--nbh:#244034;--nba:#2f5040;--nbt:#f2fbf6;--pg:#0a120e;--card:#111d17;--menu:#17291f;--soft:#1a2b22;--hover:#244034;--txt:#f2fbf6;--mut:rgba(242,251,246,.72);--line:#2a3830;--bd:#2a3830;--shd:rgba(0,0,0,.4);--acc:#39ff88;--ring:#39ff88;--good:#39ff88;--warn:#fbbf24;--bad:#fb7185;--sale:#fdba74;--hi:rgba(255,255,255,.08);--scrim:rgba(0,0,0,.78);color-scheme:dark}
.dv.dv-portal{background:transparent;min-height:0}
.dv[lang=ar]{font-family:'Cairo','Poppins',ui-sans-serif,system-ui,sans-serif}
.dv[lang=ar] *{letter-spacing:0!important}
.dv[lang=ar] :is(h1,h2,h3){line-height:1.45}
.dv[lang=ar] :is(p,dt,dd){line-height:1.7}
.dv :is(h1,h2,h3){text-wrap:balance}
.dv :is(p,dd){text-wrap:pretty}
.dv button,.dv input{font-family:inherit}
.dv :is(a,button,[tabindex]):focus-visible{outline:3px solid var(--ring);outline-offset:2px}
.dv-main{padding-top:calc(var(--dv-top,0px) + 1.5rem)}
@media (min-width:640px){.dv-main{padding-top:calc(var(--dv-top,0px) + 2rem)}}
.dv-card{background:var(--card);color:var(--txt);border:1px solid var(--line);border-radius:1rem;box-shadow:0 1px 2px var(--shd)}
.dv-panel{background:var(--card);border:1px solid var(--line);border-radius:.75rem}
.dv-head{display:flex;align-items:center;gap:.75rem;margin-bottom:1rem;padding:.5rem .75rem;background:var(--soft);border:1px solid var(--line);border-radius:.75rem}
.dv-tile{display:flex;align-items:center;gap:.75rem;padding:.625rem .75rem;background:var(--soft);border:1px solid var(--line);border-radius:.75rem}
.dv-mut{color:var(--mut)}
.dv-good{color:var(--good)}
.dv-sale{color:var(--sale)}
.dv-bad{color:var(--bad)}
.dv-old{color:var(--mut);text-decoration:line-through}
.dv-line{border-color:var(--line)}
.dv-link{border-radius:.375rem;transition:color .2s ease}
@media (hover:hover){.dv-link:hover{color:var(--acc);text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:4px}}
.dv-chip{display:inline-flex;align-items:center;gap:.375rem;border:1px solid var(--bd);border-radius:999px;padding:.25rem .75rem;font-size:12px;line-height:18px;font-weight:700;background:var(--soft);color:var(--txt)}
.dv-bdg{display:inline-flex;align-items:center;height:1.5rem;padding:0 .5rem;border:1px solid var(--bd);border-radius:.375rem;font-size:11px;line-height:1;font-weight:700;background:var(--soft);color:var(--txt)}
.dv-a{background:#39ff88;border-color:#39ff88;color:#052e1e}
.dv-w{background:#fbbf24;border-color:#fbbf24;color:#3b2300}
.dv-r{background:#e11d48;border-color:#e11d48;color:#ffffff}
.dv-s{background:#38bdf8;border-color:#38bdf8;color:#04293a}
.dv-btn{display:inline-flex;align-items:center;justify-content:center;gap:.5rem;min-height:2.75rem;padding:.625rem 1.25rem;border:1px solid var(--bd);border-radius:.75rem;background:var(--nb);color:var(--nbt);font-size:14px;line-height:20px;font-weight:700;cursor:pointer;user-select:none;box-shadow:0 1px 2px var(--shd);transition:transform .25s cubic-bezier(.22,1,.36,1),box-shadow .25s ease,background-color .2s ease,border-color .2s ease}
.dv-btn:active:not(:disabled){transform:translate3d(0,1px,0) scale(.98);box-shadow:none}
.dv-btn:disabled{opacity:.5;cursor:not-allowed}
@media (hover:hover){.dv-btn:hover:not(:disabled){background:var(--nbh);transform:translate3d(0,-1px,0)}}
.dv-btn-a{background:#39ff88;border-color:#39ff88;color:#052e1e}
.dv-btn-a:active:not(:disabled){background:#22e676;border-color:#22e676}
@media (hover:hover){.dv-btn-a:hover:not(:disabled){background:#7dffb0;border-color:#7dffb0}}
.dv-btn-on{background:#39ff88;border-color:#39ff88;color:#052e1e}
.dv-btn-sm{min-height:2.25rem;padding:.375rem .75rem;font-size:12px;line-height:18px}
.dv-fab{position:absolute;z-index:10;display:grid;place-items:center;border:1px solid #e5e7eb;border-radius:999px;background:#ffffff;color:#052e1e;cursor:pointer;box-shadow:0 1px 3px rgba(16,24,40,.12);transition:transform .25s cubic-bezier(.22,1,.36,1),background-color .2s ease,border-color .2s ease}
.dv-fab:active:not(:disabled){transform:scale(.92)}
.dv-fab:disabled{opacity:.5;cursor:not-allowed}
@media (hover:hover){.dv-fab:hover:not(:disabled){background:#39ff88;border-color:#39ff88}}
.dv-fab-on{background:#39ff88;border-color:#39ff88}
.dv-field{display:inline-flex;align-items:center;gap:2px;padding:4px;background:var(--soft);border:1px solid var(--bd);border-radius:.75rem}
.dv-step{display:flex;align-items:center;justify-content:center;width:2.75rem;height:2.75rem;border-radius:.5rem;border:1px solid var(--line);background:var(--card);color:var(--txt);cursor:pointer;transition:background-color .2s ease,transform .2s ease}
.dv-step:active:not(:disabled){transform:scale(.92)}
.dv-step:disabled{opacity:.4;cursor:not-allowed}
@media (hover:hover){.dv-step:hover:not(:disabled){background:#39ff88;color:#052e1e;border-color:#39ff88}}
.dv-pcard{background:var(--card);color:var(--txt);border:1px solid var(--line);border-radius:1rem;box-shadow:0 1px 2px var(--shd);overflow:hidden;transition:transform .3s cubic-bezier(.22,1,.36,1),box-shadow .3s ease,border-color .2s ease}
@media (hover:hover){.dv-pcard:hover{transform:translate3d(0,-3px,0);box-shadow:0 8px 20px var(--shd);border-color:var(--nba)}}
.dv-arrow{display:none;opacity:0;transition:opacity .2s ease,transform .2s ease,background-color .2s ease}
.group:focus-within .dv-arrow{opacity:1}
@media (hover:hover){.dv-arrow{display:grid}.group:hover .dv-arrow{opacity:1}}
.dv-thumb{display:block;padding:3px;overflow:hidden;background:#ffffff;border:1px solid var(--line);border-radius:.75rem;cursor:pointer;transition:border-color .2s ease,transform .2s ease,box-shadow .2s ease}
.dv-thumb:active{transform:scale(.96)}
@media (hover:hover){.dv-thumb:hover{border-color:var(--nba)}}
.dv-thumb-on,.dv-thumb-on:hover{border-color:#39ff88;box-shadow:0 0 0 2px #39ff88}
.dv-spec{position:relative;transition:background-color .2s ease}
.dv-spec:nth-child(odd){background:var(--soft)}
@media (hover:hover){.dv-spec:hover{background:var(--hover)}}
.dv-cols>*+*{border-top:1px solid var(--line)}
@media (min-width:1024px){.dv-cols>*+*{border-top:0;border-inline-start:1px solid var(--line)}}
.dv-tab{white-space:nowrap;margin:.5rem 0;padding:.4rem 1.1rem;font-size:14px;line-height:20px;font-weight:700;color:var(--txt);border:1px solid transparent;border-radius:.75rem;cursor:pointer;transition:background-color .25s ease,border-color .25s ease,box-shadow .25s ease,color .25s ease}
@media (hover:hover){.dv-tab:hover{border-color:var(--bd);background:var(--card)}}
.dv-tab-on,.dv-tab-on:hover{color:#052e1e;background:#39ff88;border-color:#39ff88;box-shadow:0 1px 2px var(--shd)}
.dv-tabbar{position:sticky;top:var(--dv-nav,0px);z-index:30;background:var(--pg);border-bottom:1px solid var(--line);transition:top .25s cubic-bezier(.2,.8,.2,1)}
body:has(.nv-root[data-hide=true]) .dv-tabbar{top:0}
@media (min-width:1024px){.dv-stick{position:sticky;top:calc(var(--dv-nav,0px) + 12px);align-self:start;transition:top .25s cubic-bezier(.2,.8,.2,1)}body:has(.nv-root[data-hide=true]) .dv-stick{top:12px}}
.dv-bar{background:var(--card);border-top:1px solid var(--line);border-radius:1rem 1rem 0 0;box-shadow:0 -4px 16px var(--shd)}
.dv-zoom{overflow:hidden;isolation:isolate;touch-action:pan-y}
.dv-zoomlayer{position:absolute;inset:0;transform-origin:0 0;will-change:transform;backface-visibility:hidden}
.dv-slide{position:absolute;inset:0;opacity:0;visibility:hidden;transition:opacity .3s ease,visibility 0s linear .3s}
.dv-slide-on{opacity:1;visibility:visible;transition:opacity .3s ease}
@media (hover:hover) and (pointer:fine){.dv-zoom{cursor:zoom-in}}
.dv-count{display:inline-flex;align-items:center;background:rgba(0,0,0,.6);color:#ffffff;border-radius:999px;padding:4px 11px;font-size:12px;line-height:18px;font-weight:600}
.dv-center>li:first-child{margin-inline-start:auto}
.dv-center>li:last-child{margin-inline-end:auto}
.dv-lbthumb{display:block;border:1px solid transparent;border-radius:.75rem;overflow:hidden;opacity:.6;background:rgba(255,255,255,.08);cursor:pointer;transition:opacity .2s ease,border-color .2s ease}
@media (hover:hover){.dv-lbthumb:hover{opacity:1}}
.dv-lbthumb-on,.dv-lbthumb-on:hover{opacity:1;border-color:#39ff88}
.dv-hide-sb{scrollbar-width:none;-ms-overflow-style:none}
.dv-hide-sb::-webkit-scrollbar{display:none}
.dv-sb{scrollbar-width:thin;scrollbar-color:var(--acc) var(--soft);overscroll-behavior:contain}
.dv-cv{content-visibility:auto;contain-intrinsic-size:auto 480px}
.dv-sk{overflow:hidden;border-radius:.75rem;background:var(--soft)}
.dv-sk:not(.absolute){position:relative}
.dv-sk::after{content:"";position:absolute;inset:0;transform:translateX(-100%);background:linear-gradient(90deg,transparent,var(--hi),transparent);animation:dvShimmer 1.3s ease-in-out infinite}
.dv[dir=rtl] .dv-sk::after{animation-direction:reverse}
@keyframes dvShimmer{from{transform:translateX(-100%)}to{transform:translateX(100%)}}
@keyframes dvFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
@keyframes dvTwinkle{0%,100%{opacity:1}50%{opacity:.3}}
@keyframes dvOrbit{to{stroke-dashoffset:-44}}
@keyframes dvBounce{0%{transform:scale(.3);opacity:0}60%{transform:scale(1.25);opacity:1}100%{transform:scale(1)}}
@keyframes dvPulse{0%{box-shadow:0 0 0 0 rgba(57,255,136,.65)}100%{box-shadow:0 0 0 9px rgba(57,255,136,0)}}
.dv-float{animation:dvFloat 3.2s ease-in-out infinite}
.dv-twinkle{animation:dvTwinkle 2s ease-in-out infinite}
.dv-orbit{animation:dvOrbit 6s linear infinite}
.dv-bounce{animation:dvBounce .35s cubic-bezier(.34,1.56,.64,1) both}
.dv-now{animation:dvPulse 1.8s ease-out infinite}
@media (prefers-reduced-motion:reduce){.dv-float,.dv-twinkle,.dv-orbit,.dv-bounce,.dv-now,.dv-sk::after{animation:none}.dv-btn,.dv-fab,.dv-step,.dv-pcard,.dv-thumb,.dv-tab,.dv-tabbar,.dv-stick,.dv-slide,.dv-spec,.dv-lbthumb{transition:none}.dv-btn:hover:not(:disabled),.dv-pcard:hover{transform:none}}
`;

const addPreconnect = (href, cors) => {
  if (document.head.querySelector(`link[rel="preconnect"][href="${href}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'preconnect';
  link.href = href;
  if (cors) link.crossOrigin = 'anonymous';
  document.head.appendChild(link);
};

const injectOnce = () => {
  if (typeof document === 'undefined') return;
  if (!document.getElementById('cart-fonts') && !document.getElementById('dv-fonts')) {
    addPreconnect('https://fonts.googleapis.com', false);
    addPreconnect('https://fonts.gstatic.com', true);
    const font = document.createElement('link');
    font.id = 'dv-fonts';
    font.rel = 'stylesheet';
    font.href = FONT_URL;
    font.crossOrigin = 'anonymous';
    font.referrerPolicy = 'no-referrer';
    document.head.appendChild(font);
  }
  if (!document.querySelector('style[data-device-detail-styles]')) {
    const tag = document.createElement('style');
    tag.setAttribute('data-device-detail-styles', 'true');
    tag.textContent = `${EXTRAS_CSS}${CSS}`;
    document.head.appendChild(tag);
  }
};
injectOnce();

const clamp = (n, min, max) => Math.min(Math.max(n, min), max);
const round2 = (n) => Math.round(n * 100) / 100;
const validId = (v) => (typeof v === 'string' || typeof v === 'number') && ID_RE.test(String(v));
const pick = (obj, key) => (typeof key === 'string' && Object.prototype.hasOwnProperty.call(obj, key) ? obj[key] : undefined);

const hasMatchMedia = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function';
const prefersReduced = () => hasMatchMedia() && window.matchMedia(REDUCED_Q).matches;
const getLenis = () => (typeof window === 'undefined' ? null : window[LENIS_KEY] || null);

const loadedImages = new Map();
const pendingImages = new Map();

const isLoaded = (src) => {
  if (!src) return false;
  const at = loadedImages.get(src);
  if (at === undefined) return false;
  if (Date.now() - at > IMG_TTL) {
    loadedImages.delete(src);
    return false;
  }
  return true;
};

const markLoaded = (src) => {
  if (!src) return;
  loadedImages.delete(src);
  loadedImages.set(src, Date.now());
  while (loadedImages.size > IMG_CACHE_MAX) loadedImages.delete(loadedImages.keys().next().value);
};

const preloadImage = (src, high = false) => {
  if (!src || typeof Image === 'undefined') return Promise.resolve(false);
  if (isLoaded(src)) return Promise.resolve(true);
  const running = pendingImages.get(src);
  if (running) return running;
  const job = new Promise((resolve) => {
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.decoding = 'async';
    try { img.fetchPriority = high ? 'high' : 'low'; } catch { }
    img.onload = () => {
      pendingImages.delete(src);
      const done = () => { markLoaded(src); resolve(true); };
      if (typeof img.decode === 'function') img.decode().then(done, done);
      else done();
    };
    img.onerror = () => { pendingImages.delete(src); resolve(false); };
    img.src = src;
  });
  pendingImages.set(src, job);
  return job;
};

const resolveSafe = (raw) => safeImgSrc(String(resolveImageSrc(raw) || ''));

const whenIdle = (fn, timeout = 1500) => {
  if (typeof window === 'undefined') return () => {};
  if (typeof window.requestIdleCallback === 'function') {
    const h = window.requestIdleCallback(fn, { timeout });
    return () => window.cancelIdleCallback(h);
  }
  const h = setTimeout(fn, 200);
  return () => clearTimeout(h);
};

const useLenis = () => {
  useEffect(() => {
    if (prefersReduced() || getLenis()) return undefined;
    let lenis;
    try {
      lenis = new Lenis({ lerp: 0.1, smoothWheel: true, wheelMultiplier: 1, autoRaf: false });
    } catch {
      return undefined;
    }
    window[LENIS_KEY] = lenis;
    const tick = (time) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
      lenis.destroy();
      if (window[LENIS_KEY] === lenis) delete window[LENIS_KEY];
    };
  }, []);
};

const useLenisPause = (active) => {
  useEffect(() => {
    if (!active) return undefined;
    getLenis()?.stop();
    return () => getLenis()?.start();
  }, [active]);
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
      bar.style.transform = `scaleX(${limit > 0 ? clamp(window.scrollY / limit, 0, 1) : 0})`;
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

const useScrollTopOnEnter = () => {
  const navType = useNavigationType();
  useLayoutEffect(() => {
    if (navType === 'POP') return;
    getLenis()?.scrollTo(0, { immediate: true });
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [navType]);
};

const useInView = (margin = '500px') => {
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
    return whenIdle(() => setOn(true), 1200);
  }, [active, on]);
  return on;
};

const useNavOffset = () => {
  useLayoutEffect(() => {
    const root = document.documentElement;
    let head = null;
    let ro = null;
    let last = '';
    const apply = () => {
      const next = document.querySelector('header.nv-head');
      if (next !== head) {
        ro?.disconnect();
        ro = null;
        head = next;
        if (head && typeof ResizeObserver !== 'undefined') {
          ro = new ResizeObserver(apply);
          ro.observe(head);
        }
      }
      if (!head) return;
      const h = Math.round(head.getBoundingClientRect().height);
      const pos = window.getComputedStyle(head).position;
      const nav = pos === 'fixed' || pos === 'sticky' ? h : 0;
      const top = pos === 'fixed' ? h : 0;
      const key = `${nav}|${top}`;
      if (key === last) return;
      last = key;
      root.style.setProperty('--dv-nav', `${nav}px`);
      root.style.setProperty('--dv-top', `${top}px`);
    };
    apply();
    window.addEventListener('resize', apply, { passive: true });
    return () => {
      window.removeEventListener('resize', apply);
      ro?.disconnect();
      root.style.removeProperty('--dv-nav');
      root.style.removeProperty('--dv-top');
    };
  }, []);
};

const safeImgSrc = (value) => {
  if (typeof value !== 'string') return '';
  const s = value.trim();
  if (!s || s.startsWith('//') || s.length > 4096) return '';
  if (s.startsWith('blob:')) return s;
  if (/^data:image\/(png|jpe?g|webp);base64,/i.test(s)) return s;
  if (typeof window === 'undefined') return '';
  try {
    const u = new URL(s, window.location.origin);
    if (u.username || u.password) return '';
    if (u.protocol === 'https:') return s;
    if (u.protocol !== 'http:') return '';
    const local = u.hostname === 'localhost' || u.hostname === '127.0.0.1' || u.hostname === '[::1]';
    if (window.location.protocol === 'https:' && !local) return u.href.replace(/^http:/, 'https:');
    return s;
  } catch {
    return '';
  }
};

const originsOf = (srcs) => {
  const out = new Set();
  if (typeof window === 'undefined') return [];
  for (const s of srcs) {
    if (out.size >= MAX_PRECONNECT) break;
    if (typeof s !== 'string' || !ABSOLUTE_SRC.test(s)) continue;
    try {
      const o = new URL(s).origin;
      if (o !== window.location.origin) out.add(o);
    } catch { }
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

const useHeroPreload = (src) => {
  useEffect(() => {
    if (!src || isLoaded(src) || typeof document === 'undefined') return undefined;
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'image';
    link.href = src;
    link.referrerPolicy = 'no-referrer';
    link.setAttribute('fetchpriority', 'high');
    document.head.appendChild(link);
    preloadImage(src, true);
    return () => link.remove();
  }, [src]);
};

const useImageZoom = () => {
  const layer = useRef(null);
  const z = useRef({ s: 1, x: 0, y: 0, ts: 1, tx: 0, ty: 0, raf: 0, last: 0, rect: null });

  const tick = useCallback((now) => {
    const st = z.current;
    const el = layer.current;
    st.raf = 0;
    if (!el) return;
    const dt = st.last ? Math.min(64, now - st.last) : 16.67;
    st.last = now;
    const k = 1 - Math.pow(1 - ZOOM_EASE, dt / 16.67);
    st.s += (st.ts - st.s) * k;
    st.x += (st.tx - st.x) * k;
    st.y += (st.ty - st.y) * k;
    const settled = Math.abs(st.ts - st.s) < 0.002 && Math.abs(st.tx - st.x) < 0.3 && Math.abs(st.ty - st.y) < 0.3;
    if (settled) {
      st.s = st.ts;
      st.x = st.tx;
      st.y = st.ty;
      st.last = 0;
      el.style.transform = st.ts === 1 ? '' : `translate3d(${st.x}px,${st.y}px,0) scale(${st.s})`;
      return;
    }
    el.style.transform = `translate3d(${st.x}px,${st.y}px,0) scale(${st.s})`;
    st.raf = requestAnimationFrame(tick);
  }, []);

  const kick = useCallback(() => {
    if (!z.current.raf) z.current.raf = requestAnimationFrame(tick);
  }, [tick]);

  const aim = useCallback((e, fresh) => {
    const st = z.current;
    if (fresh || !st.rect) st.rect = e.currentTarget.getBoundingClientRect();
    const r = st.rect;
    const nx = clamp((e.clientX - r.left) / r.width, 0, 1);
    const ny = clamp((e.clientY - r.top) / r.height, 0, 1);
    st.tx = -(ZOOM - 1) * nx * r.width;
    st.ty = -(ZOOM - 1) * ny * r.height;
  }, []);

  const onEnter = useCallback((e) => {
    if (e.pointerType !== 'mouse' || prefersReduced()) return;
    z.current.ts = ZOOM;
    aim(e, true);
    kick();
  }, [aim, kick]);

  const onMove = useCallback((e) => {
    if (e.pointerType !== 'mouse' || z.current.ts === 1) return;
    aim(e, false);
    kick();
  }, [aim, kick]);

  const onLeave = useCallback(() => {
    const st = z.current;
    st.ts = 1;
    st.tx = 0;
    st.ty = 0;
    st.rect = null;
    kick();
  }, [kick]);

  useEffect(() => () => cancelAnimationFrame(z.current.raf), []);
  return { layer, onEnter, onMove, onLeave };
};

const readSaved = () => {
  try {
    const v = JSON.parse(window.localStorage.getItem(SAVED_KEY) || '[]');
    return Array.isArray(v) ? v.filter(validId).slice(-SAVED_MAX) : [];
  } catch {
    return [];
  }
};

const useSavedProducts = () => {
  const [ids, setIds] = useState(readSaved);
  const toggle = useCallback((id) => {
    if (!validId(id)) return;
    setIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id].slice(-SAVED_MAX);
      try { window.localStorage.setItem(SAVED_KEY, JSON.stringify(next)); } catch { }
      return next;
    });
  }, []);
  const set = useMemo(() => new Set(ids), [ids]);
  return [set, toggle];
};

const DEFAULT_TEXT = {
  en: {
    save: 'Save', saved: 'Saved',
    viewLarger: 'View full screen', closeViewer: 'Close', quickView: 'Quick view',
    youSave: 'You save {{value}}', originalPrice: 'Original price', discountedPrice: 'Price after discount', discountValue: 'Discount',
    breadcrumbHome: 'Home', ratingsCount: '{{count}} ratings', sellingOutFast: 'Selling out fast',
    deliveryDetails: 'Delivery details', express: 'express', fastDelivery: 'Fast delivery', deliveryNote: 'Express shipping on in-stock items',
    paymentOptions: 'Payment options', totalPrice: 'Total price',
    soldBy: 'Sold by', viewShop: 'View shop', exploreMore: 'Explore more in {{name}}', dealBadge: 'Top deal',
    returnsEasy: 'Easy and hassle-free returns', securePayments: 'Secure payments',
    tabOverview: 'Product overview', tabDescription: 'Description', highlights: 'Key features',
    productInfo: 'Product information',
    homeDeliveryText: 'This product can be delivered to your home with the cash on delivery option.',
    infoCondition: 'Condition', infoCategory: 'Category', infoAvailability: 'Availability', infoListed: 'Listed on', infoShop: 'Seller',
    showAllInfo: 'Show all {{count}} details', showLessInfo: 'Show fewer',
    noDescription: 'No description has been added yet',
    noRelated: 'Nothing similar yet', noRelatedText: 'Check back soon, new products are added every day.',
    imageDot: 'Show image {{n}}', off: 'off', noProductDescription: 'No description available',
  },
  ar: {
    save: 'حفظ', saved: 'تم الحفظ',
    viewLarger: 'عرض بملء الشاشة', closeViewer: 'إغلاق', quickView: 'نظرة سريعة',
    youSave: 'وفّر {{value}}', originalPrice: 'السعر الأصلي', discountedPrice: 'السعر بعد الخصم', discountValue: 'الخصم',
    breadcrumbHome: 'الرئيسية', ratingsCount: '{{count}} تقييم', sellingOutFast: 'ينفد بسرعة',
    deliveryDetails: 'تفاصيل التوصيل', express: 'إكسبريس', fastDelivery: 'توصيل سريع', deliveryNote: 'شحن إكسبريس للمنتجات المتوفرة',
    paymentOptions: 'خيارات الدفع', totalPrice: 'السعر الإجمالي',
    soldBy: 'يباع بواسطة', viewShop: 'عرض المتجر', exploreMore: 'استكشف المزيد في {{name}}', dealBadge: 'عرض مميز',
    returnsEasy: 'إرجاع سهل وبدون متاعب', securePayments: 'مدفوعات آمنة',
    tabOverview: 'نظرة عامة', tabDescription: 'الوصف', highlights: 'أبرز المميزات',
    productInfo: 'معلومات المنتج',
    homeDeliveryText: 'يمكن توصيل هذا المنتج إلى منزلك مع خدمة الدفع عند الاستلام.',
    infoCondition: 'الحالة', infoCategory: 'القسم', infoAvailability: 'التوفر', infoListed: 'تاريخ الإضافة', infoShop: 'البائع',
    showAllInfo: 'عرض كل التفاصيل ({{count}})', showLessInfo: 'عرض أقل',
    noDescription: 'لم تتم إضافة وصف بعد',
    noRelated: 'لا توجد منتجات مشابهة بعد', noRelatedText: 'عد قريبًا، فنحن نضيف منتجات جديدة كل يوم.',
    imageDot: 'عرض الصورة {{n}}', off: 'خصم', noProductDescription: 'لا يوجد وصف متاح',
  },
  fr: {
    save: 'Enregistrer', saved: 'Enregistré',
    viewLarger: 'Plein écran', closeViewer: 'Fermer', quickView: 'Aperçu rapide',
    youSave: 'Vous économisez {{value}}', originalPrice: "Prix d'origine", discountedPrice: 'Prix après remise', discountValue: 'Remise',
    breadcrumbHome: 'Accueil', ratingsCount: '{{count}} avis', sellingOutFast: 'Bientôt épuisé',
    deliveryDetails: 'Détails de livraison', express: 'express', fastDelivery: 'Livraison rapide', deliveryNote: 'Expédition express pour les produits en stock',
    paymentOptions: 'Modes de paiement', totalPrice: 'Prix total',
    soldBy: 'Vendu par', viewShop: 'Voir la boutique', exploreMore: 'Découvrir plus dans {{name}}', dealBadge: 'Bonne affaire',
    returnsEasy: 'Retours simples et sans souci', securePayments: 'Paiements sécurisés',
    tabOverview: 'Présentation', tabDescription: 'Description', highlights: 'Points forts',
    productInfo: 'Informations produit',
    homeDeliveryText: 'Ce produit peut être livré chez vous avec paiement à la livraison.',
    infoCondition: 'État', infoCategory: 'Catégorie', infoAvailability: 'Disponibilité', infoListed: 'Ajouté le', infoShop: 'Vendeur',
    showAllInfo: 'Afficher les {{count}} détails', showLessInfo: 'Afficher moins',
    noDescription: "Aucune description n'a encore été ajoutée",
    noRelated: 'Rien de similaire pour le moment', noRelatedText: 'Revenez bientôt, de nouveaux produits arrivent chaque jour.',
    imageDot: "Afficher l'image {{n}}", off: 'de remise', noProductDescription: 'Aucune description disponible',
  },
};
const DETAIL_SECTIONS = {
  en: enTranslations.deviceDetail,
  ar: arTranslations.deviceDetail,
  fr: frTranslations.deviceDetail,
};
const translators = {};
const getT = (lang) => {
  if (!translators[lang]) {
    const dict = { ...DEFAULT_TEXT.en, ...DETAIL_SECTIONS.en, ...DEFAULT_TEXT[lang], ...DETAIL_SECTIONS[lang] };
    translators[lang] = (key, values) => {
      let text = dict[key] ?? key;
      if (typeof text !== 'string') return key;
      if (values) for (const k of Object.keys(values)) text = text.split(`{{${k}}}`).join(String(values[k]));
      return text;
    };
  }
  return translators[lang];
};

const CONDITION = {
  NEW: { tone: 'dv-a', key: 'conditionNew' },
  USED: { tone: 'dv-w', key: 'conditionUsed' },
  REFURBISHED: { tone: 'dv-s', key: 'conditionRefurbished' },
};
const condOf = (c) => pick(CONDITION, c) || null;
const condLabel = (t, c) => (pick(CONDITION, c) ? t(pick(CONDITION, c).key) : clean(c, 30) || t('conditionUnknown'));

const NUMBER_FORMAT = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });
const COMPACT_FORMAT = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
const fmt = (n) => NUMBER_FORMAT.format(Number(n) || 0);
const fmtPrice = (n, currency) => `${currency} ${fmt(n)}`;
const fmtDate = (v, lang) => {
  const d = v ? new Date(v) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString(lang, { month: 'short', day: 'numeric', year: 'numeric' }) : null;
};

const computeFinal = (price, type, value) => {
  if (!(price > 0) || !(value > 0) || !type) return price;
  if (type === 'PERCENTAGE') return value < 100 ? round2(price - (price * value) / 100) : price;
  return value < price ? round2(price - value) : price;
};

const toSpecList = (v) => {
  const source = Array.isArray(v) ? v : typeof v === 'string' ? v.split(/[\n,،]/) : EMPTY_LIST;
  if (!source.length) return EMPTY_LIST;
  const out = [];
  for (const s of source) {
    const c = clean(typeof s === 'string' ? s : s?.name ?? s?.value ?? '', 120);
    if (c) out.push(c);
    if (out.length >= SPEC_MAX) break;
  }
  return out.length ? out : EMPTY_LIST;
};

const SPEC_PAIR = /^([^:：]{1,40})[:：]\s*(.+)$/;
const parseSpecs = (list) => {
  const highlights = [];
  const pairs = [];
  for (const s of list) {
    const hit = SPEC_PAIR.exec(s);
    if (hit) pairs.push([hit[1].trim(), hit[2].trim()]);
    else highlights.push(s);
  }
  return { highlights, pairs };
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
  if (!s || s.length > 2048 || /[\u0000-\u001f\u007f<>`]/.test(s)) return '';
  if (/^https?%3A/i.test(s)) {
    try { s = decodeURIComponent(s); } catch { return ''; }
  }
  s = s.replace(/(https?:)\/+(?=[^/])/i, '$1//');
  const at = s.search(/https?:\/\//i);
  if (at > 0) s = s.slice(at);
  else if (s.startsWith('//')) s = `https:${s}`;
  return UNSAFE_SCHEME.test(s) ? '' : s;
};

const COVER_KEYS = [
  'imageUrl', 'imagePath', 'image', 'imageName', 'imageFileName', 'image_url', 'imageURL',
  'mainImage', 'primaryImage', 'coverImage', 'cover', 'thumbnail', 'thumbnailUrl', 'thumb', 'photo', 'picture', 'img',
];
const LIST_KEYS = ['images', 'imageUrls', 'gallery', 'photos', 'pictures', 'imagePaths'];
const IMAGE_KEY = /(image|img|photo|picture|thumb|cover)/i;
const SKIP_KEY = /(count|size|width|height|type|alt|ratio|index|enabled|has|logo)/i;

const firstFromList = (list) => {
  if (!Array.isArray(list)) return '';
  const max = Math.min(list.length, 6);
  for (let i = 0; i < max; i += 1) {
    const v = cleanImage(list[i]);
    if (v) return v;
  }
  return '';
};

const pickCover = (p) => {
  if (!p || typeof p !== 'object') return '';
  for (const k of COVER_KEYS) {
    const v = cleanImage(p[k]);
    if (v) return v;
  }
  for (const k of LIST_KEYS) {
    const v = firstFromList(p[k]);
    if (v) return v;
  }
  const keys = Object.keys(p).slice(0, 80);
  for (const k of keys) {
    if (!IMAGE_KEY.test(k) || SKIP_KEY.test(k)) continue;
    const raw = p[k];
    const v = Array.isArray(raw) ? firstFromList(raw) : cleanImage(raw);
    if (v) return v;
  }
  return '';
};

const galleryOf = (p) => {
  if (!p || typeof p !== 'object') return EMPTY_LIST;
  const cover = pickCover(p);
  const source = [p.images, p.imageUrls, p.gallery, p.photos, p.pictures].find(Array.isArray) || EMPTY_LIST;
  const seen = new Set(cover ? [cover] : []);
  const out = cover ? [cover] : [];
  const cap = Math.min(source.length, 24);
  for (let i = 0; i < cap && out.length < GALLERY_MAX; i += 1) {
    const v = cleanImage(source[i]);
    if (v && !seen.has(v)) {
      seen.add(v);
      out.push(v);
    }
  }
  return out;
};

const numOf = (v, min, max) => {
  const n = Number(v);
  return Number.isFinite(n) ? clamp(n, min, max) : 0;
};

const normalizeProduct = (p, detailed = false) => {
  if (!p || typeof p !== 'object' || Array.isArray(p) || !validId(p.id)) return null;
  const base = numOf(p.price, 0, 1e9);
  const legacyPct = numOf(p.discount, 0, 100);
  const legacyOld = numOf(p.oldPrice ?? p.originalPrice, 0, 1e9);
  const apiFinal = numOf(p.finalPrice, 0, 1e9);
  const discountValue = numOf(p.discountValue, 0, 1e9);
  const apiType = typeof p.discountType === 'string' ? p.discountType : null;
  let price = base;
  let finalPrice = base;
  if (apiFinal > 0 && apiFinal < base) finalPrice = apiFinal;
  else if (discountValue > 0 && apiType) finalPrice = computeFinal(base, apiType, discountValue);
  else if (legacyPct) finalPrice = round2(base * (1 - legacyPct / 100));
  else if (legacyOld > base) price = legacyOld;
  const saving = round2(Math.max(0, price - finalPrice));
  const discount = price > 0 ? (saving / price) * 100 : 0;
  const images = detailed ? galleryOf(p) : [pickCover(p)].filter(Boolean);
  const catId = p.categoryId ?? p.category?.id ?? null;
  return {
    id: String(p.id),
    rawId: p.id,
    name: clean(String(p.name ?? ''), 160),
    description: clean(String(p.description ?? ''), detailed ? 3000 : 200),
    specifications: detailed ? toSpecList(p.specifications) : EMPTY_LIST,
    categoryId: validId(catId) ? catId : null,
    categoryName: clean(String(p.categoryName ?? ''), 80),
    condition: typeof p.condition === 'string' ? p.condition.toUpperCase().slice(0, 30) : '',
    stock: Math.floor(numOf(p.stock, 0, 999999)),
    deleted: !!p.deleted,
    shopId: validId(p.shopId) ? String(p.shopId) : '',
    shopName: clean(String(p.shopName ?? p.brandName ?? ''), 80),
    createdAt: p.createdAt || null,
    rating: numOf(p.rating ?? p.averageRating, 0, 5),
    reviews: numOf(p.reviewCount ?? p.reviewsCount ?? p.ratingCount, 0, 1e9),
    price,
    finalPrice,
    saving,
    discount,
    pct: saving > 0 ? Math.max(1, Math.round(discount)) : 0,
    images,
    imageUrl: images[0] || '',
  };
};

const toNormalized = (list) => {
  const out = [];
  for (const p of list) {
    const n = normalizeProduct(p);
    if (n) out.push(n);
  }
  return out;
};

const productCache = new Map();

const readCachedProduct = (id) => {
  const hit = productCache.get(String(id));
  return hit ? hit.product : undefined;
};
const readCachedAt = (id) => productCache.get(String(id))?.at;

const storeProduct = (id, product, headers) => {
  const key = String(id);
  productCache.delete(key);
  productCache.set(key, {
    product,
    etag: typeof headers?.etag === 'string' ? headers.etag : '',
    modified: typeof headers?.['last-modified'] === 'string' ? headers['last-modified'] : '',
    at: Date.now(),
  });
  while (productCache.size > PRODUCT_CACHE_MAX) productCache.delete(productCache.keys().next().value);
};

const fetchProduct = async (id, signal) => {
  const key = String(id);
  const cached = productCache.get(key);
  const headers = {};
  if (cached?.etag) headers['If-None-Match'] = cached.etag;
  else if (cached?.modified) headers['If-Modified-Since'] = cached.modified;
  const res = await api.get(`/api/products/${encodeURIComponent(key)}`, {
    signal,
    headers,
    validateStatus: (s) => (s >= 200 && s < 300) || (s === 304 && !!cached),
  });
  if (res.status === 304 && cached) {
    storeProduct(key, cached.product, { etag: cached.etag, 'last-modified': cached.modified });
    return cached.product;
  }
  const p = normalizeProduct(res.data, true);
  if (!p) throw new Error('Invalid product');
  storeProduct(key, p, res.headers);
  return p;
};

const cleanList = (res) => {
  const list = res.data?.content || res.data || [];
  return Array.isArray(list) ? list.slice(0, 500).filter((p) => p && validId(p.id) && !p.deleted) : EMPTY_LIST;
};
const fetchAllProducts = async ({ signal }) => cleanList(await api.get('/api/products', { signal }));
const fetchCategoryProducts = async (cid, signal) => cleanList(await api.get(`/api/products/category/${encodeURIComponent(cid)}`, { signal }));

const prefetchProduct = (id) => {
  if (!validId(id)) return;
  queryClient.prefetchQuery({ queryKey: ['product', String(id)], queryFn: ({ signal }) => fetchProduct(String(id), signal), staleTime: PRODUCT_STALE });
};

const ILLO = {
  package: (
    <>
      <path d="M7 16 24 8l17 8-17 8Z" fill="var(--soft)" />
      <path d="M7 16v18l17 8V24Z" fill="var(--card)" />
      <path d="M41 16v18l-17 8V24Z" fill="#39ff88" />
      <path d="M15.5 12l17 8" />
    </>
  ),
  truck: (
    <>
      <path d="M4 12h24v22H4Z" fill="var(--card)" />
      <path d="M28 18h8l8 8v8H28Z" fill="#39ff88" />
      <path d="M9 20h14" />
      <circle cx="14" cy="36" r="4.5" fill="var(--soft)" />
      <circle cx="36" cy="36" r="4.5" fill="var(--soft)" />
    </>
  ),
  card: (
    <>
      <rect x="5" y="11" width="38" height="27" rx="5" fill="var(--card)" />
      <path d="M5 18h38v7H5Z" fill="#39ff88" />
      <path d="M11 32h10" />
    </>
  ),
  shield: (
    <>
      <path d="M24 5l15 6v11c0 10-6 17-15 21C15 39 9 32 9 22V11Z" fill="var(--card)" />
      <path d="M24 5l15 6v11c0 10-6 17-15 21Z" fill="#39ff88" />
      <path d="M17 24l5 5 9-10" />
    </>
  ),
  award: (
    <>
      <path d="M17 31l-4 12 11-5 11 5-4-12" fill="var(--card)" />
      <circle cx="24" cy="19" r="13" fill="#39ff88" />
      <path d="M18.500 19.500l4 4 7-8" />
    </>
  ),
  home: (
    <>
      <path d="M10 20v22h28V20" fill="var(--card)" />
      <path d="M5 22 24 7l19 15" />
      <rect x="20" y="28" width="9" height="14" fill="#39ff88" />
    </>
  ),
  store: (
    <>
      <path d="M7 20h34v21H7Z" fill="var(--card)" />
      <path d="M5 9h38l3 11H2Z" fill="#39ff88" />
      <path d="M20 41V29h8v12" fill="var(--soft)" />
    </>
  ),
  doc: (
    <>
      <path d="M12 6h18l8 8v28H12Z" fill="var(--card)" />
      <path d="M30 6v8h8" fill="var(--soft)" />
      <path d="M18 24h14M18 31h14" />
      <path d="M18 17h6" stroke="#39ff88" strokeWidth="4" />
    </>
  ),
  tag: (
    <>
      <path d="M6 8a2 2 0 0 1 2-2h15l19 19a3 3 0 0 1 0 4L29 41a3 3 0 0 1-4 0L6 23Z" fill="#39ff88" />
      <circle cx="15" cy="15" r="3" fill="var(--card)" />
    </>
  ),
  star: <path d="M24 5l5.500 11.500 12.500 1.500-9.200 8.600 2.400 12.400L24 32.800 12.800 39l2.400-12.400L6 18l12.500-1.500Z" fill="#fbbf24" />,
  calendar: (
    <>
      <rect x="7" y="10" width="34" height="31" rx="5" fill="var(--card)" />
      <path d="M7 15a5 5 0 0 1 5-5h24a5 5 0 0 1 5 5v6H7Z" fill="#39ff88" />
      <path d="M16 6v7M32 6v7" />
    </>
  ),
};

const Illo = memo(({ name, className = 'h-6 w-6' }) => (
  <svg
    viewBox="0 0 48 48" className={className} aria-hidden="true" focusable="false" fill="none"
    stroke="var(--txt)" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round"
  >
    <ellipse cx="24" cy="45" rx="13" ry="1.6" fill="var(--txt)" stroke="none" opacity=".1" />
    {ILLO[name] || ILLO.package}
  </svg>
));

const IconTile = memo(({ name, className = 'h-9 w-9' }) => (
  <span aria-hidden="true" className={`flex flex-shrink-0 items-center justify-center ${className}`}>
    <Illo name={name} className="h-full w-full" />
  </span>
));

const Sparkle = ({ x, y, s = 1, delay = 0, fill = '#39ff88' }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path
      className="dv-twinkle" style={{ animationDelay: `${delay}s` }}
      d="M0 -9 C1 -3 3 -1 9 0 C3 1 1 3 0 9 C-1 3 -3 1 -9 0 C-3 -1 -1 -3 0 -9 Z"
      fill={fill} stroke="var(--txt)" strokeWidth="1.6" strokeLinejoin="round"
    />
  </g>
);

const StateArt = memo(({ variant, className = 'h-44 w-auto max-w-full sm:h-52' }) => (
  <svg viewBox="0 0 240 200" className={className} aria-hidden="true" focusable="false" fill="none">
    <circle cx="120" cy="96" r="80" fill="var(--soft)" />
    <circle className="dv-orbit" cx="120" cy="96" r="58" stroke="var(--acc)" strokeOpacity=".5" strokeWidth="2" strokeDasharray="4 7" />
    <ellipse cx="120" cy="178" rx="58" ry="7" fill="var(--txt)" opacity=".12" />
    <Sparkle x={44} y={62} />
    <Sparkle x={198} y={48} s={0.7} delay={0.8} fill="var(--card)" />
    <Sparkle x={204} y={134} s={0.9} delay={1.4} />
    <circle cx="38" cy="130" r="5" fill="var(--card)" stroke="var(--txt)" strokeWidth="2" />
    {variant === 'error' && (
      <g className="dv-float">
        <path d="M120 48 L176 146 H64 Z" fill="var(--card)" stroke="var(--txt)" strokeWidth="4" strokeLinejoin="round" />
        <path d="M120 68 L162 140 H78 Z" fill="#39ff88" opacity=".45" />
        <path d="M120 88 V114" stroke="var(--txt)" strokeWidth="7" strokeLinecap="round" />
        <circle cx="120" cy="128" r="4.5" fill="var(--txt)" />
      </g>
    )}
    {variant === 'doc' && (
      <g className="dv-float" stroke="var(--txt)" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
        <path d="M84 48 H134 L158 72 V146 H84 Z" fill="var(--card)" />
        <path d="M134 48 V72 H158" fill="var(--soft)" />
        <path d="M98 100 H144 M98 120 H144" />
        <path d="M98 82 H118" stroke="#39ff88" strokeWidth="8" strokeLinecap="butt" />
      </g>
    )}
    {variant === 'related' && (
      <g className="dv-float" stroke="var(--txt)" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
        <path d="M72 88 L120 66 L168 88 V138 L120 160 L72 138 Z" fill="var(--card)" />
        <path d="M72 88 L120 110 L168 88" fill="var(--soft)" />
        <path d="M120 110 V160" />
        <path d="M96 77 L144 99" stroke="#39ff88" strokeWidth="8" strokeLinecap="butt" />
      </g>
    )}
  </svg>
));

const EmptyState = memo(({ variant, title, text, compact = false }) => (
  <div className={`flex flex-col items-center justify-center text-center ${compact ? 'py-4' : 'py-8'}`}>
    <StateArt variant={variant} className={compact ? 'h-32 w-auto' : 'h-40 w-auto max-w-full sm:h-48'} />
    <p className={`mt-2 ${T.title}`}>{title}</p>
    {text && <p className={`dv-mut mt-1 max-w-xs ${T.body}`}>{text}</p>}
  </div>
));

const ImageUnavailableArt = memo(() => (
  <svg viewBox="0 0 200 150" className="h-full w-full p-3" aria-hidden="true" focusable="false" fill="none">
    <rect x="46" y="26" width="108" height="86" rx="16" fill="var(--card)" stroke="var(--txt)" strokeWidth="3" />
    <circle cx="76" cy="52" r="9" fill="#fcd34d" stroke="var(--txt)" strokeWidth="2.5" />
    <path d="M47 98 L78 68 L98 88 L120 60 L153 98 Q153 112 137 112 H63 Q47 112 47 98 Z" fill="#39ff88" stroke="var(--txt)" strokeWidth="3" strokeLinejoin="round" />
  </svg>
));

const Sk = ({ className = '' }) => <div aria-hidden="true" className={`dv-sk ${className}`} />;

const SliderSkeleton = () => (
  <div aria-hidden="true">
    <div className="mb-4 flex items-center justify-between gap-3">
      <Sk className="h-7 w-48" />
      <div className="flex gap-2"><Sk className="h-10 w-10" /><Sk className="h-10 w-10" /></div>
    </div>
    <div className="flex gap-4 overflow-hidden pb-4 pt-1">
      {SLIDER_SK.map((i) => (
        <div key={i} className={`${SLIDE_W} flex-shrink-0`}>
          <div className="dv-pcard">
            <Sk className="aspect-square w-full !rounded-none" />
            <div className="space-y-2 p-3"><Sk className="h-4 w-full" /><Sk className="h-4 w-2/3" /><Sk className="h-6 w-1/2" /></div>
          </div>
        </div>
      ))}
    </div>
  </div>
);

const PageSkeleton = () => (
  <div role="status" aria-busy="true" aria-live="polite">
    <div className="dv-main mx-auto max-w-7xl px-4 pb-10 sm:px-6 lg:px-8">
      <Sk className="h-4 w-72 max-w-full" />
      <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-12 lg:gap-10">
        <div className="flex min-w-0 flex-col-reverse gap-3 lg:col-span-5 lg:flex-row">
          <div className="flex gap-2.5 p-1 lg:w-20 lg:flex-col">
            {THUMB_SK.map((i) => <Sk key={i} className="h-16 w-16 flex-none lg:h-[4.5rem] lg:w-[4.5rem]" />)}
          </div>
          <Sk className="aspect-square min-w-0 flex-1 !rounded-2xl sm:aspect-[4/5] lg:max-h-[40rem]" />
        </div>
        <div className="min-w-0 space-y-4 lg:col-span-7">
          <div className="flex gap-2"><Sk className="h-6 w-24 !rounded-full" /><Sk className="h-6 w-28 !rounded-full" /></div>
          <Sk className="h-8 w-full" />
          <Sk className="h-8 w-3/5" />
          <Sk className="h-5 w-40" />
          <div className="dv-card space-y-5 p-4">
            <div className="flex items-end justify-between gap-4"><Sk className="h-10 w-40" /><Sk className="h-7 w-28 !rounded-full" /></div>
            <div className="flex gap-2"><Sk className="h-6 w-20 !rounded-full" /><Sk className="h-6 w-20 !rounded-full" /></div>
            <div className="flex gap-3"><Sk className="h-[52px] w-32" /><Sk className="h-[52px] flex-1" /><Sk className="h-[52px] w-[52px]" /></div>
            <div className="grid gap-2.5 sm:grid-cols-3"><Sk className="h-14" /><Sk className="h-14" /><Sk className="h-14" /></div>
          </div>
          <div className="space-y-2">{INFO_SK.map((i) => <Sk key={i} className="h-10 w-full" />)}</div>
        </div>
      </div>
    </div>
    <div className="dv-line border-y">
      <div className="mx-auto flex max-w-7xl gap-3 px-4 py-4 sm:px-6 lg:px-8"><Sk className="h-9 w-32" /><Sk className="h-9 w-32" /></div>
    </div>
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="dv-card space-y-3 p-4"><Sk className="h-4 w-full" /><Sk className="h-4 w-full" /><Sk className="h-4 w-3/4" /></div>
    </div>
  </div>
);

const Shell = ({ language, darkMode, rootRef, className = '', children }) => (
  <div
    ref={rootRef} dir={languageDirection(language)} lang={language}
    className={`dv ${darkMode ? 'dv-dark' : ''} min-h-screen [overflow-x:clip] ${className}`}
  >
    <Toaster darkMode={darkMode} />
    {children}
  </div>
);

const SectionHead = memo(({ art, children }) => (
  <h3 className={`dv-head ${T.title}`}>
    <IconTile name={art} className="h-9 w-9" />
    <span className="min-w-0 flex-1 truncate">{children}</span>
  </h3>
));

const IconRow = memo(({ art, children, tone = '' }) => (
  <li className={`dv-tile ${T.body}`}>
    <IconTile name={art} className="h-9 w-9" />
    <span className={`min-w-0 ${tone}`}>{children}</span>
  </li>
));

const DeviceImage = memo(({ raw, alt, className, label, compact = false, eager = false, width = CARD_IMG, height = CARD_IMG }) => {
  const { src: resolved, failed, onError } = useResolvedImage(raw);
  const src = useMemo(() => safeImgSrc(resolved || ''), [resolved]);
  const imgRef = useRef(null);
  const [loaded, setLoaded] = useState(() => isLoaded(src));
  const handleLoad = useCallback(() => { markLoaded(src); setLoaded(true); }, [src]);
  useEffect(() => {
    if (isLoaded(src)) { setLoaded(true); return; }
    setLoaded(false);
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) { markLoaded(src); setLoaded(true); }
  }, [src]);
  if (!src || failed) {
    return (
      <div role="img" aria-label={label} className="absolute inset-0 bg-[color:var(--soft)]">
        <ImageUnavailableArt />
      </div>
    );
  }
  return (
    <>
      {!loaded && !compact && <Sk className="absolute inset-0 !rounded-none" />}
      <img
        key={src} ref={imgRef} src={src} alt={alt} width={width} height={height} decoding="async" referrerPolicy="no-referrer" draggable={false}
        loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : 'low'}
        onLoad={handleLoad} onError={onError}
        className={`${className} transition-opacity duration-300 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none ${loaded ? 'opacity-100' : 'opacity-0'}`}
      />
    </>
  );
});

const ThumbImg = memo(({ raw, className }) => {
  const { src: resolved, failed, onError } = useResolvedImage(raw);
  const src = useMemo(() => safeImgSrc(resolved || ''), [resolved]);
  if (!src || failed) {
    return <span aria-hidden="true" className="flex h-full w-full items-center justify-center"><ImageUnavailableArt /></span>;
  }
  return <img src={src} alt="" width={96} height={96} loading="lazy" decoding="async" referrerPolicy="no-referrer" draggable={false} onLoad={() => markLoaded(src)} onError={onError} className={className} />;
});

const ExpressTag = memo(({ t }) => (
  <span className="inline-flex w-fit items-center overflow-hidden rounded-full border border-solid border-[color:var(--bd)] text-[11px] font-bold leading-none">
    <span className="bg-[#39ff88] py-1.5 pe-2 ps-3 text-[#052e1e]">{t('express')}</span>
    <span className="bg-black py-1.5 pe-3 ps-2 text-white">{t('fastDelivery')}</span>
  </span>
));

const RatingPill = memo(({ product, t }) => {
  if (!(product.rating > 0)) return null;
  return (
    <div className={`flex flex-wrap items-center gap-2 ${T.body}`} dir="ltr">
      <span className="dv-chip dv-a !px-2.5 !py-0.5 tabular-nums">
        {product.rating.toFixed(1)}
        <FiStar className="h-3 w-3" fill="currentColor" aria-hidden="true" />
      </span>
      {product.reviews > 0 && <span className="dv-mut">{t('ratingsCount', { count: COMPACT_FORMAT.format(product.reviews) })}</span>}
    </div>
  );
});

const PriceLine = memo(({ product, currency, t, big = false }) => {
  const discounted = product.saving > 0;
  return (
    <div className="flex min-w-0 flex-wrap items-baseline gap-x-2" dir="ltr">
      <span className="sr-only">{discounted ? `${t('discountedPrice')}: ` : ''}</span>
      <span className={`font-semibold ${big ? 'text-sm' : 'text-xs'}`}>{currency}</span>
      <span className={`font-bold leading-tight tabular-nums tracking-tight ${big ? 'text-3xl sm:text-4xl' : 'text-lg'}`}>{fmt(product.finalPrice)}</span>
      {discounted && (
        <>
          <span className={`dv-old font-medium tabular-nums ${big ? 'text-sm' : 'text-[11px]'}`}>
            <span className="sr-only">{t('originalPrice')}: </span>
            {fmt(product.price)}
          </span>
          <span className={`dv-sale font-bold tabular-nums ${big ? 'text-base' : 'text-xs'}`} title={t('discountValue')}>-{product.pct}%</span>
        </>
      )}
    </div>
  );
});

const AddButton = memo(({ onAdd, disabled, label, addedLabel, className = '', compact = false }) => {
  const [state, setState] = useState('idle');
  const timer = useRef();
  const busy = useRef(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; clearTimeout(timer.current); }; }, []);
  const click = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setState('adding');
    let ok = false;
    try {
      ok = await onAdd();
    } finally {
      busy.current = false;
    }
    if (!alive.current) return;
    setState(ok ? 'added' : 'idle');
    if (ok) {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => alive.current && setState('idle'), 1500);
    }
  }, [onAdd]);
  return (
    <button type="button" onClick={click} disabled={disabled || state === 'adding'} aria-busy={state === 'adding'} className={`dv-btn dv-btn-a ${className}`}>
      {state === 'adding'
        ? <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" />
        : state === 'added'
          ? <FiCheck aria-hidden="true" className="dv-bounce h-4 w-4" strokeWidth={3} />
          : <FiShoppingCart aria-hidden="true" className="h-4 w-4" />}
      <span aria-live="polite" className={compact ? 'hidden sm:inline' : ''}>{state === 'added' ? addedLabel : label}</span>
    </button>
  );
});

const CardDots = memo(({ count, active, onSelect, t }) => {
  const total = Math.min(count, DOTS_MAX);
  return (
    <div className="absolute bottom-2 start-2 z-10 flex items-center rounded-full bg-black/40 px-1" role="group" aria-label={t('imageDot', { n: active + 1 })}>
      {Array.from({ length: total }, (_, i) => (
        <button
          key={i} type="button" aria-label={t('imageDot', { n: i + 1 })} aria-current={i === active ? 'true' : undefined}
          onPointerEnter={(e) => { if (e.pointerType === 'mouse') onSelect(i); }}
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); onSelect(i); }}
          onKeyDown={(e) => e.stopPropagation()}
          className="flex h-6 cursor-pointer items-center px-[3px]"
        >
          <span className={`block h-2 rounded-full border border-solid transition-[width,background-color] duration-300 motion-reduce:transition-none ${i === active ? 'w-5 border-[#39ff88] bg-[#39ff88]' : 'w-2 border-white/90 bg-white/90'}`} />
        </button>
      ))}
    </div>
  );
});

const ProductCard = memo(({ product, onAddToCart, onSave, onQuickView, isSaved = false, isRTL = false, t }) => {
  const [warm, setWarm] = useState(false);
  const [active, setActive] = useState(0);
  const [btn, setBtn] = useState('idle');
  const timer = useRef();
  const guard = useRef(false);
  const mounted = useRef(true);
  const touch = useRef(null);
  const swiped = useRef(false);
  const slideRef = useRef(null);
  const firstSlide = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; clearTimeout(timer.current); }; }, []);

  const { data: full } = useQuery({
    queryKey: ['product', product.id],
    queryFn: ({ signal }) => fetchProduct(product.id, signal),
    enabled: warm && product.images.length < 2,
    staleTime: PRODUCT_STALE,
    initialData: () => readCachedProduct(product.id),
    initialDataUpdatedAt: () => readCachedAt(product.id),
  });
  const gallery = full && full.images.length > product.images.length ? full.images : product.images;
  const count = gallery.length;
  const idx = Math.min(active, Math.max(0, count - 1));
  const raw = gallery[idx] || product.imageUrl;
  const multi = count > 1;

  useLayoutEffect(() => {
    if (firstSlide.current) { firstSlide.current = false; return undefined; }
    const el = slideRef.current;
    if (!el || prefersReduced()) return undefined;
    const tween = gsap.fromTo(el, { autoAlpha: 0.25, scale: 1.04 }, { autoAlpha: 1, scale: 1, duration: 0.28, ease: 'power3.out', clearProps: CLEAR_PROPS, overwrite: 'auto' });
    return () => { tween.kill(); };
  }, [idx]);

  const warmList = useMemo(
    () => (warm && count > 1 ? gallery.slice(1).map(resolveSafe).filter(Boolean) : EMPTY_LIST),
    [warm, gallery, count],
  );
  useEffect(() => {
    if (!warmList.length) return undefined;
    const stop = warmImages(warmList);
    warmList.forEach((s) => preloadImage(s));
    return stop;
  }, [warmList]);

  const cond = condOf(product.condition);
  const out = product.stock <= 0;
  const low = product.stock > 0 && product.stock <= LOW_STOCK;
  const hasDiscount = product.saving > 0;
  const percent = Math.round(product.discount);
  const currency = t('currency');
  const href = devicePath(product.id);

  const arm = useCallback(() => {
    setWarm(true);
    prefetchProduct(product.id);
    preloadImage(resolveSafe(product.imageUrl), true);
  }, [product.id, product.imageUrl]);
  const go = useCallback((d) => { if (count > 1) setActive((idx + d + count) % count); }, [idx, count]);
  const goBack = useCallback(() => go(-1), [go]);
  const goForward = useCallback(() => go(1), [go]);
  const onTouchStart = useCallback((e) => {
    const p = e.touches[0];
    touch.current = { x: p.clientX, y: p.clientY };
    swiped.current = false;
    setWarm(true);
  }, []);
  const onTouchEnd = useCallback((e) => {
    const start = touch.current;
    touch.current = null;
    if (!start || count < 2) return;
    const p = e.changedTouches[0];
    const dx = p.clientX - start.x;
    const dy = p.clientY - start.y;
    if (Math.abs(dx) >= SWIPE_MIN && Math.abs(dx) > Math.abs(dy)) {
      swiped.current = true;
      go((dx < 0) !== isRTL ? 1 : -1);
    }
  }, [count, go, isRTL]);
  const onKeyDown = useCallback((e) => {
    if (count < 2) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); go(isRTL ? -1 : 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(isRTL ? 1 : -1); }
  }, [count, go, isRTL]);
  const handleLink = useCallback((e) => {
    if (swiped.current) { e.preventDefault(); swiped.current = false; }
  }, []);
  const save = useCallback(() => onSave(product.rawId), [onSave, product.rawId]);
  const quick = useCallback((e) => { e.preventDefault(); e.stopPropagation(); onQuickView?.(product); }, [onQuickView, product]);
  const warmModal = useCallback(() => { loadProductModal(); }, []);
  const handleCart = useCallback(async () => {
    if (out || guard.current) return;
    guard.current = true;
    setBtn('adding');
    let ok = false;
    try {
      ok = await onAddToCart(product);
    } finally {
      guard.current = false;
    }
    if (!mounted.current) return;
    setBtn(ok ? 'added' : 'idle');
    if (ok) { clearTimeout(timer.current); timer.current = setTimeout(() => { if (mounted.current) setBtn('idle'); }, 1400); }
  }, [onAddToCart, product, out]);

  const saveLabel = isSaved ? t('saved') : t('save');
  const carouselProps = multi ? { role: 'group', 'aria-roledescription': 'carousel', 'aria-label': product.name } : undefined;

  return (
    <article aria-label={product.name} className="dv-pcard group relative flex h-full min-w-0 flex-col">
      <div
        {...carouselProps}
        onPointerEnter={arm}
        onFocus={arm}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        onKeyDown={onKeyDown}
        className="relative z-[2] aspect-square w-full flex-shrink-0 touch-pan-y overflow-hidden border-b border-solid border-[color:var(--line)] bg-white [contain:layout_paint]"
      >
        <div ref={slideRef} className="absolute inset-0">
          <DeviceImage
            key={raw || 'none'} raw={raw} alt={product.name} label={t('imageUnavailable')}
            className={`absolute inset-0 block h-full w-full select-none bg-white object-contain p-1.5 ${out ? 'grayscale' : ''}`}
          />
        </div>
        <Link to={href} tabIndex={-1} aria-hidden="true" draggable={false} onClick={handleLink} className="absolute inset-0 z-[1]" />

        {((hasDiscount && percent >= 1) || cond) && (
          <div className="pointer-events-none absolute start-2 top-2 z-10 flex flex-col items-start gap-1.5" dir="ltr">
            {hasDiscount && percent >= 1 && <span className="dv-bdg dv-w tabular-nums">-{percent}%</span>}
            {cond && <span className="dv-bdg dv-a">{condLabel(t, product.condition)}</span>}
          </div>
        )}

        <button type="button" onClick={save} aria-pressed={isSaved} aria-label={saveLabel} title={saveLabel} className="dv-fab end-2 top-2 h-9 w-9">
          <FiHeart key={String(isSaved)} aria-hidden="true" className={`h-4 w-4 ${isSaved ? 'dv-bounce text-rose-500' : ''}`} fill={isSaved ? 'currentColor' : 'none'} />
        </button>

      

        {multi && (
          <>
            <button type="button" onClick={goBack} aria-label={t('previous')} className="dv-fab dv-arrow start-2 top-1/2 h-8 w-8 -translate-y-1/2">
              <FiChevronLeft aria-hidden="true" className="h-4 w-4 rtl:rotate-180" />
            </button>
            <button type="button" onClick={goForward} aria-label={t('next')} className="dv-fab dv-arrow end-2 top-1/2 h-8 w-8 -translate-y-1/2">
              <FiChevronRight aria-hidden="true" className="h-4 w-4 rtl:rotate-180" />
            </button>
            <CardDots count={count} active={idx} onSelect={setActive} t={t} />
            <span className="sr-only" aria-live="polite">{t('imageDot', { n: idx + 1 })}</span>
          </>
        )}

        {out && <span className={`absolute inset-x-0 bottom-0 z-10 bg-black/75 py-1.5 text-center text-white ${T.caption}`}>{t('outOfStock')}</span>}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-3 sm:p-3.5">
        {(product.categoryName || product.shopName) && (
          <p className={`flex items-center gap-1.5 ${T.micro} dv-mut`}>
            {product.categoryName && <span className="dv-good line-clamp-1 font-bold">{product.categoryName}</span>}
            {product.categoryName && product.shopName && <span aria-hidden="true">•</span>}
            {product.shopName && <span className="line-clamp-1">{product.shopName}</span>}
          </p>
        )}

        <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-bold leading-snug" title={product.name}>
          <Link to={href} className="rounded outline-none after:absolute after:inset-0 after:z-[1]">{product.name}</Link>
        </h3>

        {product.rating > 0 ? (
          <p className={`flex items-center gap-1 ${T.caption}`}>
            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-1.5 py-0.5 text-white" dir="ltr">
              <span className="tabular-nums">{product.rating.toFixed(1)}</span>
              <FiStar className="h-3 w-3" fill="currentColor" aria-hidden="true" />
            </span>
            {product.reviews > 0 && <span dir="ltr" className="dv-mut font-medium tabular-nums">({COMPACT_FORMAT.format(product.reviews)})</span>}
          </p>
        ) : (
          <p className={`dv-mut line-clamp-1 font-medium ${T.caption}`}>{product.description || t('noProductDescription')}</p>
        )}

        <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5" dir="ltr">
          <p className="text-lg font-extrabold leading-tight tabular-nums">
            <span className="sr-only">{hasDiscount ? `${t('discountedPrice')}: ` : ''}</span>{fmtPrice(product.finalPrice, currency)}
          </p>
          {hasDiscount && (
            <>
              <p className={`dv-mut font-medium tabular-nums line-through ${T.caption}`}>
                <span className="sr-only">{t('originalPrice')}: </span>{fmtPrice(product.price, currency)}
              </p>
              {percent >= 1 && <p className={`dv-sale tabular-nums ${T.caption} !font-bold`}>{percent}% {t('off')}</p>}
            </>
          )}
        </div>

        {hasDiscount && <p className={`dv-good ${T.caption}`}>{t('youSave', { value: fmtPrice(product.saving, currency) })}</p>}

        {low && (
          <p className={`flex items-center gap-1.5 text-[color:var(--warn)] ${T.caption} !font-bold`}>
            <FiAlertCircle aria-hidden="true" className="h-3.5 w-3.5 flex-shrink-0" />
            <span>{t('onlyLeft', { count: product.stock })}</span>
          </p>
        )}

        <button
          type="button" onClick={handleCart} disabled={out} aria-busy={btn === 'adding'} aria-label={t('addToCart')}
          className="dv-btn dv-btn-a dv-btn-sm relative z-[2] mt-auto w-full !min-h-10"
        >
          {btn === 'adding' ? <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" />
            : btn === 'added' ? <FiCheck aria-hidden="true" className="dv-bounce h-4 w-4" strokeWidth={3} /> : <FiPlus aria-hidden="true" className="h-4 w-4" strokeWidth={3} />}
          <span className="truncate">{t('addToCart')}</span>
        </button>
      </div>
    </article>
  );
});

const ProductSlider = memo(({ title, products, isRTL, saved, onSave, onAddToCart, onQuickView, t }) => {
  const { ref, edge, scroll } = useHScroll(products.length, isRTL);
  const back = useCallback(() => scroll('back'), [scroll]);
  const forward = useCallback(() => scroll('forward'), [scroll]);
  if (!products.length) return null;
  const BackIcon = isRTL ? FiChevronRight : FiChevronLeft;
  const ForwardIcon = isRTL ? FiChevronLeft : FiChevronRight;
  return (
    <section aria-label={title}>
      <header className="mb-4 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <IconTile name="tag" className="h-10 w-10" />
          <h2 className={`min-w-0 truncate ${T.h2}`}>{title}</h2>
        </div>
        <div className="flex flex-none gap-2">
          <button type="button" className="dv-btn !min-h-10 !w-10 !px-0" onClick={back} disabled={!edge.l} aria-label={t('previous')}><BackIcon aria-hidden="true" className="h-4 w-4" /></button>
          <button type="button" className="dv-btn !min-h-10 !w-10 !px-0" onClick={forward} disabled={!edge.r} aria-label={t('next')}><ForwardIcon aria-hidden="true" className="h-4 w-4" /></button>
        </div>
      </header>
      <div ref={ref} className="dv-hide-sb -mx-2 flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain px-2 pb-6 pt-2 motion-reduce:scroll-auto">
        {products.map((p) => (
          <div key={p.id} className={`${SLIDE_W} flex-shrink-0 snap-start`}>
            <ProductCard product={p} onAddToCart={onAddToCart} onSave={onSave} onQuickView={onQuickView} isSaved={saved.has(p.rawId)} isRTL={isRTL} t={t} />
          </div>
        ))}
      </div>
    </section>
  );
});

const Breadcrumb = memo(({ categoryId, categoryName, productName, t }) => (
  <nav aria-label={t('breadcrumb')} className={`flex flex-wrap items-center gap-1.5 ${T.caption}`}>
    <Link to="/" className="dv-link">{t('breadcrumbHome')}</Link>
    <FiChevronRight className="dv-mut h-3 w-3 flex-shrink-0 rtl:rotate-180" aria-hidden="true" />
    <Link to="/devices" className="dv-link">{t('breadcrumbShop')}</Link>
    {categoryName && (
      <>
        <FiChevronRight className="dv-mut h-3 w-3 flex-shrink-0 rtl:rotate-180" aria-hidden="true" />
        {categoryId != null && categoryId !== ''
          ? <Link to={categoryPath(categoryId)} title={categoryName} className="dv-link max-w-[10rem] truncate">{categoryName}</Link>
          : <span className="max-w-[10rem] truncate">{categoryName}</span>}
      </>
    )}
    <FiChevronRight className="dv-mut h-3 w-3 flex-shrink-0 rtl:rotate-180" aria-hidden="true" />
    <span className="dv-mut max-w-[14rem] truncate" aria-current="page">{productName}</span>
  </nav>
));

const LightboxThumb = memo(({ raw, index, active, name, onSelect }) => {
  const click = useCallback((e) => { e.stopPropagation(); onSelect(index); }, [onSelect, index]);
  return (
    <li className="mx-1 flex-none">
      <button type="button" onClick={click} aria-label={`${name} ${index + 1}`} aria-current={active ? 'true' : undefined}
        className={`dv-lbthumb h-14 w-14 sm:h-16 sm:w-16 ${active ? 'dv-lbthumb-on' : ''}`}>
        <ThumbImg raw={raw} className="h-full w-full bg-white object-contain p-0.5" />
      </button>
    </li>
  );
});

const LightboxImage = memo(({ raw, name, label }) => {
  const { src: resolved, failed, onError } = useResolvedImage(raw);
  const src = useMemo(() => safeImgSrc(resolved || ''), [resolved]);
  const wrap = useRef(null);
  const stop = useCallback((e) => e.stopPropagation(), []);
  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el || prefersReduced()) return undefined;
    const tween = gsap.fromTo(el, { autoAlpha: 0, scale: 0.97 }, { autoAlpha: 1, scale: 1, duration: 0.28, ease: 'power3.out', clearProps: CLEAR_PROPS });
    return () => { tween.kill(); };
  }, [src]);
  if (!src || failed) {
    return (
      <div ref={wrap} onClick={stop} className="relative h-[60vh] w-[min(90vw,40rem)] overflow-hidden rounded-2xl bg-[color:var(--soft)]">
        <div role="img" aria-label={label} className="absolute inset-0"><ImageUnavailableArt /></div>
      </div>
    );
  }
  return (
    <div ref={wrap} className="flex max-h-full max-w-full items-center justify-center">
      <img
        key={src} src={src} alt={name} decoding="async" referrerPolicy="no-referrer" draggable={false} onClick={stop} onLoad={() => markLoaded(src)} onError={onError}
        className="max-h-full max-w-full select-none rounded-2xl bg-white object-contain"
      />
    </div>
  );
});

const Lightbox = memo(({ images, index, name, isRTL, language, darkMode, onIndex, onClose, t }) => {
  const count = images.length;
  const root = useRef(null);
  const touchX = useRef(null);
  const step = useCallback((d) => onIndex((index + d + count) % count), [onIndex, index, count]);
  useLenisPause(true);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el || prefersReduced()) return undefined;
    const tween = gsap.fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2, ease: 'power3.out', clearProps: CLEAR_PROPS });
    return () => { tween.kill(); };
  }, []);

  useEffect(() => {
    const opener = document.activeElement;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    root.current?.querySelector('[data-close]')?.focus();
    return () => {
      document.body.style.overflow = prev;
      opener?.focus?.();
    };
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); }
      else if (e.key === 'ArrowRight' && count > 1) { e.preventDefault(); step(isRTL ? -1 : 1); }
      else if (e.key === 'ArrowLeft' && count > 1) { e.preventDefault(); step(isRTL ? 1 : -1); }
      else if (e.key === 'Tab') {
        const nodes = root.current?.querySelectorAll('button:not(:disabled)');
        if (!nodes || !nodes.length) return;
        const first = nodes[0];
        const last = nodes[nodes.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, step, count, isRTL]);

  useEffect(() => {
    [index - 1, index + 1].forEach((i) => {
      if (images[i]) preloadImage(resolveSafe(images[i]), true);
    });
  }, [index, images]);

  const onTouchStart = useCallback((e) => { touchX.current = e.touches[0].clientX; }, []);
  const onTouchEnd = useCallback((e) => {
    if (touchX.current == null || count < 2) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    touchX.current = null;
    if (Math.abs(dx) >= SWIPE_MIN) step((dx < 0) !== isRTL ? 1 : -1);
  }, [count, step, isRTL]);

  const close = useCallback((e) => { e.stopPropagation(); onClose(); }, [onClose]);
  const prev = useCallback((e) => { e.stopPropagation(); step(-1); }, [step]);
  const next = useCallback((e) => { e.stopPropagation(); step(1); }, [step]);

  return createPortal(
    <div dir={languageDirection(language)} lang={language} className={`dv dv-portal ${darkMode ? 'dv-dark' : ''}`}>
      <div ref={root} role="dialog" aria-modal="true" aria-label={name} onClick={onClose} className="fixed inset-0 z-[1300] flex flex-col bg-black/90 text-white">
        <div className="flex flex-none items-center justify-between gap-3 p-4">
          <span className="dv-count tabular-nums" dir="ltr">{index + 1} / {count}</span>
          <button type="button" data-close onClick={close} aria-label={t('closeViewer')} title={t('closeViewer')} className="dv-fab !static h-11 w-11">
            <FiX className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 sm:px-20" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
          <LightboxImage key={images[index]} raw={images[index]} name={`${name} ${index + 1}`} label={t('imageUnavailable')} />
          {count > 1 && (
            <>
              <button type="button" onClick={prev} aria-label={t('previous')} className="dv-fab start-3 top-1/2 h-11 w-11 -translate-y-1/2 sm:start-6">
                <FiChevronLeft className="h-5 w-5 rtl:rotate-180" aria-hidden="true" />
              </button>
              <button type="button" onClick={next} aria-label={t('next')} className="dv-fab end-3 top-1/2 h-11 w-11 -translate-y-1/2 sm:end-6">
                <FiChevronRight className="h-5 w-5 rtl:rotate-180" aria-hidden="true" />
              </button>
            </>
          )}
        </div>

        {count > 1 && (
          <ul data-lenis-prevent className="dv-hide-sb dv-center flex w-full flex-none overflow-x-auto p-4">
            {images.map((s, i) => (
              <LightboxThumb key={s} raw={s} index={i} active={i === index} name={name} onSelect={onIndex} />
            ))}
          </ul>
        )}
      </div>
    </div>,
    document.body,
  );
});

const GalleryThumb = memo(({ raw, index, active, name, onSelect }) => {
  const click = useCallback(() => onSelect(index), [onSelect, index]);
  return (
    <li className="flex-none">
      <button type="button" onClick={click} aria-label={`${name} ${index + 1}`} aria-current={active ? 'true' : undefined}
        className={`dv-thumb h-16 w-16 lg:h-[4.5rem] lg:w-[4.5rem] ${active ? 'dv-thumb-on' : ''}`}>
        <ThumbImg raw={raw} className="block h-full w-full rounded-lg bg-white object-contain p-1" />
      </button>
    </li>
  );
});

const Dots = memo(({ images, active }) => (
  <div className="pointer-events-none flex justify-center gap-1.5 pb-1 pt-1" aria-hidden="true">
    {images.map((s, i) => <span key={s} className={`h-2 rounded-full border border-solid border-[color:var(--bd)] transition-[width,background-color] duration-300 motion-reduce:transition-none ${i === active ? 'w-6 border-[#39ff88] bg-[#39ff88]' : 'w-2 bg-[color:var(--card)]'}`} />)}
  </div>
));

const Gallery = memo(({ product, cond, isSaved, onSave, isRTL, language, darkMode, t }) => {
  const images = product.images;
  const count = images.length;
  const [active, setActive] = useState(0);
  const [seen, setSeen] = useState(() => new Set([0, 1]));
  const [viewer, setViewer] = useState(false);
  const touchX = useRef(null);
  const swiped = useRef(false);
  const strip = useRef(null);
  const { layer, onEnter, onMove, onLeave } = useImageZoom();

  useEffect(() => {
    if (count < 2) return undefined;
    return whenIdle(() => {
      images.forEach((raw, i) => { if (i > 0) preloadImage(resolveSafe(raw)); });
    });
  }, [images, count]);

  const select = useCallback((i) => {
    setActive(i);
    setSeen((prev) => {
      if (prev.has(i) && prev.has(i + 1) && prev.has(i - 1)) return prev;
      const next = new Set(prev);
      [i - 1, i, i + 1].forEach((x) => { if (x >= 0 && x < count) next.add(x); });
      return next;
    });
  }, [count]);
  const go = useCallback((d) => select((active + d + count) % count), [select, active, count]);
  const goBack = useCallback(() => go(-1), [go]);
  const goForward = useCallback(() => go(1), [go]);

  useEffect(() => {
    const list = strip.current;
    const el = list?.children[active];
    if (!list || !el) return;
    const lr = list.getBoundingClientRect();
    const er = el.getBoundingClientRect();
    if (er.top < lr.top || er.bottom > lr.bottom) list.scrollTop += er.top - lr.top - (lr.height - er.height) / 2;
    if (er.left < lr.left || er.right > lr.right) list.scrollLeft += er.left - lr.left - (lr.width - er.width) / 2;
  }, [active]);

  const onTouchStart = useCallback((e) => { touchX.current = e.touches[0].clientX; swiped.current = false; }, []);
  const onTouchEnd = useCallback((e) => {
    if (touchX.current == null || count < 2) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    touchX.current = null;
    if (Math.abs(dx) >= SWIPE_MIN) {
      swiped.current = true;
      go((dx < 0) !== isRTL ? 1 : -1);
    }
  }, [count, go, isRTL]);
  const onKeyDown = useCallback((e) => {
    if (count < 2) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); go(isRTL ? -1 : 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(isRTL ? 1 : -1); }
  }, [count, go, isRTL]);

  const openViewer = useCallback(() => {
    if (swiped.current) { swiped.current = false; return; }
    if (count) setViewer(true);
  }, [count]);
  const openViewerButton = useCallback((e) => { e.stopPropagation(); if (count) setViewer(true); }, [count]);
  const closeViewer = useCallback(() => setViewer(false), []);

  return (
    <>
      <div className="flex flex-col-reverse gap-3 lg:flex-row">
        {count > 1 && (
          <ul ref={strip} data-lenis-prevent className="dv-hide-sb flex flex-none gap-2.5 overflow-x-auto p-1.5 pb-2 lg:max-h-[40rem] lg:w-[5.75rem] lg:flex-col lg:overflow-y-auto lg:overflow-x-hidden lg:pb-1.5">
            {images.map((s, i) => (
              <GalleryThumb key={s} raw={s} index={i} active={i === active} name={product.name} onSelect={select} />
            ))}
          </ul>
        )}

        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div
            tabIndex={count > 1 ? 0 : undefined} role="group" aria-roledescription="carousel" aria-label={product.name} onKeyDown={onKeyDown}
            onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}
            className="dv-card relative aspect-square w-full min-w-0 overflow-hidden sm:aspect-[4/5] lg:max-h-[40rem]"
          >
            <div className="dv-zoom absolute inset-3 rounded-xl border border-solid border-[color:var(--line)] bg-white sm:inset-4" onClick={openViewer} onPointerEnter={onEnter} onPointerMove={onMove} onPointerLeave={onLeave}>
              {count === 0
                ? <div role="img" aria-label={t('imageUnavailable')} className="absolute inset-0 bg-[color:var(--soft)]"><ImageUnavailableArt /></div>
                : (
                  <div ref={layer} className="dv-zoomlayer">
                    {images.map((s, i) => (seen.has(i) ? (
                      <div key={s} className={`dv-slide ${i === active ? 'dv-slide-on' : ''}`} aria-hidden={i !== active}>
                        <DeviceImage raw={s} alt={i === active ? product.name : ''} label={t('imageUnavailable')} eager={i === 0}
                          width={MAIN_IMG} height={MAIN_IMG} className="absolute inset-0 block h-full w-full bg-white object-contain p-4 sm:p-6" />
                      </div>
                    ) : null))}
                  </div>
                )}
            </div>
            {cond && <span className={`dv-bdg ${cond.tone} pointer-events-none absolute start-6 top-6 z-10 !h-7 !px-3 !text-xs sm:start-7 sm:top-7`}>{condLabel(t, product.condition)}</span>}
            <button type="button" onClick={onSave} aria-pressed={isSaved} aria-label={isSaved ? t('saved') : t('save')} title={isSaved ? t('saved') : t('save')}
              className="dv-fab end-6 top-6 h-10 w-10 sm:end-7 sm:top-7">
              <FiHeart className={`h-5 w-5 ${isSaved ? 'dv-bounce text-rose-500' : ''}`} fill={isSaved ? 'currentColor' : 'none'} aria-hidden="true" />
            </button>
            {count > 0 && (
              <button type="button" onClick={openViewerButton} aria-label={t('viewLarger')} title={t('viewLarger')}
                className="dv-fab bottom-6 end-6 h-10 w-10 sm:bottom-7 sm:end-7">
                <FiMaximize2 className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            {count > 1 && (
              <>
                <span className="dv-count pointer-events-none absolute bottom-6 start-6 z-10 tabular-nums sm:bottom-7 sm:start-7" dir="ltr" aria-hidden="true">{active + 1} / {count}</span>
                <button type="button" onClick={goBack} aria-label={t('previous')} className="dv-fab start-6 top-1/2 h-10 w-10 -translate-y-1/2 sm:start-7">
                  <FiChevronLeft className="h-5 w-5 rtl:rotate-180" aria-hidden="true" />
                </button>
                <button type="button" onClick={goForward} aria-label={t('next')} className="dv-fab end-6 top-1/2 h-10 w-10 -translate-y-1/2 sm:end-7">
                  <FiChevronRight className="h-5 w-5 rtl:rotate-180" aria-hidden="true" />
                </button>
              </>
            )}
          </div>
          {count > 1 && <Dots images={images} active={active} />}
        </div>
      </div>
      {viewer && <Lightbox images={images} index={active} name={product.name} isRTL={isRTL} language={language} darkMode={darkMode} onIndex={select} onClose={closeViewer} t={t} />}
    </>
  );
});

const InfoRows = memo(({ rows }) => (
  <dl>
    {rows.map(([k, v], i) => (
      <div key={`${k}-${i}`} className={`dv-spec grid grid-cols-5 items-baseline gap-3 px-4 py-3 ${T.strong}`}>
        <dt className="dv-mut col-span-2 break-words font-medium">{k}</dt>
        <dd className="col-span-3 break-words">{v}</dd>
      </div>
    ))}
  </dl>
));

const InfoPanel = memo(({ rows, loading, t }) => {
  const [open, setOpen] = useState(false);
  const collapsible = rows.length > SPEC_COLLAPSED;
  const cols = useMemo(() => {
    const shown = collapsible && !open ? rows.slice(0, SPEC_COLLAPSED) : rows;
    const mid = Math.ceil(shown.length / 2);
    return shown.length > 6 ? [shown.slice(0, mid), shown.slice(mid)] : [shown];
  }, [rows, collapsible, open]);
  const toggle = useCallback(() => setOpen((v) => !v), []);
  return (
    <div className="dv-card overflow-hidden">
      <div className="dv-line flex items-center gap-3 border-b border-solid bg-[color:var(--soft)] px-4 py-3">
        <IconTile name="package" className="h-10 w-10" />
        <span className={T.title}>{t('productInfo')}</span>
      </div>
      {loading ? (
        <div className="space-y-2 p-4" aria-hidden="true">{INFO_SK.map((i) => <Sk key={i} className="h-11" />)}</div>
      ) : (
        <div className="dv-cols grid items-start lg:grid-cols-2">
          {cols.map((c, i) => <InfoRows key={i} rows={c} />)}
        </div>
      )}
      {collapsible && !loading && (
        <div className="dv-line flex justify-center border-t border-solid p-4">
          <button type="button" onClick={toggle} aria-expanded={open} className="dv-btn dv-btn-sm">
            <span>{open ? t('showLessInfo') : t('showAllInfo', { count: rows.length })}</span>
            <FiChevronDown aria-hidden="true" className={`h-4 w-4 transition-transform duration-200 motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} />
          </button>
        </div>
      )}
    </div>
  );
});

const DescriptionPanel = memo(({ product, specs, loading, t }) => (
  <div className="dv-card p-3 sm:p-4">
    <SectionHead art="doc">{t('tabDescription')}</SectionHead>
    <div className="px-1 pb-1">
      {loading
        ? <div className="space-y-3" aria-hidden="true"><Sk className="h-4 w-full" /><Sk className="h-4 w-full" /><Sk className="h-4 w-3/4" /></div>
        : product.description
          ? <p className={`whitespace-pre-line break-words sm:text-[15px] sm:leading-7 ${T.body}`}>{product.description}</p>
          : <EmptyState variant="doc" title={t('noDescription')} compact />}
      {specs.highlights.length > 0 && (
        <>
          <h3 className={`mb-3 mt-8 ${T.title}`}>{t('highlights')}</h3>
          <ul className="grid gap-3 sm:grid-cols-2">
            {specs.highlights.map((h, i) => (
              <li key={i} className={`dv-tile !items-start ${T.body}`}>
                <span aria-hidden="true" className="mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-full border border-solid border-[color:var(--bd)] bg-[#39ff88] text-[#052e1e]">
                  <FiCheck className="h-3 w-3" strokeWidth={3} />
                </span>
                <span className="min-w-0 break-words">{h}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  </div>
));

const TabBar = memo(({ active, onSelect, trailing, isRTL, t }) => {
  const onKey = useCallback((e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    const cur = TAB_IDS.indexOf(active);
    let next = cur;
    if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = TAB_IDS.length - 1;
    else next = (cur + (e.key === 'ArrowRight' ? 1 : -1) * (isRTL ? -1 : 1) + TAB_IDS.length) % TAB_IDS.length;
    onSelect(TAB_IDS[next]);
    requestAnimationFrame(() => document.getElementById(`tab-${TAB_IDS[next]}`)?.focus());
  }, [active, isRTL, onSelect]);
  return (
    <div className="dv-tabbar">
      <div className="mx-auto flex max-w-7xl items-center gap-6 px-4 sm:px-6 lg:px-8">
        <div role="tablist" aria-label={t('productInfo')} onKeyDown={onKey} className="dv-hide-sb flex min-w-0 gap-2 overflow-x-auto">
          {TAB_IDS.map((tid) => (
            <button key={tid} id={`tab-${tid}`} type="button" role="tab" aria-selected={active === tid} aria-controls={`panel-${tid}`}
              tabIndex={active === tid ? 0 : -1} onClick={() => onSelect(tid)}
              className={`dv-tab ${active === tid ? 'dv-tab-on' : ''}`}>{t(TAB_KEYS[tid])}</button>
          ))}
        </div>
        {trailing}
      </div>
    </div>
  );
});

const StickyBuyBar = memo(({ product, currency, qty, onAdd, disabled, t }) => (
  <div className="dv-bar fixed inset-x-0 bottom-0 z-40 pb-[env(safe-area-inset-bottom)] lg:hidden">
    <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:px-6">
      <span className="relative block h-12 w-12 flex-none overflow-hidden rounded-xl border border-solid border-[color:var(--line)] bg-white">
        <DeviceImage raw={product.imageUrl} alt="" label={product.name} compact className="absolute inset-0 h-full w-full bg-white object-contain p-1" />
      </span>
      <div className="min-w-0 flex-1">
        <p className={`line-clamp-1 ${T.strong}`}>{product.name}</p>
        <PriceLine product={product} currency={currency} t={t} />
      </div>
      <AddButton onAdd={onAdd} disabled={disabled} label={`${t('addToCart')}${qty > 1 ? ` ×${qty}` : ''}`} addedLabel={t('addedToCart')} className="h-11 flex-none px-5" compact />
    </div>
  </div>
));

const BuyBox = memo(({ product, currency, cond, stockStatus, unavailable, lowStock, qty, maxQty, onQty, onAdd, isSaved, onSave, ctaRef, t }) => {
  const discounted = product.saving > 0;
  const dec = useCallback(() => onQty(qty - 1), [onQty, qty]);
  const inc = useCallback(() => onQty(qty + 1), [onQty, qty]);
  return (
    <aside aria-label={t('addToCart')} className="dv-card p-3 sm:p-4">
      <div className="dv-line mb-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-2 border-b border-solid pb-4">
        <PriceLine product={product} currency={currency} t={t} big />
        {discounted && <p className="dv-chip dv-a" dir="auto">{t('youSave', { value: fmtPrice(product.saving, currency) })}</p>}
      </div>

      <div className="flex flex-wrap gap-2">
        <span className={`dv-chip ${cond ? cond.tone : ''}`}>{condLabel(t, product.condition)}</span>
        <span className={`dv-chip ${stockStatus.cls}`}>{stockStatus.label}</span>
        {lowStock && <span className="dv-chip dv-w"><FiAlertCircle className="h-3 w-3" aria-hidden="true" />{t('sellingOutFast')}</span>}
      </div>

      <div ref={ctaRef} className="mt-5 flex flex-col gap-3">
        <div className="dv-field self-start">
          <button type="button" aria-label={t('decreaseQuantity')} onClick={dec} disabled={qty <= 1 || unavailable} className="dv-step"><FiMinus aria-hidden="true" className="h-4 w-4" /></button>
          <span className={`min-w-[2.5rem] px-1 text-center font-bold tabular-nums ${T.strong}`} aria-live="polite" dir="ltr">{qty}</span>
          <button type="button" aria-label={t('increaseQuantity')} onClick={inc} disabled={qty >= maxQty || unavailable} className="dv-step"><FiPlus aria-hidden="true" className="h-4 w-4" /></button>
        </div>
        <div className="flex items-center gap-3">
          <AddButton onAdd={onAdd} disabled={unavailable} label={t('addToCart')} addedLabel={t('addedToCart')} className="!min-h-12 min-w-0 flex-1 px-6" />
          <button type="button" onClick={onSave} aria-pressed={isSaved} aria-label={isSaved ? t('saved') : t('save')} title={isSaved ? t('saved') : t('save')}
            className={`dv-btn !min-h-12 !w-12 flex-shrink-0 !px-0 ${isSaved ? 'dv-btn-on' : ''}`}>
            <FiHeart aria-hidden="true" className={`h-5 w-5 ${isSaved ? 'dv-bounce' : ''}`} fill={isSaved ? 'currentColor' : 'none'} />
          </button>
        </div>
      </div>

      {qty > 1 && !unavailable && (
        <p className={`mt-3 flex items-center justify-between gap-3 px-1 ${T.body}`}>
          <span className="dv-mut">{t('totalPrice')}</span>
          <span className="font-bold tabular-nums" dir="ltr">{fmtPrice(round2(product.finalPrice * qty), currency)}</span>
        </p>
      )}

      {product.shopName && (
        <div className="dv-tile mt-5">
          <IconTile name="store" className="h-11 w-11" />
          <div className="min-w-0 flex-1">
            <p className={`dv-mut ${T.micro}`}>{t('soldBy')}</p>
            {product.shopId
              ? (
                <Link to={shopPath(product.shopId)} className={`dv-link flex items-center gap-1 ${T.strong}`}>
                  <span className="truncate">{product.shopName}</span>
                  <FiChevronRight className="h-3.5 w-3.5 flex-none rtl:rotate-180" aria-hidden="true" />
                </Link>
              )
              : <p className={`truncate ${T.strong}`}>{product.shopName}</p>}
          </div>
        </div>
      )}

      <ul className="mt-4 grid gap-2.5 sm:grid-cols-3">
        {TRUST_ITEMS.map(([art, key]) => (
          <li key={key} className={`dv-tile ${T.caption}`}>
            <IconTile name={art} className="h-8 w-8" />
            <span className="min-w-0">{t(key)}</span>
          </li>
        ))}
      </ul>
    </aside>
  );
});

const NotFound = memo(({ onBack, t }) => (
  <div className="dv-card mx-auto flex w-full max-w-sm flex-col items-center gap-3 p-6 text-center">
    <StateArt variant="error" className="h-40 w-auto max-w-full" />
    <h2 className={T.h2}>{t('productNotFound')}</h2>
    <button type="button" onClick={onBack} className="dv-btn dv-btn-a mt-1">
      <FiChevronLeft aria-hidden="true" className="h-4 w-4 rtl:rotate-180" />{t('goBack')}
    </button>
  </div>
));

const DeviceDetailContent = memo(({ id, addToCart, darkMode }) => {
  const navigate = useNavigate();
  const language = useAppLanguage();
  const isRTL = languageDirection(language) === 'rtl';
  const t = getT(language);
  const rootRef = useRef(null);
  const barRef = useRef(null);
  const panelRef = useRef(null);
  const relatedBodyRef = useRef(null);
  const idOk = validId(id);
  useLenis();
  useScrollTopOnEnter();
  useNavOffset();
  useScrollProgress(barRef);

  const [quantity, setQuantity] = useState(1);
  const [activeTab, setActiveTab] = useState('overview');
  const [buyEl, setBuyEl] = useState(null);
  const [showBar, setShowBar] = useState(false);
  const [quickProduct, setQuickProduct] = useState(null);
  const [saved, toggleSaved] = useSavedProducts();
  const [relatedRef, relatedNear] = useInView('600px');
  useLenisPause(!!quickProduct);

  const { data: product, isLoading, isError, isPlaceholderData } = useQuery({
    queryKey: ['product', id],
    queryFn: ({ signal }) => fetchProduct(id, signal),
    enabled: idOk,
    initialData: () => (idOk ? readCachedProduct(id) : undefined),
    initialDataUpdatedAt: () => (idOk ? readCachedAt(id) : undefined),
    placeholderData: () => {
      const hit = queryClient.getQueryData(ALL_KEY)?.find((p) => String(p.id) === id);
      return hit ? normalizeProduct(hit) : undefined;
    },
    staleTime: PRODUCT_STALE,
  });

  const idle = useIdleFlag(!!product && !isPlaceholderData);
  const cid = product?.categoryId ?? null;

  const heroSrc = useMemo(() => (product?.imageUrl ? resolveSafe(product.imageUrl) : ''), [product?.imageUrl]);
  const preSrcs = useMemo(() => [heroSrc], [heroSrc]);
  usePreconnect(preSrcs);
  useHeroPreload(heroSrc);

  useEffect(() => {
    if (!idle) return undefined;
    return whenIdle(loadProductModal, 2500);
  }, [idle]);

  const catQ = useQuery({
    queryKey: cid != null ? catKey(cid) : ['detailCategory', 'none'],
    queryFn: ({ signal }) => fetchCategoryProducts(cid, signal),
    select: toNormalized,
    enabled: idle && cid != null,
    staleTime: PRODUCT_STALE,
    structuralSharing: false,
  });
  const allQ = useQuery({
    queryKey: ALL_KEY,
    queryFn: fetchAllProducts,
    select: toNormalized,
    enabled: idle && (relatedNear || cid == null),
    staleTime: PRODUCT_STALE,
    structuralSharing: false,
  });
  const catList = catQ.data || EMPTY_LIST;
  const allList = allQ.data || EMPTY_LIST;
  const catPending = cid != null && catQ.isPending;

  useEffect(() => {
    if (!relatedNear) return undefined;
    const covers = [...catList, ...allList].slice(0, 24).map((p) => resolveSafe(p.imageUrl)).filter(Boolean);
    if (!covers.length) return undefined;
    return whenIdle(() => covers.forEach((s) => preloadImage(s)), 2500);
  }, [relatedNear, catList, allList]);

  useEffect(() => {
    if (!product?.name) return undefined;
    const prev = document.title;
    document.title = `${product.name} | ${t('siteName')}`;
    return () => { document.title = prev; };
  }, [product?.name, t]);
  useEffect(() => { if (isError || !idOk) toast({ icon: 'error', title: t('errorTitle'), text: t('productNotFound'), timer: 3500 }); }, [isError, idOk, t]);

  useEffect(() => {
    if (!buyEl || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([e]) => setShowBar(!e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe(buyEl);
    return () => io.disconnect();
  }, [buyEl]);

  const ready = !!product && !isLoading;
  useEffect(() => {
    const root = rootRef.current;
    if (!ready || !root || prefersReduced()) return undefined;
    const ctx = gsap.context(() => {
      gsap.from('[data-hero]', { opacity: 0, y: 14, duration: 0.3, ease: 'power3.out', stagger: 0.06, clearProps: 'opacity,transform' });
    }, root);
    return () => ctx.revert();
  }, [ready]);

  useLayoutEffect(() => {
    const el = panelRef.current;
    if (!el || prefersReduced()) return undefined;
    const tween = gsap.fromTo(el, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power3.out', clearProps: CLEAR_PROPS });
    return () => { tween.kill(); };
  }, [activeTab]);

  useLayoutEffect(() => {
    const el = relatedBodyRef.current;
    if (!el || prefersReduced()) return undefined;
    const tween = gsap.fromTo(el, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.35, ease: 'power3.out', clearProps: CLEAR_PROPS });
    return () => { tween.kill(); };
  }, [relatedNear]);

  const specs = useMemo(() => parseSpecs(product?.specifications || EMPTY_LIST), [product?.specifications]);

  const sameCategory = useMemo(() => {
    if (!product?.id || !catList.length) return EMPTY_LIST;
    const out = [];
    for (const p of catList) if (p.id !== product.id) out.push(p);
    return out.slice(-RELATED_LIMIT);
  }, [catList, product?.id]);

  const moreGroup = useMemo(() => {
    if (!product || !allList.length) return { title: '', products: EMPTY_LIST };
    const key = product.categoryId != null ? String(product.categoryId) : '';
    const rest = [];
    for (const p of allList) {
      if (p.id === product.id) continue;
      if (!key || String(p.categoryId ?? '') !== key) rest.push(p);
    }
    const byShop = product.shopId ? rest.filter((p) => p.shopId === product.shopId) : EMPTY_LIST;
    const moreRaw = byShop.length ? byShop : rest.filter((p) => p.condition === product.condition);
    return {
      title: byShop.length
        ? t('moreFromShop', { name: product.shopName || t('breadcrumbShop') })
        : t('otherDevices', { condition: condLabel(t, product.condition).toLowerCase() }),
      products: moreRaw.slice(-RELATED_LIMIT),
    };
  }, [allList, product, t]);

  const postToCart = useCallback((p, qty) => api.post('/api/cart/items', { productId: p.id, quantity: qty }), []);

  const ensureLogin = useCallback(async () => {
    if (useAuthStore.getState().accessToken || readStorage('authToken')) return true;
    const Swal = await loadSwal();
    const r = await Swal.fire({
      title: t('loginRequiredTitle'), text: t('loginRequiredText'), icon: 'info',
      showCancelButton: true, confirmButtonText: t('goToLogin'), cancelButtonText: t('cancel'),
    });
    if (r.isConfirmed) navigate('/login');
    return false;
  }, [navigate, t]);

  const successToast = useCallback((name) => {
    window.dispatchEvent(new Event('cart:updated'));
    toast({ icon: 'success', title: t('addedToCart'), text: t('addedToCartText', { name: clean(name, 60) }), timer: 2500 });
  }, [t]);
  const failToast = useCallback((err) => toast({ icon: 'error', title: t('errorTitle'), text: clean(err?.response?.data?.message, 120) || t('addFailed'), timer: 3000 }), [t]);

  const unavailable = !product || product.deleted || product.stock <= 0;
  const maxQty = Math.max(1, product?.stock || 1);
  const qty = clamp(quantity, 1, maxQty);

  const handleAddToCart = useCallback(async () => {
    if (!product || unavailable) return false;
    if (!(await ensureLogin())) return false;
    try {
      await postToCart(product, qty);
      addToCart?.({ ...product, price: product.finalPrice, quantity: qty });
      successToast(product.name);
      return true;
    } catch (err) {
      failToast(err);
      return false;
    }
  }, [product, unavailable, ensureLogin, postToCart, qty, addToCart, successToast, failToast]);

  const handleRelatedAdd = useCallback(async (p) => {
    if (!p || !validId(p.id)) return false;
    if (!(await ensureLogin())) return false;
    try { await postToCart(p, 1); successToast(p.name); return true; } catch (err) { failToast(err); return false; }
  }, [ensureLogin, postToCart, successToast, failToast]);

  const openQuick = useCallback((p) => { if (p && validId(p.id)) setQuickProduct(p); }, []);
  const closeQuick = useCallback(() => setQuickProduct(null), []);
  const saveQuick = useCallback(() => { if (quickProduct) toggleSaved(quickProduct.rawId); }, [quickProduct, toggleSaved]);

  const setQty = useCallback((n) => setQuantity(clamp(n, 1, maxQty)), [maxQty]);
  const goBack = useCallback(() => navigate(-1), [navigate]);
  const saveCurrent = useCallback(() => { if (product) toggleSaved(product.rawId); }, [product, toggleSaved]);

  const stockStatus = useMemo(() => {
    if (unavailable) return { label: t('outOfStock'), cls: 'dv-r' };
    if (product.stock > 10) return { label: t('inStock'), cls: 'dv-a' };
    return { label: t('onlyLeft', { count: product.stock }), cls: 'dv-w' };
  }, [unavailable, product, t]);

  const infoRows = useMemo(() => {
    if (!product) return EMPTY_LIST;
    const listed = fmtDate(product.createdAt, language);
    return [
      [t('infoCondition'), condLabel(t, product.condition)],
      [t('infoCategory'), product.categoryName || t('uncategorized')],
      [t('infoAvailability'), product.stock > 0 ? t('stockCount', { count: product.stock }) : t('outOfStock')],
      product.shopName && [t('infoShop'), product.shopName],
      listed && [t('infoListed'), listed],
      ...specs.pairs,
    ].filter(Boolean);
  }, [product, specs, t, language]);

  if (isLoading && idOk) {
    return (
      <Shell language={language} darkMode={darkMode} rootRef={rootRef}>
        <PageSkeleton />
      </Shell>
    );
  }

  if (!product) {
    return (
      <Shell language={language} darkMode={darkMode} rootRef={rootRef}>
        <main className="dv-main mx-auto flex max-w-7xl justify-center px-4 pb-16 sm:px-6 lg:px-8">
          <NotFound onBack={goBack} t={t} />
        </main>
      </Shell>
    );
  }

  const currency = t('currency');
  const cond = condOf(product.condition);
  const detailLoading = isPlaceholderData;
  const isSaved = saved.has(product.rawId);
  const discounted = product.saving > 0;
  const lowStock = product.stock > 0 && product.stock <= LOW_STOCK;
  const relatedEmpty = relatedNear && idle && !catPending && !allQ.isPending && !sameCategory.length && !moreGroup.products.length;

  const miniBar = showBar ? (
    <div className="ms-auto hidden min-w-0 items-center gap-3 py-2 lg:flex">
      <span className="relative block h-10 w-10 flex-none overflow-hidden rounded-xl border border-solid border-[color:var(--line)] bg-white">
        <DeviceImage raw={product.imageUrl} alt="" label={product.name} compact className="absolute inset-0 h-full w-full bg-white object-contain p-1" />
      </span>
      <p className={`max-w-[18rem] truncate ${T.strong}`}>{product.name}</p>
      <PriceLine product={product} currency={currency} t={t} />
      <AddButton onAdd={handleAddToCart} disabled={unavailable} label={t('addToCart')} addedLabel={t('addedToCart')} className="h-10 flex-none px-5" />
    </div>
  ) : null;

  return (
    <Shell language={language} darkMode={darkMode} rootRef={rootRef}>
      <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-[1200] h-1">
        <div ref={barRef} className="h-full origin-left bg-[#39ff88] rtl:origin-right" style={{ transform: 'scaleX(0)' }} />
      </div>

      <main aria-label={product.name}>
        <section className="dv-main mx-auto max-w-7xl px-4 pb-12 sm:px-6 lg:px-8">
          <div data-hero>
            <Breadcrumb categoryId={product.categoryId} categoryName={product.categoryName} productName={product.name} t={t} />
          </div>

          <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-12 lg:gap-10">
            <div className="dv-stick min-w-0 lg:col-span-5">
              <div data-hero>
                <Gallery key={product.id} product={product} cond={cond} isSaved={isSaved} onSave={saveCurrent} isRTL={isRTL} language={language} darkMode={darkMode} t={t} />
              </div>
            </div>

            <div className="min-w-0 space-y-6 lg:col-span-7">
              <div data-hero>
                <div className="flex flex-wrap items-center gap-2.5">
                  {discounted && <span className="dv-chip dv-a"><FiTag aria-hidden="true" className="h-3 w-3" />{t('dealBadge')}</span>}
                  {product.shopName && product.shopId && (
                    <Link to={shopPath(product.shopId)} className={`dv-link inline-flex max-w-full items-center gap-1.5 ${T.strong}`}>
                      <RiStoreLine className="h-4 w-4 flex-shrink-0 text-[color:var(--acc)]" aria-hidden="true" /><span className="truncate">{product.shopName}</span>
                    </Link>
                  )}
                </div>

                <h1 className={`mt-3 break-words ${T.h1}`}>{product.name}</h1>

                <div className="mt-3"><RatingPill product={product} t={t} /></div>

                {detailLoading
                  ? <div className="mt-3 space-y-2" aria-hidden="true"><Sk className="h-3.5 w-full" /><Sk className="h-3.5 w-4/5" /></div>
                  : product.description && <p className={`dv-mut mt-3 line-clamp-3 break-words ${T.body}`}>{product.description}</p>}
              </div>

              <div data-hero>
                <BuyBox
                  product={product} currency={currency} cond={cond} stockStatus={stockStatus} unavailable={unavailable} lowStock={lowStock}
                  qty={qty} maxQty={maxQty} onQty={setQty} onAdd={handleAddToCart} isSaved={isSaved} onSave={saveCurrent} ctaRef={setBuyEl} t={t}
                />
                {product.deleted && (
                  <p className="dv-chip dv-r mt-4 !px-4 !py-2"><FiAlertCircle aria-hidden="true" className="h-4 w-4 flex-shrink-0" />{t('unavailable')}</p>
                )}
              </div>

              {product.categoryId != null && product.categoryName && (
                <div data-hero>
                  <Link to={categoryPath(product.categoryId)} className="dv-btn !flex !w-full !justify-between">
                    <span className="flex min-w-0 items-center gap-2"><FiTag aria-hidden="true" className="h-4 w-4 flex-shrink-0 text-[color:var(--acc)]" /><span className="truncate">{t('exploreMore', { name: product.categoryName })}</span></span>
                    <FiChevronRight aria-hidden="true" className="h-4 w-4 flex-shrink-0 rtl:rotate-180" />
                  </Link>
                </div>
              )}

              <section data-hero aria-label={t('deliveryDetails')} className="dv-card p-3 sm:p-4">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <h3 className={`flex min-w-0 items-center gap-3 ${T.title}`}>
                    <IconTile name="truck" className="h-10 w-10" />
                    <span className="min-w-0 truncate">{t('deliveryDetails')}</span>
                  </h3>
                  {!unavailable && <ExpressTag t={t} />}
                </div>
                <ul className="grid gap-2.5">
                  <IconRow art="truck" tone={unavailable ? 'dv-sale font-semibold' : ''}>{unavailable ? t('outOfStock') : t('deliveryNote')}</IconRow>
                  <IconRow art="home">{t('homeDeliveryText')}</IconRow>
                  <IconRow art="card">{t('paymentOptions')}: {t('cashOnDelivery')}</IconRow>
                </ul>
              </section>
            </div>
          </div>
        </section>

        <TabBar active={activeTab} onSelect={setActiveTab} trailing={miniBar} isRTL={isRTL} t={t} />

        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
          <div ref={panelRef} key={activeTab} id={`panel-${activeTab}`} role="tabpanel" aria-labelledby={`tab-${activeTab}`} tabIndex={0} className="outline-none">
            {activeTab === 'overview'
              ? <DescriptionPanel product={product} specs={specs} loading={detailLoading} t={t} />
              : <InfoPanel rows={infoRows} loading={detailLoading} t={t} />}
          </div>
        </div>

        <div className="dv-cv mx-auto max-w-7xl px-4 pb-28 sm:px-6 lg:px-8 lg:pb-16">
          <section ref={relatedRef} aria-label={t('similarProducts')} style={relatedNear ? undefined : { minHeight: 480 }}>
            {relatedNear && (
              <div ref={relatedBodyRef} className="space-y-12">
                {catPending ? <SliderSkeleton /> : (
                  <ProductSlider title={t('similarProducts')} products={sameCategory} isRTL={isRTL} saved={saved} onSave={toggleSaved} onAddToCart={handleRelatedAdd} onQuickView={openQuick} t={t} />
                )}
                {allQ.isPending ? <SliderSkeleton /> : (
                  <ProductSlider title={moreGroup.title} products={moreGroup.products} isRTL={isRTL} saved={saved} onSave={toggleSaved} onAddToCart={handleRelatedAdd} onQuickView={openQuick} t={t} />
                )}
                {relatedEmpty && <EmptyState variant="related" title={t('noRelated')} text={t('noRelatedText')} />}
              </div>
            )}
          </section>
        </div>
      </main>

      {showBar && <StickyBuyBar product={product} currency={currency} qty={qty} disabled={unavailable} onAdd={handleAddToCart} t={t} />}

      {quickProduct && (
        <Suspense fallback={null}>
          <ProductModal
            product={quickProduct}
            isOpen
            onClose={closeQuick}
            onAddToCart={handleRelatedAdd}
            isSaved={saved.has(quickProduct.rawId)}
            onSave={saveQuick}
            darkMode={darkMode}
            language={language}
          />
        </Suspense>
      )}
    </Shell>
  );
});

function DeviceDetailRoute(props) {
  const { id } = useParams();
  return <DeviceDetailContent key={id} id={id} {...props} />;
}
export { queryClient };
export default function DeviceDetail(props) {
  return (
    <QueryClientProvider client={queryClient}>
      <DeviceDetailRoute {...props} />
    </QueryClientProvider>
  );
}