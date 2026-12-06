import React, { memo, useMemo, useState, useEffect, useRef, useCallback, useId } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { FiX } from 'react-icons/fi';
import { FaFacebookF, FaInstagram, FaWhatsapp } from 'react-icons/fa';
import logo from '../../common/images/tech-restore-logo.webp';
import { useAppLanguage, languageDirection } from '../../common/utils/useAppLanguage';
import enTranslations from '../../locales/en/translation.json';
import arTranslations from '../../locales/ar/translation.json';
import frTranslations from '../../locales/fr/translation.json';

const FOOTER_TRANSLATIONS = { en: enTranslations.footer, ar: arTranslations.footer, fr: frTranslations.footer };
const SUPPORTED = Object.freeze(['en', 'ar', 'fr']);
const safeLang = (lang) => (SUPPORTED.includes(lang) ? lang : 'en');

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
const FONT_URL = 'https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&family=Cairo:wght@400;600;700;800&display=swap';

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
@font-face{font-family:'Poppins Fallback';src:local('Arial'),local('Helvetica');size-adjust:112.6%;ascent-override:93.4%;descent-override:35.2%;line-gap-override:7.4%}
.nvf{--dx:1;--nb:#e5e7eb;--nbh:#d5d8de;--nba:#c4c8d0;--nbt:#052e1e;--card:#ffffff;--menu:#ffffff;--txt:#052e1e;--mut:rgba(5,46,30,.74);--line:#e5e7eb;--bd:#d1d5db;--shd:#e5e7eb;--soft:#f3f4f6;--hover:#e5e7eb;--acc:#059669;--ring:#047857;--good:#047857;color:var(--txt);color-scheme:light;font-family:'Poppins','Poppins Fallback',ui-sans-serif,system-ui,-apple-system,'Segoe UI','Cairo',sans-serif;font-kerning:normal;font-synthesis:none;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;-webkit-text-size-adjust:100%;text-size-adjust:100%;text-rendering:optimizeLegibility;-webkit-tap-highlight-color:transparent}
.nvf[dir=rtl]{--dx:-1}
.nvf-dark{--nb:#2a3b32;--nbh:#35493e;--nba:#415a4c;--nbt:#f2fbf6;--card:#111d17;--menu:#17291f;--txt:#f2fbf6;--mut:rgba(242,251,246,.72);--line:#26372e;--bd:#3a4d42;--shd:#0c1f17;--soft:#1a2b22;--hover:#244034;--acc:#39ff88;--ring:#39ff88;--good:#39ff88;color-scheme:dark}
.nvf[lang=ar]{font-family:'Cairo','Poppins',ui-sans-serif,system-ui,sans-serif}
.nvf[lang=ar] *{letter-spacing:0!important}
.nvf[lang=ar] :is(p,span,a,button,h2,h3){line-height:1.7}
.nvf-modal{isolation:isolate;box-shadow:calc(var(--dx)*4px) 6px 0 0 var(--shd),0 20px 44px -14px rgba(5,46,30,.45)}
.nvf-scroll{scrollbar-width:thin;scrollbar-color:var(--acc) var(--soft);overscroll-behavior:contain}
@keyframes ftFade{from{opacity:0}to{opacity:1}}
@keyframes ftRise{from{opacity:0;transform:translateY(-8px) scale(.97)}to{opacity:1;transform:none}}
.ft-fade{animation:ftFade .16s ease-out both}
.ft-rise{animation:ftRise .2s cubic-bezier(.2,.8,.2,1) both}
@media (prefers-reduced-motion:reduce){.ft-fade,.ft-rise{animation:none}}
`;

const injectFooterAssets = () => {
  if (typeof document === 'undefined') return;
  const existing = document.getElementById('footer-styles');
  if (!existing) {
    const tag = document.createElement('style');
    tag.id = 'footer-styles';
    tag.textContent = FT_CSS;
    document.head.appendChild(tag);
  } else if (existing.textContent !== FT_CSS) {
    existing.textContent = FT_CSS;
  }
  if (!document.getElementById('cart-fonts')) {
    const font = document.createElement('link');
    font.id = 'cart-fonts';
    font.rel = 'stylesheet';
    font.href = FONT_URL;
    font.crossOrigin = 'anonymous';
    font.referrerPolicy = 'no-referrer';
    document.head.appendChild(font);
  }
};
injectFooterAssets();

const FOCUS = 'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ring)]';
const MOTION_SAFE = 'motion-reduce:transition-none motion-reduce:active:scale-100 motion-reduce:active:translate-y-0';
const SH2 = '[box-shadow:calc(var(--dx)*2px)_2px_0_0_var(--shd)]';
const SH3 = '[box-shadow:calc(var(--dx)*3px)_3px_0_0_var(--shd)]';
const SH4 = '[box-shadow:calc(var(--dx)*4px)_4px_0_0_var(--shd)]';
const HOVER_OK = '[@media(hover:hover)]';

const T = {
  micro: 'text-[11px] leading-4 font-medium tracking-[0.01em] rtl:tracking-normal',
  caption: 'text-xs leading-[1.125rem] font-semibold',
  body: 'text-sm leading-5 font-semibold',
  strong: 'text-sm leading-5 font-bold',
  title: 'text-base leading-6 font-bold tracking-[-0.01em] rtl:tracking-normal',
};

const SOCIAL_BTN = `inline-flex h-11 min-w-11 flex-none select-none items-center justify-center gap-2 rounded-xl border-2 border-solid border-[color:var(--nb)] bg-[color:var(--nb)] px-3 text-[color:var(--nbt)] outline-none transition-[transform,box-shadow,background-color,border-color,color] duration-200 ease-out ${SH3} active:translate-y-0.5 active:[box-shadow:none] ${MOTION_SAFE} ${HOVER_OK}:hover:-translate-y-0.5 ${HOVER_OK}:hover:border-[#39ff88] ${HOVER_OK}:hover:bg-[#39ff88] ${HOVER_OK}:hover:text-[#052e1e] ${FOCUS}`;
const ROW_LINK = `group flex min-h-10 w-full select-none items-center gap-2.5 rounded-xl border-2 border-solid border-transparent px-2 text-[color:var(--txt)] outline-none transition-[background-color,border-color,transform] duration-150 ease-out hover:border-[color:var(--hover)] hover:bg-[color:var(--hover)] active:scale-[.98] active:border-[color:var(--nb)] active:bg-[color:var(--nb)] ${T.body} ${MOTION_SAFE} ${FOCUS}`;
const BTN_PRIMARY = `inline-flex min-h-10 w-full select-none items-center justify-center gap-2 rounded-xl border-2 border-solid border-[#39ff88] bg-[#39ff88] px-4 text-sm font-bold leading-5 text-[#052e1e] outline-none transition-[transform,box-shadow,background-color,border-color] duration-200 ease-out ${SH3} active:translate-y-0.5 active:border-[#22e676] active:bg-[#22e676] active:[box-shadow:none] ${MOTION_SAFE} ${HOVER_OK}:hover:-translate-y-0.5 ${HOVER_OK}:hover:border-[#7dffb0] ${HOVER_OK}:hover:bg-[#7dffb0] sm:w-auto sm:min-w-[9rem] ${FOCUS}`;
const ICON_BTN = `inline-flex h-10 w-10 flex-none cursor-pointer select-none items-center justify-center rounded-xl border-2 border-solid border-transparent text-[color:var(--txt)] outline-none transition-[background-color,border-color,transform] duration-150 ease-out hover:border-[color:var(--hover)] hover:bg-[color:var(--hover)] active:scale-90 active:border-[color:var(--nb)] active:bg-[color:var(--nb)] ${MOTION_SAFE} ${FOCUS}`;

const SOCIALS = Object.freeze([
  { id: 'whatsapp', href: WHATSAPP_HREF, Icon: FaWhatsapp },
  { id: 'instagram', href: 'https://www.instagram.com/tech_restoree', Icon: FaInstagram },
  { id: 'facebook', href: 'https://www.facebook.com/profile.php?id=61595846460089', Icon: FaFacebookF },
]);

const QUICK_LINKS = Object.freeze([
  { to: '/', art: 'home', key: 'home' },
  { to: '/repair', art: 'wrench', key: 'repair' },
  { to: '/offers', art: 'tag', key: 'offers' },
  { to: '/track', art: 'truck', key: 'trackOrder' },
  { to: '/shops', art: 'store', key: 'shops' },
]);

const LEGAL_ITEMS = Object.freeze(['privacy', 'terms', 'cookies']);
const LEGAL_ART = Object.freeze({ privacy: 'shield', terms: 'doc', cookies: 'cookie' });

const ILLO = {
  home: (
    <>
      <path d="M10 21v20h28V21" fill="var(--soft)" />
      <path d="M5 23 24 8l19 15Z" fill="#39ff88" />
      <path d="M20 41V30h8v11" fill="var(--card)" />
    </>
  ),
  wrench: <path d="M33 6a10 10 0 0 0-9 13L7 36a4 4 0 0 0 5 5l17-17a10 10 0 0 0 13-9l-6 5-5-1-1-5Z" fill="#39ff88" />,
  tag: (
    <>
      <path d="M6 8a2 2 0 0 1 2-2h15l19 19a3 3 0 0 1 0 4L29 41a3 3 0 0 1-4 0L6 23Z" fill="#39ff88" />
      <circle cx="15" cy="15" r="3" fill="var(--card)" />
    </>
  ),
  truck: (
    <>
      <path d="M4 14h24v21H4Z" fill="var(--soft)" />
      <path d="M28 20h9l7 8v7H28Z" fill="#39ff88" />
      <circle cx="13" cy="36" r="4" fill="var(--card)" />
      <circle cx="36" cy="36" r="4" fill="var(--card)" />
    </>
  ),
  store: (
    <>
      <path d="M7 20h34v21H7Z" fill="var(--soft)" />
      <path d="M5 9h38l3 11H2Z" fill="#39ff88" />
      <path d="M20 41V29h8v12" fill="var(--card)" />
    </>
  ),
  shield: (
    <>
      <path d="M24 5 40 11v12c0 10-7 17-16 20C15 40 8 33 8 23V11Z" fill="#39ff88" />
      <path d="M17 24l5 5 9-10" />
    </>
  ),
  doc: (
    <>
      <rect x="10" y="5" width="28" height="38" rx="4" fill="var(--soft)" />
      <path d="M17 15h14M17 23h14M17 31h8" />
      <rect x="28" y="30" width="7" height="7" rx="2" fill="#39ff88" />
    </>
  ),
  cookie: (
    <>
      <path d="M24 6a18 18 0 1 0 18 18 8 8 0 0 1-9-7 8 8 0 0 1-9-11Z" fill="var(--soft)" />
      <circle cx="17" cy="22" r="2" fill="#39ff88" />
      <circle cx="23" cy="32" r="2" fill="#39ff88" />
      <circle cx="32" cy="30" r="2" fill="#39ff88" />
    </>
  ),
};

const Illo = memo(({ name, className = 'h-6 w-6' }) => (
  <svg
    viewBox="0 0 48 48" className={className} aria-hidden="true" focusable="false" fill="none"
    stroke="var(--txt)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"
  >
    {ILLO[name] || ILLO.home}
  </svg>
));

const SocialBtn = memo(({ href, Icon, label }) => (
  <a
    href={href}
    target="_blank"
    rel="noopener noreferrer nofollow"
    referrerPolicy="no-referrer"
    aria-label={label}
    title={label}
    className={SOCIAL_BTN}
  >
    <Icon className="h-[18px] w-[18px] flex-shrink-0" aria-hidden="true" />
  </a>
));

const FooterLink = memo(({ to, art, label }) => (
  <li>
    <Link to={to} className={ROW_LINK}>
      <Illo name={art} className="h-6 w-6 flex-none transition-transform duration-150 group-hover:-translate-y-0.5 motion-reduce:transition-none" />
      <span className="min-w-0 flex-1 truncate">{label}</span>
    </Link>
  </li>
));

const LegalButton = memo(({ id, label, onOpen }) => {
  const click = useCallback(() => onOpen(id), [onOpen, id]);
  return (
    <button type="button" onClick={click} aria-haspopup="dialog" className={`${ROW_LINK} text-start`}>
      <Illo name={LEGAL_ART[id]} className="h-6 w-6 flex-none transition-transform duration-150 group-hover:-translate-y-0.5 motion-reduce:transition-none" />
      <span className="min-w-0 flex-1 truncate">{label}</span>
    </button>
  );
});

const ColumnTitle = memo(({ children }) => (
  <h3 className={`mb-3 border-b-2 border-solid border-[color:var(--line)] pb-3 ${T.strong} text-[color:var(--mut)]`}>{children}</h3>
));

const LegalModal = memo(({ title, sections, email, closeLabel, language, tone, onClose }) => {
  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  const titleId = useId();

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
      className={`${tone} ft-fade fixed inset-0 z-[1200] flex items-end justify-center bg-black/60 p-4 sm:items-center`}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="nvf-modal ft-rise flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border-[3px] border-solid border-[color:var(--menu)] bg-[color:var(--menu)] text-[color:var(--txt)]"
      >
        <div className="flex items-center justify-between gap-3 border-b-2 border-solid border-[color:var(--line)] bg-[color:var(--soft)] px-4 py-3">
          <h2 id={titleId} className={`min-w-0 truncate ${T.title}`}>{title}</h2>
          <button ref={closeRef} type="button" onClick={onClose} aria-label={closeLabel} title={closeLabel} className={ICON_BTN}>
            <FiX aria-hidden="true" size={18} />
          </button>
        </div>

        <div className="nvf-scroll min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-5">
          {sections.map(([heading, text]) => (
            <section key={heading}>
              <h3 className={`mb-1.5 ${T.strong}`}>{heading}</h3>
              <p className="text-sm font-medium leading-relaxed text-[color:var(--mut)]">{text.split('{{email}}').join(email)}</p>
            </section>
          ))}
        </div>

        <div className="border-t-2 border-solid border-[color:var(--line)] bg-[color:var(--soft)] px-4 py-3">
          <button type="button" onClick={onClose} className={BTN_PRIMARY}>{closeLabel}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
});

const Footer = ({ darkMode = false }) => {
  const language = safeLang(useAppLanguage());
  const [openDoc, setOpenDoc] = useState(null);

  const tx = useMemo(() => getTx(language), [language]);
  const tone = darkMode ? 'nvf nvf-dark' : 'nvf';
  const dir = languageDirection(language);

  const openLegal = useCallback((id) => {
    if (LEGAL_ITEMS.includes(id)) setOpenDoc(id);
  }, []);
  const closeLegal = useCallback(() => setOpenDoc(null), []);

  const year = useMemo(() => String(new Date().getFullYear()), []);
  const sections = openDoc && LEGAL_ITEMS.includes(openDoc)
    ? (LEGAL_DOCS[language]?.[openDoc] || LEGAL_DOCS.en[openDoc])
    : null;

  return (
    <footer
      dir={dir}
      lang={language}
      className={`${tone} relative mt-0 overflow-hidden [content-visibility:auto] [contain-intrinsic-size:auto_420px]`}
    >
      <div className="border-y-2 border-solid border-[color:var(--line)] bg-[color:var(--card)] text-[color:var(--txt)]">
        <div className="mx-auto grid max-w-[88rem] grid-cols-1 gap-8 px-4 py-8 sm:grid-cols-2 lg:grid-cols-3 lg:gap-10 lg:px-6">
          <div className="space-y-4 sm:col-span-2 lg:col-span-1">
            <Link to="/" aria-label={tx.name} className={`inline-flex items-center gap-3 rounded-xl outline-none transition-transform duration-150 ease-out active:scale-[.98] ${MOTION_SAFE} ${FOCUS}`}>
              <img
                src={logo}
                alt=""
                width={168}
                height={238}
                loading="lazy"
                decoding="async"
                draggable={false}
                referrerPolicy="no-referrer"
                className="h-12 w-auto select-none object-contain"
              />
              <span className="min-w-0">
                <span className={`block truncate ${T.title}`}>{tx.name}</span>
                <span className={`block truncate ${T.caption} text-[color:var(--good)]`}>{tx.tagline}</span>
              </span>
            </Link>

            <p className={`max-w-xs ${T.body} font-medium text-[color:var(--mut)]`}>{tx.description}</p>

            <div>
              <p className={`mb-2.5 ${T.caption} text-[color:var(--mut)]`}>{tx.followUs}</p>
              <div role="group" aria-label={tx.followUs} className="flex flex-wrap gap-3 pe-1">
                {SOCIALS.map(({ id, ...s }) => <SocialBtn key={id} label={tx[id]} {...s} />)}
              </div>
            </div>
          </div>

          <nav aria-label={tx.quickLinks}>
            <ColumnTitle>{tx.quickLinks}</ColumnTitle>
            <ul className="space-y-0.5">
              {QUICK_LINKS.map(({ key, ...l }) => <FooterLink key={l.to} label={tx[key]} {...l} />)}
            </ul>
          </nav>

          <div>
            <ColumnTitle>{tx.customerService}</ColumnTitle>
            <ul className="space-y-0.5">
              {LEGAL_ITEMS.map((id) => (
                <li key={id}><LegalButton id={id} label={tx[id]} onOpen={openLegal} /></li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <div className="bg-[color:var(--soft)] text-[color:var(--txt)]">
        <div className="mx-auto flex min-h-12 max-w-[88rem] items-center justify-center px-4 py-3 lg:px-6">
          <p className={`text-center ${T.caption} text-[color:var(--mut)]`}>{tx.copyright.split('{{year}}').join(year)}</p>
        </div>
      </div>

      {sections && (
        <LegalModal
          title={tx[openDoc]}
          sections={sections}
          email={tx.email}
          closeLabel={tx.close}
          language={language}
          tone={tone}
          onClose={closeLegal}
        />
      )}
    </footer>
  );
};

export default memo(Footer);