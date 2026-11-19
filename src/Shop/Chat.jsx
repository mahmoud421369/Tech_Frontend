import React, {
  useEffect, useLayoutEffect, useState, useCallback, useRef, memo, useMemo, lazy, Suspense,
} from 'react';
import {
  FiMessageSquare, FiChevronRight, FiChevronLeft, FiClock, FiRefreshCw, FiWifi, FiWifiOff, FiBell,
  FiAlertTriangle, FiAlertCircle, FiCheckCircle, FiZap, FiInbox, FiCalendar, FiCompass, FiInfo, FiX,
} from 'react-icons/fi';
import gsap from 'gsap';
import Lenis from 'lenis';
import api from '../common/api/api';
import { UI3D_CSS, Defs3D } from '../components/user/Ui3D';
import { EXTRAS_CSS, Toaster } from '../components/user/UiExtras';
import {
  POLL_MS, isSafeId, num, tpl, fmt, useShopLocale, SCROLL_CSS, useDarkMode, useEscape,
} from '../components/shop/TableKit';
import { SectionTitle } from '../components/shop/DashboardKit';
import { ensureShopAssets } from '../common/utils/shopFonts';

ensureShopAssets();

const loadChatModal = () => import('../components/shop/ShopChatModal');
const ShopChatModal = lazy(loadChatModal);

const BADGE_EVENT = 'shopBadgeCounts';
const MAX_BACKOFF_STEPS = 3;
const UNREAD_CAP = 99;
const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';
const TONES = Object.freeze({ sky: '#22d3ee', am: '#facc15', ro: '#fb7185', em: '#34d399', te: '#2dd4bf' });
const AMBER_STYLE = Object.freeze({ background: TONES.am });
const SKY_STYLE = Object.freeze({ background: TONES.sky });
const ROSE_STYLE = Object.freeze({ background: TONES.ro });
const SAFE_AREA_STYLE = Object.freeze({ paddingBottom: 'env(safe-area-inset-bottom, 0px)' });
const SAFE_AREA_SHEET_STYLE = Object.freeze({ paddingBottom: 'env(safe-area-inset-bottom, 0px)' });

const EXTRA = {
  en: {
    refresh: 'Refresh',
    checking: 'Checking…',
    unreadLabel: 'Unread messages',
    unreadDesc: 'Waiting for your reply',
    statusLabel: 'Connection',
    online: 'Connected',
    offline: 'Offline',
    noShopShort: 'Not linked',
    statusDescOk: 'Updating automatically',
    statusDescOff: 'Will retry shortly',
    statusDescNoShop: 'Shop not found',
    lastCheckLabel: 'Last check',
    lastCheckDesc: 'New messages are checked for you',
    lastChecked: 'Last checked {time}',
    heroUnread: 'You have {n} unread messages',
    heroUnreadOne: 'You have 1 unread message',
    heroClear: 'You are all caught up',
    openHint: 'Press C to open',
    offlineTitle: 'Cannot check for new messages',
    offlineText: 'Check your internet connection. We will keep trying automatically.',
    retry: 'Try again',
    noShopTitle: 'Your shop could not be identified',
    noShopText: 'Sign in again to open your customer chat.',
    tipsTitle: 'Quick tips',
    tipsSub: 'Small habits that win more orders',
    statusTitle: 'Overview',
    statusSub: 'Unread messages and connection at a glance',
    chatTitle: 'Customer conversations',
    chatSub: 'Open the chat to reply to your customers',
    bannerTitle: 'New: a clearer chat page with a quick tour',
    bannerText: 'See unread messages and connection status first, then take a short tour of the page.',
    bannerBtn: 'Quick tour',
    guideTitle: 'Chat guide',
    what: 'What you see',
    how: 'How it helps you',
    prev: 'Back',
    next: 'Next',
    done: 'Got it',
    close: 'Close',
    stepOf: 'Step {n} of {total}',
    steps: 'Guide steps',
    tips: [
      { title: 'Reply fast', text: 'Customers who get an answer in minutes are more likely to order.' },
      { title: 'Keep this page open', text: 'The unread counter updates on its own while this page is open.' },
    ],
  },
  ar: {
    refresh: 'تحديث',
    checking: 'جارٍ الفحص…',
    unreadLabel: 'رسائل غير مقروءة',
    unreadDesc: 'بانتظار ردك',
    statusLabel: 'الاتصال',
    online: 'متصل',
    offline: 'غير متصل',
    noShopShort: 'غير مرتبط',
    statusDescOk: 'يتحدث تلقائيًا',
    statusDescOff: 'ستتم إعادة المحاولة قريبًا',
    statusDescNoShop: 'لم يتم العثور على المتجر',
    lastCheckLabel: 'آخر فحص',
    lastCheckDesc: 'نفحص الرسائل الجديدة نيابة عنك',
    lastChecked: 'آخر فحص {time}',
    heroUnread: 'لديك {n} رسائل غير مقروءة',
    heroUnreadOne: 'لديك رسالة واحدة غير مقروءة',
    heroClear: 'لا توجد رسائل جديدة',
    openHint: 'اضغط C للفتح',
    offlineTitle: 'تعذر فحص الرسائل الجديدة',
    offlineText: 'تحقق من اتصالك بالإنترنت. سنواصل المحاولة تلقائيًا.',
    retry: 'حاول مرة أخرى',
    noShopTitle: 'تعذر التعرف على متجرك',
    noShopText: 'سجّل الدخول مرة أخرى لفتح محادثات العملاء.',
    tipsTitle: 'نصائح سريعة',
    tipsSub: 'عادات صغيرة تجلب لك طلبات أكثر',
    statusTitle: 'نظرة عامة',
    statusSub: 'الرسائل غير المقروءة والاتصال في لمحة',
    chatTitle: 'محادثات العملاء',
    chatSub: 'افتح المحادثة للرد على عملائك',
    bannerTitle: 'جديد: صفحة محادثات أوضح مع جولة سريعة',
    bannerText: 'اعرف الرسائل غير المقروءة وحالة الاتصال أولًا، ثم افتح جولة قصيرة تشرح الصفحة.',
    bannerBtn: 'جولة سريعة',
    guideTitle: 'دليل المحادثات',
    what: 'ماذا ترى هنا',
    how: 'كيف يفيدك',
    prev: 'السابق',
    next: 'التالي',
    done: 'فهمت',
    close: 'إغلاق',
    stepOf: 'الخطوة {n} من {total}',
    steps: 'خطوات الدليل',
    tips: [
      { title: 'رد بسرعة', text: 'العملاء الذين يحصلون على رد خلال دقائق أكثر ميلًا لإتمام الطلب.' },
      { title: 'أبقِ الصفحة مفتوحة', text: 'يتحدث عداد الرسائل تلقائيًا ما دامت الصفحة مفتوحة.' },
    ],
  },
  fr: {
    refresh: 'Actualiser',
    checking: 'Vérification…',
    unreadLabel: 'Messages non lus',
    unreadDesc: 'En attente de votre réponse',
    statusLabel: 'Connexion',
    online: 'Connecté',
    offline: 'Hors ligne',
    noShopShort: 'Non lié',
    statusDescOk: 'Mise à jour automatique',
    statusDescOff: 'Nouvelle tentative bientôt',
    statusDescNoShop: 'Boutique introuvable',
    lastCheckLabel: 'Dernière vérification',
    lastCheckDesc: 'Les nouveaux messages sont vérifiés pour vous',
    lastChecked: 'Vérifié à {time}',
    heroUnread: 'Vous avez {n} messages non lus',
    heroUnreadOne: 'Vous avez 1 message non lu',
    heroClear: 'Vous êtes à jour',
    openHint: 'Appuyez sur C pour ouvrir',
    offlineTitle: 'Impossible de vérifier les nouveaux messages',
    offlineText: 'Vérifiez votre connexion internet. Nous réessayons automatiquement.',
    retry: 'Réessayer',
    noShopTitle: 'Votre boutique est introuvable',
    noShopText: 'Reconnectez-vous pour ouvrir le chat clients.',
    tipsTitle: 'Conseils rapides',
    tipsSub: 'De petites habitudes qui rapportent des commandes',
    statusTitle: 'Aperçu',
    statusSub: 'Messages non lus et connexion en un coup d’œil',
    chatTitle: 'Conversations clients',
    chatSub: 'Ouvrez le chat pour répondre à vos clients',
    bannerTitle: 'Nouveau : une page chat plus claire avec une visite rapide',
    bannerText: 'Voyez d’abord les messages non lus et la connexion, puis faites une courte visite.',
    bannerBtn: 'Visite rapide',
    guideTitle: 'Guide du chat',
    what: 'Ce que vous voyez',
    how: 'Comment cela vous aide',
    prev: 'Retour',
    next: 'Suivant',
    done: 'Compris',
    close: 'Fermer',
    stepOf: 'Étape {n} sur {total}',
    steps: 'Étapes du guide',
    tips: [
      { title: 'Répondez vite', text: 'Les clients qui reçoivent une réponse en quelques minutes commandent plus souvent.' },
      { title: 'Gardez cette page ouverte', text: 'Le compteur se met à jour tout seul tant que la page est ouverte.' },
    ],
  },
};

const GUIDE = [
  {
    key: 'intro', art: 'intro', icon: FiCompass, tone: 'em',
    en: {
      title: 'Welcome to customer chat',
      what: 'One screen that shows unread customer messages and the connection status, with a button to open the full conversation window.',
      how: 'Reply faster and never miss a customer, even while you work in other pages.',
    },
    ar: {
      title: 'أهلًا بك في محادثات العملاء',
      what: 'شاشة واحدة تعرض رسائل العملاء غير المقروءة وحالة الاتصال، مع زر لفتح نافذة المحادثة الكاملة.',
      how: 'تردّ بسرعة أكبر ولا يفوتك أي عميل، حتى وأنت تعمل في صفحات أخرى.',
    },
  },
  {
    key: 'unread', art: 'unread', icon: FiInbox, tone: 'ro',
    en: {
      title: 'Unread counter',
      what: 'The number of messages waiting for your reply. It checks for new messages automatically and turns red when something is waiting.',
      how: 'The red dot and the browser tab title also warn you, so you can reply before the customer leaves.',
    },
    ar: {
      title: 'عداد الرسائل',
      what: 'عدد الرسائل التي تنتظر ردك. يفحص الرسائل الجديدة تلقائيًا ويتحول للأحمر عندما توجد رسالة بانتظارك.',
      how: 'تنبهك أيضًا النقطة الحمراء وعنوان تبويب المتصفح، فترد قبل أن يغادر العميل.',
    },
  },
  {
    key: 'status', art: 'status', icon: FiWifi, tone: 'te',
    en: {
      title: 'Connection and last check',
      what: 'Shows if the page is connected and when it last checked for messages. Use Refresh to check right now.',
      how: 'If your internet drops, the page tells you and retries on its own.',
    },
    ar: {
      title: 'الاتصال وآخر فحص',
      what: 'يوضح إن كانت الصفحة متصلة ومتى فحصت الرسائل آخر مرة. استخدم زر التحديث للفحص فورًا.',
      how: 'إذا انقطع الإنترنت تخبرك الصفحة وتعيد المحاولة بنفسها.',
    },
  },
  {
    key: 'open', art: 'open', icon: FiMessageSquare, tone: 'am',
    en: {
      title: 'Open the chat',
      what: 'Press the Open chat button, or press the C key on your keyboard, to open the full conversation window.',
      how: 'Jump straight to your customers in one tap, from desktop or mobile.',
    },
    ar: {
      title: 'فتح المحادثة',
      what: 'اضغط على زر فتح المحادثة، أو اضغط حرف C في لوحة المفاتيح، لفتح نافذة المحادثة الكاملة.',
      how: 'تصل إلى عملائك بضغطة واحدة، من الحاسوب أو الهاتف.',
    },
  },
];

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
.pg-lift:hover{transform:translate(-1px,-1px);box-shadow:3px 3px 0 var(--pg-shadow)}
.pg-chip{display:inline-flex;align-items:center;gap:6px;background:var(--pg-card);color:var(--pg-ink);border:2px solid var(--pg-line);padding:1px 8px;font-size:10px;font-weight:800;text-transform:uppercase;line-height:1.6;white-space:nowrap}
.pg-tile{display:inline-flex;align-items:center;justify-content:center;flex:none;border:2px solid var(--pg-line);background:var(--pg-accent);color:#04261a}
.pg-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;background:var(--pg-card);color:var(--pg-ink);border:2px solid var(--pg-line);box-shadow:1px 1px 0 var(--pg-shadow);font-weight:700;cursor:pointer;white-space:nowrap;touch-action:manipulation;transition:transform .12s ease,box-shadow .12s ease}
.pg-btn:hover:not(:disabled){transform:translate(-1px,-1px);box-shadow:2px 2px 0 var(--pg-shadow)}
.pg-btn:active:not(:disabled){transform:translate(1px,1px);box-shadow:0 0 0 var(--pg-shadow)}
.pg-btn:disabled{opacity:.45;cursor:not-allowed}
.pg-btn-a{background:var(--pg-btn);color:var(--pg-on)}
.pg-btn:focus-visible,.pg-focus:focus-visible{outline:3px solid var(--pg-accent);outline-offset:2px}
.pg-scroll{scrollbar-width:thin;scrollbar-color:#d4d4d8 transparent}
.pg-scroll::-webkit-scrollbar{width:6px;height:6px}
.pg-scroll::-webkit-scrollbar-thumb{background:#d4d4d8;border-radius:9999px}
.pg-scroll::-webkit-scrollbar-button{display:none;width:0;height:0}
.pg-kbd{display:inline-flex;align-items:center;justify-content:center;min-width:20px;height:20px;padding:0 4px;border:2px solid currentColor;font-size:10px;font-weight:800;line-height:1;opacity:.8}
.pg-skel{background-color:var(--pg-gray);background-image:linear-gradient(90deg,transparent 0,rgba(255,255,255,.55) 50%,transparent 100%);background-repeat:no-repeat;background-size:60% 100%;background-position:-100% 0;animation:pgShimmer 1.2s ease-in-out infinite}
.dark .pg-skel{background-image:linear-gradient(90deg,transparent 0,rgba(255,255,255,.08) 50%,transparent 100%)}
.pg-spin{border:4px solid var(--pg-accent);border-top-color:transparent;border-radius:50%;animation:pgSpin .8s linear infinite}
.pg-pulse{animation:pgPulse 1.8s ease-in-out infinite}
@keyframes pgShimmer{from{background-position:-100% 0}to{background-position:200% 0}}
@keyframes pgSpin{to{transform:rotate(360deg)}}
@keyframes pgFade{from{opacity:0}to{opacity:1}}
@keyframes pgIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@keyframes pgPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.18)}}
@keyframes pgFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
.pg-fade{animation:pgFade .2s ease-out both}
.pg-in{animation:pgIn .22s ease-out both}
.pg-float{animation:pgFloat 3.4s ease-in-out infinite}
.pg-float-b{animation:pgFloat 4.2s ease-in-out infinite reverse}
@media (prefers-reduced-motion:reduce){.pg-btn,.pg-lift{transition:none}.pg-fade,.pg-in,.pg-skel,.pg-spin,.pg-pulse,.pg-float,.pg-float-b{animation:none}}
.il-blob{fill:var(--pg-accent);opacity:.14}
.il-card{fill:var(--pg-card);stroke:var(--pg-line);stroke-width:2}
.il-acc{fill:var(--pg-accent);stroke:var(--pg-line);stroke-width:2}
.il-amb{fill:#facc15;stroke:var(--pg-line);stroke-width:2}
.il-rose{fill:#fb7185;stroke:var(--pg-line);stroke-width:2}
.il-sky{fill:#22d3ee;stroke:var(--pg-line);stroke-width:2}
.il-bar{fill:var(--pg-gray)}
.il-ink{fill:var(--pg-line)}
.il-sh{fill:var(--pg-shadow)}
.il-ln{fill:none;stroke:var(--pg-line);stroke-width:2.5;stroke-linecap:square;stroke-linejoin:round}
`;
const PAGE_CSS = UI3D_CSS + EXTRAS_CSS + SCROLL_CSS + PG_CSS + '.nb-page .nb-ul{text-decoration:none!important}';
const STYLE_EL = <style>{PAGE_CSS}</style>;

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

const readShopId = () => {
  try {
    const v = window.localStorage.getItem('id');
    return v && isSafeId(v) ? v : null;
  } catch {
    return null;
  }
};

const ART = {
  intro: (
    <>
      <rect className="il-sh" x="46" y="26" width="132" height="92" />
      <rect className="il-card" x="40" y="20" width="132" height="92" />
      <rect className="il-acc" x="40" y="20" width="132" height="16" />
      <rect className="il-sky" x="50" y="46" width="64" height="16" />
      <rect className="il-bar" x="98" y="68" width="64" height="16" />
      <rect className="il-amb" x="50" y="90" width="48" height="12" />
      <g className="pg-float"><circle className="il-rose" cx="196" cy="48" r="13" /></g>
      <g className="pg-float-b"><rect className="il-acc" x="188" y="88" width="28" height="22" /></g>
    </>
  ),
  unread: (
    <>
      <rect className="il-sh" x="46" y="38" width="120" height="80" />
      <rect className="il-card" x="40" y="32" width="120" height="80" />
      <path className="il-ln" d="M40 78 h32 l8 12 h20 l8 -12 h32" />
      <rect className="il-bar" x="54" y="46" width="70" height="6" />
      <rect className="il-bar" x="54" y="58" width="44" height="6" />
      <g className="pg-float"><circle className="il-rose" cx="168" cy="36" r="15" /><rect className="il-ink" x="164" y="28" width="8" height="12" /></g>
    </>
  ),
  status: (
    <>
      <path className="il-ln" d="M60 70 a60 60 0 0 1 100 0" />
      <path className="il-ln" d="M76 84 a38 38 0 0 1 68 0" />
      <path className="il-ln" d="M92 98 a18 18 0 0 1 36 0" />
      <circle className="il-acc" cx="110" cy="110" r="7" />
      <g className="pg-float"><rect className="il-amb" x="170" y="86" width="40" height="22" /><rect className="il-bar" x="176" y="94" width="28" height="4" /></g>
    </>
  ),
  open: (
    <>
      <rect className="il-sh" x="50" y="88" width="120" height="30" />
      <rect className="il-acc" x="44" y="82" width="120" height="30" />
      <rect className="il-ink" x="56" y="94" width="40" height="6" />
      <rect className="il-sh" x="106" y="26" width="50" height="46" />
      <rect className="il-amb" x="100" y="20" width="50" height="46" />
      <path className="il-ln" d="M135 34 a12 12 0 1 0 0 20" />
      <g className="pg-float"><circle className="il-sky" cx="196" cy="56" r="12" /></g>
    </>
  ),
};

const GuideArt = memo(({ kind, className = '' }) => (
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
    const panel = ref.current.querySelector('[data-panel]');
    if (!panel) return undefined;
    const tween = gsap.fromTo(
      panel,
      { autoAlpha: 0, y: 20, scale: 0.97 },
      { autoAlpha: 1, y: 0, scale: 1, duration: 0.26, ease: 'power3.out', clearProps: 'transform,opacity,visibility' },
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
  const c = s[lang] || s.en;
  const Icon = s.icon;
  const prev = useCallback(() => setStep((i) => Math.max(0, i - 1)), []);
  const next = useCallback(() => setStep((i) => Math.min(GUIDE.length - 1, i + 1)), []);
  const last = step === total - 1;

  return (
    <Overlay onClose={onClose}>
      <div data-panel role="dialog" aria-modal="true" aria-label={x.guideTitle} style={SAFE_AREA_SHEET_STYLE} className="pg-card relative flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden">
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
              <div className="pg-dot p-3" style={{ borderColor: 'var(--pg-accent)' }}>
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
                aria-current={i === step ? 'step' : undefined}
                onClick={() => setStep(i)}
                className="pg-focus pg-line h-3 border-2 transition-all motion-reduce:transition-none"
                style={{ width: i === step ? 28 : 12, background: i === step ? 'var(--pg-accent)' : 'var(--pg-gray)' }}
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
  <section data-intro aria-label={x.bannerTitle} className="pg-card flex items-center gap-3 overflow-hidden px-3 py-3 sm:px-4" style={{ borderInlineStart: '8px solid var(--pg-accent)' }}>
    <span className="pg-tile hidden h-10 w-10 sm:inline-flex" style={AMBER_STYLE}><FiZap size={18} aria-hidden="true" /></span>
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

const ChatLoading = memo(({ label }) => (
  <div role="status" aria-label={label} className="fixed inset-0 z-[1000] grid place-items-center bg-black/60">
    <div className="pg-spin h-10 w-10" />
  </div>
));

const StatCard = memo(({ label, value, description, icon: Icon, style, skeleton, valueRef, valueClass = '' }) => (
  <div className="pg-card pg-lift flex min-w-0 items-center gap-2.5 p-3 sm:gap-3 sm:p-5">
    <span className="pg-tile h-9 w-9 sm:h-11 sm:w-11" style={style}>
      <Icon size={18} aria-hidden="true" />
    </span>
    <div className="min-w-0 flex-1">
      <p className="pg-muted truncate text-[10px] font-bold uppercase sm:text-[11px]">{label}</p>
      {skeleton ? (
        <div className="py-1" aria-hidden="true"><div className="pg-skel h-6 w-20 sm:h-7" /></div>
      ) : (
        <p ref={valueRef} className={`truncate text-xl font-extrabold leading-tight tracking-tight tabular-nums sm:text-2xl ${valueClass}`}>{value}</p>
      )}
      <p className="pg-muted truncate text-[11px] font-semibold sm:text-xs">{description}</p>
    </div>
  </div>
));

const TipCard = memo(({ icon: Icon, title, text, style }) => (
  <div className="pg-card pg-lift flex items-start gap-3 p-4">
    <span className="pg-tile h-10 w-10" style={style}><Icon size={18} aria-hidden="true" /></span>
    <div className="min-w-0">
      <p className="text-sm font-extrabold uppercase">{title}</p>
      <p className="pg-muted mt-0.5 text-xs font-semibold leading-relaxed">{text}</p>
    </div>
  </div>
));

const Chat = () => {
  const darkMode = useDarkMode();
  const { language, isAr, dir, font, L, fm } = useShopLocale();
  const t = L.chat;
  const nf = fm.number;
  const X = useMemo(() => ({ ...EXTRA.en, ...(EXTRA[language] || (isAr ? EXTRA.ar : {})) }), [language, isAr]);
  const guideLang = isAr ? 'ar' : 'en';
  const dateFmt = useMemo(
    () => new Intl.DateTimeFormat(L.locale || (isAr ? 'ar-EG' : 'en-US'), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
    [L.locale, isAr],
  );

  useSmoothScroll();

  const [openChat, setOpenChat] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [status, setStatus] = useState('loading');
  const [lastChecked, setLastChecked] = useState(null);
  const [checking, setChecking] = useState(false);

  const pageRef = useRef(null);
  const unreadRef = useRef(null);
  const abortRef = useRef(null);
  const mountedRef = useRef(true);
  const prevUnreadRef = useRef(0);
  const retryRef = useRef(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  useEffect(() => {
    document.title = unreadCount > 0 ? `(${Math.min(unreadCount, UNREAD_CAP)}${unreadCount > UNREAD_CAP ? '+' : ''}) ${t.docTitle}` : t.docTitle;
    return () => { document.title = t.docTitle; };
  }, [t.docTitle, unreadCount]);

  const fetchUnread = useCallback(async () => {
    const shopId = readShopId();
    if (!shopId) {
      setStatus('noshop');
      return 'noshop';
    }
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    if (mountedRef.current) setChecking(true);
    try {
      const { data } = await api.get(`/api/chats/${encodeURIComponent(shopId)}/unread-count`, { signal: controller.signal });
      if (controller.signal.aborted || !mountedRef.current) return 'aborted';
      setUnreadCount(Math.max(0, Math.floor(num(data?.unreadCount ?? data))));
      setStatus('ok');
      setLastChecked(new Date());
      return 'ok';
    } catch {
      if (controller.signal.aborted || !mountedRef.current) return 'aborted';
      setStatus('error');
      return 'error';
    } finally {
      if (!controller.signal.aborted && mountedRef.current) setChecking(false);
    }
  }, []);

  useEffect(() => {
    if (openChat) return undefined;
    let timer;
    let stopped = false;
    let generation = 0;
    let fails = 0;

    const run = async () => {
      const mine = ++generation;
      clearTimeout(timer);
      let result = 'ok';
      if (!document.hidden) {
        result = await fetchUnread();
        if (result === 'error') fails = Math.min(fails + 1, MAX_BACKOFF_STEPS);
        else if (result === 'ok') fails = 0;
      }
      if (stopped || mine !== generation || result === 'noshop') return;
      timer = setTimeout(run, POLL_MS * 2 ** fails);
    };

    const wake = () => {
      if (document.hidden) return;
      fails = 0;
      run();
    };

    retryRef.current = wake;
    run();
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);
    window.addEventListener('focus', wake);
    return () => {
      stopped = true;
      clearTimeout(timer);
      abortRef.current?.abort();
      retryRef.current = null;
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('online', wake);
      window.removeEventListener('focus', wake);
    };
  }, [openChat, fetchUnread]);

  useEffect(() => {
    if (status === 'loading') return;
    window.dispatchEvent(new CustomEvent(BADGE_EVENT, { detail: { chat: unreadCount } }));
  }, [unreadCount, status]);

  useEffect(() => {
    if (openChat) activeLenis?.stop();
    else if (lockCount === 0) activeLenis?.start();
    return () => { if (lockCount === 0) activeLenis?.start(); };
  }, [openChat]);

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
    const prev = prevUnreadRef.current;
    prevUnreadRef.current = unreadCount;
    if (unreadCount <= prev || !unreadRef.current || prefersReduced()) return undefined;
    const tween = gsap.fromTo(
      unreadRef.current,
      { scale: 1.25 },
      { scale: 1, duration: 0.35, ease: 'back.out(2)', clearProps: 'transform' },
    );
    return () => { tween.kill(); };
  }, [unreadCount]);

  const open = useCallback(() => {
    if (status === 'noshop') return;
    setOpenChat(true);
  }, [status]);
  const close = useCallback(() => setOpenChat(false), []);
  const openGuide = useCallback(() => setGuideOpen(true), []);
  const closeGuide = useCallback(() => setGuideOpen(false), []);
  const refresh = useCallback(() => {
    if (checking) return;
    if (retryRef.current) retryRef.current();
  }, [checking]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key.toLowerCase() !== 'c' || e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target;
      const tag = el?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el?.isContentEditable) return;
      if (document.querySelector('[role="dialog"]')) return;
      e.preventDefault();
      open();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const loading = status === 'loading';
  const noShop = status === 'noshop';
  const offline = status === 'error';
  const hasUnread = unreadCount > 0;
  const badgeText = unreadCount > UNREAD_CAP ? `${nf.format(UNREAD_CAP)}+` : nf.format(unreadCount);

  const heroTitle = hasUnread
    ? (unreadCount === 1 ? X.heroUnreadOne : tpl(X.heroUnread, { n: nf.format(unreadCount) }))
    : X.heroClear;

  const statusText = noShop ? X.noShopShort : offline ? X.offline : X.online;
  const statusDesc = noShop ? X.statusDescNoShop : offline ? X.statusDescOff : X.statusDescOk;
  const StatusIcon = noShop ? FiAlertTriangle : offline ? FiWifiOff : FiWifi;
  const statusStyle = noShop || offline ? ROSE_STYLE : undefined;

  const tips = useMemo(() => [
    { key: 'tip-0', icon: FiClock, title: t.tipTitle, text: t.tipText, style: AMBER_STYLE },
    { key: 'tip-1', icon: FiZap, title: X.tips[0].title, text: X.tips[0].text, style: SKY_STYLE },
    { key: 'tip-2', icon: FiBell, title: X.tips[1].title, text: X.tips[1].text, style: undefined },
  ], [t.tipTitle, t.tipText, X.tips]);

  const spin = 'animate-spin motion-reduce:animate-none';

  return (
    <div
      ref={pageRef}
      dir={dir}
      lang={language}
      style={font}
      className="nb-page pg mt-16 min-h-screen overflow-x-hidden py-5 text-start sm:py-6 lg:ps-52"
    >
      {STYLE_EL}
      <Defs3D />
      <Toaster darkMode={darkMode} />

      <div key={language} className="mx-auto max-w-7xl space-y-4 px-3 sm:space-y-6 sm:px-6" style={SAFE_AREA_STYLE}>
        <div data-intro className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <header className="min-w-0 px-0.5">
            <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase">
              <FiCalendar size={12} aria-hidden="true" /> {dateFmt.format(new Date())}
            </p>
            <h1 className="mt-2 text-2xl font-extrabold leading-[1.15] tracking-tight sm:text-4xl">
              {t.title[0]}{t.title[1]}
            </h1>
            <p className="pg-muted mt-2 text-sm font-medium">{t.subtitle}</p>
            <p className="pg-muted mt-1 text-[11px] font-bold" role="status" aria-live="polite">
              {lastChecked ? tpl(X.lastChecked, { time: fmt(fm.time, lastChecked) }) : X.checking}
            </p>
          </header>
          <div className="grid grid-cols-[auto_1fr] items-center gap-2 md:flex md:gap-2.5">
            <button
              type="button"
              onClick={refresh}
              disabled={checking || noShop}
              aria-label={X.refresh}
              title={X.refresh}
              className="pg-btn h-11 px-3 text-xs uppercase md:h-10"
            >
              <FiRefreshCw size={14} className={checking ? spin : ''} aria-hidden="true" />
              <span className="hidden md:inline">{X.refresh}</span>
            </button>
            <button
              type="button"
              onClick={open}
              onMouseEnter={loadChatModal}
              onFocus={loadChatModal}
              onTouchStart={loadChatModal}
              disabled={noShop}
              className="pg-btn pg-btn-a h-11 px-4 text-xs uppercase md:h-10"
            >
              <FiMessageSquare size={14} aria-hidden="true" /> {t.open}
            </button>
          </div>
        </div>

        <AnnouncementStrip x={X} onOpen={openGuide} />

        {(offline || noShop) && (
          <div role="alert" className="pg-card pg-in flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 !border-red-500">
            <div className="flex min-w-0 flex-1 basis-48 items-center gap-2">
              <FiAlertCircle size={16} className="flex-shrink-0 text-red-600 dark:text-red-300" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-red-600 dark:text-red-300">{noShop ? X.noShopTitle : X.offlineTitle}</p>
                <p className="pg-muted text-[11px] font-semibold">{noShop ? X.noShopText : X.offlineText}</p>
              </div>
            </div>
            {offline && (
              <button type="button" onClick={refresh} disabled={checking} className="pg-btn h-10 px-3 text-xs uppercase md:h-8">
                <FiRefreshCw size={13} className={checking ? spin : ''} aria-hidden="true" /> {X.retry}
              </button>
            )}
          </div>
        )}

        <section data-intro aria-labelledby="chat-status-title" className="space-y-3">
          <div>
            <div id="chat-status-title"><SectionTitle icon={FiInbox}>{X.statusTitle}</SectionTitle></div>
            <p className="pg-muted mt-1.5 text-xs font-semibold">{X.statusSub}</p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3" aria-busy={loading}>
            <StatCard
              label={X.unreadLabel}
              value={nf.format(unreadCount)}
              description={X.unreadDesc}
              icon={FiInbox}
              style={hasUnread ? ROSE_STYLE : undefined}
              skeleton={loading}
              valueRef={unreadRef}
              valueClass={hasUnread ? 'text-red-500' : ''}
            />
            <StatCard
              label={X.statusLabel}
              value={statusText}
              description={statusDesc}
              icon={StatusIcon}
              style={statusStyle}
              skeleton={loading}
            />
            <div className="col-span-2 lg:col-span-1">
              <StatCard
                label={X.lastCheckLabel}
                value={lastChecked ? fmt(fm.time, lastChecked) : '—'}
                description={X.lastCheckDesc}
                icon={FiClock}
                style={AMBER_STYLE}
                skeleton={loading}
              />
            </div>
          </div>
        </section>

        <section data-intro aria-labelledby="chat-main-title" className="space-y-3">
          <div>
            <div id="chat-main-title"><SectionTitle icon={FiMessageSquare}>{X.chatTitle}</SectionTitle></div>
            <p className="pg-muted mt-1.5 text-xs font-semibold">{X.chatSub}</p>
          </div>
          <div className="pg-card overflow-hidden">
            <div className="flex flex-col items-center gap-5 px-4 py-8 text-center sm:gap-6 sm:px-6 sm:py-12">
              <div className="relative">
                <span className="pg-tile h-20 w-20">
                  {hasUnread || loading || offline || noShop
                    ? <FiMessageSquare size={36} aria-hidden="true" />
                    : <FiCheckCircle size={36} aria-hidden="true" />}
                </span>
                {hasUnread && (
                  <span className="pg-line pg-pulse absolute -end-2 -top-2 h-4 w-4 border-2 bg-red-500" aria-hidden="true" />
                )}
              </div>

              {loading ? (
                <div className="w-full max-w-xl space-y-2.5" role="status" aria-label={t.loadingAria}>
                  <div className="pg-skel mx-auto h-7 w-64 max-w-full" />
                  <div className="pg-skel mx-auto h-4 w-80 max-w-full" />
                  <div className="pg-skel mx-auto h-4 w-56 max-w-full" />
                </div>
              ) : (
                <div className="max-w-xl space-y-2">
                  <h2 role="status" className="text-xl font-extrabold sm:text-2xl">
                    {noShop ? X.noShopTitle : heroTitle}
                  </h2>
                  <p className="pg-muted text-sm font-semibold leading-relaxed">{noShop ? X.noShopText : t.heroText}</p>
                </div>
              )}

              <div className="flex w-full flex-col items-center gap-2 sm:w-auto">
                <button
                  type="button"
                  onClick={open}
                  onMouseEnter={loadChatModal}
                  onFocus={loadChatModal}
                  onTouchStart={loadChatModal}
                  disabled={noShop}
                  className="pg-btn pg-btn-a relative h-12 w-full px-6 text-sm uppercase sm:h-11 sm:w-auto"
                >
                  {t.open}
                  <FiChevronRight size={16} className="rtl:rotate-180" aria-hidden="true" />
                  {hasUnread && (
                    <span
                      aria-label={tpl(t.unreadAria, { n: nf.format(unreadCount) })}
                      className="pg-line absolute -end-2.5 -top-2.5 grid h-5 min-w-[20px] place-items-center border-2 bg-red-500 px-1 text-[10px] font-extrabold tabular-nums text-white"
                    >
                      {badgeText}
                    </span>
                  )}
                </button>
                <p className="pg-muted hidden items-center gap-1.5 text-[11px] font-bold md:flex">
                  <span className="pg-kbd" aria-hidden="true">C</span> {X.openHint}
                </p>
              </div>
            </div>
          </div>
        </section>

        <section data-intro aria-labelledby="chat-tips-title" className="space-y-3">
          <div>
            <div id="chat-tips-title"><SectionTitle icon={FiZap}>{X.tipsTitle}</SectionTitle></div>
            <p className="pg-muted mt-1.5 text-xs font-semibold">{X.tipsSub}</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
            {tips.map(({ key, ...tip }) => <TipCard key={key} {...tip} />)}
          </div>
        </section>
      </div>

      {guideOpen && <GuideModal x={X} lang={guideLang} onClose={closeGuide} />}

      {openChat && (
        <Suspense fallback={<ChatLoading label={t.loadingAria} />}>
          <ShopChatModal open={openChat} onClose={close} onUnreadChange={setUnreadCount} />
        </Suspense>
      )}
    </div>
  );
};

export default memo(Chat);