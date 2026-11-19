import React, {
  useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef, useId, useDeferredValue, memo,
} from 'react';
import {
  FiInfo, FiChevronRight, FiChevronLeft, FiChevronUp, FiChevronDown, FiX, FiCheck,
  FiFilter, FiRefreshCw, FiStar, FiMessageSquare, FiEdit2, FiTrash2, FiSend,
  FiBox, FiClock, FiCheckCircle, FiSearch, FiCompass, FiZap, FiList, FiActivity, FiBarChart2,
} from 'react-icons/fi';
import gsap from 'gsap';
import Lenis from 'lenis';
import api from '../common/api/api';
import { EXTRAS_CSS, Toaster, toast } from '../components/user/UiExtras';
import {
  POLL_MS, DEFAULT_LABELS, tpl, renderTpl, fmt, shortId, errText,
  confirmDialog, useDarkMode, useEscape, useShopLocale,
} from '../components/shop/TableKit';
import { ensureShopAssets } from '../common/utils/shopFonts';

ensureShopAssets();

const BASE = '/api/shop/reviews';
const REPLY_MAX = 1000;
const COMMENT_MAX = 2000;
const NAME_MAX = 80;
const SEARCH_MAX = 60;
const SEARCH_DEBOUNCE_MS = 350;
const MAX_PAGE_SIZE = 100;
const INK = '#04261a';
const SAFE_ID = /^[\w-]{1,64}$/;
const INLINE_UNSAFE = /[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2066-\u2069<>]/g;
const BLOCK_UNSAFE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g;
const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';
const SAFE_AREA_STYLE = Object.freeze({ paddingBottom: 'env(safe-area-inset-bottom, 0px)' });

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
.pg-tile{display:inline-flex;align-items:center;justify-content:center;flex:none;border:2px solid var(--pg-line);background:var(--pg-accent);color:#04261a}
.pg-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;background:var(--pg-card);color:var(--pg-ink);border:2px solid var(--pg-line);box-shadow:1px 1px 0 var(--pg-shadow);font-weight:700;cursor:pointer;white-space:nowrap;touch-action:manipulation;transition:transform .12s ease,box-shadow .12s ease}
.pg-btn:hover:not(:disabled){transform:translate(-1px,-1px);box-shadow:2px 2px 0 var(--pg-shadow)}
.pg-btn:active:not(:disabled){transform:translate(1px,1px);box-shadow:0 0 0 var(--pg-shadow)}
.pg-btn:disabled{opacity:.45;cursor:not-allowed}
.pg-btn-a,.pg-btn[aria-pressed="true"],.pg-btn[aria-selected="true"],.pg-btn[aria-current="page"]{background:var(--pg-btn);color:var(--pg-on)}
.pg-btn-danger:hover:not(:disabled){background:#ef4444;color:#fff}
.pg-btn:focus-visible,.pg-sort:focus-visible,.pg-focus:focus-visible,.pg-opt:focus-visible{outline:3px solid var(--pg-accent);outline-offset:2px}
.pg-field{background:var(--pg-card);color:var(--pg-ink);border:2px solid var(--pg-line);box-shadow:1px 1px 0 var(--pg-shadow)}
.pg-field:focus,.pg-field:focus-within,.pg-field:focus-visible{outline:3px solid var(--pg-accent);outline-offset:2px}
.pg-field::placeholder{color:var(--pg-muted);opacity:.8}
.pg-search input{background:transparent;color:inherit;outline:none}
.pg-search input::placeholder{color:var(--pg-muted);opacity:.8}
.pg-opt{display:flex;width:100%;align-items:center;justify-content:space-between;gap:8px;min-height:42px;padding:0 12px;font-size:12px;font-weight:700;text-align:start;color:var(--pg-ink);background:transparent;cursor:pointer}
.pg-opt[data-active="true"]{background:var(--pg-gray)}
.pg-opt[aria-selected="true"]{background:var(--pg-btn);color:var(--pg-on)}
.pg-th{background:var(--pg-gray);border-bottom:2px solid var(--pg-line);padding:9px 10px;text-align:start;font-size:11px;font-weight:800;text-transform:uppercase;white-space:nowrap}
.pg-td{border-top:2px dotted var(--pg-dot)}
tbody tr:first-child .pg-td{border-top:0}
.pg-tr{transition:background-color .12s ease}
.pg-tr:hover{background:var(--pg-gray)}
.pg-sub{background:var(--pg-gray);border:2px solid var(--pg-line);border-inline-start:5px solid var(--pg-accent)}
.pg-star-on{color:#f59e0b}
.pg-star-off{color:var(--pg-muted);opacity:.35}
.pg-scroll{scrollbar-width:thin;scrollbar-color:var(--pg-accent) transparent}
.pg-scroll::-webkit-scrollbar{width:6px;height:6px}
.pg-scroll::-webkit-scrollbar-track{background:transparent}
.pg-scroll::-webkit-scrollbar-thumb{background:var(--pg-accent);border:1px solid var(--pg-line)}
.pg-sk{background:linear-gradient(90deg,var(--pg-gray) 25%,var(--pg-card) 50%,var(--pg-gray) 75%);background-size:200% 100%;animation:pgSk 1.1s linear infinite}
@keyframes pgSk{0%{background-position:200% 0}100%{background-position:-200% 0}}
.pg-il-blob,.il-blob{fill:var(--pg-accent);opacity:.14}
.pg-il-shadow,.il-sh{fill:var(--pg-shadow)}
.pg-il-card,.il-card{fill:var(--pg-card);stroke:var(--pg-line);stroke-width:2}
.pg-il-accent,.il-acc{fill:var(--pg-accent);stroke:var(--pg-line);stroke-width:2}
.pg-il-cover{stroke:var(--pg-accent);stroke-width:3}
.pg-il-bar,.il-bar{fill:var(--pg-gray)}
.pg-il-ink,.il-ink{fill:var(--pg-line)}
.pg-il-star{fill:none;stroke:var(--pg-muted);stroke-width:1.6;stroke-dasharray:2.5 2.5;stroke-linejoin:round}
.pg-il-spark-a{fill:#facc15;stroke:var(--pg-line);stroke-width:1.5;stroke-linejoin:round}
.pg-il-spark-b{fill:#fb7185;stroke:var(--pg-line);stroke-width:1.5;stroke-linejoin:round}
.pg-il-box{fill:none;stroke:var(--pg-line);stroke-width:2}
.il-amb{fill:#facc15;stroke:var(--pg-line);stroke-width:2}
.il-rose{fill:#fb7185;stroke:var(--pg-line);stroke-width:2}
.il-sky{fill:#22d3ee;stroke:var(--pg-line);stroke-width:2}
.il-vio{fill:#a78bfa;stroke:var(--pg-line);stroke-width:2}
.il-ln{fill:none;stroke:var(--pg-line);stroke-width:2.5;stroke-linecap:square;stroke-linejoin:round}
.il-dash{fill:none;stroke:var(--pg-muted);stroke-width:1.6;stroke-dasharray:3 3}
.pg-float{animation:pgFloat 3.4s ease-in-out infinite}
.pg-float-b{animation:pgFloat 4.2s ease-in-out infinite reverse}
.pg-glow{animation:pgGlow 1.8s ease-in-out infinite}
@keyframes pgFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
@keyframes pgGlow{0%,100%{opacity:1}50%{opacity:.55}}
@keyframes pgFade{from{opacity:0}to{opacity:1}}
@keyframes pgIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
.pg-fade{animation:pgFade .2s ease-out both}
.pg-in{animation:pgIn .15s ease-out both}
@media (prefers-reduced-motion:reduce){.pg-btn,.pg-lift,.pg-tr{transition:none}.pg-fade,.pg-in,.pg-float,.pg-float-b,.pg-sk,.pg-glow{animation:none}}
`;
const STYLE_EL = <style>{PG_CSS + EXTRAS_CSS}</style>;

const TONES = { sky: '#22d3ee', am: '#facc15', ro: '#fb7185', vi: '#a3e635', te: '#2dd4bf', em: '#34d399', pu: '#a78bfa' };
const ROW_OPTIONS = [5, 10, 25, 50];
const STAT_SKELETONS = [0, 1, 2, 3];
const MOBILE_SKELETONS = [0, 1, 2];
const STAR_LIST = [1, 2, 3, 4, 5];
const STAR_X = [70, 90, 110, 130, 150];
const TABS = ['all', 'unanswered', 'answered'];
const SORT_VALUES = ['newest', 'oldest', 'highest', 'lowest'];
const RATING_VALUES = ['all', 5, 4, 3, 2, 1];
const COMMENT_VALUES = ['all', 'with', 'none'];
const GROUP_COLORS = { sort: '#38bdf8', rating: '#fbbf24', reply: '#a78bfa', comment: '#fb7185' };

const TEXT = {
  en: {
    docTitle: 'Customer Reviews',
    title: 'Customer Reviews',
    subtitle: 'See what customers say about your shop and reply publicly.',
    stats: {
      total: { label: 'Total reviews', desc: 'All customer ratings' },
      average: { label: 'Average rating', desc: 'Out of 5 stars' },
      unanswered: { label: 'Awaiting reply', desc: 'Needs your response' },
      answered: { label: 'Replied', desc: 'You responded' },
    },
    search: {
      label: 'Search reviews',
      placeholder: 'Search by customer or comment...',
      clear: 'Clear search',
      none: 'No matching reviews',
      noneHint: 'Try a different name or keyword.',
    },
    tabsAria: 'Filter reviews by reply status',
    tabs: { all: 'All', unanswered: 'Unanswered', answered: 'Replied' },
    columns: { customer: 'Customer', rating: 'Rating', review: 'Review', date: 'Date', status: 'Status', actions: 'Actions' },
    status: { replied: 'Replied', pending: 'Needs reply' },
    row: { reply: 'Reply', details: 'Details', noComment: 'No written comment' },
    customer: 'Customer',
    cancel: 'Cancel',
    sort: { newest: 'Newest', oldest: 'Oldest', highest: 'Highest rated', lowest: 'Lowest rated' },
    filter: {
      title: 'Filters', note: 'Narrow down your reviews list.', sortBy: 'Sort by', rating: 'Rating',
      allRatings: 'All ratings', stars: '{n} stars',
      replyStatus: 'Reply status', comment: 'Comment',
      commentOptions: { all: 'Any', with: 'With comment', none: 'No comment' },
    },
    details: {
      title: 'Review details', customer: 'Customer', rating: 'Rating', date: 'Date', comment: 'Review',
      yourReply: 'Your reply', replyLabel: 'Write your reply', placeholder: 'Write a public reply to this customer...',
      send: 'Send reply', save: 'Save changes', edit: 'Edit reply', remove: 'Delete reply',
      publicNote: 'Your reply is public and appears under the review on your shop page.',
      quick: 'Quick replies',
      templates: [
        { label: 'Thank you', text: 'Thank you for your review. We are glad you chose our shop and hope to see you again soon.' },
        { label: 'Sorry', text: 'We are sorry your experience did not meet expectations. Please contact us so we can make it right.' },
        { label: 'Feedback', text: 'Thank you for the feedback. We have shared it with our team and will keep improving.' },
      ],
    },
    empty: { title: 'No reviews yet', subtitle: 'When customers rate your shop, their reviews will show up here so you can reply.' },
    confirm: { title: 'Delete this reply?', text: 'The customer will no longer see it.', button: 'Delete' },
    toasts: {
      sent: 'Reply sent', updated: 'Reply updated', deleted: 'Reply deleted',
      loadFail: 'Could not load reviews', failed: 'Something went wrong', confirmFail: 'Could not open the confirmation',
    },
    unit: 'reviews',
    guide: {
      bannerTitle: 'New: reply to reviews faster',
      bannerText: 'Find reviews that need an answer, reply in one tap, then take a quick tour of this page.',
      bannerBtn: 'Quick tour',
      title: 'Reviews guide',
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
    docTitle: 'تقييمات العملاء',
    title: 'تقييمات العملاء',
    subtitle: 'اطلع على آراء العملاء عن متجرك وقم بالرد عليها علنًا.',
    stats: {
      total: { label: 'إجمالي التقييمات', desc: 'كل تقييمات العملاء' },
      average: { label: 'متوسط التقييم', desc: 'من 5 نجوم' },
      unanswered: { label: 'بانتظار الرد', desc: 'تحتاج إلى ردك' },
      answered: { label: 'تم الرد', desc: 'قمت بالرد عليها' },
    },
    search: {
      label: 'بحث في التقييمات',
      placeholder: 'ابحث باسم العميل أو التعليق...',
      clear: 'مسح البحث',
      none: 'لا توجد نتائج مطابقة',
      noneHint: 'جرّب اسمًا أو كلمة أخرى.',
    },
    tabsAria: 'تصفية التقييمات حسب حالة الرد',
    tabs: { all: 'الكل', unanswered: 'بدون رد', answered: 'تم الرد' },
    columns: { customer: 'العميل', rating: 'التقييم', review: 'التعليق', date: 'التاريخ', status: 'الحالة', actions: 'الإجراءات' },
    status: { replied: 'تم الرد', pending: 'بحاجة لرد' },
    row: { reply: 'رد', details: 'التفاصيل', noComment: 'لا يوجد تعليق مكتوب' },
    customer: 'عميل',
    cancel: 'إلغاء',
    sort: { newest: 'الأحدث', oldest: 'الأقدم', highest: 'الأعلى تقييماً', lowest: 'الأقل تقييماً' },
    filter: {
      title: 'الفلاتر', note: 'قم بتضييق قائمة التقييمات.', sortBy: 'ترتيب حسب', rating: 'التقييم',
      allRatings: 'كل التقييمات', stars: '{n} نجوم',
      replyStatus: 'حالة الرد', comment: 'التعليق',
      commentOptions: { all: 'الكل', with: 'بتعليق', none: 'بدون تعليق' },
    },
    details: {
      title: 'تفاصيل التقييم', customer: 'العميل', rating: 'التقييم', date: 'التاريخ', comment: 'التعليق',
      yourReply: 'ردك', replyLabel: 'اكتب ردك', placeholder: 'اكتب ردًا علنيًا لهذا العميل...',
      send: 'إرسال الرد', save: 'حفظ التعديلات', edit: 'تعديل الرد', remove: 'حذف الرد',
      publicNote: 'ردك علني ويظهر أسفل التقييم في صفحة متجرك.',
      quick: 'ردود سريعة',
      templates: [
        { label: 'شكرًا', text: 'شكرًا لتقييمك. يسعدنا اختيارك لمتجرنا ونتطلع لخدمتك مرة أخرى قريبًا.' },
        { label: 'اعتذار', text: 'نعتذر لأن تجربتك لم ترقَ لتوقعاتك. يرجى التواصل معنا لنعالج الأمر.' },
        { label: 'ملاحظاتك', text: 'شكرًا على ملاحظاتك. شاركناها مع فريقنا وسنواصل التحسين.' },
      ],
    },
    empty: { title: 'لا توجد تقييمات بعد', subtitle: 'عندما يقيّم العملاء متجرك ستظهر تقييماتهم هنا لتتمكن من الرد عليها.' },
    confirm: { title: 'حذف هذا الرد؟', text: 'لن يتمكن العميل من رؤيته بعد الآن.', button: 'حذف' },
    toasts: {
      sent: 'تم إرسال الرد', updated: 'تم تحديث الرد', deleted: 'تم حذف الرد',
      loadFail: 'تعذر تحميل التقييمات', failed: 'حدث خطأ ما', confirmFail: 'تعذر فتح نافذة التأكيد',
    },
    unit: 'تقييم',
    guide: {
      bannerTitle: 'جديد: ردّ على التقييمات بسرعة',
      bannerText: 'اعرف التقييمات التي تنتظر ردك، وردّ بضغطة واحدة، ثم افتح جولة سريعة تشرح الصفحة.',
      bannerBtn: 'جولة سريعة',
      title: 'دليل التقييمات',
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
      title: 'Welcome to your reviews',
      what: 'Everything customers say about your shop in one place: their stars, their comments and whether you have replied.',
      how: 'Reply publicly to build trust, thank happy customers and fix problems before they spread.',
    },
    ar: {
      title: 'أهلًا بك في تقييماتك',
      what: 'كل ما يقوله العملاء عن متجرك في مكان واحد: نجومهم وتعليقاتهم وهل قمت بالرد عليهم.',
      how: 'الرد العلني يبني الثقة، ويشكر العملاء الراضين، ويعالج المشكلات قبل أن تنتشر.',
    },
  },
  {
    key: 'stats', art: 'stats', icon: FiActivity, tone: 'am',
    en: {
      title: 'Summary cards',
      what: 'Total reviews, your average rating, reviews waiting for a reply and reviews you already answered.',
      how: 'Tap the Awaiting reply, Replied or Total card to filter the list instantly.',
    },
    ar: {
      title: 'بطاقات الملخص',
      what: 'إجمالي التقييمات ومتوسط تقييمك والتقييمات التي تنتظر ردًا وتلك التي ردّدت عليها.',
      how: 'اضغط على بطاقة بانتظار الرد أو تم الرد أو الإجمالي لتصفية القائمة فورًا.',
    },
  },
  {
    key: 'search', art: 'search', icon: FiSearch, tone: 'sky',
    en: {
      title: 'Search, sort and rows',
      what: 'Search by customer name or comment, sort by date or rating, and choose how many reviews to show per page.',
      how: 'Find a specific customer or the lowest ratings in seconds.',
    },
    ar: {
      title: 'البحث والترتيب وعدد الصفوف',
      what: 'ابحث باسم العميل أو التعليق، ورتّب حسب التاريخ أو التقييم، واختر عدد التقييمات في كل صفحة.',
      how: 'تصل إلى عميل محدد أو أقل التقييمات خلال ثوانٍ.',
    },
  },
  {
    key: 'filters', art: 'filters', icon: FiFilter, tone: 'ro',
    en: {
      title: 'Tabs and filters',
      what: 'Tabs split reviews into All, Unanswered and Replied. The Filters panel adds star rating and with or without comment.',
      how: 'Start with Unanswered so no customer is left waiting.',
    },
    ar: {
      title: 'التبويبات والفلاتر',
      what: 'تقسم التبويبات التقييمات إلى الكل وبدون رد وتم الرد. وتضيف لوحة الفلاتر عدد النجوم ووجود تعليق.',
      how: 'ابدأ بتبويب بدون رد حتى لا يبقى عميل بانتظارك.',
    },
  },
  {
    key: 'list', art: 'list', icon: FiList, tone: 'vi',
    en: {
      title: 'Review list',
      what: 'Each review shows the customer, stars, comment, date and reply status. On phones every review is a card.',
      how: 'Spot unanswered reviews by the Needs reply badge and open any review for the full text.',
    },
    ar: {
      title: 'قائمة التقييمات',
      what: 'يعرض كل تقييم العميل والنجوم والتعليق والتاريخ وحالة الرد. وعلى الهاتف يظهر كل تقييم كبطاقة.',
      how: 'تميّز التقييمات بلا رد من شارة بحاجة لرد، وافتح أي تقييم لقراءته كاملًا.',
    },
  },
  {
    key: 'reply', art: 'reply', icon: FiMessageSquare, tone: 'te',
    en: {
      title: 'Reply, edit and delete',
      what: 'Write a public reply, use a quick reply as a starting point, then edit or delete it later. Press Ctrl or Cmd with Enter to send.',
      how: 'Answer in under a minute. Your reply shows under the review on your shop page.',
    },
    ar: {
      title: 'الرد والتعديل والحذف',
      what: 'اكتب ردًا علنيًا، أو ابدأ من رد سريع جاهز، ثم عدّله أو احذفه لاحقًا. اضغط Ctrl أو Cmd مع Enter للإرسال.',
      how: 'تجيب خلال أقل من دقيقة، ويظهر ردك تحت التقييم في صفحة متجرك.',
    },
  },
];

const ART = {
  intro: (
    <>
      <rect className="il-sh" x="46" y="26" width="132" height="96" />
      <rect className="il-card" x="40" y="20" width="132" height="96" />
      <rect className="il-acc" x="50" y="30" width="20" height="20" />
      <rect className="il-bar" x="78" y="32" width="64" height="6" />
      <rect className="il-bar" x="78" y="43" width="40" height="5" />
      {[56, 76, 96, 116, 136].map((x) => <rect key={x} className="il-amb" x={x - 6} y="62" width="12" height="12" />)}
      <rect className="il-bar" x="50" y="84" width="112" height="5" />
      <rect className="il-bar" x="50" y="95" width="78" height="5" />
      <g className="pg-float"><circle className="il-rose" cx="196" cy="50" r="14" /><circle className="il-dash" cx="196" cy="50" r="7" /></g>
      <g className="pg-float-b"><rect className="il-vio" x="184" y="92" width="30" height="22" /></g>
    </>
  ),
  stats: (
    <>
      {[0, 1].map((r) => [0, 1].map((c) => (
        <g key={`${r}${c}`}>
          <rect className="il-sh" x={40 + c * 72 + 5} y={22 + r * 54 + 5} width="64" height="44" />
          <rect className="il-card" x={40 + c * 72} y={22 + r * 54} width="64" height="44" />
          <rect className={['il-amb', 'il-acc', 'il-rose', 'il-sky'][r * 2 + c]} x={48 + c * 72} y={30 + r * 54} width="14" height="14" />
          <rect className="il-ink" x={48 + c * 72} y={52 + r * 54} width="30" height="6" />
        </g>
      )))}
      <g className="pg-float"><circle className="il-amb" cx="204" cy="40" r="11" /></g>
    </>
  ),
  search: (
    <>
      <rect className="il-sh" x="36" y="30" width="150" height="30" />
      <rect className="il-card" x="30" y="24" width="150" height="30" />
      <circle className="il-ln" cx="46" cy="39" r="6" />
      <rect className="il-bar" x="62" y="35" width="70" height="8" />
      <rect className="il-card" x="30" y="70" width="70" height="24" />
      <rect className="il-card" x="110" y="70" width="40" height="24" />
      <rect className="il-acc" x="160" y="70" width="20" height="24" />
      <rect className="il-sky" x="30" y="104" width="150" height="12" />
      <g className="pg-float"><circle className="il-amb" cx="204" cy="86" r="12" /></g>
    </>
  ),
  filters: (
    <>
      {[28, 54, 80].map((y, i) => (
        <g key={y}>
          <rect className="il-sh" x="36" y={y + 5} width="140" height="20" />
          <rect className="il-card" x="30" y={y} width="140" height="20" />
          <rect className={['il-vio', 'il-amb', 'il-rose'][i]} x="36" y={y + 5} width="10" height="10" />
          <rect className="il-bar" x="54" y={y + 7} width="70" height="6" />
          <rect className="il-acc" x="134" y={y + 4} width="28" height="12" />
        </g>
      ))}
      <g className="pg-float-b"><circle className="il-sky" cx="204" cy="100" r="11" /></g>
    </>
  ),
  list: (
    <>
      <rect className="il-sh" x="36" y="26" width="160" height="96" />
      <rect className="il-card" x="30" y="20" width="160" height="96" />
      {[30, 56, 82].map((y, i) => (
        <g key={y}>
          <rect className={['il-rose', 'il-amb', 'il-acc'][i]} x="40" y={y} width="18" height="18" />
          <rect className="il-bar" x="66" y={y + 2} width="60" height="5" />
          <rect className="il-bar" x="66" y={y + 11} width="38" height="4" />
          <rect className={i === 0 ? 'il-amb' : 'il-acc'} x="140" y={y + 3} width="40" height="12" />
        </g>
      ))}
      <g className="pg-float"><rect className="il-vio" x="196" y="76" width="26" height="22" /></g>
    </>
  ),
  reply: (
    <>
      <rect className="il-sh" x="36" y="26" width="120" height="44" />
      <rect className="il-card" x="30" y="20" width="120" height="44" />
      <rect className="il-bar" x="40" y="30" width="80" height="6" />
      <rect className="il-bar" x="40" y="42" width="56" height="6" />
      <rect className="il-sh" x="76" y="82" width="132" height="44" />
      <rect className="il-acc" x="70" y="76" width="132" height="44" />
      <rect className="il-ink" x="80" y="86" width="90" height="6" />
      <rect className="il-ink" x="80" y="98" width="60" height="6" />
      <g className="pg-float"><circle className="il-amb" cx="206" cy="38" r="12" /></g>
    </>
  ),
};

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

const cleanInline = (v, max) => String(v ?? '').replace(INLINE_UNSAFE, '').replace(/\s{2,}/g, ' ').trim().slice(0, max);
const cleanBlock = (v, max) => String(v ?? '').replace(BLOCK_UNSAFE, '').trim().slice(0, max);
const toCount = (v) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
};
const validDate = (v) => {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : v;
};

const normalizeReview = (r) => {
  if (!r || typeof r !== 'object') return null;
  const id = String(r.id ?? '');
  if (!SAFE_ID.test(id)) return null;
  const rating = Number(r.rating);
  return {
    id,
    reviewerName: cleanInline(r.reviewerName, NAME_MAX),
    rating: Number.isFinite(rating) ? Math.max(0, Math.min(5, rating)) : 0,
    comment: cleanBlock(r.comment, COMMENT_MAX),
    reply: cleanBlock(r.reply, REPLY_MAX) || null,
    createdAt: validDate(r.createdAt),
    repliedAt: validDate(r.repliedAt),
  };
};

const normalizeList = (content) => {
  const out = [];
  for (const r of content) {
    if (out.length >= MAX_PAGE_SIZE) break;
    const n = normalizeReview(r);
    if (n) out.push(n);
  }
  return out;
};

const normalizeSummary = (s) => {
  if (!s || typeof s !== 'object') return null;
  const avg = Number(s.average);
  return {
    total: toCount(s.total),
    unanswered: toCount(s.unanswered),
    average: Number.isFinite(avg) ? Math.max(0, Math.min(5, avg)) : 0,
  };
};

const matchesQuery = (r, q) =>
  (r.reviewerName && r.reviewerName.toLowerCase().includes(q))
  || (r.comment && r.comment.toLowerCase().includes(q))
  || (r.reply && r.reply.toLowerCase().includes(q))
  || r.id.toLowerCase().includes(q);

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

const Tile = memo(({ icon: Icon, tone = 'em', className = 'h-9 w-9', size = 16 }) => (
  <span className={`pg-tile ${className}`} style={{ background: TONES[tone] || TONES.em }}>
    <Icon size={size} aria-hidden="true" />
  </span>
));

const Empty = memo(({ title, subtitle, icon: Icon = FiBox }) => (
  <div role="status" className="flex flex-col items-center gap-3 text-center">
    <span className="pg-tile h-16 w-16"><Icon size={28} aria-hidden="true" /></span>
    <p className="text-base font-extrabold uppercase">{title}</p>
    <p className="pg-muted max-w-xs text-xs font-semibold">{subtitle}</p>
  </div>
));

const ReviewsIllustration = memo(() => (
  <svg viewBox="0 0 240 180" className="h-40 w-auto sm:h-48" role="presentation" aria-hidden="true" focusable="false">
    <defs>
      <path id="pg-il-star" d="M0 -8 L2.35 -3.2 L7.6 -2.5 L3.8 1.2 L4.7 6.5 L0 4 L-4.7 6.5 L-3.8 1.2 L-7.6 -2.5 L-2.35 -3.2 Z" />
      <path id="pg-il-spark" d="M0 -9 L2.5 -2.5 L9 0 L2.5 2.5 L0 9 L-2.5 2.5 L-9 0 L-2.5 -2.5 Z" />
    </defs>
    <ellipse className="pg-il-blob" cx="120" cy="100" rx="104" ry="70" />
    <rect className="pg-il-shadow" x="53" y="43" width="140" height="92" />
    <rect className="pg-il-card" x="50" y="40" width="140" height="92" />
    <rect className="pg-il-accent" x="62" y="52" width="24" height="24" />
    <circle className="pg-il-ink" cx="74" cy="61" r="4" />
    <path className="pg-il-ink" d="M65 74 C65 66 83 66 83 74 Z" />
    <rect className="pg-il-bar" x="94" y="55" width="58" height="7" />
    <rect className="pg-il-bar" x="94" y="67" width="38" height="6" />
    {STAR_X.map((x) => <use key={x} href="#pg-il-star" className="pg-il-star" x={x} y="94" />)}
    <rect className="pg-il-bar" x="62" y="108" width="116" height="5" />
    <rect className="pg-il-bar" x="62" y="118" width="80" height="5" />
    <g className="pg-float">
      <rect className="pg-il-shadow" x="151" y="105" width="62" height="36" />
      <rect className="pg-il-accent" x="148" y="102" width="62" height="36" />
      <path className="pg-il-accent" d="M158 138 V151 L173 138" />
      <line className="pg-il-cover" x1="160" y1="138" x2="171" y2="138" />
      <circle className="pg-il-ink" cx="164" cy="120" r="3" />
      <circle className="pg-il-ink" cx="179" cy="120" r="3" />
      <circle className="pg-il-ink" cx="194" cy="120" r="3" />
    </g>
    <g className="pg-float-b">
      <use href="#pg-il-spark" className="pg-il-spark-a" transform="translate(30 46)" />
      <use href="#pg-il-spark" className="pg-il-spark-b" transform="translate(214 40) scale(.75)" />
      <use href="#pg-il-spark" className="pg-il-spark-a" transform="translate(222 90) scale(.5)" />
    </g>
    <rect className="pg-il-box" x="24" y="112" width="10" height="10" />
    <circle className="pg-il-accent" cx="40" cy="146" r="5" />
  </svg>
));

const EmptyReviews = memo(({ title, subtitle }) => (
  <div role="status" className="flex flex-col items-center gap-3 text-center">
    <ReviewsIllustration />
    <p className="text-base font-extrabold uppercase">{title}</p>
    <p className="pg-muted max-w-sm text-xs font-semibold leading-relaxed">{subtitle}</p>
  </div>
));

const StatCard = memo(({ label, value, description, icon, tone, onClick, active }) => {
  const body = (
    <>
      <Tile icon={icon} tone={tone} className="h-10 w-10 sm:h-11 sm:w-11" size={20} />
      <div className="min-w-0 max-w-full">
        <p className="pg-muted truncate text-[11px] font-bold uppercase">{label}</p>
        <p className="truncate text-2xl font-extrabold leading-tight tracking-tight tabular-nums">{value}</p>
        <p className="pg-muted truncate text-xs font-semibold">{description}</p>
      </div>
    </>
  );
  const cls = 'pg-card pg-lift flex min-w-0 flex-col items-start gap-2 p-3.5 text-start sm:flex-row sm:items-center sm:gap-3 sm:p-5';
  if (!onClick) return <div className={cls}>{body}</div>;
  return (
    <button type="button" onClick={onClick} aria-pressed={active} className={`${cls} pg-focus w-full`} style={active ? { boxShadow: '4px 4px 0 var(--pg-accent)' } : undefined}>
      {body}
    </button>
  );
});

const StatSkeleton = memo(() => (
  <div className="pg-card flex min-w-0 flex-col items-start gap-2 p-3.5 sm:flex-row sm:items-center sm:gap-3 sm:p-5" aria-hidden="true">
    <div className="pg-sk pg-line h-10 w-10 flex-shrink-0 border-2 sm:h-11 sm:w-11" />
    <div className="min-w-0 w-full flex-1 space-y-2">
      <div className="pg-sk pg-line h-2.5 w-1/2 border" />
      <div className="pg-sk pg-line h-6 w-1/3 border" />
      <div className="pg-sk pg-line h-2 w-2/3 border" />
    </div>
  </div>
));

const SkeletonRow = memo(() => (
  <tr aria-hidden="true">
    <td className="pg-td px-2.5 py-1.5">
      <div className="flex items-center gap-2">
        <div className="pg-sk pg-line h-7 w-7 flex-shrink-0 border-2" />
        <div className="space-y-1.5">
          <div className="pg-sk pg-line h-2.5 w-24 border" />
          <div className="pg-sk pg-line h-2 w-14 border" />
        </div>
      </div>
    </td>
    <td className="pg-td px-2.5 py-1.5"><div className="pg-sk pg-line h-3 w-20 border" /></td>
    <td className="pg-td px-2.5 py-1.5"><div className="pg-sk pg-line h-2.5 w-48 border" /></td>
    <td className="pg-td px-2.5 py-1.5"><div className="pg-sk pg-line h-2.5 w-24 border" /></td>
    <td className="pg-td px-2.5 py-1.5"><div className="pg-sk pg-line h-5 w-20 border-2" /></td>
    <td className="pg-td px-2.5 py-1.5">
      <div className="flex gap-1.5">
        <div className="pg-sk pg-line h-7 w-16 border-2" />
        <div className="pg-sk pg-line h-7 w-7 border-2" />
      </div>
    </td>
  </tr>
));

const SkeletonCard = memo(() => (
  <li className="pg-card space-y-3 p-3.5" aria-hidden="true">
    <div className="flex items-center gap-2.5">
      <div className="pg-sk pg-line h-9 w-9 flex-shrink-0 border-2" />
      <div className="flex-1 space-y-1.5">
        <div className="pg-sk pg-line h-2.5 w-1/2 border" />
        <div className="pg-sk pg-line h-2 w-1/4 border" />
      </div>
    </div>
    <div className="pg-sk pg-line h-3 w-24 border" />
    <div className="pg-sk pg-line h-2.5 w-full border" />
    <div className="pg-sk pg-line h-11 w-full border-2" />
  </li>
));

const SearchBar = memo(({ value, onChange, onClear, text }) => {
  const onKeyDown = (e) => { if (e.key === 'Escape' && value) { e.preventDefault(); onClear(); } };
  return (
    <div role="search" className="pg-field pg-search flex h-11 w-full min-w-0 items-center gap-2 px-3 sm:h-10 lg:max-w-sm">
      <FiSearch size={15} className="flex-shrink-0" aria-hidden="true" />
      <input
        type="text"
        value={value}
        maxLength={SEARCH_MAX}
        placeholder={text.placeholder}
        aria-label={text.label}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="search"
        onChange={onChange}
        onKeyDown={onKeyDown}
        className="min-w-0 flex-1 text-base font-semibold sm:text-sm"
      />
      {value && (
        <button type="button" onClick={onClear} aria-label={text.clear} title={text.clear} className="pg-btn h-7 w-7 flex-shrink-0 !shadow-none">
          <FiX size={12} aria-hidden="true" />
        </button>
      )}
    </div>
  );
});

const Dropdown = memo(({ value, options, onChange, label, icon: Icon, align = 'start', className = '' }) => {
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
        className="pg-field flex h-11 w-full min-w-0 cursor-pointer items-center justify-between gap-2 px-3 text-xs font-bold sm:h-10"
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
          className={`pg-card pg-in pg-scroll absolute top-full z-30 mt-1.5 max-h-60 w-max min-w-full max-w-[80vw] overflow-y-auto ${align === 'end' ? 'end-0' : 'start-0'}`}
        >
          {options.map((o, i) => (
            <button
              key={String(o.value)}
              type="button"
              role="option"
              tabIndex={-1}
              aria-selected={o.value === value}
              data-active={i === active}
              onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(o)}
              className="pg-opt"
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

const SortTh = memo(({ label, active, dir, onClick }) => (
  <th scope="col" className="pg-th" aria-sort={active ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
    <button type="button" onClick={onClick} className="pg-sort inline-flex items-center gap-1 font-extrabold uppercase">
      {label}
      {active && dir === 'asc' ? <FiChevronUp size={13} aria-hidden="true" /> : <FiChevronDown size={13} aria-hidden="true" className={active ? '' : 'opacity-30'} />}
    </button>
  </th>
));

const Pagination = memo(({ page, total, onChange, labels = {}, formatNumber }) => {
  const pages = useMemo(() => pageList(page, total), [page, total]);
  return (
    <nav aria-label={labels.paginationAria || DEFAULT_LABELS.paginationAria} className="flex flex-wrap items-center justify-center gap-1.5">
      <button type="button" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label={labels.prev || DEFAULT_LABELS.prev} className="pg-btn h-10 w-10 sm:h-8 sm:w-8">
        <FiChevronLeft size={14} className="rtl:rotate-180" aria-hidden="true" />
      </button>
      {pages.map((p) => (typeof p === 'string'
        ? <span key={p} className="pg-muted px-1 text-xs font-bold" aria-hidden="true">…</span>
        : (
          <button key={p} type="button" onClick={() => onChange(p)} aria-current={p === page ? 'page' : undefined} className="pg-btn h-10 min-w-[40px] px-2 text-xs tabular-nums sm:h-8 sm:min-w-[32px]">
            {formatNumber(p)}
          </button>
        )))}
      <button type="button" disabled={page >= total} onClick={() => onChange(page + 1)} aria-label={labels.next || DEFAULT_LABELS.next} className="pg-btn h-10 w-10 sm:h-8 sm:w-8">
        <FiChevronRight size={14} className="rtl:rotate-180" aria-hidden="true" />
      </button>
    </nav>
  );
});

const Overlay = memo(({ onClose, children, sheet = true }) => {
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
    <div ref={ref} className={`fixed inset-0 z-[1000] flex justify-center ${sheet ? 'items-end p-0 sm:items-center sm:p-4' : 'items-center p-3 sm:p-4'}`}>
      <div className="pg-fade absolute inset-0 bg-black/60" onClick={onClose} aria-hidden="true" />
      {children}
    </div>
  );
});

const FilterOption = memo(({ value, label, active, hex, onSelect }) => {
  const click = useCallback(() => onSelect(value), [onSelect, value]);
  const style = useMemo(() => (active ? { background: hex, color: INK } : undefined), [active, hex]);
  return (
    <button type="button" aria-pressed={active} onClick={click} style={style} className="pg-btn h-10 max-w-full px-3 text-[11px] sm:h-9">
      <span className="truncate">{label}</span>
      {active && <FiCheck size={12} aria-hidden="true" />}
    </button>
  );
});

const FilterSection = memo(({ group }) => {
  const { id, title, hex, options, value, onChange } = group;
  const style = useMemo(() => ({ borderInlineStart: `6px solid ${hex}` }), [hex]);
  const dot = useMemo(() => ({ background: hex }), [hex]);
  return (
    <fieldset className="pg-gray pg-dot p-3" style={style}>
      <legend className="sr-only">{title}</legend>
      <div className="mb-2 flex items-center gap-2">
        <span className="pg-line block h-3 w-3 flex-shrink-0 border-2" style={dot} aria-hidden="true" />
        <p id={`flt-${id}`} className="text-[11px] font-extrabold uppercase">{title}</p>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <FilterOption key={String(o.value)} value={o.value} label={o.label} active={value === o.value} hex={hex} onSelect={onChange} />
        ))}
      </div>
    </fieldset>
  );
});

const FilterPanel = memo(({ title, note, groups, onReset, onClose, labels = {} }) => {
  useEscape(onClose);
  useBodyLock();
  const ref = useRef(null);
  useLayoutEffect(() => {
    if (prefersReduced() || !ref.current) return undefined;
    const tween = gsap.fromTo(ref.current, { xPercent: 12, autoAlpha: 0 }, { xPercent: 0, autoAlpha: 1, duration: 0.24, ease: 'power3.out', clearProps: 'transform,opacity,visibility' });
    return () => { tween.kill(); };
  }, []);
  return (
    <div className="fixed inset-0 z-[1000] flex justify-end">
      <div className="pg-fade absolute inset-0 bg-black/60" onClick={onClose} aria-hidden="true" />
      <aside ref={ref} role="dialog" aria-modal="true" aria-label={title} style={SAFE_AREA_STYLE} className="pg-card relative flex h-full w-full max-w-sm flex-col border-y-0 border-e-0 !shadow-none">
        <div className="pg-gray pg-line flex items-center justify-between gap-3 border-b-2 px-5 py-4">
          <h3 className="text-sm font-extrabold uppercase">{title}</h3>
          <button type="button" onClick={onClose} aria-label={labels.close || DEFAULT_LABELS.close} className="pg-btn h-10 w-10"><FiX size={15} aria-hidden="true" /></button>
        </div>
        <div data-lenis-prevent className="pg-scroll flex-1 space-y-3 overflow-y-auto p-4">
          {note && <p className="pg-muted text-xs font-semibold">{note}</p>}
          {groups.map((g) => <FilterSection key={g.id} group={g} />)}
        </div>
        <div className="pg-line grid grid-cols-2 gap-2.5 border-t-2 p-4">
          <button type="button" onClick={onReset} className="pg-btn h-11 text-xs uppercase">{labels.reset || DEFAULT_LABELS.reset}</button>
          <button type="button" onClick={onClose} className="pg-btn pg-btn-a h-11 text-xs uppercase">{labels.apply || DEFAULT_LABELS.apply}</button>
        </div>
      </aside>
    </div>
  );
});

const Stars = memo(({ value, size = 14 }) => {
  const number = Number(value) || 0;
  const full = Math.max(0, Math.min(5, Math.round(number)));
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={`${number.toFixed(1)} / 5`}>
      {STAR_LIST.map((n) => (
        <FiStar key={n} size={size} aria-hidden="true" className={n <= full ? 'pg-star-on fill-current' : 'pg-star-off'} />
      ))}
    </span>
  );
});

const StatusPill = memo(({ replied, t }) => (
  <span className="pg-chip">
    <span className={`pg-line h-2 w-2 border ${replied ? 'bg-emerald-500' : 'bg-amber-400'}`} />
    {replied ? t.status.replied : t.status.pending}
  </span>
));

const GuideArt = memo(({ kind, className = '' }) => (
  <svg viewBox="0 0 240 140" className={className} role="presentation" aria-hidden="true" focusable="false">
    <ellipse className="il-blob" cx="120" cy="76" rx="108" ry="58" />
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
    <Overlay onClose={onClose}>
      <div data-panel role="dialog" aria-modal="true" aria-label={x.title} style={SAFE_AREA_STYLE} className="pg-card relative flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden">
        <div className="pg-gray pg-line flex flex-shrink-0 items-center justify-between gap-3 border-b-2 px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <Tile icon={FiCompass} tone="em" />
            <div className="min-w-0">
              <h3 className="truncate text-sm font-extrabold uppercase">{x.title}</h3>
              <p className="pg-muted text-[11px] font-bold tabular-nums">{tpl(x.stepOf, { n: step + 1, total })}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label={x.close} className="pg-btn h-10 w-10 flex-shrink-0"><FiX size={15} aria-hidden="true" /></button>
        </div>

        <div data-lenis-prevent className="pg-scroll min-h-0 flex-1 overflow-y-auto">
          <div key={s.key} className="pg-in grid gap-0 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
            <div className="pg-gray pg-line flex items-center justify-center border-b-2 p-4 md:border-b-0 md:border-e-2">
              <GuideArt kind={s.art} className="h-36 w-auto max-w-full sm:h-48 md:h-60" />
            </div>
            <div className="space-y-4 p-4 sm:p-5">
              <div className="flex items-center gap-2.5">
                <Tile icon={Icon} tone={s.tone} className="h-10 w-10" size={18} />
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

const CELL = 'pg-td px-2.5 py-1.5 whitespace-nowrap';

const Avatar = memo(({ name, className }) => (
  <span className={`pg-tile text-xs font-extrabold uppercase ${className}`} style={{ background: TONES.ro }}>
    {Array.from(name.trim())[0] || '?'}
  </span>
));

const ReviewRow = memo(({ review, t, fm, onOpen }) => {
  const name = review.reviewerName || t.customer;
  const replied = !!review.reply;
  const open = useCallback(() => onOpen(review), [onOpen, review]);
  return (
    <tr className="pg-tr">
      <td className={CELL}>
        <div className="flex items-center gap-2">
          <Avatar name={name} className="h-7 w-7" />
          <div className="min-w-0 leading-tight">
            <p className="max-w-[160px] truncate text-xs font-extrabold uppercase">{name}</p>
            <p className="pg-muted font-mono text-[10px] font-semibold">#{shortId(review.id)}</p>
          </div>
        </div>
      </td>
      <td className={CELL}><Stars value={review.rating} size={12} /></td>
      <td className="pg-td max-w-[280px] px-2.5 py-1.5">
        <p className={`truncate text-xs font-semibold ${review.comment ? '' : 'pg-muted'}`}>{review.comment || t.row.noComment}</p>
      </td>
      <td className={CELL}>
        <p className="text-[11px] font-bold leading-tight">
          {fmt(fm.date, review.createdAt)} <span className="pg-muted text-[10px] font-semibold">{fmt(fm.time, review.createdAt)}</span>
        </p>
      </td>
      <td className={CELL}><StatusPill replied={replied} t={t} /></td>
      <td className={CELL}>
        <div className="flex items-center gap-1.5">
          {!replied && (
            <button type="button" onClick={open} className="pg-btn pg-btn-a h-8 px-2.5 text-[10px] uppercase">
              <FiMessageSquare size={12} aria-hidden="true" /> {t.row.reply}
            </button>
          )}
          <button type="button" title={t.row.details} aria-label={t.row.details} onClick={open} className="pg-btn h-8 w-8">
            <FiInfo size={13} aria-hidden="true" />
          </button>
        </div>
      </td>
    </tr>
  );
});

const ReviewCard = memo(({ review, t, fm, onOpen }) => {
  const name = review.reviewerName || t.customer;
  const replied = !!review.reply;
  const open = useCallback(() => onOpen(review), [onOpen, review]);
  return (
    <li className="pg-card space-y-3 p-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <Avatar name={name} className="h-9 w-9" />
          <div className="min-w-0 leading-tight">
            <p className="truncate text-xs font-extrabold uppercase">{name}</p>
            <p className="pg-muted font-mono text-[10px] font-semibold">#{shortId(review.id)}</p>
          </div>
        </div>
        <StatusPill replied={replied} t={t} />
      </div>
      <div className="flex items-center justify-between gap-2">
        <Stars value={review.rating} size={14} />
        <span className="pg-muted text-[11px] font-bold">{fmt(fm.date, review.createdAt)}</span>
      </div>
      <p className={`line-clamp-3 break-words text-sm font-semibold leading-6 ${review.comment ? '' : 'pg-muted'}`}>{review.comment || t.row.noComment}</p>
      <div className="flex gap-2">
        {!replied && (
          <button type="button" onClick={open} className="pg-btn pg-btn-a h-11 flex-1 text-xs uppercase">
            <FiMessageSquare size={14} aria-hidden="true" /> {t.row.reply}
          </button>
        )}
        <button type="button" onClick={open} className={`pg-btn h-11 text-xs uppercase ${replied ? 'flex-1' : 'px-4'}`}>
          <FiInfo size={14} aria-hidden="true" /> {t.row.details}
        </button>
      </div>
    </li>
  );
});

const ReviewModal = memo(({ review, busy, t, fm, onClose, onSave, onDelete }) => {
  useEscape(onClose);
  const d = t.details;
  const hasReply = !!review.reply;
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const composing = !hasReply || editing;
  const name = review.reviewerName || t.customer;

  const startEdit = () => { setText(review.reply || ''); setEditing(true); };
  const cancelEdit = () => { setEditing(false); setText(''); };
  const applyTemplate = (value) => setText(cleanBlock(value, REPLY_MAX));
  const submit = async (e) => {
    e?.preventDefault();
    const value = cleanBlock(text, REPLY_MAX);
    if (!value || busy) return;
    const ok = await onSave(review, value);
    if (ok) { setEditing(false); setText(''); }
  };
  const onKeyDown = (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit(e);
  };

  return (
    <Overlay onClose={onClose}>
      <div data-panel role="dialog" aria-modal="true" aria-label={d.title} style={SAFE_AREA_STYLE} className="pg-card relative flex max-h-[94vh] w-full max-w-md flex-col overflow-hidden">
        <div className="pg-gray pg-line flex flex-shrink-0 items-center justify-between gap-3 border-b-2 px-4 py-3.5 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <Tile icon={FiStar} tone="am" />
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold uppercase">{d.title}</h3>
              <p className="pg-muted mt-1 font-mono text-[10px] font-bold">#{shortId(review.id)}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label={DEFAULT_LABELS.close} className="pg-btn h-10 w-10 flex-shrink-0"><FiX size={15} aria-hidden="true" /></button>
        </div>

        <div data-lenis-prevent className="pg-scroll min-h-0 flex-1 space-y-4 overflow-y-auto overflow-x-hidden px-4 py-4 sm:px-5">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="pg-gray pg-dot min-w-0 p-3">
              <p className="pg-muted mb-1 text-[10px] font-bold uppercase">{d.customer}</p>
              <p className="truncate text-xs font-extrabold">{name}</p>
            </div>
            <div className="pg-gray pg-dot min-w-0 p-3">
              <p className="pg-muted mb-1 text-[10px] font-bold uppercase">{d.date}</p>
              <p className="truncate text-xs font-extrabold">{fmt(fm.full, review.createdAt)}</p>
            </div>
          </div>

          <div className="pg-card overflow-hidden !shadow-none">
            <div className="pg-gray pg-line flex items-center justify-between gap-2 border-b-2 px-3.5 py-2.5">
              <p className="text-[11px] font-extrabold uppercase">{d.comment}</p>
              <Stars value={review.rating} size={14} />
            </div>
            <p className={`whitespace-pre-wrap break-words px-3.5 py-3 text-sm font-semibold leading-6 ${review.comment ? '' : 'pg-muted'}`}>
              {review.comment || t.row.noComment}
            </p>
          </div>

          {hasReply && !editing && (
            <div className="pg-sub p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase">
                  <FiMessageSquare size={12} aria-hidden="true" /> {d.yourReply}
                </p>
                <span className="pg-muted text-[10px] font-bold">{fmt(fm.full, review.repliedAt)}</span>
              </div>
              <p className="mt-1.5 whitespace-pre-wrap break-words text-sm font-semibold leading-6">{review.reply}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" disabled={busy} onClick={startEdit} className="pg-btn h-10 flex-1 px-3 text-[11px] uppercase sm:h-9 sm:flex-none">
                  <FiEdit2 size={12} aria-hidden="true" /> {d.edit}
                </button>
                <button type="button" disabled={busy} onClick={() => onDelete(review)} className="pg-btn pg-btn-danger h-10 flex-1 px-3 text-[11px] uppercase sm:h-9 sm:flex-none">
                  <FiTrash2 size={12} aria-hidden="true" /> {d.remove}
                </button>
              </div>
            </div>
          )}

          {composing && (
            <form id="review-reply-form" onSubmit={submit} className="space-y-2.5">
              <label htmlFor="review-reply" className="text-[11px] font-extrabold uppercase">{d.replyLabel}</label>
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={d.quick}>
                {d.templates.map((tp) => (
                  <button key={tp.label} type="button" disabled={busy} onClick={() => applyTemplate(tp.text)} className="pg-btn h-9 px-2.5 text-[11px]">
                    {tp.label}
                  </button>
                ))}
              </div>
              <textarea
                id="review-reply"
                autoFocus
                value={text}
                rows={4}
                maxLength={REPLY_MAX}
                disabled={busy}
                placeholder={d.placeholder}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={onKeyDown}
                className="pg-field w-full resize-y p-3 text-base font-semibold outline-none sm:text-sm"
              />
              <div className="flex items-center justify-between gap-2">
                <p className="pg-muted text-[10px] font-bold">{d.publicNote}</p>
                <span className="pg-muted flex-shrink-0 text-[10px] font-bold tabular-nums">{text.length}/{REPLY_MAX}</span>
              </div>
            </form>
          )}
        </div>

        <div className="pg-line flex flex-shrink-0 flex-wrap gap-2.5 border-t-2 px-4 py-3.5 sm:px-5">
          {composing && (
            <>
              {editing && (
                <button type="button" disabled={busy} onClick={cancelEdit} className="pg-btn h-11 min-w-[110px] flex-1 text-xs uppercase">{t.cancel}</button>
              )}
              <button type="submit" form="review-reply-form" disabled={busy || !text.trim()} className="pg-btn pg-btn-a h-11 min-w-[110px] flex-1 text-xs uppercase">
                <FiSend size={13} aria-hidden="true" className="rtl:-scale-x-100" /> {hasReply ? d.save : d.send}
              </button>
            </>
          )}
          <button type="button" onClick={onClose} className="pg-btn h-11 px-4 text-xs uppercase">{DEFAULT_LABELS.close}</button>
        </div>
      </div>
    </Overlay>
  );
});

const ShopReviews = () => {
  const darkMode = useDarkMode();
  const { language, dir, font, L, fm } = useShopLocale();
  const lang = language === 'ar' ? 'ar' : 'en';
  const t = TEXT[lang];
  const nf = fm.number;
  const avgFmt = useMemo(
    () => new Intl.NumberFormat(nf.resolvedOptions().locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    [nf],
  );

  useSmoothScroll();

  const pageRef = useRef(null);
  const tRef = useRef(t);
  const lRef = useRef(L);
  useEffect(() => { tRef.current = t; }, [t]);
  useEffect(() => { lRef.current = L; }, [L]);

  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState(null);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [tab, setTab] = useState('all');
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [sortBy, setSortBy] = useState('newest');
  const [ratingFilter, setRatingFilter] = useState('all');
  const [commentFilter, setCommentFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [showFilterPanel, setShowFilterPanel] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false);

  const queryRef = useRef({ tab, page, size: rowsPerPage, sort: sortBy, rating: ratingFilter, search });
  useEffect(() => {
    queryRef.current = { tab, page, size: rowsPerPage, sort: sortBy, rating: ratingFilter, search };
  }, [tab, page, rowsPerPage, sortBy, ratingFilter, search]);
  const abortRef = useRef(null);
  const busyRef = useRef(false);
  const mountedRef = useRef(true);
  const summaryLoadedRef = useRef(false);
  const searchRef = useRef('');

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

  const fetchData = useCallback(async ({ silent = false, withSummary = true, query: override } = {}) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const { signal } = controller;
    const live = () => !signal.aborted && mountedRef.current;
    if (!silent) setLoading(true);
    const q = override || queryRef.current;
    const params = {
      page: Math.max(0, Math.floor(q.page) - 1),
      size: Math.min(MAX_PAGE_SIZE, Math.max(1, Math.floor(q.size))),
      sort: SORT_VALUES.includes(q.sort) ? q.sort : 'newest',
    };
    if (q.rating !== 'all' && STAR_LIST.includes(q.rating)) params.rating = q.rating;
    if (q.tab === 'answered') params.replied = true;
    else if (q.tab === 'unanswered') params.replied = false;
    if (q.search) params.search = q.search;

    const listTask = api.get(BASE, { params, signal }).then((res) => {
      if (!live()) return;
      const data = res.data;
      const content = Array.isArray(data?.content) ? data.content : [];
      const pages = toCount(data?.totalPages);
      if (!content.length && q.page > 1) {
        setPage(Math.max(1, pages));
        return;
      }
      setItems(normalizeList(content));
      setTotalItems(toCount(data?.totalElements));
      setTotalPages(pages);
      setLastUpdated(new Date());
      setLoading(false);
    }).catch((err) => {
      if (!live()) return;
      setLoading(false);
      if (!silent) toast({ icon: 'error', title: tRef.current.toasts.loadFail, text: errText(err) });
    });

    const tasks = [listTask];
    if (withSummary || !summaryLoadedRef.current) {
      tasks.push(api.get(`${BASE}/summary`, { signal }).then((res) => {
        if (!live()) return;
        const normalized = normalizeSummary(res.data);
        if (normalized) {
          setSummary(normalized);
          summaryLoadedRef.current = true;
        }
      }).catch(() => {}));
    }

    await Promise.all(tasks);
    if (live()) setLoading(false);
  }, []);

  useEffect(() => {
    fetchData({ withSummary: !summaryLoadedRef.current, query: { tab, page, size: rowsPerPage, sort: sortBy, rating: ratingFilter, search } });
  }, [fetchData, tab, page, rowsPerPage, sortBy, ratingFilter, search]);

  useEffect(() => {
    const iv = setInterval(() => { if (!document.hidden) fetchData({ silent: true }); }, POLL_MS);
    const onVisible = () => { if (!document.hidden) fetchData({ silent: true }); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(iv);
      document.removeEventListener('visibilitychange', onVisible);
      abortRef.current?.abort();
    };
  }, [fetchData]);

  useEffect(() => {
    const id = setTimeout(() => {
      const next = query.trim();
      if (searchRef.current === next) return;
      searchRef.current = next;
      setSearch(next);
      setPage(1);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(id);
  }, [query]);

  const adjustUnanswered = useCallback((delta) => {
    setSummary((s) => (s ? { ...s, unanswered: Math.max(0, s.unanswered + delta) } : s));
  }, []);

  const saveReply = useCallback(async (review, text) => {
    const value = cleanBlock(text, REPLY_MAX);
    if (busyRef.current || !value || !SAFE_ID.test(String(review.id))) return false;
    busyRef.current = true;
    setBusy(true);
    const isEdit = !!review.reply;
    try {
      const url = `${BASE}/${encodeURIComponent(review.id)}/reply`;
      const { data } = isEdit ? await api.put(url, { reply: value }) : await api.post(url, { reply: value });
      const updated = normalizeReview(data) || { ...review, reply: value, repliedAt: new Date().toISOString() };
      setSelected(updated);
      setItems((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
      if (!isEdit) adjustUnanswered(-1);
      toast({ icon: 'success', title: isEdit ? tRef.current.toasts.updated : tRef.current.toasts.sent });
      if (queryRef.current.tab !== 'all') fetchData({ silent: true, withSummary: false });
      return true;
    } catch (err) {
      toast({ icon: 'error', title: tRef.current.toasts.failed, text: errText(err) });
      return false;
    } finally {
      busyRef.current = false;
      if (mountedRef.current) setBusy(false);
    }
  }, [adjustUnanswered, fetchData]);

  const deleteReply = useCallback(async (review) => {
    if (busyRef.current || !SAFE_ID.test(String(review.id))) return;
    const c = tRef.current.confirm;
    let isConfirmed = false;
    try {
      ({ isConfirmed } = await confirmDialog({
        title: c.title,
        text: c.text,
        icon: 'warning',
        confirmButtonText: c.button,
        cancelButtonText: lRef.current.table.cancel,
        confirmButtonColor: '#ef4444',
      }));
    } catch {
      toast({ icon: 'error', title: tRef.current.toasts.confirmFail });
      return;
    }
    if (!isConfirmed) return;
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      await api.delete(`${BASE}/${encodeURIComponent(review.id)}/reply`);
      const cleared = { reply: null, repliedAt: null };
      setSelected((s) => (s && s.id === review.id ? { ...s, ...cleared } : s));
      setItems((prev) => prev.map((i) => (i.id === review.id ? { ...i, ...cleared } : i)));
      adjustUnanswered(1);
      toast({ icon: 'success', title: tRef.current.toasts.deleted });
      if (queryRef.current.tab !== 'all') fetchData({ silent: true, withSummary: false });
    } catch (err) {
      toast({ icon: 'error', title: tRef.current.toasts.failed, text: errText(err) });
    } finally {
      busyRef.current = false;
      if (mountedRef.current) setBusy(false);
    }
  }, [adjustUnanswered, fetchData]);

  const onQueryChange = useCallback((e) => setQuery(cleanInline(e.target.value, SEARCH_MAX).replace(/^\s+/, '')), []);
  const clearQuery = useCallback(() => setQuery(''), []);
  const changeTab = useCallback((v) => { setTab(v); setPage(1); }, []);
  const changeRows = useCallback((v) => { setRowsPerPage(Number(v)); setPage(1); }, []);
  const changeSort = useCallback((v) => { setSortBy(v); setPage(1); }, []);
  const changeRating = useCallback((v) => { setRatingFilter(v); setPage(1); }, []);
  const toggleDateSort = useCallback(() => { setSortBy((s) => (s === 'newest' ? 'oldest' : 'newest')); setPage(1); }, []);
  const toggleRatingSort = useCallback(() => { setSortBy((s) => (s === 'highest' ? 'lowest' : 'highest')); setPage(1); }, []);
  const resetFilters = useCallback(() => {
    setSortBy('newest');
    setRatingFilter('all');
    setCommentFilter('all');
    setTab('all');
    setPage(1);
  }, []);
  const openFilter = useCallback(() => setShowFilterPanel(true), []);
  const closeFilter = useCallback(() => setShowFilterPanel(false), []);
  const openGuide = useCallback(() => setGuideOpen(true), []);
  const closeGuide = useCallback(() => setGuideOpen(false), []);
  const openReview = useCallback((r) => setSelected(r), []);
  const closeReview = useCallback(() => setSelected(null), []);
  const refresh = useCallback(() => fetchData(), [fetchData]);
  const showAll = useCallback(() => changeTab('all'), [changeTab]);
  const showUnanswered = useCallback(() => changeTab('unanswered'), [changeTab]);
  const showAnswered = useCallback(() => changeTab('answered'), [changeTab]);

  const deferredQuery = useDeferredValue(query);
  const visibleItems = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    if (!q && commentFilter === 'all') return items;
    return items.filter((r) => (
      (commentFilter === 'all' || (commentFilter === 'with' ? !!r.comment : !r.comment))
      && (!q || matchesQuery(r, q))
    ));
  }, [items, deferredQuery, commentFilter]);

  const total = summary?.total ?? 0;
  const unanswered = summary?.unanswered ?? 0;
  const answered = Math.max(0, total - unanswered);
  const counts = useMemo(() => ({ all: total, unanswered, answered }), [total, unanswered, answered]);
  const summaryReady = summary !== null;

  const statCards = useMemo(() => [
    { key: 'total', label: t.stats.total.label, value: nf.format(total), description: t.stats.total.desc, icon: FiStar, tone: 'am', onClick: showAll, active: tab === 'all' },
    { key: 'average', label: t.stats.average.label, value: avgFmt.format(summary?.average || 0), description: t.stats.average.desc, icon: FiBarChart2, tone: 'vi' },
    { key: 'unanswered', label: t.stats.unanswered.label, value: nf.format(unanswered), description: t.stats.unanswered.desc, icon: FiClock, tone: 'ro', onClick: showUnanswered, active: tab === 'unanswered' },
    { key: 'answered', label: t.stats.answered.label, value: nf.format(answered), description: t.stats.answered.desc, icon: FiCheckCircle, tone: 'em', onClick: showAnswered, active: tab === 'answered' },
  ], [t, nf, avgFmt, summary, total, unanswered, answered, tab, showAll, showUnanswered, showAnswered]);

  const filterGroups = useMemo(() => [
    { id: 'sort', title: t.filter.sortBy, hex: GROUP_COLORS.sort, options: SORT_VALUES.map((v) => ({ value: v, label: t.sort[v] })), value: sortBy, onChange: changeSort },
    {
      id: 'rating',
      title: t.filter.rating,
      hex: GROUP_COLORS.rating,
      options: RATING_VALUES.map((v) => ({ value: v, label: v === 'all' ? t.filter.allRatings : tpl(t.filter.stars, { n: nf.format(v) }) })),
      value: ratingFilter,
      onChange: changeRating,
    },
    { id: 'reply', title: t.filter.replyStatus, hex: GROUP_COLORS.reply, options: TABS.map((v) => ({ value: v, label: t.tabs[v] })), value: tab, onChange: changeTab },
    { id: 'comment', title: t.filter.comment, hex: GROUP_COLORS.comment, options: COMMENT_VALUES.map((v) => ({ value: v, label: t.filter.commentOptions[v] })), value: commentFilter, onChange: setCommentFilter },
  ], [t, nf, sortBy, ratingFilter, tab, commentFilter, changeSort, changeRating, changeTab]);

  const sortOptions = useMemo(() => SORT_VALUES.map((v) => ({ value: v, label: t.sort[v] })), [t]);
  const rowsLabel = L.table.rows || DEFAULT_LABELS.rows;
  const rowOptions = useMemo(
    () => ROW_OPTIONS.map((n) => ({ value: n, label: tpl(rowsLabel, { n: nf.format(n) }) })),
    [rowsLabel, nf],
  );
  const rowsAria = tpl(rowsLabel, { n: '' }).trim() || undefined;

  const skeletonRows = useMemo(() => Array.from({ length: Math.min(rowsPerPage, 8) }, (_, i) => i), [rowsPerPage]);
  const activeFilterCount = (ratingFilter !== 'all') + (sortBy !== 'newest') + (commentFilter !== 'all') + (tab !== 'all');
  const from = totalItems ? (page - 1) * rowsPerPage + 1 : 0;
  const to = Math.min(page * rowsPerPage, totalItems);
  const narrowing = deferredQuery.trim().length > 0 || commentFilter !== 'all';
  const showSkeleton = loading && items.length === 0;
  const isEmpty = !showSkeleton && visibleItems.length === 0;

  return (
    <div ref={pageRef} dir={dir} lang={language} style={font} className="pg mt-16 min-h-screen overflow-x-hidden py-5 text-start sm:py-6 lg:ps-52">
      {STYLE_EL}
      <Toaster darkMode={darkMode} />

      <div key={language} className="mx-auto max-w-7xl space-y-4 px-3 sm:space-y-6 sm:px-6">
        <div data-intro className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <header className="min-w-0 px-0.5">
            <h1 className="text-2xl font-extrabold leading-[1.15] tracking-tight sm:text-4xl">{t.title}</h1>
            <p className="pg-muted mt-2 text-sm font-medium">{t.subtitle}</p>
            {lastUpdated && (
              <p className="pg-muted mt-1 text-[11px] font-bold" role="status" aria-live="polite">
                {tpl(L.table.lastUpdated, { time: fmt(fm.time, lastUpdated) })}
              </p>
            )}
          </header>
          <button type="button" onClick={refresh} aria-label={L.table.refresh} title={L.table.refresh} className="pg-btn h-11 self-start px-3 text-xs uppercase md:h-10">
            <FiRefreshCw size={14} className={loading ? 'animate-spin motion-reduce:animate-none' : ''} aria-hidden="true" /> {L.table.refresh}
          </button>
        </div>

        <AnnouncementStrip x={t.guide} onOpen={openGuide} />

        <div data-intro className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4 xl:gap-5" aria-busy={!summaryReady}>
          {summaryReady
            ? statCards.map(({ key, ...s }) => <StatCard key={key} {...s} />)
            : STAT_SKELETONS.map((i) => <StatSkeleton key={i} />)}
        </div>

        <section data-intro className="pg-card">
          <div className="pg-line relative z-20 flex flex-col gap-2.5 border-b-2 p-3 sm:p-4 lg:flex-row lg:items-center lg:justify-between">
            <SearchBar value={query} onChange={onQueryChange} onClear={clearQuery} text={t.search} />
            <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 sm:flex sm:flex-wrap sm:gap-2.5">
              <Dropdown value={sortBy} options={sortOptions} onChange={changeSort} label={t.filter.sortBy} icon={FiList} className="sm:min-w-[170px]" />
              <Dropdown value={rowsPerPage} options={rowOptions} onChange={changeRows} label={rowsAria} align="end" className="sm:min-w-[120px]" />
              <button type="button" onClick={openFilter} className="pg-btn relative h-11 px-3 text-xs uppercase sm:h-10">
                <FiFilter size={14} aria-hidden="true" /> <span className="hidden sm:inline">{L.table.filter}</span>
                {activeFilterCount > 0 && (
                  <span className="pg-line absolute -top-2 -end-2 grid h-5 w-5 place-items-center border-2 bg-[var(--pg-btn)] text-[10px] font-extrabold text-[var(--pg-on)]">{nf.format(activeFilterCount)}</span>
                )}
              </button>
            </div>
          </div>

          <div role="tablist" aria-label={t.tabsAria} data-lenis-prevent className="pg-line pg-scroll flex gap-2 overflow-x-auto border-b-2 px-3 py-2.5 sm:px-4">
            {TABS.map((s) => (
              <button key={s} type="button" role="tab" aria-selected={tab === s} onClick={() => changeTab(s)} className="pg-btn h-10 flex-shrink-0 px-3 text-xs uppercase sm:h-9">
                {t.tabs[s]}
                <span className="tabular-nums opacity-80">{summaryReady ? nf.format(counts[s] || 0) : '…'}</span>
              </button>
            ))}
          </div>

          <div aria-busy={loading}>
            {showSkeleton && (
              <>
                <ul className="space-y-3 p-3 md:hidden">{MOBILE_SKELETONS.map((i) => <SkeletonCard key={i} />)}</ul>
                <div className="hidden md:block">
                  <table className="w-full min-w-[860px] border-separate border-spacing-0 text-start">
                    <tbody>{skeletonRows.map((i) => <SkeletonRow key={i} />)}</tbody>
                  </table>
                </div>
              </>
            )}

            {isEmpty && (
              <div className="px-6 py-12 sm:py-16">
                {narrowing && items.length > 0
                  ? <Empty icon={FiSearch} title={t.search.none} subtitle={t.search.noneHint} />
                  : <EmptyReviews title={t.empty.title} subtitle={t.empty.subtitle} />}
              </div>
            )}

            {!showSkeleton && !isEmpty && (
              <>
                <ul className="space-y-3 p-3 md:hidden">
                  {visibleItems.map((r) => <ReviewCard key={r.id} review={r} t={t} fm={fm} onOpen={openReview} />)}
                </ul>
                <div data-lenis-prevent className="pg-scroll hidden max-h-[68vh] overflow-auto md:block">
                  <table className="w-full min-w-[860px] border-separate border-spacing-0 text-start">
                    <thead className="sticky top-0 z-10">
                      <tr>
                        <th scope="col" className="pg-th">{t.columns.customer}</th>
                        <SortTh label={t.columns.rating} active={sortBy === 'highest' || sortBy === 'lowest'} dir={sortBy === 'lowest' ? 'asc' : 'desc'} onClick={toggleRatingSort} />
                        <th scope="col" className="pg-th">{t.columns.review}</th>
                        <SortTh label={t.columns.date} active={sortBy === 'newest' || sortBy === 'oldest'} dir={sortBy === 'oldest' ? 'asc' : 'desc'} onClick={toggleDateSort} />
                        <th scope="col" className="pg-th">{t.columns.status}</th>
                        <th scope="col" className="pg-th">{t.columns.actions}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleItems.map((r) => <ReviewRow key={r.id} review={r} t={t} fm={fm} onOpen={openReview} />)}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>

          {totalItems > 0 && (
            <div className="pg-gray pg-line flex flex-col items-center justify-between gap-3 border-t-2 px-4 py-3 sm:flex-row">
              <p className="pg-muted text-xs font-bold">
                {renderTpl(L.table.showing || DEFAULT_LABELS.showing, {
                  range: <b className="tabular-nums">{nf.format(from)}–{nf.format(to)}</b>,
                  total: <b className="tabular-nums">{nf.format(totalItems)}</b>,
                  unit: t.unit,
                })}
              </p>
              {totalPages > 1 && <Pagination page={page} total={totalPages} onChange={setPage} labels={L.table} formatNumber={nf.format} />}
            </div>
          )}
        </section>
      </div>

      {selected && (
        <ReviewModal
          key={selected.id}
          review={selected}
          busy={busy}
          t={t}
          fm={fm}
          onClose={closeReview}
          onSave={saveReply}
          onDelete={deleteReply}
        />
      )}

      {showFilterPanel && (
        <FilterPanel title={t.filter.title} note={t.filter.note} groups={filterGroups} onReset={resetFilters} onClose={closeFilter} labels={L.table} />
      )}

      {guideOpen && <GuideModal x={t.guide} lang={lang} onClose={closeGuide} />}
    </div>
  );
};

export default memo(ShopReviews);