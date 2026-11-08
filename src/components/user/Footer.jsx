import React, { memo, useMemo, useState, useEffect, useRef, useCallback, useId } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { FiX } from 'react-icons/fi';
import { FaFacebookF, FaInstagram, FaWhatsapp } from 'react-icons/fa';
import {
  RiHome3Line, RiToolsLine, RiPriceTag3Line, RiTruckLine, RiStore2Line,
} from 'react-icons/ri';
import logo from '../../common/images/tech-restore-logo.webp';
import { useAppLanguage, languageDirection } from '../../common/utils/useAppLanguage';
import enTranslations from '../../locales/en/translation.json';
import arTranslations from '../../locales/ar/translation.json';
import frTranslations from '../../locales/fr/translation.json';

const FOOTER_TRANSLATIONS = { en: enTranslations.footer, ar: arTranslations.footer, fr: frTranslations.footer };

const FOOTER_PATHS = {
  name: 'brand.name',
  tagline: 'brand.tagline',
  description: 'brand.description',
  followUs: 'social.title',
  facebook: 'social.facebook',
  instagram: 'social.instagram',
  quickLinks: 'quickLinks.title',
  home: 'quickLinks.home',
  repair: 'quickLinks.repair',
  offers: 'quickLinks.offers',
  trackOrder: 'quickLinks.trackOrder',
  shops: 'quickLinks.shops',
  email: 'contact.email',
  copyright: 'bottomBar.copyright',
  privacy: 'bottomBar.privacyPolicy',
  terms: 'bottomBar.termsOfService',
  cookies: 'bottomBar.cookiePolicy',
  close: 'bottomBar.close',
};

const LOCAL_FOOTER = {
  en: { close: 'Close', customerService: 'Customer service', whatsapp: 'WhatsApp', repair: 'Repair', offers: 'Offers' },
  ar: { close: 'إغلاق', customerService: 'خدمة العملاء', whatsapp: 'واتساب', repair: 'الإصلاح', offers: 'العروض' },
  fr: { close: 'Fermer', customerService: 'Service client', whatsapp: 'WhatsApp', repair: 'Réparation', offers: 'Offres' },
};

const FOOTER_KEYS = Array.from(new Set([...Object.keys(FOOTER_PATHS), ...Object.keys(LOCAL_FOOTER.en)]));

const readPath = (obj, path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);
const asString = (v) => (typeof v === 'string' && v ? v : '');

const getFooterTranslation = (language, key) => {
  const path = FOOTER_PATHS[key];
  const remote = path
    ? asString(readPath(FOOTER_TRANSLATIONS[language], path)) || asString(readPath(FOOTER_TRANSLATIONS.en, path))
    : '';
  return remote || LOCAL_FOOTER[language]?.[key] || LOCAL_FOOTER.en[key] || key;
};

const TX_CACHE = {};
const getTx = (language) => {
  if (!TX_CACHE[language]) {
    const out = {};
    FOOTER_KEYS.forEach((k) => { out[k] = getFooterTranslation(language, k); });
    TX_CACHE[language] = Object.freeze(out);
  }
  return TX_CACHE[language];
};

const WHATSAPP_HREF = 'https://wa.me/201228172702';

const LEGAL_DOCS = {
  en: {
    privacy: [
      ['Information we collect', 'We collect the details you give us when you create an account, place an order or book a repair: your name, email, phone number, delivery address and the device details you submit. We also receive basic technical data such as browser type and the pages you visit.'],
      ['How we use it', 'To process orders and repairs, deliver products, send order updates, provide support, prevent fraud and improve the service.'],
      ['Sharing', 'We share only what is needed with the shops that fulfil your order or repair and with our delivery partners. We never sell your personal data.'],
      ['Security and retention', 'We protect your data with encrypted connections and access controls, and keep it only as long as needed for your account, legal obligations or dispute resolution.'],
      ['Your rights', 'You can ask to access, correct or delete your data at any time by contacting {{email}}.'],
    ],
    terms: [
      ['Using the platform', 'By using Tech-Restore you agree to these terms. You must provide accurate information and keep your account credentials safe.'],
      ['Orders and payments', 'Prices are shown in the store currency. An order is confirmed once the shop accepts it. Available payment methods, including cash on delivery, are shown at checkout.'],
      ['Repairs and warranty', 'Repair quotes may change after diagnosis and need your approval first. Warranty terms are set by each shop and shown with the product or repair.'],
      ['Shops and listings', 'Independent shops are responsible for their products, prices and services. We verify shops but do not own their inventory.'],
      ['Acceptable use', 'Do not misuse the platform, post false listings, try to break its security or use it for unlawful purposes. We may suspend accounts that do.'],
      ['Liability and changes', 'We are not liable for indirect losses beyond what the law requires. We may update these terms, and continued use means you accept the changes. Questions: {{email}}.'],
    ],
    cookies: [
      ['What cookies are', 'Small text files stored on your device that help the site work and remember your choices.'],
      ['Necessary', 'Required for sign-in, your cart and security. They are always on.'],
      ['Analytics', 'Help us understand how the site is used so we can improve it. Used only if you allow them.'],
      ['Marketing', 'Used to show you offers and content that match your interests. Used only if you allow them.'],
      ['Your choices', 'You can accept all, reject the optional cookies or customize them in the cookie banner. You can also delete cookies in your browser settings, but some features may stop working. Questions: {{email}}.'],
    ],
  },
  ar: {
    privacy: [
      ['المعلومات التي نجمعها', 'نجمع البيانات التي تقدّمها عند إنشاء حساب أو تقديم طلب أو حجز إصلاح: الاسم والبريد الإلكتروني ورقم الهاتف وعنوان التوصيل وتفاصيل الجهاز. كما نتلقى بيانات تقنية أساسية مثل نوع المتصفح والصفحات التي تزورها.'],
      ['كيف نستخدمها', 'لمعالجة الطلبات والإصلاحات وتوصيل المنتجات وإرسال تحديثات الطلب وتقديم الدعم ومنع الاحتيال وتحسين الخدمة.'],
      ['المشاركة', 'نشارك فقط ما يلزم مع المتاجر التي تنفّذ طلبك أو إصلاحك ومع شركاء التوصيل. لا نبيع بياناتك الشخصية أبدًا.'],
      ['الأمان والاحتفاظ', 'نحمي بياناتك باتصالات مشفّرة وضوابط وصول، ونحتفظ بها فقط للمدة اللازمة لحسابك أو للالتزامات القانونية أو لحل النزاعات.'],
      ['حقوقك', 'يمكنك طلب الاطلاع على بياناتك أو تصحيحها أو حذفها في أي وقت عبر التواصل معنا على {{email}}.'],
    ],
    terms: [
      ['استخدام المنصة', 'باستخدامك Tech-Restore فإنك توافق على هذه الشروط. يجب تقديم معلومات صحيحة والحفاظ على سرية بيانات حسابك.'],
      ['الطلبات والدفع', 'تُعرض الأسعار بعملة المتجر. يتم تأكيد الطلب عندما يقبله المتجر. تظهر طرق الدفع المتاحة، ومنها الدفع عند الاستلام، عند إتمام الشراء.'],
      ['الإصلاح والضمان', 'قد يتغيّر سعر الإصلاح بعد الفحص ويحتاج إلى موافقتك أولًا. يحدد كل متجر شروط الضمان وتُعرض مع المنتج أو الإصلاح.'],
      ['المتاجر والمنتجات', 'المتاجر المستقلة مسؤولة عن منتجاتها وأسعارها وخدماتها. نتحقق من المتاجر لكننا لا نملك مخزونها.'],
      ['الاستخدام المقبول', 'يُمنع إساءة استخدام المنصة أو نشر منتجات مزيفة أو محاولة اختراق أمانها أو استخدامها لأغراض غير قانونية. يحق لنا تعليق الحسابات المخالفة.'],
      ['المسؤولية والتعديلات', 'لا نتحمل مسؤولية الخسائر غير المباشرة إلا بالقدر الذي يفرضه القانون. قد نحدّث هذه الشروط، واستمرارك في الاستخدام يعني قبولك للتعديلات. للاستفسار: {{email}}.'],
    ],
    cookies: [
      ['ما هي ملفات تعريف الارتباط', 'ملفات نصية صغيرة تُخزَّن على جهازك لتساعد الموقع على العمل وتتذكر اختياراتك.'],
      ['الضرورية', 'مطلوبة لتسجيل الدخول والسلة والأمان. وهي مفعّلة دائمًا.'],
      ['التحليلات', 'تساعدنا على فهم استخدام الموقع لتحسينه. لا تُستخدم إلا بموافقتك.'],
      ['التسويق', 'تُستخدم لعرض عروض ومحتوى يناسب اهتماماتك. لا تُستخدم إلا بموافقتك.'],
      ['اختياراتك', 'يمكنك قبول الكل أو رفض الاختيارية أو تخصيصها من شريط ملفات تعريف الارتباط. ويمكنك أيضًا حذفها من إعدادات المتصفح، لكن بعض الميزات قد تتوقف عن العمل. للاستفسار: {{email}}.'],
    ],
  },
  fr: {
    privacy: [
      ['Informations collectées', 'Nous collectons les informations que vous nous donnez lors de la création de votre compte, d’une commande ou d’une réservation de réparation : nom, e-mail, téléphone, adresse de livraison et détails de l’appareil. Nous recevons aussi des données techniques de base, comme le navigateur et les pages visitées.'],
      ['Utilisation', 'Pour traiter les commandes et les réparations, livrer les produits, envoyer les mises à jour, assurer le support, prévenir la fraude et améliorer le service.'],
      ['Partage', 'Nous ne partageons que le nécessaire avec les boutiques qui traitent votre commande ou réparation et avec nos partenaires de livraison. Nous ne vendons jamais vos données personnelles.'],
      ['Sécurité et conservation', 'Nous protégeons vos données par des connexions chiffrées et des contrôles d’accès, et ne les conservons que le temps nécessaire à votre compte, aux obligations légales ou à la résolution de litiges.'],
      ['Vos droits', 'Vous pouvez demander à tout moment l’accès, la correction ou la suppression de vos données en écrivant à {{email}}.'],
    ],
    terms: [
      ['Utilisation de la plateforme', 'En utilisant Tech-Restore, vous acceptez ces conditions. Vous devez fournir des informations exactes et protéger vos identifiants.'],
      ['Commandes et paiements', 'Les prix sont affichés dans la devise de la boutique. Une commande est confirmée lorsque la boutique l’accepte. Les moyens de paiement disponibles, dont le paiement à la livraison, sont indiqués lors du paiement.'],
      ['Réparations et garantie', 'Les devis de réparation peuvent changer après diagnostic et nécessitent d’abord votre accord. Les conditions de garantie sont fixées par chaque boutique et indiquées avec le produit ou la réparation.'],
      ['Boutiques et annonces', 'Les boutiques indépendantes sont responsables de leurs produits, prix et services. Nous vérifions les boutiques mais ne possédons pas leur stock.'],
      ['Utilisation acceptable', 'N’utilisez pas la plateforme de manière abusive, ne publiez pas de fausses annonces, ne tentez pas de contourner sa sécurité et ne l’utilisez pas à des fins illégales. Nous pouvons suspendre les comptes concernés.'],
      ['Responsabilité et modifications', 'Nous ne sommes pas responsables des pertes indirectes au-delà de ce que la loi impose. Nous pouvons modifier ces conditions ; continuer à utiliser le service vaut acceptation. Questions : {{email}}.'],
    ],
    cookies: [
      ['Qu’est-ce qu’un cookie', 'Un petit fichier texte stocké sur votre appareil qui aide le site à fonctionner et à mémoriser vos choix.'],
      ['Nécessaires', 'Indispensables à la connexion, au panier et à la sécurité. Toujours actifs.'],
      ['Statistiques', 'Nous aident à comprendre l’utilisation du site pour l’améliorer. Utilisés uniquement si vous les autorisez.'],
      ['Marketing', 'Servent à vous proposer des offres et contenus adaptés à vos intérêts. Utilisés uniquement si vous les autorisez.'],
      ['Vos choix', 'Vous pouvez tout accepter, refuser les cookies facultatifs ou les personnaliser dans la bannière. Vous pouvez aussi les supprimer dans les paramètres du navigateur, mais certaines fonctions peuvent cesser de marcher. Questions : {{email}}.'],
    ],
  },
};

const FT_CSS = `
  @keyframes ftFade { from { opacity: 0; } to { opacity: 1; } }
  @keyframes ftRise { from { opacity: 0; transform: translateY(16px) scale(.98); } to { opacity: 1; transform: none; } }
  .ft-fade { animation: ftFade .16s ease-out both; }
  .ft-rise { animation: ftRise .22s cubic-bezier(.2,.8,.2,1) both; }
  @media (prefers-reduced-motion: reduce) { .ft-fade, .ft-rise { animation: none; } }
`;
let ftStylesInjected = false;
const injectFtStylesOnce = () => {
  if (ftStylesInjected || typeof document === 'undefined') return;
  const tag = document.createElement('style');
  tag.setAttribute('data-footer-styles', 'true');
  tag.textContent = FT_CSS;
  document.head.appendChild(tag);
  ftStylesInjected = true;
};
injectFtStylesOnce();

const FOCUS_BASE = 'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2';
const FONT_LATIN = 'font-[Poppins,ui-sans-serif,system-ui,sans-serif]';

const THEME = {
  light: {
    root: 'border-t-[3px] border-black bg-white text-[#052e1e]',
    bar: 'border-t-[3px] border-black bg-[#f3f4f6]',
    title: 'text-[#052e1e]',
    chip: 'rounded-lg border-2 border-black bg-[#39ff88] text-emerald-950 [box-shadow:calc(var(--dx)*2px)_2px_0_0_#000]',
    social:
      'rounded-xl border-2 border-black bg-white text-[#052e1e] [box-shadow:calc(var(--dx)*3px)_3px_0_0_#000] hover:bg-[#39ff88] hover:text-emerald-950 hover:[box-shadow:calc(var(--dx)*4px)_4px_0_0_#000]',
    muted: 'text-[#052e1e]/70',
    sub: 'text-[#052e1e]/60',
    tagline: 'text-emerald-700',
    link: 'text-[#052e1e] hover:text-emerald-700',
    linkUnderline: 'group-hover:decoration-[#39ff88]',
    inline: 'hover:text-emerald-700',
    focus: `${FOCUS_BASE} focus-visible:outline-emerald-600`,
    modal: 'rounded-2xl border-[3px] border-black bg-white text-[#052e1e] [box-shadow:calc(var(--dx)*8px)_8px_0_0_#000]',
    modalHead: 'bg-[#f3f4f6]',
    modalRule: 'border-black/15',
    modalBtn:
      'rounded-xl border-[3px] border-black bg-[#39ff88] text-emerald-950 [box-shadow:calc(var(--dx)*4px)_4px_0_0_#000]',
  },
  dark: {
    root: 'border-t-[3px] border-white/15 bg-[#1c1c1e] text-white',
    bar: 'border-t-[3px] border-white/15 bg-[#141416]',
    title: 'text-white',
    chip: 'rounded-lg border-2 border-white/15 bg-[#39ff88] text-emerald-950 [box-shadow:calc(var(--dx)*2px)_2px_0_0_#0b4a35]',
    social:
      'rounded-xl border-2 border-white/15 bg-[#2a2a2e] text-white [box-shadow:calc(var(--dx)*3px)_3px_0_0_#0b4a35] hover:bg-[#39ff88] hover:text-emerald-950 hover:[box-shadow:calc(var(--dx)*4px)_4px_0_0_#0b4a35]',
    muted: 'text-white/70',
    sub: 'text-white/55',
    tagline: 'text-[#39ff88]',
    link: 'text-white/90 hover:text-[#39ff88]',
    linkUnderline: 'group-hover:decoration-[#39ff88]',
    inline: 'hover:text-[#39ff88]',
    focus: `${FOCUS_BASE} focus-visible:outline-[#39ff88]`,
    modal: 'rounded-2xl border-[3px] border-white/15 bg-[#1c1c1e] text-white [box-shadow:calc(var(--dx)*8px)_8px_0_0_#0b4a35]',
    modalHead: 'bg-[#2a2a2e]',
    modalRule: 'border-white/15',
    modalBtn:
      'rounded-xl border-[3px] border-white/15 bg-[#39ff88] text-emerald-950 [box-shadow:calc(var(--dx)*4px)_4px_0_0_#0b4a35]',
  },
};

const SOCIALS = Object.freeze([
  { id: 'whatsapp', href: WHATSAPP_HREF, Icon: FaWhatsapp },
  { id: 'instagram', href: 'https://www.instagram.com/tech_restoree', Icon: FaInstagram },
  { id: 'facebook', href: 'https://www.facebook.com/profile.php?id=61595846460089', Icon: FaFacebookF },
]);

const QUICK_LINKS = Object.freeze([
  { to: '/', Icon: RiHome3Line, key: 'home' },
  { to: '/repair', Icon: RiToolsLine, key: 'repair' },
  { to: '/offers', Icon: RiPriceTag3Line, key: 'offers' },
  { to: '/track', Icon: RiTruckLine, key: 'trackOrder' },
  { to: '/shops', Icon: RiStore2Line, key: 'shops' },
]);

const LEGAL_ITEMS = Object.freeze(['privacy', 'terms', 'cookies']);

const PRESS = 'transition-[transform,box-shadow,background-color,color] duration-150 hover:-translate-y-px active:translate-y-0.5 active:[box-shadow:none] motion-reduce:transition-none';

const SocialBtn = memo(({ href, Icon, label, text, th }) => (
  <a
    href={href} target="_blank" rel="noopener noreferrer nofollow" referrerPolicy="no-referrer" aria-label={text ? `${label} ${text}` : label} title={text ? `${label} ${text}` : label}
    className={`flex h-11 items-center justify-center ${text ? 'gap-2 px-3' : 'w-11'} ${PRESS} ${th.social} ${th.focus}`}
  >
    <Icon className="h-[18px] w-[18px] flex-shrink-0" aria-hidden="true" />
    {text && <span dir="ltr" className="text-sm font-bold tabular-nums">{text}</span>}
  </a>
));

const FooterLink = memo(({ to, Icon, label, th }) => (
  <li>
    <Link to={to} className={`group flex min-h-11 items-center gap-3 rounded-lg py-1 text-sm font-semibold transition-colors duration-150 ${th.link} ${th.focus}`}>
      <span className={`flex h-8 w-8 flex-shrink-0 items-center justify-center transition-transform duration-150 group-hover:-translate-y-0.5 motion-reduce:transition-none ${th.chip}`}>
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <span className={`min-w-0 truncate group-hover:underline group-hover:decoration-2 group-hover:underline-offset-4 ${th.linkUnderline}`}>{label}</span>
    </Link>
  </li>
));

const ColumnTitle = memo(({ th, children }) => (
  <h3 className={`mb-5 text-sm font-extrabold ${th.title}`}>{children}</h3>
));

const LegalButton = memo(({ id, label, onOpen, th, block }) => (
  <button
    type="button" onClick={() => onOpen(id)} aria-haspopup="dialog"
    className={`min-h-11 rounded-lg text-start font-semibold transition-colors duration-150 hover:underline hover:underline-offset-4 ${block ? 'flex w-full items-center text-sm' : ''} ${th.muted} ${th.inline} ${th.focus}`}
  >
    {label}
  </button>
));

const LegalModal = memo(({ title, sections, email, closeLabel, language, th, onClose }) => {
  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  const titleId = useId();
  const isAr = language === 'ar';

  useEffect(() => {
    const prevFocus = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); return; }
      if (e.key !== 'Tab') return;
      const nodes = dialogRef.current?.querySelectorAll('button:not([disabled]), a[href]');
      if (!nodes || !nodes.length) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      if (prevFocus && typeof prevFocus.focus === 'function') prevFocus.focus();
    };
  }, [onClose]);

  const onBackdrop = useCallback((e) => { if (e.target === e.currentTarget) onClose(); }, [onClose]);

  return createPortal(
    <div
      dir={languageDirection(language)}
      lang={language}
      onMouseDown={onBackdrop}
      className={`ft-fade fixed inset-0 z-[1200] flex items-end justify-center bg-black/60 p-4 [--dx:1] rtl:[--dx:-1] sm:items-center ${isAr ? 'font-cairo' : FONT_LATIN}`}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`ft-rise flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden ${th.modal}`}
      >
        <div className={`flex items-center justify-between gap-3 border-b-2 px-5 py-4 ${th.modalHead} ${th.modalRule}`}>
          <h2 id={titleId} className="min-w-0 truncate text-lg font-extrabold tracking-tight rtl:tracking-normal sm:text-xl">{title}</h2>
          <button
            ref={closeRef} type="button" onClick={onClose} aria-label={closeLabel} title={closeLabel}
            className={`flex h-11 w-11 flex-shrink-0 items-center justify-center ${PRESS} ${th.social} ${th.focus}`}
          >
            <FiX className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 py-5">
          {sections.map(([heading, text]) => (
            <section key={heading}>
              <h3 className="mb-1.5 text-sm font-extrabold">{heading}</h3>
              <p className={`text-sm leading-relaxed ${th.muted}`}>{text.split('{{email}}').join(email)}</p>
            </section>
          ))}
        </div>

        <div className={`border-t-2 px-5 py-4 ${th.modalHead} ${th.modalRule}`}>
          <button
            type="button" onClick={onClose}
            className={`inline-flex min-h-11 w-full items-center justify-center px-4 py-2.5 text-sm font-extrabold transition-[transform,box-shadow] duration-150 active:translate-y-0.5 active:[box-shadow:none] motion-reduce:transition-none sm:w-auto sm:min-w-[9rem] ${th.modalBtn} ${th.focus}`}
          >
            {closeLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
});

const Footer = ({ darkMode = false }) => {
  const language = useAppLanguage();
  const isAr = language === 'ar';
  const th = darkMode ? THEME.dark : THEME.light;
  const [openDoc, setOpenDoc] = useState(null);

  const tx = useMemo(() => getTx(language), [language]);

  const openLegal = useCallback((id) => setOpenDoc(id), []);
  const closeLegal = useCallback(() => setOpenDoc(null), []);

  const year = useMemo(() => String(new Date().getFullYear()), []);
  const sections = openDoc && LEGAL_ITEMS.includes(openDoc)
    ? (LEGAL_DOCS[language]?.[openDoc] || LEGAL_DOCS.en[openDoc])
    : null;

  return (
    <footer
      dir={languageDirection(language)}
      lang={language}
      className={`relative overflow-hidden [content-visibility:auto] [contain-intrinsic-size:auto_480px] ${isAr ? 'font-cairo' : FONT_LATIN} ${th.root}`}
    >
      <div className="relative mx-auto max-w-7xl px-4 pb-10 pt-12 [--dx:1] rtl:[--dx:-1] sm:px-6 sm:pt-14 lg:px-8">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-3 lg:gap-12">
          <div className="space-y-5 sm:col-span-2 lg:col-span-1">
            <div className="flex items-center gap-3">
              <img src={logo} alt={tx.name} width={48} height={48} className="h-12 w-auto p-1" loading="lazy" decoding="async" />
              <div>
                <p className={`text-lg font-extrabold leading-tight ${th.title}`}>{tx.name}</p>
                <p className={`text-xs font-semibold ${th.tagline}`}>{tx.tagline}</p>
              </div>
            </div>

            <p className={`max-w-xs text-sm leading-relaxed ${th.muted}`}>{tx.description}</p>

            <div>
              <p className={`mb-3 text-xs font-extrabold ${th.sub}`}>{tx.followUs}</p>
              <div role="group" aria-label={tx.followUs} className="flex flex-wrap gap-3 pe-1">
                {SOCIALS.map(({ id, ...s }) => <SocialBtn key={id} label={tx[id]} th={th} {...s} />)}
              </div>
            </div>
          </div>

          <nav aria-label={tx.quickLinks}>
            <ColumnTitle th={th}>{tx.quickLinks}</ColumnTitle>
            <ul className="space-y-1">
              {QUICK_LINKS.map(({ key, ...l }) => <FooterLink key={l.to} label={tx[key]} th={th} {...l} />)}
            </ul>
          </nav>

          <div>
            <ColumnTitle th={th}>{tx.customerService}</ColumnTitle>
            <ul className="space-y-1">
              {LEGAL_ITEMS.map((id) => (
                <li key={id}><LegalButton id={id} label={tx[id]} onOpen={openLegal} th={th} block /></li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <div className={th.bar}>
        <div className="mx-auto flex max-w-7xl items-center justify-center px-4 py-5 text-sm sm:px-6 lg:px-8">
          <p className={`text-center ${th.muted}`}>{tx.copyright.split('{{year}}').join(year)}</p>
        </div>
      </div>

      {sections && (
        <LegalModal
          title={tx[openDoc]} sections={sections} email={tx.email} closeLabel={tx.close}
          language={language} th={th} onClose={closeLegal}
        />
      )}
    </footer>
  );
};

export default memo(Footer);