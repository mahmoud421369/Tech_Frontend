import React, { useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef, memo } from 'react';
import { createPortal } from 'react-dom';
import { useParams, useNavigate, useNavigationType, Link } from 'react-router-dom';
import {
  FiChevronLeft, FiChevronRight, FiChevronDown, FiShoppingCart, FiCheck, FiTag, FiTruck, FiHome,
  FiMinus, FiPlus, FiAlertCircle, FiDollarSign, FiAward, FiShield, FiHeart, FiStar, FiCpu,
  FiMaximize2, FiX, FiImage,
} from 'react-icons/fi';
import { RiStoreLine } from 'react-icons/ri';
import { useQuery, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import api from '../common/api/api';
import { resolveImageSrc, useResolvedImage } from '../common/utils/productutils';
import { useAppLanguage, languageDirection } from '../common/utils/useAppLanguage';
import { warmImages } from '../common/utils/imageCache';
import enTranslations from '../locales/en/translation.json';
import arTranslations from '../locales/ar/translation.json';
import frTranslations from '../locales/fr/translation.json';
import { UI3D_CSS, Defs3D } from '../components/user/Ui3D';
import { EXTRAS_CSS, Toaster, toast } from '../components/user/UiExtras';
import {
  LISTING_CSS, readStorage, clamp, clean, loadSwal, useHScroll,
} from '../components/user/ListingKit';
import { IsoIllustration } from '../components/user/IsoIllustrations';

const queryClient = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false, retry: false, gcTime: 10 * 60 * 1000 } } });

const RELATED_LIMIT = 10;
const INFO_PAIRS_LIMIT = 4;
const SPEC_COLLAPSED = 12;
const CARD_IMG_W = 480;
const CARD_IMG_H = 480;
const MAIN_IMG_W = 900;
const MAIN_IMG_H = 900;
const SAVED_KEY = 'nb_saved_devices';
const SPEC_MAX = 50;
const LOW_STOCK = 5;
const SWIPE_MIN = 40;
const ZOOM = 1.8;
const ZOOM_EASE = 0.055;
const GALLERY_MAX = 9;
const DOTS_MAX = 6;
const MAX_PRECONNECT = 3;
const TAB_IDS = ['overview', 'specs'];
const TAB_KEYS = { overview: 'tabDescription', specs: 'techSpecs' };
const EMPTY_LIST = [];
const SLIDER_SK = [0, 1, 2, 3, 4];
const INFO_SK = [0, 1, 2, 3, 4];
const THUMB_SK = [0, 1, 2, 3];
const ALL_KEY = ['productsAll'];
const PRODUCT_STALE = 5 * 60 * 1000;
const FOCUS = 'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[color:var(--g-ring)]';
const SLIDE_W = 'w-44 sm:w-[calc((100%_-_2rem)/3)] md:w-[calc((100%_-_3rem)/4)] lg:w-[calc((100%_-_4rem)/5)]';
const TRUST_ITEMS = [
  [FiShield, 'securePayments'],
  [FiDollarSign, 'cashOnDelivery'],
  [FiAward, 'authentic'],
];

const categoryPath = (id) => `/products/category/${encodeURIComponent(id)}`;
const catKey = (id) => ['detailCategory', String(id)];
const rise = (ms) => ({ '--d': `${ms}ms` });

const POPPINS = "'Poppins', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif";
const CAIRO = "'Cairo', 'Poppins', ui-sans-serif, system-ui, 'Segoe UI', Tahoma, sans-serif";
const POPPINS_STYLE = { fontFamily: POPPINS };
const CAIRO_STYLE = { fontFamily: CAIRO };
const FONT_HREF = {
  en: 'https://fonts.googleapis.com/css2?family=Poppins:ital,wght@0,400;0,500;0,600;0,700;1,700&display=swap',
  ar: 'https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700&display=swap',
};

const ensureFont = (key) => {
  if (typeof document === 'undefined') return;
  const id = `gx-font-${key}`;
  if (document.getElementById(id)) return;
  if (!document.getElementById('gx-font-pre')) {
    [['https://fonts.googleapis.com', false], ['https://fonts.gstatic.com', true]].forEach(([href, cors]) => {
      const l = document.createElement('link');
      l.rel = 'preconnect';
      l.href = href;
      if (cors) l.crossOrigin = '';
      document.head.appendChild(l);
    });
    const mark = document.createElement('meta');
    mark.id = 'gx-font-pre';
    document.head.appendChild(mark);
  }
  const link = document.createElement('link');
  link.id = id;
  link.rel = 'stylesheet';
  link.href = FONT_HREF[key];
  document.head.appendChild(link);
};
ensureFont('en');

const GX_CSS = `
.gx{--dx:1;--g-bg:#ffffff;--g-card:#ffffff;--g-ink:#052e1e;--g-muted:rgba(5,46,30,.68);--g-line:#e5e7eb;--g-soft:#f3f4f6;--g-img:#f3f4f6;--g-accent:#059669;--g-btn:#39ff88;--g-btn2:#7dffb0;--g-on:#022c22;--g-sale:#dc2626;--g-pos:#15803d;--g-media:#ffffff;--g-bd:#000000;--g-sd:#000000;--g-ring:#059669;--g-glow:rgba(57,255,136,.18);--g-shadow:calc(var(--dx)*4px) 4px 0 0 var(--g-sd);--g-shadow-up:calc(var(--dx)*6px) 6px 0 0 var(--g-sd);--g-shadow-sm:calc(var(--dx)*2px) 2px 0 0 var(--g-sd);--g-r:20px;--g-ease:cubic-bezier(.22,.8,.2,1);background-color:var(--g-bg);color:var(--g-ink);color-scheme:light;line-height:1.55;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
.gx[dir=rtl]{--dx:-1}
.gx-dark{--g-bg:#121212;--g-card:#1c1c1e;--g-ink:#ffffff;--g-muted:rgba(255,255,255,.66);--g-line:rgba(255,255,255,.12);--g-soft:#2a2a2e;--g-img:#232327;--g-accent:#39ff88;--g-btn:#39ff88;--g-btn2:#7dffb0;--g-on:#022c22;--g-sale:#fb7185;--g-pos:#4ade80;--g-media:#161618;--g-bd:rgba(255,255,255,.16);--g-sd:#0b4a35;--g-ring:#39ff88;--g-glow:rgba(57,255,136,.14);color-scheme:dark}
.gx button,.gx input,.gx select,.gx textarea{font-family:inherit}
.gx[lang=ar] *{letter-spacing:0!important}
.gx-card{background:var(--g-card);border:3px solid var(--g-bd);border-radius:var(--g-r);box-shadow:var(--g-shadow)}
.gx-dotted{border:3px dotted var(--g-bd)}
.gx-pcard{background:var(--g-card);border:2px solid var(--g-bd);border-radius:18px;overflow:hidden;box-shadow:var(--g-shadow);contain:layout style;transition:transform .35s var(--g-ease),box-shadow .35s var(--g-ease)}
@media (hover:hover){.gx-pcard:hover{transform:translate3d(0,-3px,0);box-shadow:var(--g-shadow-up)}}
.gx-pcard img{transition:opacity .3s ease}
.gx-panel{background:var(--g-bg)}
.gx .gx-panel{border-top-width:3px;border-color:var(--g-bd)}
.gx-glass{background:color-mix(in srgb,var(--g-card) 97%,transparent)}
.gx .gx-glass{border-top-width:3px;border-color:var(--g-bd)}
.gx-media{background:var(--g-media)}
.gx-frame{background:var(--g-img);border:2px solid var(--g-line)}
.gx-muted{color:var(--g-muted)}
.gx-pos{color:var(--g-pos)}
.gx-sale{color:var(--g-sale)}
.gx-ic{color:var(--g-accent)}
.gx-line{border-color:var(--g-line)}
.gx-crumb{border-radius:6px;transition:color .2s ease}
.gx-crumb:hover{color:var(--g-accent)}
.gx-crumb:focus-visible,.gx-btn:focus-visible,.gx-fab:focus-visible,.gx-thumb:focus-visible,.gx-tab:focus-visible,.gx-step:focus-visible,.gx-field:focus-within,.gx-gal:focus-visible{outline:3px solid var(--g-ring);outline-offset:2px}
.gx-chip{display:inline-flex;align-items:center;gap:4px;background:var(--g-soft);color:var(--g-ink);border:2px solid var(--g-bd);border-radius:10px;padding:3px 11px;font-size:12px;font-weight:600;line-height:1.4}
.gx-chip-a{background:var(--g-btn);color:var(--g-on)}
.gx-chip-r{background:#e11d48;color:#ffffff}
.gx-chip-w{background:#f97316;color:#ffffff}
.gx-chip-s{background:#0284c7;color:#ffffff}
.gx-chip-g{background:#15803d;color:#ffffff}
.gx-old{color:var(--g-muted);text-decoration:line-through}
.gx-rate{background:var(--g-soft);border-radius:999px}
.gx-rate-pill{display:inline-flex;align-items:center;gap:4px;background:var(--g-btn);color:var(--g-on);border:2px solid var(--g-bd);border-radius:999px;padding:2px 10px;font-size:12px;font-weight:700}
.gx-buy{position:relative;overflow:hidden;background:var(--g-card)}
.gx-pricebox{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:10px 18px;padding-bottom:18px;margin-bottom:18px;border-bottom:2px solid var(--g-line)}
.gx-tile{display:flex;align-items:center;gap:12px;background:var(--g-soft);border:2px solid var(--g-line);border-radius:14px;padding:10px 12px;transition:transform .25s var(--g-ease),background-color .25s ease}
.gx-tile:hover{transform:translate3d(0,-1px,0)}
.gx-tile-ic{display:flex;align-items:center;justify-content:center;flex:none;width:36px;height:36px;border-radius:10px;background:var(--g-card);border:2px solid var(--g-bd);color:var(--g-accent)}
.gx-fab{display:flex;align-items:center;justify-content:center;flex:none;background:rgba(255,255,255,.96);color:#111111;border:2px solid var(--g-bd);box-shadow:var(--g-shadow-sm);cursor:pointer;transition:transform .2s var(--g-ease),background-color .2s ease}
.gx-fab:hover:not(:disabled){transform:scale(1.08)}
.gx-fab:active:not(:disabled){transform:scale(.94)}
.gx-fab:disabled{opacity:.45;cursor:not-allowed}
.gx-fab-on{background:var(--g-btn);color:var(--g-on);border-color:var(--g-bd)}
.gx-btn{position:relative;overflow:hidden;isolation:isolate;display:inline-flex;align-items:center;justify-content:center;gap:8px;background:var(--g-card);color:var(--g-ink);border:2px solid var(--g-bd);border-radius:12px;box-shadow:calc(var(--dx)*3px) 3px 0 0 var(--g-sd);font-weight:700;cursor:pointer;transition:background-color .2s ease,transform .2s var(--g-ease),box-shadow .2s var(--g-ease),color .2s ease}
.gx-btn:hover:not(:disabled){background:var(--g-btn);color:var(--g-on);box-shadow:var(--g-shadow);transform:translate3d(0,-1px,0)}
.gx-btn:active:not(:disabled){transform:translate3d(0,2px,0);box-shadow:none}
.gx-btn:disabled{opacity:.45;cursor:not-allowed}
.gx-btn-ghost:hover:not(:disabled){background:var(--g-soft);color:var(--g-ink)}
.gx-btn-a,.gx-btn-on{background:var(--g-btn);color:var(--g-on);border-width:3px;box-shadow:var(--g-shadow)}
.gx-btn-a:hover:not(:disabled),.gx-btn-on:hover:not(:disabled){background:var(--g-btn2);color:var(--g-on)}
.gx-field{display:inline-flex;align-items:center;gap:2px;padding:4px;background:var(--g-soft);color:var(--g-ink);border:2px solid var(--g-bd);border-radius:14px}
.gx-step{display:flex;align-items:center;justify-content:center;width:44px;height:44px;border-radius:10px;background:var(--g-card);color:var(--g-ink);border:2px solid var(--g-line);cursor:pointer;transition:background-color .2s ease,color .2s ease,transform .2s var(--g-ease),border-color .2s ease}
.gx-step:hover:not(:disabled){background:var(--g-btn);color:var(--g-on);border-color:var(--g-bd)}
.gx-step:active:not(:disabled){transform:scale(.92)}
.gx-step:disabled{opacity:.4;cursor:not-allowed}
.gx-box{display:flex;align-items:center;justify-content:center;flex:none;width:20px;height:20px;border:2px solid var(--g-bd);border-radius:6px;background:var(--g-card);color:var(--g-on)}
.gx-box-on{background:var(--g-btn)}
.gx-thumb{border:2px solid var(--g-line);border-radius:16px;background:var(--g-img);padding:3px;overflow:hidden;cursor:pointer;transition:border-color .2s ease,transform .25s var(--g-ease),box-shadow .25s ease}
.gx-thumb:hover{border-color:var(--g-bd);transform:translate3d(0,-2px,0)}
.gx-thumb:active{transform:scale(.96)}
.gx-thumb-on,.gx-thumb-on:hover{border-color:var(--g-bd);box-shadow:0 0 0 3px var(--g-btn)}
.gx-spec{position:relative;transition:background-color .2s ease}
.gx-spec:nth-child(odd){background:var(--g-soft)}
.gx-spec:hover{background:var(--g-glow)}
.gx-spec::before{content:'';position:absolute;inset-block:10px;inset-inline-start:0;width:3px;border-radius:3px;background:var(--g-btn);opacity:0;transform:scaleY(.3);transition:opacity .25s ease,transform .25s ease}
.gx-spec:hover::before{opacity:1;transform:scaleY(1)}
.gx-cols>*+*{border-top:2px solid var(--g-line)}
@media (min-width:1024px){.gx-cols>*+*{border-top:0;border-inline-start:2px solid var(--g-line)}}
.gx-tab{position:relative;white-space:nowrap;margin:10px 0;padding:7px 18px;font-size:14px;font-weight:700;color:var(--g-ink);border:2px solid transparent;border-radius:10px;cursor:pointer;transition:color .2s ease,background-color .2s ease,box-shadow .2s ease,border-color .2s ease}
.gx-tab:hover{border-color:var(--g-bd);background:var(--g-card)}
.gx-tab-on,.gx-tab-on:hover{color:var(--g-on);background:var(--g-btn);border-color:var(--g-bd);box-shadow:var(--g-shadow-sm)}
.gx-tabbar{position:sticky;top:var(--gx-nav,64px);z-index:30;background:var(--g-bg);transition:top .2s cubic-bezier(.2,.8,.2,1)}
.gx .gx-tabbar{border-bottom-width:3px;border-color:var(--g-bd)}
body:has(.nv-root[data-hide=true]) .gx-tabbar{top:0}
@media (min-width:1024px){
.gx-stick{position:sticky;top:calc(var(--gx-nav,64px) + 12px);align-self:start;transition:top .2s cubic-bezier(.2,.8,.2,1)}
body:has(.nv-root[data-hide=true]) .gx-stick{top:12px}
}
.gx-gal{border-radius:28px;background:var(--g-bg)}
.gx-zoom{overflow:hidden;isolation:isolate;touch-action:pan-y}
.gx-zoomlayer{position:absolute;inset:0;transform-origin:0 0;will-change:transform;backface-visibility:hidden}
.gx-slide{position:absolute;inset:0;opacity:0;visibility:hidden;transition:opacity .4s ease,visibility 0s linear .4s}
.gx-slide-on{opacity:1;visibility:visible;transition:opacity .4s ease}
@media (hover:hover) and (pointer:fine){.gx-zoom{cursor:zoom-in}}
.gx-count{display:inline-flex;align-items:center;background:rgba(0,0,0,.6);color:#ffffff;border-radius:999px;padding:4px 11px;font-size:12px;font-weight:600;line-height:1.4}
.gx-center>li:first-child{margin-inline-start:auto}
.gx-center>li:last-child{margin-inline-end:auto}
.gx-lb{animation:gxFade .2s ease both}
.gx-lb-img{animation:gxLbImg .28s cubic-bezier(.2,.8,.2,1) both}
@keyframes gxLbImg{from{opacity:0;transform:scale(.97)}to{opacity:1;transform:none}}
.gx-lb-thumb{display:block;border:2px solid transparent;border-radius:14px;overflow:hidden;opacity:.6;background:rgba(255,255,255,.08);cursor:pointer;transition:opacity .2s ease,border-color .2s ease,transform .2s ease}
.gx-lb-thumb:hover{opacity:1}
.gx-lb-thumb-on,.gx-lb-thumb-on:hover{opacity:1;border-color:#39ff88}
.gx-lb-thumb:focus-visible{outline:3px solid rgba(57,255,136,.8);outline-offset:2px}
.gx-sk{background:linear-gradient(90deg,var(--g-soft) 25%,color-mix(in srgb,var(--g-soft) 45%,var(--g-card)) 50%,var(--g-soft) 75%);background-size:220% 100%;border-radius:12px;animation:gxShimmer 1.5s linear infinite}
@keyframes gxShimmer{from{background-position:120% 0}to{background-position:-120% 0}}
.gx-fade{animation:gxFade .3s ease both}
@keyframes gxFade{from{opacity:0}to{opacity:1}}
.gx-in{animation:gxIn .32s cubic-bezier(.2,.8,.2,1) both}
@keyframes gxIn{from{opacity:0;transform:translate3d(0,10px,0)}to{opacity:1;transform:none}}
.gx-rise{animation:gxRise .6s cubic-bezier(.16,.84,.24,1) both;animation-delay:var(--d,0ms)}
@keyframes gxRise{from{opacity:0;transform:translate3d(0,18px,0)}to{opacity:1;transform:none}}
.gx-up{animation:gxUp .26s cubic-bezier(.2,.8,.2,1) both}
@keyframes gxUp{from{transform:translate3d(0,100%,0)}to{transform:translate3d(0,0,0)}}
.gx-pop{animation:gxPop .3s cubic-bezier(.2,.9,.3,1.4) both}
@keyframes gxPop{0%{transform:scale(.6)}60%{transform:scale(1.2)}100%{transform:scale(1)}}
.gx-hide-sb{scrollbar-width:none;-ms-overflow-style:none}
.gx-hide-sb::-webkit-scrollbar{display:none}
.gx-dots{background-image:radial-gradient(var(--g-line) 1.2px,transparent 1.5px);background-size:14px 14px;opacity:.8}
.gp-ground{fill:var(--g-bd);opacity:.14}
.gp-shadow{fill:var(--g-bd)}
.gp-card{fill:var(--g-card);stroke:var(--g-bd);stroke-width:3}
.gp-bar{fill:var(--g-line)}
.gp-acc{fill:var(--g-btn);stroke:var(--g-bd);stroke-width:3}
.gp-hill{fill:color-mix(in srgb,var(--g-btn) 45%,var(--g-card));stroke:var(--g-bd);stroke-width:3;stroke-linejoin:round}
.gp-slash{fill:none;stroke:var(--g-bd);stroke-width:3.5;stroke-linecap:round}
.gp-spark{fill:var(--g-accent)}
.gp-spark2{fill:#fbbf24}
.ga-soft{fill:var(--g-soft)}
.ga-card{fill:var(--g-card);stroke:var(--g-line);stroke-width:2;stroke-linejoin:round}
.ga-line{fill:none;stroke:var(--g-line);stroke-width:4;stroke-linecap:round}
.ga-edge{fill:none;stroke:var(--g-line);stroke-width:2;stroke-linejoin:round;stroke-linecap:round}
.ga-acc{fill:var(--g-btn)}
.ga-accline{fill:none;stroke:var(--g-accent);stroke-width:4;stroke-linecap:round;stroke-linejoin:round}
.ga-ring{fill:var(--g-card);stroke:var(--g-accent);stroke-width:4}
.ga-float{animation:gaFloat 3.4s ease-in-out infinite}
.ga-spark{transform-box:fill-box;transform-origin:center;animation:gaSpark 2.4s ease-in-out infinite}
@keyframes gaFloat{0%,100%{transform:translate3d(0,0,0)}50%{transform:translate3d(0,-5px,0)}}
@keyframes gaSpark{0%,100%{transform:scale(.8);opacity:.6}50%{transform:scale(1.15);opacity:1}}
@media (prefers-reduced-motion:reduce){.gx-pcard,.gx-pcard img,.gx-btn,.gx-fab,.gx-thumb,.gx-crumb,.gx-tab,.gx-tabbar,.gx-stick,.gx-slide,.gx-step,.gx-tile,.gx-spec,.gx-spec::before,.gx-lb-thumb{transition:none}.gx-pcard:hover,.gx-btn:hover:not(:disabled),.gx-thumb:hover,.gx-tile:hover{transform:none}.gx-fade,.gx-in,.gx-rise,.gx-up,.gx-sk,.gx-pop,.ga-float,.ga-spark,.gx-lb,.gx-lb-img{animation:none}}
`;

const injectStyles = () => {
  if (typeof document === 'undefined' || document.getElementById('device-detail-styles')) return;
  const tag = document.createElement('style');
  tag.id = 'device-detail-styles';
  tag.textContent = `${UI3D_CSS}${EXTRAS_CSS}${LISTING_CSS}${GX_CSS}`;
  document.head.appendChild(tag);
};
injectStyles();

const useScrollTopOnEnter = () => {
  const navType = useNavigationType();
  useLayoutEffect(() => {
    if (navType === 'POP') return;
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, []);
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
    if (typeof window.requestIdleCallback === 'function') {
      const h = window.requestIdleCallback(() => setOn(true), { timeout: 1200 });
      return () => window.cancelIdleCallback(h);
    }
    const h = setTimeout(() => setOn(true), 300);
    return () => clearTimeout(h);
  }, [active, on]);
  return on;
};

const useNavOffset = () => {
  useEffect(() => {
    const root = document.documentElement;
    let head = null;
    let ro = null;
    let last = -1;
    const measure = () => {
      const next = document.querySelector('header.nv-head');
      if (next !== head) {
        ro?.disconnect();
        head = next;
        if (head && typeof ResizeObserver !== 'undefined') {
          ro = new ResizeObserver(measure);
          ro.observe(head);
        }
      }
      if (head) {
        const h = Math.round(head.getBoundingClientRect().height);
        if (h !== last) {
          last = h;
          root.style.setProperty('--gx-nav', `${h}px`);
        }
      }
    };
    measure();
    window.addEventListener('resize', measure, { passive: true });
    return () => {
      window.removeEventListener('resize', measure);
      ro?.disconnect();
      root.style.removeProperty('--gx-nav');
    };
  }, []);
};

const ABSOLUTE_SRC = /^https?:\/\//i;
const UNSAFE_SCHEME = /^\s*(javascript|data|blob|vbscript|file):/i;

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
    if (e.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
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
    const v = JSON.parse(localStorage.getItem(SAVED_KEY) || '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};

const useSavedProducts = () => {
  const [ids, setIds] = useState(readSaved);
  const toggle = useCallback((id) => {
    setIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try { localStorage.setItem(SAVED_KEY, JSON.stringify(next)); } catch { }
      return next;
    });
  }, []);
  const set = useMemo(() => new Set(ids), [ids]);
  return [set, toggle];
};

const DEFAULT_TEXT = {
  en: {
    save: 'Save', saved: 'Saved',
    viewLarger: 'View full screen', closeViewer: 'Close',
    youSave: 'You save {{value}}', originalPrice: 'Original price', discountedPrice: 'Price after discount', discountValue: 'Discount', specifications: 'Specifications',
    breadcrumbHome: 'Home', ratingsCount: '{{count}} ratings', sellingOutFast: 'Selling out fast',
    deliveryDetails: 'Delivery details', express: 'express', fastDelivery: 'Fast delivery', deliveryNote: 'Express shipping on in-stock items',
    paymentOptions: 'Payment options', boughtTogether: 'Frequently bought together', thisItem: 'This item', totalPrice: 'Total price', addSelected: 'Add {{count}} items to cart',
    soldBy: 'Sold by', viewShop: 'View shop', exploreMore: 'Explore more in {{name}}', dealBadge: 'Top deal',
    returnsEasy: 'Easy and hassle-free returns', securePayments: 'Secure payments',
    tabOverview: 'Product overview', tabDescription: 'Description', techSpecs: 'Technical specifications', highlights: 'Key features',
    productInfo: 'Product information',
    homeDeliveryText: 'This product can be delivered to your home with the cash on delivery option.',
    infoCondition: 'Condition', infoCategory: 'Category', infoAvailability: 'Availability', infoListed: 'Listed on', infoShop: 'Seller',
    specCount: '{{count}} specifications', showAllSpecs: 'Show all {{count}} specifications', showLessSpecs: 'Show fewer',
    noSpecs: 'No specifications yet', noSpecsText: 'The seller has not added technical details for this product.',
    noDescription: 'No description has been added yet',
    noRelated: 'Nothing similar yet', noRelatedText: 'Check back soon, new products are added every day.',
    imageDot: 'Show image {{n}}',
  },
  ar: {
    save: 'حفظ', saved: 'تم الحفظ',
    viewLarger: 'عرض بملء الشاشة', closeViewer: 'إغلاق',
    youSave: 'وفّر {{value}}', originalPrice: 'السعر الأصلي', discountedPrice: 'السعر بعد الخصم', discountValue: 'الخصم', specifications: 'المواصفات',
    breadcrumbHome: 'الرئيسية', ratingsCount: '{{count}} تقييم', sellingOutFast: 'ينفد بسرعة',
    deliveryDetails: 'تفاصيل التوصيل', express: 'إكسبريس', fastDelivery: 'توصيل سريع', deliveryNote: 'شحن إكسبريس للمنتجات المتوفرة',
    paymentOptions: 'خيارات الدفع', boughtTogether: 'يُشترى معًا بشكل متكرر', thisItem: 'هذا المنتج', totalPrice: 'السعر الإجمالي', addSelected: 'أضف {{count}} منتجات إلى السلة',
    soldBy: 'يباع بواسطة', viewShop: 'عرض المتجر', exploreMore: 'استكشف المزيد في {{name}}', dealBadge: 'عرض مميز',
    returnsEasy: 'إرجاع سهل وبدون متاعب', securePayments: 'مدفوعات آمنة',
    tabOverview: 'نظرة عامة', tabDescription: 'الوصف', techSpecs: 'المواصفات الفنية', highlights: 'أبرز المميزات',
    productInfo: 'معلومات المنتج',
    homeDeliveryText: 'يمكن توصيل هذا المنتج إلى منزلك مع خدمة الدفع عند الاستلام.',
    infoCondition: 'الحالة', infoCategory: 'القسم', infoAvailability: 'التوفر', infoListed: 'تاريخ الإضافة', infoShop: 'البائع',
    specCount: '{{count}} مواصفة', showAllSpecs: 'عرض كل المواصفات ({{count}})', showLessSpecs: 'عرض أقل',
    noSpecs: 'لا توجد مواصفات بعد', noSpecsText: 'لم يضف البائع تفاصيل فنية لهذا المنتج.',
    noDescription: 'لم تتم إضافة وصف بعد',
    noRelated: 'لا توجد منتجات مشابهة بعد', noRelatedText: 'عد قريبًا، فنحن نضيف منتجات جديدة كل يوم.',
    imageDot: 'عرض الصورة {{n}}',
  },
  fr: {
    save: 'Enregistrer', saved: 'Enregistré',
    viewLarger: 'Plein écran', closeViewer: 'Fermer',
    youSave: 'Vous économisez {{value}}', originalPrice: "Prix d'origine", discountedPrice: 'Prix après remise', discountValue: 'Remise', specifications: 'Caractéristiques',
    breadcrumbHome: 'Accueil', ratingsCount: '{{count}} avis', sellingOutFast: 'Bientôt épuisé',
    deliveryDetails: 'Détails de livraison', express: 'express', fastDelivery: 'Livraison rapide', deliveryNote: 'Expédition express pour les produits en stock',
    paymentOptions: 'Modes de paiement', boughtTogether: 'Souvent achetés ensemble', thisItem: 'Cet article', totalPrice: 'Prix total', addSelected: 'Ajouter {{count}} articles au panier',
    soldBy: 'Vendu par', viewShop: 'Voir la boutique', exploreMore: 'Découvrir plus dans {{name}}', dealBadge: 'Bonne affaire',
    returnsEasy: 'Retours simples et sans souci', securePayments: 'Paiements sécurisés',
    tabOverview: 'Présentation', tabDescription: 'Description', techSpecs: 'Caractéristiques techniques', highlights: 'Points forts',
    productInfo: 'Informations produit',
    homeDeliveryText: 'Ce produit peut être livré chez vous avec paiement à la livraison.',
    infoCondition: 'État', infoCategory: 'Catégorie', infoAvailability: 'Disponibilité', infoListed: 'Ajouté le', infoShop: 'Vendeur',
    specCount: '{{count}} caractéristiques', showAllSpecs: 'Afficher les {{count}} caractéristiques', showLessSpecs: 'Afficher moins',
    noSpecs: 'Aucune caractéristique pour le moment', noSpecsText: "Le vendeur n'a pas encore ajouté de détails techniques.",
    noDescription: "Aucune description n'a encore été ajoutée",
    noRelated: 'Rien de similaire pour le moment', noRelatedText: 'Revenez bientôt, de nouveaux produits arrivent chaque jour.',
    imageDot: "Afficher l'image {{n}}",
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
      if (values) for (const k of Object.keys(values)) text = text.split(`{{${k}}}`).join(String(values[k]));
      return text;
    };
  }
  return translators[lang];
};

const pick = (obj, key) => (typeof key === 'string' && Object.prototype.hasOwnProperty.call(obj, key) ? obj[key] : undefined);

const CONDITION = {
  NEW: { chip: 'gx-chip-a', badge: 'bg-emerald-700', key: 'conditionNew' },
  USED: { chip: 'gx-chip-w', badge: 'bg-amber-700', key: 'conditionUsed' },
  REFURBISHED: { chip: 'gx-chip-s', badge: 'bg-sky-700', key: 'conditionRefurbished' },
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
const round2 = (n) => Math.round(n * 100) / 100;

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
  if (!s || s.length > 2048) return '';
  if (/^https?%3A/i.test(s)) {
    try { s = decodeURIComponent(s); } catch { }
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
  for (const item of list) {
    const v = cleanImage(item);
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
  for (const k of Object.keys(p)) {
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
  for (const item of source) {
    if (out.length >= GALLERY_MAX) break;
    const v = cleanImage(item);
    if (v && !seen.has(v)) {
      seen.add(v);
      out.push(v);
    }
  }
  return out;
};

const normalizeProduct = (p, detailed = false) => {
  const base = Math.max(0, Number(p.price) || 0);
  const legacyPct = clamp(Number(p.discount) || 0, 0, 100);
  const legacyOld = Math.max(0, Number(p.oldPrice ?? p.originalPrice) || 0);
  const apiFinal = Number(p.finalPrice);
  const discountValue = Number(p.discountValue) || 0;
  const apiType = p.discountType || null;
  let price = base;
  let finalPrice = base;
  if (apiFinal > 0 && apiFinal < base) finalPrice = apiFinal;
  else if (discountValue > 0 && apiType) finalPrice = computeFinal(base, apiType, discountValue);
  else if (legacyPct) finalPrice = round2(base * (1 - legacyPct / 100));
  else if (legacyOld > base) price = legacyOld;
  const saving = round2(Math.max(0, price - finalPrice));
  const discount = price > 0 ? (saving / price) * 100 : 0;
  const images = detailed ? galleryOf(p) : [pickCover(p)].filter(Boolean);
  return {
    id: String(p.id),
    rawId: p.id,
    name: clean(String(p.name ?? ''), 160),
    description: clean(String(p.description ?? ''), detailed ? 3000 : 200),
    specifications: detailed ? toSpecList(p.specifications) : EMPTY_LIST,
    categoryId: p.categoryId ?? p.category?.id ?? null,
    categoryName: clean(String(p.categoryName ?? ''), 80),
    condition: typeof p.condition === 'string' ? p.condition : '',
    stock: Math.max(0, Math.floor(Number(p.stock) || 0)),
    deleted: !!p.deleted,
    shopId: p.shopId != null ? String(p.shopId) : '',
    shopName: clean(String(p.shopName ?? p.brandName ?? ''), 80),
    createdAt: p.createdAt || null,
    rating: clamp(Number(p.rating ?? p.averageRating) || 0, 0, 5),
    reviews: Math.max(0, Number(p.reviewCount ?? p.reviewsCount ?? p.ratingCount) || 0),
    price,
    finalPrice,
    saving,
    discount,
    pct: saving > 0 ? Math.max(1, Math.round(discount)) : 0,
    images,
    imageUrl: images[0] || '',
  };
};

const toNormalized = (list) => list.map((p) => normalizeProduct(p));

const fetchProduct = async (id, signal) => normalizeProduct((await api.get(`/api/products/${encodeURIComponent(id)}`, { signal })).data, true);

const cleanList = (res) => {
  const list = res.data?.content || res.data || [];
  return Array.isArray(list) ? list.filter((p) => p && p.id != null && !p.deleted) : EMPTY_LIST;
};
const fetchAllProducts = async ({ signal }) => cleanList(await api.get('/api/products', { signal }));
const fetchCategoryProducts = async (cid, signal) => cleanList(await api.get(`/api/products/category/${encodeURIComponent(cid)}`, { signal }));

const prefetchProduct = (id) => {
  queryClient.prefetchQuery({ queryKey: ['product', String(id)], queryFn: ({ signal }) => fetchProduct(String(id), signal), staleTime: PRODUCT_STALE });
};

const ART = {
  specs: (
    <>
      <ellipse className="ga-soft" cx="80" cy="108" rx="44" ry="6" />
      <g className="ga-float">
        <rect className="ga-card" x="44" y="16" width="72" height="88" rx="12" />
        <rect className="ga-acc" x="64" y="9" width="32" height="14" rx="7" />
        <circle className="ga-soft" cx="60" cy="44" r="5" />
        <circle className="ga-soft" cx="60" cy="62" r="5" />
        <circle className="ga-soft" cx="60" cy="80" r="5" />
        <path className="ga-line" d="M74 44h30M74 62h30M74 80h18" />
      </g>
      <path className="ga-spark ga-acc" d="M126 30l2.5 6.5 6.5 2.5-6.5 2.5-2.5 6.5-2.5-6.5-6.5-2.5 6.5-2.5z" />
    </>
  ),
  description: (
    <>
      <ellipse className="ga-soft" cx="80" cy="108" rx="44" ry="6" />
      <g className="ga-float">
        <rect className="ga-card" x="38" y="14" width="70" height="88" rx="12" />
        <path className="ga-line" d="M52 36h42M52 52h42M52 68h24" />
        <circle className="ga-ring" cx="106" cy="80" r="15" />
        <path className="ga-accline" d="M117 91l13 13" />
      </g>
    </>
  ),
  related: (
    <>
      <ellipse className="ga-soft" cx="80" cy="110" rx="46" ry="6" />
      <g className="ga-float">
        <path className="ga-card" d="M38 46l42-18 42 18v38l-42 20-42-20z" />
        <path className="ga-edge" d="M38 46l42 20 42-20M80 66v38" />
        <path className="ga-acc" d="M60 37l42 19-8 4-42-19z" />
      </g>
      <path className="ga-spark ga-acc" d="M128 22l2.5 6.5 6.5 2.5-6.5 2.5-2.5 6.5-2.5-6.5-6.5-2.5 6.5-2.5z" />
      <circle className="ga-spark ga-acc" cx="32" cy="34" r="3.5" />
    </>
  ),
};

const EmptyState = memo(({ kind, title, text, compact = false }) => (
  <div className={`gx-fade flex flex-col items-center justify-center text-center ${compact ? 'py-4' : 'py-10'}`}>
    <svg viewBox="0 0 160 120" role="img" aria-label={title} className={compact ? 'h-24 w-32' : 'h-32 w-44'}>{ART[kind]}</svg>
    <p className="mt-2 text-base font-semibold">{title}</p>
    {text && <p className="gx-muted mt-1 max-w-xs text-sm">{text}</p>}
  </div>
));

const Sk = ({ className = '' }) => <div aria-hidden="true" className={`gx-sk ${className}`} />;

const SliderSkeleton = () => (
  <div aria-hidden="true">
    <div className="mb-4 flex items-center justify-between gap-3">
      <Sk className="h-7 w-48" />
      <div className="flex gap-2"><Sk className="h-10 w-10" /><Sk className="h-10 w-10" /></div>
    </div>
    <div className="flex gap-4 overflow-hidden pb-4 pt-1">
      {SLIDER_SK.map((i) => (
        <div key={i} className={`${SLIDE_W} flex-shrink-0`}>
          <div className="gx-card overflow-hidden !rounded-[18px] p-2.5">
            <Sk className="aspect-square w-full !rounded-2xl" />
            <div className="space-y-2 p-1.5 pt-3"><Sk className="h-4 w-full" /><Sk className="h-4 w-2/3" /><Sk className="h-6 w-1/2" /></div>
          </div>
        </div>
      ))}
    </div>
  </div>
);

const PageSkeleton = () => (
  <div role="status" aria-busy="true" aria-live="polite" className="gx-fade">
    <div className="mx-auto max-w-7xl px-4 pb-10 pt-28 sm:px-6 lg:px-8">
      <Sk className="h-4 w-72 max-w-full" />
      <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-12 lg:gap-10">
        <div className="flex min-w-0 flex-col-reverse gap-3 lg:col-span-5 lg:flex-row">
          <div className="flex gap-2.5 p-1 lg:w-20 lg:flex-col">
            {THUMB_SK.map((i) => <Sk key={i} className="h-16 w-16 flex-none !rounded-2xl lg:h-[4.5rem] lg:w-[4.5rem]" />)}
          </div>
          <Sk className="aspect-square min-w-0 flex-1 !rounded-[28px] sm:aspect-[4/5] lg:max-h-[40rem]" />
        </div>
        <div className="min-w-0 space-y-4 lg:col-span-7">
          <div className="flex gap-2"><Sk className="h-6 w-24 !rounded-full" /><Sk className="h-6 w-28 !rounded-full" /></div>
          <Sk className="h-8 w-full" />
          <Sk className="h-8 w-3/5" />
          <Sk className="h-5 w-40" />
          <div className="gx-card space-y-5 p-6">
            <div className="flex items-end justify-between gap-4"><Sk className="h-10 w-40" /><Sk className="h-7 w-28 !rounded-full" /></div>
            <div className="flex gap-2"><Sk className="h-6 w-20 !rounded-full" /><Sk className="h-6 w-20 !rounded-full" /></div>
            <div className="flex gap-3"><Sk className="h-[52px] w-32" /><Sk className="h-[52px] flex-1" /><Sk className="h-[52px] w-[52px]" /></div>
            <div className="grid gap-2.5 sm:grid-cols-2"><Sk className="h-14 !rounded-2xl" /><Sk className="h-14 !rounded-2xl" /></div>
          </div>
          <div className="gx-card space-y-3 p-5"><Sk className="h-5 w-40" /><Sk className="h-12 w-full !rounded-2xl" /><Sk className="h-12 w-full !rounded-2xl" /></div>
          <div className="space-y-2">{INFO_SK.map((i) => <Sk key={i} className="h-10 w-full" />)}</div>
        </div>
      </div>
    </div>
    <div className="gx-panel gx-line border-y">
      <div className="mx-auto flex max-w-7xl gap-3 px-4 py-4 sm:px-6 lg:px-8"><Sk className="h-9 w-32" /><Sk className="h-9 w-32" /></div>
    </div>
    <div className="mx-auto max-w-7xl space-y-4 px-4 py-10 sm:px-6 lg:px-8">
      <div className="gx-card space-y-3 p-6"><Sk className="h-4 w-full" /><Sk className="h-4 w-full" /><Sk className="h-4 w-3/4" /></div>
    </div>
  </div>
);

const Shell = ({ language, darkMode, className = '', children }) => {
  const isAr = language === 'ar';
  useEffect(() => { if (isAr) ensureFont('ar'); }, [isAr]);
  return (
    <div dir={languageDirection(language)} lang={language} style={isAr ? CAIRO_STYLE : POPPINS_STYLE}
      className={`gx ${darkMode ? 'gx-dark' : ''} min-h-screen [overflow-x:clip] ${className}`}>
      <Defs3D />
      <Toaster darkMode={darkMode} />
      {children}
    </div>
  );
};

const BlockTitle = memo(({ children }) => (
  <h3 className="mb-3 text-base font-semibold">{children}</h3>
));

const IconTile = memo(({ icon: Icon, children, tone = '' }) => (
  <li className="gx-tile text-sm font-medium leading-relaxed">
    <span className="gx-tile-ic"><Icon className="h-4 w-4" aria-hidden="true" /></span>
    <span className={`min-w-0 ${tone}`}>{children}</span>
  </li>
));

const ProductPlaceholder = memo(({ label, compact = false }) => (
  <div role="img" aria-label={label} className="gx-fade absolute inset-0 flex flex-col items-center justify-center gap-1.5 overflow-hidden [contain:layout_paint]">
    <span aria-hidden="true" className="gx-dots absolute inset-0" />
    <svg viewBox="0 0 160 128" aria-hidden="true" focusable="false" className={`ga-float relative w-auto ${compact ? 'h-4/5' : 'h-3/5 max-h-64'}`}>
      <ellipse className="gp-ground" cx="80" cy="116" rx="46" ry="5" />
      <rect className="gp-shadow" x="38" y="30" width="96" height="78" rx="14" />
      <rect className="gp-card" x="30" y="22" width="96" height="78" rx="14" />
      <rect className="gp-bar" x="42" y="32" width="26" height="6" rx="3" />
      <circle className="gp-acc" cx="104" cy="44" r="9" />
      <path className="gp-hill" d="M35 93 L64 62 L82 80 L96 66 L121 93 Z" />
      <circle className="gp-acc" cx="124" cy="94" r="15" />
      <path className="gp-slash" d="M117 101 L131 87" />
      <path className="gp-spark" d="M17 38 L19.5 44.5 L26 47 L19.5 49.5 L17 56 L14.5 49.5 L8 47 L14.5 44.5 Z" />
      <path className="gp-spark2" d="M144 16 L145.8 20.2 L150 22 L145.8 23.8 L144 28 L142.2 23.8 L138 22 L142.2 20.2 Z" />
    </svg>
    {!compact && <span aria-hidden="true" className="gx-muted relative max-w-[90%] truncate text-[10px] font-bold uppercase tracking-wider rtl:tracking-normal">{label}</span>}
  </div>
));

const DeviceImage = memo(({ raw, alt, className, label, compact = false, eager = false, width = CARD_IMG_W, height = CARD_IMG_H }) => {
  const { src, failed, onError } = useResolvedImage(raw);
  const imgRef = useRef(null);
  const [loaded, setLoaded] = useState(false);
  const handleLoad = useCallback(() => setLoaded(true), []);
  useEffect(() => {
    setLoaded(false);
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) setLoaded(true);
  }, [src]);
  if (!src || failed) return <ProductPlaceholder label={label} compact={compact} />;
  return (
    <>
      {!loaded && <span aria-hidden="true" className="gx-sk absolute inset-0 !rounded-none" />}
      <img
        key={src} ref={imgRef} src={src} alt={alt} width={width} height={height} decoding="async" referrerPolicy="no-referrer" draggable={false}
        loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : 'low'}
        onLoad={handleLoad} onError={onError}
        className={`${className} ${loaded ? 'opacity-100' : 'opacity-0'}`}
      />
    </>
  );
});

const ThumbImg = memo(({ raw, className }) => {
  const { src, failed, onError } = useResolvedImage(raw);
  if (!src || failed) {
    return <span aria-hidden="true" className="flex h-full w-full items-center justify-center opacity-60"><FiImage className="h-5 w-5" /></span>;
  }
  return <img src={src} alt="" width={96} height={96} loading="lazy" decoding="async" referrerPolicy="no-referrer" draggable={false} onError={onError} className={className} />;
});

const ExpressTag = memo(({ t }) => (
  <span className="inline-flex w-fit items-center overflow-hidden rounded-full border-2 border-[color:var(--g-bd)] text-[11px] font-bold italic leading-none rtl:not-italic">
    <span className="bg-[#39ff88] py-1.5 pe-2 ps-3 text-emerald-950">{t('express')}</span>
    <span className="bg-black py-1.5 pe-3 ps-2 text-white">{t('fastDelivery')}</span>
  </span>
));

const RatingPill = memo(({ product, t }) => {
  if (!(product.rating > 0)) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm" dir="ltr">
      <span className="gx-rate-pill tabular-nums">
        {product.rating.toFixed(1)}
        <FiStar className="h-3 w-3" fill="currentColor" aria-hidden="true" />
      </span>
      {product.reviews > 0 && <span className="gx-muted font-medium">{t('ratingsCount', { count: COMPACT_FORMAT.format(product.reviews) })}</span>}
    </div>
  );
});

const PriceLine = memo(({ product, currency, t, big = false }) => {
  const discounted = product.saving > 0;
  return (
    <div className="flex min-w-0 flex-wrap items-baseline gap-x-2" dir="ltr">
      <span className="sr-only">{discounted ? `${t('discountedPrice')}: ` : ''}</span>
      <span className={`font-semibold ${big ? 'text-sm' : 'text-xs'}`}>{currency}</span>
      <span className={`font-bold leading-tight tabular-nums tracking-tight ${big ? 'text-3xl sm:text-4xl' : 'text-xl'}`}>{fmt(product.finalPrice)}</span>
      {discounted && (
        <>
          <span className={`gx-old font-medium tabular-nums ${big ? 'text-sm' : 'text-[11px]'}`}>
            <span className="sr-only">{t('originalPrice')}: </span>
            {fmt(product.price)}
          </span>
          <span className={`gx-pos font-bold tabular-nums ${big ? 'text-base' : 'text-xs'}`} title={t('discountValue')}>-{product.pct}%</span>
        </>
      )}
    </div>
  );
});

const AddButton = memo(({ onAdd, disabled, label, addedLabel, className = '', compact = false }) => {
  const [state, setState] = useState('idle');
  const timer = useRef();
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; clearTimeout(timer.current); }; }, []);
  const click = useCallback(async () => {
    if (state === 'adding') return;
    setState('adding');
    const ok = await onAdd();
    if (!alive.current) return;
    setState(ok ? 'added' : 'idle');
    if (ok) {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => alive.current && setState('idle'), 1500);
    }
  }, [onAdd, state]);
  return (
    <button type="button" onClick={click} disabled={disabled || state === 'adding'} aria-busy={state === 'adding'} className={`gx-btn gx-btn-a ${className}`}>
      {state === 'adding'
        ? <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" />
        : state === 'added'
          ? <FiCheck aria-hidden="true" className="gx-pop h-4 w-4" strokeWidth={3} />
          : <FiShoppingCart aria-hidden="true" className="h-4 w-4" />}
      <span aria-live="polite" className={compact ? 'hidden sm:inline' : ''}>{state === 'added' ? addedLabel : label}</span>
    </button>
  );
});

const CardDots = memo(({ count, active, onSelect, t }) => {
  const total = Math.min(count, DOTS_MAX);
  return (
    <div className="absolute bottom-2.5 start-2.5 z-10 flex items-center rounded-full bg-black/40 px-1" role="group" aria-label={t('imageDot', { n: active + 1 })}>
      {Array.from({ length: total }, (_, i) => (
        <button
          key={i} type="button" aria-label={t('imageDot', { n: i + 1 })} aria-current={i === active ? 'true' : undefined}
          onPointerEnter={(e) => { if (e.pointerType === 'mouse') onSelect(i); }}
          onClick={(e) => { e.stopPropagation(); onSelect(i); }}
          onKeyDown={(e) => e.stopPropagation()}
          className={`flex h-6 cursor-pointer items-center px-[3px] ${FOCUS}`}
        >
          <span className={`block h-2 rounded-full border border-black transition-[width,background-color] duration-200 motion-reduce:transition-none ${i === active ? 'w-5 bg-[#39ff88]' : 'w-2 bg-white/90'}`} />
        </button>
      ))}
    </div>
  );
});

const ProductCard = memo(({ product, onAddToCart, onOpen, onSave, isSaved = false, t }) => {
  const [added, setAdded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState(0);
  const [warm, setWarm] = useState(false);
  const timer = useRef();
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; clearTimeout(timer.current); }; }, []);

  const { data: full } = useQuery({
    queryKey: ['product', product.id],
    queryFn: ({ signal }) => fetchProduct(product.id, signal),
    enabled: warm && product.images.length < 2,
    staleTime: PRODUCT_STALE,
  });
  const gallery = full && full.images.length > product.images.length ? full.images : product.images;
  const idx = Math.min(active, Math.max(0, gallery.length - 1));
  const raw = gallery[idx] || product.imageUrl;

  const warmList = useMemo(() => (warm && gallery.length > 1 ? gallery.slice(1).map((g) => resolveImageSrc(g)).filter(Boolean) : EMPTY_LIST), [warm, gallery]);
  useEffect(() => {
    if (!warmList.length) return undefined;
    return warmImages(warmList);
  }, [warmList]);

  const cond = condOf(product.condition);
  const out = product.stock <= 0;
  const low = product.stock > 0 && product.stock <= LOW_STOCK;
  const currency = t('currency');
  const open = useCallback(() => onOpen(product.id), [onOpen, product.id]);
  const prefetch = useCallback(() => { setWarm(true); prefetchProduct(product.id); }, [product.id]);
  const save = useCallback((e) => { e.stopPropagation(); onSave(product.rawId); }, [onSave, product.rawId]);
  const handleKey = useCallback((e) => { if (e.key === 'Enter' && e.target === e.currentTarget) open(); }, [open]);
  const handleCart = useCallback(async (e) => {
    e.stopPropagation();
    if (out || busy) return;
    setBusy(true);
    const ok = await onAddToCart(product);
    if (!mounted.current) return;
    setBusy(false);
    if (ok) { setAdded(true); clearTimeout(timer.current); timer.current = setTimeout(() => mounted.current && setAdded(false), 1400); }
  }, [onAddToCart, product, out, busy]);

  return (
    <article
      onClick={open} onKeyDown={handleKey} onPointerEnter={prefetch} onFocus={prefetch} tabIndex={0} aria-label={product.name}
      className={`gx-pcard group relative flex h-full cursor-pointer flex-col p-2.5 ${FOCUS}`}
    >
      <div className="gx-frame relative aspect-square w-full overflow-hidden rounded-[0.875rem] [contain:layout_paint]">
        <DeviceImage raw={raw} alt={product.name} label={t('imageUnavailable')}
          className="absolute inset-0 block h-full w-full object-contain p-4" />
        {cond && (
          <span className={`absolute start-2 top-2 z-10 rounded-full px-2.5 py-1 text-[11px] font-semibold leading-none text-white ${cond.badge}`}>{condLabel(t, product.condition)}</span>
        )}
        <button type="button" onClick={save} aria-pressed={isSaved} aria-label={isSaved ? t('saved') : t('save')} title={isSaved ? t('saved') : t('save')}
          className="gx-fab absolute end-2 top-2 z-10 h-8 w-8 rounded-full">
          <FiHeart className={`h-4 w-4 ${isSaved ? 'gx-pop text-rose-500' : ''}`} fill={isSaved ? 'currentColor' : 'none'} />
        </button>
        <button type="button" onClick={handleCart} disabled={out || busy} aria-label={t('addToCart')} title={t('addToCart')}
          className={`gx-fab absolute bottom-2 end-2 z-10 h-9 w-9 rounded-full ${added ? 'gx-fab-on' : ''}`}>
          {busy ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
            : added ? <FiCheck className="gx-pop h-5 w-5" /> : <FiPlus className="h-5 w-5" />}
        </button>
        {gallery.length > 1 && <CardDots count={gallery.length} active={idx} onSelect={setActive} t={t} />}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 px-1.5 pb-1.5 pt-3">
        <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-medium leading-snug">{product.name}</h3>
        {product.description && <p className="gx-muted line-clamp-2 text-xs leading-relaxed">{product.description}</p>}
        {product.rating > 0 && (
          <span className="gx-rate inline-flex w-fit items-center gap-1 px-2 py-0.5 text-xs font-semibold tabular-nums" dir="ltr">
            <FiStar className="gx-pos h-3 w-3" fill="currentColor" aria-hidden="true" />
            {product.rating.toFixed(1)}
            {product.reviews > 0 && <span className="gx-muted font-medium">({COMPACT_FORMAT.format(product.reviews)})</span>}
          </span>
        )}
        <div className="mt-auto pt-1">
          <PriceLine product={product} currency={currency} t={t} />
        </div>
        {out ? <p className="gx-sale text-xs font-semibold">{t('outOfStock')}</p>
          : low ? (
            <p className="flex items-center gap-1.5 text-xs font-medium">
              <span aria-hidden="true" className="h-2.5 w-2.5 flex-shrink-0 rounded-full bg-orange-500" />{t('onlyLeft', { count: product.stock })}
            </p>
          ) : (
            <p className="gx-muted flex min-w-0 items-center gap-1.5 text-xs font-medium">
              <FiTag aria-hidden="true" className="h-3 w-3 flex-shrink-0" /><span className="truncate">{product.categoryName || t('uncategorized')}</span>
            </p>
          )}
      </div>
    </article>
  );
});

const ProductSlider = memo(({ title, products, isRTL, saved, onSave, onAddToCart, onOpen, t }) => {
  const { ref, edge, scroll } = useHScroll(products.length, isRTL);
  const back = useCallback(() => scroll('back'), [scroll]);
  const forward = useCallback(() => scroll('forward'), [scroll]);
  if (!products.length) return null;
  const BackIcon = isRTL ? FiChevronRight : FiChevronLeft;
  const ForwardIcon = isRTL ? FiChevronLeft : FiChevronRight;
  return (
    <section aria-label={title}>
      <header className="mb-4 flex items-center justify-between gap-3">
        <h2 className="min-w-0 truncate text-xl font-bold leading-tight tracking-tight sm:text-2xl">{title}</h2>
        <div className="flex flex-none gap-2">
          <button type="button" className="gx-btn gx-btn-ghost h-10 w-10" onClick={back} disabled={!edge.l} aria-label={t('previous')}><BackIcon className="h-4 w-4" /></button>
          <button type="button" className="gx-btn gx-btn-ghost h-10 w-10" onClick={forward} disabled={!edge.r} aria-label={t('next')}><ForwardIcon className="h-4 w-4" /></button>
        </div>
      </header>
      <div ref={ref} className="gx-hide-sb -mx-2 flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain scroll-smooth px-2 pb-6 pt-2 motion-reduce:scroll-auto">
        {products.map((p) => (
          <div key={p.id} className={`${SLIDE_W} flex-shrink-0 snap-start`}>
            <ProductCard product={p} onAddToCart={onAddToCart} onOpen={onOpen} onSave={onSave} isSaved={saved.has(p.rawId)} t={t} />
          </div>
        ))}
      </div>
    </section>
  );
});

const Breadcrumb = memo(({ categoryId, categoryName, productName, t }) => (
  <nav aria-label={t('breadcrumb')} className="flex flex-wrap items-center gap-1.5 text-xs font-medium sm:text-sm">
    <Link to="/" className="gx-crumb">{t('breadcrumbHome')}</Link>
    <FiChevronRight className="gx-muted h-3 w-3 flex-shrink-0 rtl:rotate-180" aria-hidden="true" />
    <Link to="/devices" className="gx-crumb">{t('breadcrumbShop')}</Link>
    {categoryName && (
      <>
        <FiChevronRight className="gx-muted h-3 w-3 flex-shrink-0 rtl:rotate-180" aria-hidden="true" />
        {categoryId != null && categoryId !== ''
          ? <Link to={categoryPath(categoryId)} title={categoryName} className="gx-crumb max-w-[10rem] truncate">{categoryName}</Link>
          : <span className="max-w-[10rem] truncate">{categoryName}</span>}
      </>
    )}
    <FiChevronRight className="gx-muted h-3 w-3 flex-shrink-0 rtl:rotate-180" aria-hidden="true" />
    <span className="gx-muted max-w-[14rem] truncate" aria-current="page">{productName}</span>
  </nav>
));

const LightboxThumb = memo(({ raw, index, active, name, onSelect }) => {
  const click = useCallback((e) => { e.stopPropagation(); onSelect(index); }, [onSelect, index]);
  return (
    <li className="mx-1 flex-none">
      <button type="button" onClick={click} aria-label={`${name} ${index + 1}`} aria-current={active ? 'true' : undefined}
        className={`gx-lb-thumb h-14 w-14 sm:h-16 sm:w-16 ${active ? 'gx-lb-thumb-on' : ''}`}>
        <ThumbImg raw={raw} className="h-full w-full object-cover" />
      </button>
    </li>
  );
});

const LightboxImage = memo(({ raw, name, label }) => {
  const { src, failed, onError } = useResolvedImage(raw);
  const stop = useCallback((e) => e.stopPropagation(), []);
  if (!src || failed) {
    return (
      <div onClick={stop} className="gx gx-lb-img relative h-[60vh] w-[min(90vw,40rem)] overflow-hidden rounded-2xl bg-[color:var(--g-img)]">
        <ProductPlaceholder label={label} />
      </div>
    );
  }
  return (
    <img
      key={src} src={src} alt={name} decoding="async" referrerPolicy="no-referrer" draggable={false} onClick={stop} onError={onError}
      className="gx-lb-img max-h-full max-w-full select-none rounded-2xl object-contain"
    />
  );
});

const Lightbox = memo(({ images, index, name, isRTL, onIndex, onClose, t }) => {
  const count = images.length;
  const root = useRef(null);
  const touchX = useRef(null);
  const step = useCallback((d) => onIndex((index + d + count) % count), [onIndex, index, count]);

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
      const resolved = images[i] ? resolveImageSrc(images[i]) : '';
      if (!resolved) return;
      const img = new Image();
      img.referrerPolicy = 'no-referrer';
      img.src = resolved;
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
    <div ref={root} role="dialog" aria-modal="true" aria-label={name} dir={isRTL ? 'rtl' : 'ltr'} onClick={onClose}
      className="gx-lb fixed inset-0 z-[1200] flex flex-col bg-black/90 text-white">
      <div className="flex flex-none items-center justify-between gap-3 p-4">
        <span className="gx-count" dir="ltr">{index + 1} / {count}</span>
        <button type="button" data-close onClick={close} aria-label={t('closeViewer')} title={t('closeViewer')} className="gx-fab h-11 w-11 rounded-full">
          <FiX className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 sm:px-20" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <LightboxImage key={images[index]} raw={images[index]} name={`${name} ${index + 1}`} label={t('imageUnavailable')} />
        {count > 1 && (
          <>
            <button type="button" onClick={prev} aria-label={t('previous')} className="gx-fab absolute start-3 top-1/2 h-11 w-11 -translate-y-1/2 rounded-full sm:start-6">
              <FiChevronLeft className="h-5 w-5 rtl:rotate-180" aria-hidden="true" />
            </button>
            <button type="button" onClick={next} aria-label={t('next')} className="gx-fab absolute end-3 top-1/2 h-11 w-11 -translate-y-1/2 rounded-full sm:end-6">
              <FiChevronRight className="h-5 w-5 rtl:rotate-180" aria-hidden="true" />
            </button>
          </>
        )}
      </div>

      {count > 1 && (
        <ul className="gx-hide-sb gx-center flex w-full flex-none overflow-x-auto p-4">
          {images.map((s, i) => (
            <LightboxThumb key={s} raw={s} index={i} active={i === index} name={name} onSelect={onIndex} />
          ))}
        </ul>
      )}
    </div>,
    document.body,
  );
});

const GalleryThumb = memo(({ raw, index, active, name, onSelect }) => {
  const click = useCallback(() => onSelect(index), [onSelect, index]);
  return (
    <li className="flex-none">
      <button type="button" onClick={click} aria-label={`${name} ${index + 1}`} aria-current={active ? 'true' : undefined}
        className={`gx-thumb block h-16 w-16 lg:h-[4.5rem] lg:w-[4.5rem] ${active ? 'gx-thumb-on' : ''}`}>
        <ThumbImg raw={raw} className="block h-full w-full rounded-xl object-contain p-1" />
      </button>
    </li>
  );
});

const Dots = memo(({ images, active }) => (
  <div className="pointer-events-none flex justify-center gap-1.5 pb-1 pt-2" aria-hidden="true">
    {images.map((s, i) => <span key={s} className={`h-2 rounded-full border border-[color:var(--g-bd)] transition-[width,background-color] duration-300 ${i === active ? 'w-6 bg-[color:var(--g-btn)]' : 'w-2 bg-white/70'}`} />)}
  </div>
));

const Gallery = memo(({ product, cond, isSaved, onSave, isRTL, t }) => {
  const images = product.images;
  const count = images.length;
  const [active, setActive] = useState(0);
  const [seen, setSeen] = useState(() => new Set([0, 1]));
  const [viewer, setViewer] = useState(false);
  const touchX = useRef(null);
  const swiped = useRef(false);
  const strip = useRef(null);
  const { layer, onEnter, onMove, onLeave } = useImageZoom();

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
          <ul ref={strip} className="gx-hide-sb flex flex-none gap-2.5 overflow-x-auto p-1.5 pb-2 lg:max-h-[40rem] lg:w-[5.75rem] lg:flex-col lg:overflow-y-auto lg:overflow-x-hidden lg:pb-1.5">
            {images.map((s, i) => (
              <GalleryThumb key={s} raw={s} index={i} active={i === active} name={product.name} onSelect={select} />
            ))}
          </ul>
        )}

        <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div
          tabIndex={count > 1 ? 0 : undefined} role="group" aria-roledescription="carousel" aria-label={product.name} onKeyDown={onKeyDown}
          onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}
          className="gx-gal gx-card relative aspect-square w-full min-w-0 overflow-hidden sm:aspect-[4/5] lg:max-h-[40rem]"
        >
          <div className="gx-zoom gx-frame absolute inset-3 rounded-[1.25rem] sm:inset-4 sm:rounded-[1.5rem]" onClick={openViewer} onPointerEnter={onEnter} onPointerMove={onMove} onPointerLeave={onLeave}>
            {count === 0
              ? <ProductPlaceholder label={t('imageUnavailable')} />
              : (
                <div ref={layer} className="gx-zoomlayer">
                  {images.map((s, i) => (seen.has(i) ? (
                    <div key={s} className={`gx-slide ${i === active ? 'gx-slide-on' : ''}`} aria-hidden={i !== active}>
                      <DeviceImage raw={s} alt={i === active ? product.name : ''} label={t('imageUnavailable')} eager={i === 0}
                        width={MAIN_IMG_W} height={MAIN_IMG_H} className="absolute inset-0 block h-full w-full object-contain p-4 sm:p-6" />
                    </div>
                  ) : null))}
                </div>
              )}
          </div>
          {cond && <span className={`pointer-events-none absolute start-6 top-6 z-10 rounded-full px-3 py-1.5 text-xs font-semibold leading-none text-white sm:start-7 sm:top-7 ${cond.badge}`}>{condLabel(t, product.condition)}</span>}
          <button type="button" onClick={onSave} aria-pressed={isSaved} aria-label={isSaved ? t('saved') : t('save')} title={isSaved ? t('saved') : t('save')}
            className="gx-fab absolute end-6 top-6 z-10 h-10 w-10 rounded-full sm:end-7 sm:top-7">
            <FiHeart className={`h-5 w-5 ${isSaved ? 'gx-pop text-rose-500' : ''}`} fill={isSaved ? 'currentColor' : 'none'} />
          </button>
          {count > 0 && (
            <button type="button" onClick={openViewerButton} aria-label={t('viewLarger')} title={t('viewLarger')}
              className="gx-fab absolute bottom-6 end-6 z-10 h-10 w-10 rounded-full sm:bottom-7 sm:end-7">
              <FiMaximize2 className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          {count > 1 && (
            <>
              <span className="gx-count pointer-events-none absolute bottom-6 start-6 z-10 sm:bottom-7 sm:start-7" dir="ltr" aria-hidden="true">{active + 1} / {count}</span>
              <button type="button" onClick={goBack} aria-label={t('previous')} className="gx-fab absolute start-6 top-1/2 z-10 h-10 w-10 -translate-y-1/2 rounded-full opacity-90 sm:start-7">
                <FiChevronLeft className="h-5 w-5 rtl:rotate-180" />
              </button>
              <button type="button" onClick={goForward} aria-label={t('next')} className="gx-fab absolute end-6 top-1/2 z-10 h-10 w-10 -translate-y-1/2 rounded-full opacity-90 sm:end-7">
                <FiChevronRight className="h-5 w-5 rtl:rotate-180" />
              </button>
            </>
          )}
        </div>
        {count > 1 && <Dots images={images} active={active} />}
        </div>
      </div>
      {viewer && <Lightbox images={images} index={active} name={product.name} isRTL={isRTL} onIndex={select} onClose={closeViewer} t={t} />}
    </>
  );
});

const SpecRows = memo(({ rows }) => (
  <dl>
    {rows.map(([k, v], i) => (
      <div key={`${k}-${i}`} className="gx-spec grid grid-cols-5 items-baseline gap-3 px-5 py-3.5 text-sm">
        <dt className="gx-muted col-span-2 break-words font-medium">{k}</dt>
        <dd className="col-span-3 break-words font-semibold">{v}</dd>
      </div>
    ))}
  </dl>
));

const InfoTable = memo(({ rows }) => (
  <div className="gx-card overflow-hidden">
    <SpecRows rows={rows} />
  </div>
));

const SpecTable = memo(({ pairs, t }) => {
  const [open, setOpen] = useState(false);
  const collapsible = pairs.length > SPEC_COLLAPSED;
  const cols = useMemo(() => {
    const shown = collapsible && !open ? pairs.slice(0, SPEC_COLLAPSED) : pairs;
    const mid = Math.ceil(shown.length / 2);
    return shown.length > 6 ? [shown.slice(0, mid), shown.slice(mid)] : [shown];
  }, [pairs, collapsible, open]);
  const toggle = useCallback(() => setOpen((v) => !v), []);
  return (
    <div className="gx-card overflow-hidden">
      <div className="gx-line flex items-center gap-3 border-b-2 bg-[color:var(--g-soft)] px-5 py-4">
        <span className="gx-tile-ic"><FiCpu className="h-4 w-4" aria-hidden="true" /></span>
        <span className="text-sm font-semibold">{t('specCount', { count: pairs.length })}</span>
      </div>
      <div className="gx-cols grid items-start lg:grid-cols-2">
        {cols.map((c, i) => <SpecRows key={i} rows={c} />)}
      </div>
      {collapsible && (
        <div className="gx-line flex justify-center border-t-2 p-4">
          <button type="button" onClick={toggle} aria-expanded={open} className="gx-btn gx-btn-ghost px-5 py-2.5 text-sm">
            <span>{open ? t('showLessSpecs') : t('showAllSpecs', { count: pairs.length })}</span>
            <FiChevronDown className={`h-4 w-4 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
});

const DescriptionPanel = memo(({ product, specs, loading, t }) => (
  <div className="gx-card gx-dotted p-5 sm:p-8">
    {loading
      ? <div className="space-y-3" aria-hidden="true"><Sk className="h-4 w-full" /><Sk className="h-4 w-full" /><Sk className="h-4 w-3/4" /></div>
      : product.description
        ? <p className="whitespace-pre-line break-words text-sm leading-relaxed sm:text-[15px] sm:leading-7">{product.description}</p>
        : <EmptyState kind="description" title={t('noDescription')} />}
    {specs.highlights.length > 0 && (
      <>
        <h3 className="mb-3 mt-8 text-base font-semibold">{t('highlights')}</h3>
        <ul className="grid gap-3 text-sm leading-relaxed sm:grid-cols-2">
          {specs.highlights.map((h, i) => (
            <li key={i} className="gx-tile !items-start">
              <span className="gx-box gx-box-on mt-0.5 !rounded-full"><FiCheck aria-hidden="true" className="h-3 w-3" strokeWidth={3} /></span>
              <span className="min-w-0 break-words font-medium">{h}</span>
            </li>
          ))}
        </ul>
      </>
    )}
  </div>
));

const SpecsPanel = memo(({ specs, loading, t }) => (
  loading
    ? <div className="gx-card space-y-2 p-4" aria-hidden="true">{INFO_SK.map((i) => <Sk key={i} className="h-11" />)}</div>
    : specs.pairs.length > 0
      ? <SpecTable pairs={specs.pairs} t={t} />
      : <div className="gx-card"><EmptyState kind="specs" title={t('noSpecs')} text={t('noSpecsText')} /></div>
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
    <div className="gx-tabbar gx-line border-b">
      <div className="mx-auto flex max-w-7xl items-center gap-6 px-4 sm:px-6 lg:px-8">
        <div role="tablist" aria-label={t('productInfo')} onKeyDown={onKey} className="gx-hide-sb flex min-w-0 gap-2 overflow-x-auto">
          {TAB_IDS.map((tid) => (
            <button key={tid} id={`tab-${tid}`} type="button" role="tab" aria-selected={active === tid} aria-controls={`panel-${tid}`}
              tabIndex={active === tid ? 0 : -1} onClick={() => onSelect(tid)}
              className={`gx-tab ${active === tid ? 'gx-tab-on' : ''}`}>{t(TAB_KEYS[tid])}</button>
          ))}
        </div>
        {trailing}
      </div>
    </div>
  );
});

const StickyBuyBar = memo(({ product, currency, qty, onAdd, disabled, t }) => (
  <div className="gx-up gx-glass gx-line fixed inset-x-0 bottom-0 z-40 rounded-t-[1.25rem] border-t pb-[env(safe-area-inset-bottom)] lg:hidden">
    <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:px-6">
      <span className="gx-frame relative block h-12 w-12 flex-none overflow-hidden rounded-xl">
        <DeviceImage raw={product.imageUrl} alt="" label={product.name} compact className="absolute inset-0 h-full w-full rounded-xl object-contain p-1" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="line-clamp-1 text-sm font-medium">{product.name}</p>
        <PriceLine product={product} currency={currency} t={t} />
      </div>
      <AddButton onAdd={onAdd} disabled={disabled} label={`${t('addToCart')}${qty > 1 ? ` ×${qty}` : ''}`} addedLabel={t('addedToCart')} className="h-11 flex-none px-5 text-sm" compact />
    </div>
  </div>
));

const BuyBox = memo(({ product, currency, cond, stockStatus, unavailable, lowStock, qty, maxQty, onQty, onAdd, isSaved, onSave, ctaRef, t }) => {
  const discounted = product.saving > 0;
  const dec = useCallback(() => onQty(qty - 1), [onQty, qty]);
  const inc = useCallback(() => onQty(qty + 1), [onQty, qty]);
  return (
    <aside aria-label={t('addToCart')} className="gx-card gx-buy p-5 sm:p-6">
      <div className="gx-pricebox">
        <PriceLine product={product} currency={currency} t={t} big />
        {discounted && <p className="gx-chip gx-chip-g" dir="auto">{t('youSave', { value: fmtPrice(product.saving, currency) })}</p>}
      </div>

      <div className="flex flex-wrap gap-2">
        <span className={`gx-chip ${cond ? cond.chip : ''}`}>{condLabel(t, product.condition)}</span>
        <span className={`gx-chip ${stockStatus.cls}`}>{stockStatus.label}</span>
        {lowStock && <span className="gx-chip gx-chip-w"><FiAlertCircle className="h-3 w-3" aria-hidden="true" />{t('sellingOutFast')}</span>}
      </div>

      <div ref={ctaRef} className="mt-5 flex flex-col gap-3">
        <div className="gx-field self-start">
          <button type="button" aria-label={t('decreaseQuantity')} onClick={dec} disabled={qty <= 1 || unavailable} className="gx-step"><FiMinus className="h-4 w-4" /></button>
          <span className="min-w-[2.5rem] px-1 text-center text-sm font-bold tabular-nums" aria-live="polite" dir="ltr">{qty}</span>
          <button type="button" aria-label={t('increaseQuantity')} onClick={inc} disabled={qty >= maxQty || unavailable} className="gx-step"><FiPlus className="h-4 w-4" /></button>
        </div>
        <div className="flex items-center gap-3">
          <AddButton onAdd={onAdd} disabled={unavailable} label={t('addToCart')} addedLabel={t('addedToCart')} className="h-[52px] min-w-0 flex-1 px-6 text-sm" />
          <button type="button" onClick={onSave} aria-pressed={isSaved} aria-label={isSaved ? t('saved') : t('save')} title={isSaved ? t('saved') : t('save')}
            className={`gx-btn h-[52px] w-[52px] flex-shrink-0 ${isSaved ? 'gx-btn-on' : 'gx-btn-ghost'}`}>
            <FiHeart className={`h-5 w-5 ${isSaved ? 'gx-pop' : ''}`} fill={isSaved ? 'currentColor' : 'none'} />
          </button>
        </div>
      </div>

      {qty > 1 && !unavailable && (
        <p className="gx-fade mt-3 flex items-center justify-between gap-3 px-1 text-sm">
          <span className="gx-muted font-medium">{t('totalPrice')}</span>
          <span className="font-bold tabular-nums" dir="ltr">{fmtPrice(round2(product.finalPrice * qty), currency)}</span>
        </p>
      )}

      {product.shopName && (
        <div className="gx-tile mt-5 !rounded-2xl !p-3">
          <span className="gx-tile-ic !h-11 !w-11"><RiStoreLine className="h-5 w-5" aria-hidden="true" /></span>
          <div className="min-w-0 flex-1">
            <p className="gx-muted text-xs font-medium">{t('soldBy')}</p>
            {product.shopId
              ? (
                <Link to={`/shops/${encodeURIComponent(product.shopId)}`} className="gx-crumb flex items-center gap-1 text-sm font-semibold">
                  <span className="truncate">{product.shopName}</span>
                  <FiChevronRight className="h-3.5 w-3.5 flex-none rtl:rotate-180" aria-hidden="true" />
                </Link>
              )
              : <p className="truncate text-sm font-semibold">{product.shopName}</p>}
          </div>
        </div>
      )}

      <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
        {TRUST_ITEMS.map(([Icon, key]) => <IconTile key={key} icon={Icon}>{t(key)}</IconTile>)}
      </ul>
    </aside>
  );
});

const DeviceDetailContent = memo(({ id, addToCart, darkMode }) => {
  const navigate = useNavigate();
  const language = useAppLanguage();
  const isRTL = languageDirection(language) === 'rtl';
  const t = getT(language);
  useScrollTopOnEnter();
  useNavOffset();

  const [quantity, setQuantity] = useState(1);
  const [activeTab, setActiveTab] = useState('overview');
  const [buyEl, setBuyEl] = useState(null);
  const [showBar, setShowBar] = useState(false);
  const [saved, toggleSaved] = useSavedProducts();
  const [relatedRef, relatedNear] = useInView('600px');

  const { data: product, isLoading, isError, isPlaceholderData } = useQuery({
    queryKey: ['product', id],
    queryFn: ({ signal }) => fetchProduct(id, signal),
    placeholderData: () => {
      const hit = queryClient.getQueryData(ALL_KEY)?.find((p) => String(p.id) === id);
      return hit ? normalizeProduct(hit) : undefined;
    },
    staleTime: PRODUCT_STALE,
  });

  const idle = useIdleFlag(!!product && !isPlaceholderData);
  const cid = product?.categoryId ?? null;

  const preSrcs = useMemo(() => [product?.imageUrl ? resolveImageSrc(product.imageUrl) || '' : ''], [product?.imageUrl]);
  usePreconnect(preSrcs);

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

  useEffect(() => { if (product?.name) document.title = `${product.name} | ${t('siteName')}`; }, [product?.name, t]);
  useEffect(() => { if (isError) toast({ icon: 'error', title: t('errorTitle'), text: t('productNotFound'), timer: 3500 }); }, [isError, t]);

  useEffect(() => {
    if (!buyEl || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([e]) => setShowBar(!e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe(buyEl);
    return () => io.disconnect();
  }, [buyEl]);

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
    if (readStorage('authToken')) return true;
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
    if (!(await ensureLogin())) return false;
    try { await postToCart(p, 1); successToast(p.name); return true; } catch (err) { failToast(err); return false; }
  }, [ensureLogin, postToCart, successToast, failToast]);

  const setQty = useCallback((n) => setQuantity(clamp(n, 1, maxQty)), [maxQty]);
  const openProduct = useCallback((pid) => navigate(`/device/${encodeURIComponent(pid)}`), [navigate]);
  const goBack = useCallback(() => navigate(-1), [navigate]);
  const saveCurrent = useCallback(() => { if (product) toggleSaved(product.rawId); }, [product, toggleSaved]);

  const stockStatus = useMemo(() => {
    if (unavailable) return { label: t('outOfStock'), cls: 'gx-chip-r' };
    if (product.stock > 10) return { label: t('inStock'), cls: 'gx-chip-g' };
    return { label: t('onlyLeft', { count: product.stock }), cls: 'gx-chip-w' };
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
      ...specs.pairs.slice(0, INFO_PAIRS_LIMIT),
    ].filter(Boolean);
  }, [product, specs, t, language]);

  if (isLoading) {
    return (
      <Shell language={language} darkMode={darkMode}>
        <PageSkeleton />
      </Shell>
    );
  }

  if (!product) {
    return (
      <Shell language={language} darkMode={darkMode} className="flex items-center justify-center px-4">
        <div className="gx-card gx-in w-full max-w-sm space-y-4 p-8 text-center">
          <IsoIllustration type="shopEmpty" darkMode={darkMode} onGreen={false} className="mx-auto h-32 w-32" />
          <h2 className="text-xl font-bold">{t('productNotFound')}</h2>
          <button type="button" onClick={goBack} className="gx-btn gx-btn-a mx-auto h-11 px-6 text-sm"><FiChevronLeft className="h-4 w-4 rtl:rotate-180" /> {t('goBack')}</button>
        </div>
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
    <div className="gx-fade ms-auto hidden min-w-0 items-center gap-3 py-2 lg:flex">
      <span className="gx-frame relative block h-10 w-10 flex-none overflow-hidden rounded-xl">
        <DeviceImage raw={product.imageUrl} alt="" label={product.name} compact className="absolute inset-0 h-full w-full rounded-xl object-contain p-1" />
      </span>
      <p className="max-w-[18rem] truncate text-sm font-medium">{product.name}</p>
      <PriceLine product={product} currency={currency} t={t} />
      <AddButton onAdd={handleAddToCart} disabled={unavailable} label={t('addToCart')} addedLabel={t('addedToCart')} className="h-10 flex-none px-5 text-sm" />
    </div>
  ) : null;

  return (
    <Shell language={language} darkMode={darkMode}>
      <section aria-label={product.name}>
        <div className="mx-auto max-w-7xl px-4 pb-12 mt-10 pt-28 sm:px-6 lg:px-8">
          <div className="gx-rise" style={rise(0)}>
            <Breadcrumb categoryId={product.categoryId} categoryName={product.categoryName} productName={product.name} t={t} />
          </div>

          <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-12 lg:gap-10">
            <div className="gx-stick min-w-0 lg:col-span-5">
              <div className="gx-rise" style={rise(60)}>
                <Gallery key={product.id} product={product} cond={cond} isSaved={isSaved} onSave={saveCurrent} isRTL={isRTL} t={t} />
              </div>
            </div>

            <div className="min-w-0 lg:col-span-7">
              <div className="gx-rise" style={rise(110)}>
                <div className="flex flex-wrap items-center gap-2.5">
                  {discounted && <span className="gx-chip gx-chip-a font-bold">{t('dealBadge')}</span>}
                  {product.shopName && product.shopId && (
                    <Link to={`/shops/${encodeURIComponent(product.shopId)}`} className="gx-crumb inline-flex max-w-full items-center gap-1.5 text-sm font-semibold">
                      <RiStoreLine className="gx-ic h-4 w-4 flex-shrink-0" aria-hidden="true" /><span className="truncate">{product.shopName}</span>
                    </Link>
                  )}
                </div>

                <h1 className="mt-3 break-words text-2xl font-bold leading-snug tracking-tight sm:text-3xl lg:text-[2rem]">{product.name}</h1>

                <div className="mt-3"><RatingPill product={product} t={t} /></div>

                {detailLoading
                  ? <div className="mt-3 space-y-2" aria-hidden="true"><Sk className="h-3.5 w-full" /><Sk className="h-3.5 w-4/5" /></div>
                  : product.description && <p className="gx-muted mt-3 line-clamp-3 break-words text-sm leading-relaxed">{product.description}</p>}
              </div>

              <div className="gx-rise mt-5" style={rise(180)}>
                <BuyBox
                  product={product} currency={currency} cond={cond} stockStatus={stockStatus} unavailable={unavailable} lowStock={lowStock}
                  qty={qty} maxQty={maxQty} onQty={setQty} onAdd={handleAddToCart} isSaved={isSaved} onSave={saveCurrent} ctaRef={setBuyEl} t={t}
                />
              </div>

              {product.deleted && (
                <p className="gx-chip gx-chip-r gx-in mt-4 !px-4 !py-2"><FiAlertCircle className="h-4 w-4 flex-shrink-0" /> {t('unavailable')}</p>
              )}

              {product.categoryId != null && product.categoryName && (
                <Link to={categoryPath(product.categoryId)} style={rise(240)} className="gx-btn gx-btn-ghost gx-rise mt-5 !flex !w-full !justify-between px-5 py-3 text-sm font-medium">
                  <span className="flex min-w-0 items-center gap-2"><FiTag className="gx-ic h-4 w-4 flex-shrink-0" aria-hidden="true" /><span className="truncate">{t('exploreMore', { name: product.categoryName })}</span></span>
                  <FiChevronRight className="h-4 w-4 flex-shrink-0 rtl:rotate-180" aria-hidden="true" />
                </Link>
              )}

              <section aria-label={t('deliveryDetails')} style={rise(290)} className="gx-card gx-rise mt-5 p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-base font-semibold">{t('deliveryDetails')}</h3>
                  {!unavailable && <ExpressTag t={t} />}
                </div>
                <ul className="mt-4 grid gap-2.5">
                  <IconTile icon={FiTruck} tone={unavailable ? 'gx-sale font-semibold' : ''}>{unavailable ? t('outOfStock') : t('deliveryNote')}</IconTile>
                  <IconTile icon={FiHome}>{t('homeDeliveryText')}</IconTile>
                  <IconTile icon={FiDollarSign}>{t('paymentOptions')}: {t('cashOnDelivery')}</IconTile>
                </ul>
              </section>

              <section aria-label={t('productInfo')} style={rise(340)} className="gx-rise mt-6">
                <BlockTitle>{t('productInfo')}</BlockTitle>
                <InfoTable rows={infoRows} />
              </section>
            </div>
          </div>
        </div>
      </section>

      <TabBar active={activeTab} onSelect={setActiveTab} trailing={miniBar} isRTL={isRTL} t={t} />

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
        <div key={activeTab} id={`panel-${activeTab}`} role="tabpanel" aria-labelledby={`tab-${activeTab}`} tabIndex={0} className="gx-fade outline-none">
          {activeTab === 'overview'
            ? <DescriptionPanel product={product} specs={specs} loading={detailLoading} t={t} />
            : <SpecsPanel specs={specs} loading={detailLoading} t={t} />}
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 pb-28 sm:px-6 lg:px-8 lg:pb-16">
        <section ref={relatedRef} aria-label={t('similarProducts')} className="gx-dotted rounded-[2rem]" style={relatedNear ? undefined : { minHeight: 480 }}>
          {relatedNear && (
            <div className="gx-fade space-y-12 p-5 sm:p-8">
              {catPending ? <SliderSkeleton /> : (
                <ProductSlider title={t('similarProducts')} products={sameCategory} isRTL={isRTL} saved={saved} onSave={toggleSaved} onAddToCart={handleRelatedAdd} onOpen={openProduct} t={t} />
              )}
              {allQ.isPending ? <SliderSkeleton /> : (
                <ProductSlider title={moreGroup.title} products={moreGroup.products} isRTL={isRTL} saved={saved} onSave={toggleSaved} onAddToCart={handleRelatedAdd} onOpen={openProduct} t={t} />
              )}
              {relatedEmpty && <EmptyState kind="related" title={t('noRelated')} text={t('noRelatedText')} />}
            </div>
          )}
        </section>
      </div>

      {showBar && <StickyBuyBar product={product} currency={currency} qty={qty} disabled={unavailable} onAdd={handleAddToCart} t={t} />}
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