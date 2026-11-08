import React, { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowRight, FiCalendar, FiCheck, FiPause, FiPlay, FiSearch } from 'react-icons/fi';
import { RiStore2Line } from 'react-icons/ri';
import { useQuery, QueryClientProvider } from '@tanstack/react-query';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import api from '../../common/api/api';
import queryClient from '../../common/utils/queryClient';
import useAuthStore from '../../common/store/Auth';
import { useAppLanguage, languageDirection } from '../../common/utils/useAppLanguage';
import { useOnScreen, money } from './Device3D';

const VIDEO_SRC = '/videos/repair-demo-fast.mp4';
const VIDEO_POSTER = '/videos/repair-poster.webp';
const VIDEO_SPEED = 1;
const LOCALES = { en: 'en-US', ar: 'ar-EG', fr: 'fr-FR' };
const MAX_TILES = 6;
const MAX_FETCHED = 100;
const EMPTY = [];

const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });
}

let lenisInstance = null;
let lenisRefs = 0;
let lenisTick = null;

const acquireLenis = () => {
  if (typeof window === 'undefined') return;
  lenisRefs += 1;
  if (lenisInstance) return;
  lenisInstance = new Lenis({ duration: 1.1, smoothWheel: true, syncTouch: false });
  lenisInstance.on('scroll', ScrollTrigger.update);
  lenisTick = (time) => lenisInstance && lenisInstance.raf(time * 1000);
  gsap.ticker.add(lenisTick);
  gsap.ticker.lagSmoothing(0);
};

const releaseLenis = () => {
  lenisRefs = Math.max(0, lenisRefs - 1);
  if (lenisRefs > 0 || !lenisInstance) return;
  gsap.ticker.remove(lenisTick);
  gsap.ticker.lagSmoothing(500, 33);
  lenisInstance.destroy();
  lenisInstance = null;
  lenisTick = null;
};

const useSmoothScroll = () => {
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (mq?.matches) return undefined;
    acquireLenis();
    return releaseLenis;
  }, []);
};

const useScrollFx = ({ rootRef, copyRef, stageRef, screenRef, intro }) => {
  useIsoLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const copy = copyRef.current ? Array.from(copyRef.current.children) : [];
      const stage = stageRef.current;
      const base = { duration: 0.8, ease: 'power3.out', clearProps: 'transform,opacity,visibility' };

      if (intro) {
        const tl = gsap.timeline({ defaults: base });
        if (copy.length) tl.from(copy, { y: 28, autoAlpha: 0, stagger: 0.08 });
        if (stage) tl.from(stage, { y: 40, autoAlpha: 0, scale: 0.97 }, 0.15);
      } else {
        const trigger = { trigger: root, start: 'top 78%', once: true };
        if (copy.length) gsap.from(copy, { ...base, y: 28, autoAlpha: 0, stagger: 0.08, scrollTrigger: trigger });
        if (stage) gsap.from(stage, { ...base, y: 40, autoAlpha: 0, scale: 0.97, delay: 0.1, scrollTrigger: trigger });
      }
    });

    mm.add('(min-width: 1024px) and (prefers-reduced-motion: no-preference)', () => {
      const screen = screenRef.current;
      if (!screen) return undefined;
      gsap.fromTo(
        screen,
        { yPercent: 3 },
        {
          yPercent: -3,
          ease: 'none',
          force3D: true,
          scrollTrigger: { trigger: root, start: 'top bottom', end: 'bottom top', scrub: 0.6 },
        },
      );
      return undefined;
    });

    return () => mm.revert();
  }, [rootRef, copyRef, stageRef, screenRef, intro]);
};

const SAMPLE_META = Object.freeze([
  { percentage: true, value: 30, days: 5 },
  { percentage: true, value: 25, days: 7 },
  { percentage: true, value: 20, days: 3 },
  { percentage: false, value: 100, days: 10 },
  { percentage: true, value: 15, days: 4 },
  { percentage: true, value: 10, days: 6 },
]);
const SAMPLE_SHOPS = Object.freeze(['FixHub', 'PowerCell', 'AquaCare', 'PortPro', 'TechLab', 'GlassPro']);

const TEXT = {
  en: {
    label: 'Repair your device',
    titleA: 'Broken device?',
    titleB: 'Fixed fast.',
    sub: 'Cracked screen, dead battery or a phone that won’t charge. Tell us what’s wrong, compare trusted shops and approve your price before anything starts.',
    cta: 'Book a repair',
    ctaAlt: 'Track your order',
    perks: ['Free, no-obligation quotes', 'Verified repair shops', 'Live repair tracking'],
    screen: 'Screen recording of booking a repair step by step',
    play: 'Play video',
    pause: 'Pause video',
    offersLabel: 'Latest offers',
    offersTitleA: 'Repairs for less.',
    offersTitleB: 'Deals this week.',
    offersSub: 'Fresh promotions from our partner shops, updated all the time. Pick a discount on repairs and devices before it ends.',
    offersCta: 'View offers',
    offersCtaAlt: 'Browse shops',
    offersPerks: ['New offers added daily', 'Discounts straight from shops', 'See the end date at a glance'],
    offersScreen: 'Preview of the offers page',
    offersBar: 'Offers',
    search: 'Search',
    off: 'off',
    ends: 'Ends {{date}}',
    partner: 'Partner shop',
    na: 'N/A',
    samples: ['Screen replacement', 'Battery swap', 'Water damage check', 'Charging port fix', 'Data recovery', 'Back glass repair'],
  },
  ar: {
    label: 'أصلح جهازك',
    titleA: 'جهازك عطلان؟',
    titleB: 'نصلحه بسرعة.',
    sub: 'شاشة مكسورة أو بطارية ميتة أو هاتف لا يشحن. اشرح المشكلة، قارن بين متاجر موثوقة ووافق على السعر قبل أن يبدأ أي إصلاح.',
    cta: 'احجز إصلاحًا',
    ctaAlt: 'تتبّع طلبك',
    perks: ['عروض أسعار مجانية بلا التزام', 'متاجر إصلاح موثوقة', 'تتبّع الإصلاح لحظة بلحظة'],
    screen: 'تسجيل شاشة يوضح خطوات حجز إصلاح',
    play: 'تشغيل الفيديو',
    pause: 'إيقاف الفيديو مؤقتًا',
    offersLabel: 'أحدث العروض',
    offersTitleA: 'إصلاحات بسعر أقل.',
    offersTitleB: 'عروض هذا الأسبوع.',
    offersSub: 'عروض جديدة من متاجرنا الشريكة تتجدد باستمرار. اختر خصمًا على الإصلاح والأجهزة قبل أن ينتهي.',
    offersCta: 'شاهد العروض',
    offersCtaAlt: 'تصفّح المتاجر',
    offersPerks: ['عروض جديدة كل يوم', 'خصومات مباشرة من المتاجر', 'تاريخ الانتهاء واضح من أول نظرة'],
    offersScreen: 'معاينة لصفحة العروض',
    offersBar: 'العروض',
    search: 'بحث',
    off: 'خصم',
    ends: 'ينتهي {{date}}',
    partner: 'متجر شريك',
    na: 'غير متاح',
    samples: ['تغيير الشاشة', 'تبديل البطارية', 'فحص تلف المياه', 'إصلاح منفذ الشحن', 'استرجاع البيانات', 'إصلاح الزجاج الخلفي'],
  },
  fr: {
    label: 'Réparez votre appareil',
    titleA: 'Appareil en panne ?',
    titleB: 'Réparé vite.',
    sub: 'Écran brisé, batterie morte ou téléphone qui ne charge plus. Décrivez le problème, comparez des boutiques de confiance et validez le prix avant tout début de réparation.',
    cta: 'Réserver une réparation',
    ctaAlt: 'Suivre ma commande',
    perks: ['Devis gratuits et sans engagement', 'Boutiques de réparation vérifiées', 'Suivi de réparation en direct'],
    screen: 'Enregistrement d’écran de la réservation d’une réparation étape par étape',
    play: 'Lire la vidéo',
    pause: 'Mettre la vidéo en pause',
    offersLabel: 'Dernières promotions',
    offersTitleA: 'Réparez pour moins.',
    offersTitleB: 'Les offres du moment.',
    offersSub: 'Des promotions récentes de nos boutiques partenaires, mises à jour en continu. Profitez d’une remise sur les réparations et les appareils avant la fin.',
    offersCta: 'Voir les promotions',
    offersCtaAlt: 'Voir les boutiques',
    offersPerks: ['Nouvelles offres chaque jour', 'Remises directes des boutiques', 'Date de fin visible d’un coup d’œil'],
    offersScreen: 'Aperçu de la page des promotions',
    offersBar: 'Promotions',
    search: 'Rechercher',
    off: 'de remise',
    ends: 'Fin le {{date}}',
    partner: 'Boutique partenaire',
    na: 'N/D',
    samples: ['Remplacement d’écran', 'Changement de batterie', 'Contrôle dégât des eaux', 'Réparation du port de charge', 'Récupération de données', 'Réparation vitre arrière'],
  },
};

const fill = (s, vars) => {
  let out = s;
  if (vars) for (const k in vars) out = out.split(`{{${k}}}`).join(String(vars[k]));
  return out;
};

const numFormats = {};
const dateFormats = {};
const fmtNum = (language, n) => {
  const loc = LOCALES[language] || LOCALES.en;
  return (numFormats[loc] ||= new Intl.NumberFormat(loc, { maximumFractionDigits: 0 })).format(n);
};
const fmtDate = (language, value) => {
  const d = new Date(value);
  if (!value || Number.isNaN(d.getTime())) return null;
  const loc = LOCALES[language] || LOCALES.en;
  return (dateFormats[loc] ||= new Intl.DateTimeFormat(loc, { month: 'short', day: 'numeric' })).format(d);
};

const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
};
const str = (v, max = 120) => (typeof v === 'string' ? v.replace(/[\p{Cc}\p{Cf}]/gu, ' ').trim().slice(0, max) : '');
const listOf = (d) => (Array.isArray(d?.content) ? d.content : Array.isArray(d) ? d : EMPTY);
const ts = (v) => Date.parse(v) || 0;

const selectOffers = (raw) => {
  const out = [];
  const list = listOf(raw);
  const limit = Math.min(list.length, MAX_FETCHED);
  for (let i = 0; i < limit; i += 1) {
    const o = list[i];
    if (!o || typeof o !== 'object' || Array.isArray(o)) continue;
    if (str(o.status, 20).toLowerCase() === 'expired') continue;
    const name = str(o.name, 80);
    if (!name) continue;
    const percentage = o.discountType === 'PERCENTAGE';
    const value = num(o.discountValue);
    out.push({
      id: o.id != null ? String(o.id).slice(0, 128) : name,
      name,
      shop: str(o.shopName, 40),
      percentage,
      value: percentage ? Math.min(value, 100) : value,
      endDate: o.endDate,
      created: ts(o.createdAt),
    });
  }
  return out.sort((a, b) => b.created - a.created).slice(0, MAX_TILES);
};

const retryPolicy = (count, err) => count < 2 && ![400, 401, 403, 404].includes(err?.response?.status);
const fetchOffers = async ({ signal }) => (await api.get('/api/users/offers', { signal })).data;

const prefersReduced = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const THEMES = {
  light: { '--hs-bg': '#ffffff', '--hs-card': '#ffffff', '--hs-ink': '#052e1e', '--hs-line': '#000000', '--hs-sh': '#000000' },
  dark: { '--hs-bg': '#141414', '--hs-card': '#1c1c1e', '--hs-ink': '#ffffff', '--hs-line': 'rgba(255,255,255,.2)', '--hs-sh': '#0b4a35' },
};

const STAGE_GREEN = Object.freeze({
  backgroundColor: '#39ff88',
  backgroundImage: 'radial-gradient(rgba(5,46,30,.16) 2px, transparent 2.5px)',
  backgroundSize: '18px 18px',
});
const STAGE_AMBER = Object.freeze({
  backgroundColor: '#fbbf24',
  backgroundImage: 'repeating-linear-gradient(135deg, rgba(120,53,15,.16) 0 2px, transparent 2px 14px)',
});

const PATTERN_LIGHT = Object.freeze({
  backgroundImage:
    'radial-gradient(rgba(5,46,30,.18) 1.5px, transparent 2px), linear-gradient(rgba(5,46,30,.06) 1px, transparent 1px), linear-gradient(90deg, rgba(5,46,30,.06) 1px, transparent 1px), radial-gradient(60% 50% at 85% 20%, rgba(57,255,136,.35), transparent 70%), radial-gradient(45% 40% at 5% 90%, rgba(251,191,36,.28), transparent 70%)',
  backgroundSize: '24px 24px, 48px 48px, 48px 48px, 100% 100%, 100% 100%',
  backgroundPosition: '0 0, 0 0, 0 0, 0 0, 0 0',
  maskImage: 'linear-gradient(to bottom, #000 70%, transparent 100%)',
  WebkitMaskImage: 'linear-gradient(to bottom, #000 70%, transparent 100%)',
});
const PATTERN_DARK = Object.freeze({
  backgroundImage:
    'radial-gradient(rgba(255,255,255,.14) 1.5px, transparent 2px), linear-gradient(rgba(255,255,255,.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.05) 1px, transparent 1px), radial-gradient(60% 50% at 85% 20%, rgba(57,255,136,.18), transparent 70%), radial-gradient(45% 40% at 5% 90%, rgba(251,191,36,.12), transparent 70%)',
  backgroundSize: '24px 24px, 48px 48px, 48px 48px, 100% 100%, 100% 100%',
  backgroundPosition: '0 0, 0 0, 0 0, 0 0, 0 0',
  maskImage: 'linear-gradient(to bottom, #000 70%, transparent 100%)',
  WebkitMaskImage: 'linear-gradient(to bottom, #000 70%, transparent 100%)',
});

const TILE_TONES = Object.freeze(['bg-white', 'bg-[#39ff88]', 'bg-[#fbbf24]', 'bg-[#ccfbf1]', 'bg-[#ecfccb]', 'bg-white']);

const FOCUS = 'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#39ff88]';
const BTN = 'inline-flex items-center justify-center gap-2 rounded-xl border-[3px] border-black px-5 py-3 text-sm font-extrabold text-emerald-950 outline-none transition-transform [box-shadow:calc(var(--dx)*4px)_4px_0_0_#000] hover:-translate-y-0.5 active:translate-y-0.5 motion-reduce:transition-none sm:px-7 sm:py-3.5 sm:text-base';
const STAGE =
  'relative overflow-hidden rounded-2xl border-[3px] border-[var(--hs-line)] px-6 pb-8 pt-8 [box-shadow:calc(var(--dx)*4px)_4px_0_0_var(--hs-sh)] sm:rounded-3xl sm:px-12 sm:pb-12 sm:pt-12 sm:[box-shadow:calc(var(--dx)*6px)_6px_0_0_var(--hs-sh)]';
const COPY = 'flex flex-col items-center gap-5 text-center sm:gap-6 lg:items-start lg:text-start';
const H1 = 'flex flex-col items-center gap-3 text-4xl font-black leading-[1.05] [text-wrap:balance] sm:text-6xl lg:items-start xl:text-6xl 2xl:text-7xl';
const MARK =
  'inline-block -rotate-1 rounded-2xl border-[3px] border-black bg-[#39ff88] px-4 py-1 text-emerald-950 [box-shadow:calc(var(--dx)*5px)_5px_0_0_#000] rtl:rotate-1';
const LEAD = 'max-w-xl text-sm font-semibold leading-relaxed opacity-80 [text-wrap:pretty] sm:text-lg';
const GRID = 'mx-auto grid w-full max-w-[90rem] items-center gap-8 px-4 py-6 sm:px-6 sm:py-10 lg:gap-12 lg:py-14';

const Perks = memo(({ items }) => (
  <ul className="flex flex-col items-start gap-2 text-sm font-bold sm:text-base">
    {items.map((perk) => (
      <li key={perk} className="flex items-center gap-2.5">
        <span className="grid h-5 w-5 flex-none place-items-center rounded-full border-2 border-black bg-[#39ff88] text-emerald-950 sm:h-6 sm:w-6">
          <FiCheck className="h-3 w-3 sm:h-3.5 sm:w-3.5" strokeWidth={3.5} aria-hidden="true" />
        </span>
        {perk}
      </li>
    ))}
  </ul>
));

const LaptopFrame = memo(({ children }) => (
  <div className="relative mx-auto w-full max-w-[44rem]">
    <div className="relative rounded-t-[1.1rem] border-[3px] border-black bg-[#0a0a0a] p-2 sm:rounded-t-[1.5rem] sm:p-3.5 [box-shadow:calc(var(--dx)*6px)_0_0_0_#000]">
      <div className="relative aspect-[16/10] overflow-hidden rounded-md bg-[#fffffc] [container-type:inline-size] sm:rounded-lg">
        {children}
      </div>
    </div>
    <div className="relative -mx-[4%] h-3 rounded-b-[1.25rem] border-[3px] border-black bg-[#d1fae5] [box-shadow:calc(var(--dx)*6px)_6px_0_0_#000] sm:h-4">
      <span aria-hidden="true" className="absolute start-1/2 top-0 h-1.5 w-1/5 -translate-x-1/2 rounded-b-lg border-x-2 border-b-2 border-black bg-[#6ee7b7] rtl:translate-x-1/2" />
    </div>
  </div>
));

const VideoScreen = memo(({ active, t }) => {
  const videoRef = useRef(null);
  const [paused, setPaused] = useState(prefersReduced);
  const [visible, setVisible] = useState(() => typeof document === 'undefined' || !document.hidden);

  const applySpeed = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    video.defaultPlaybackRate = VIDEO_SPEED;
    video.playbackRate = VIDEO_SPEED;
  }, []);

  useEffect(() => {
    const onVisibility = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    applySpeed();
    if (active && visible && !paused) {
      const attempt = video.play();
      if (attempt && typeof attempt.catch === 'function') attempt.catch(() => {});
    } else {
      video.pause();
    }
  }, [active, visible, paused, applySpeed]);

  const toggle = useCallback(() => setPaused((p) => !p), []);

  return (
    <LaptopFrame>
      <video
        ref={videoRef}
        src={VIDEO_SRC}
        poster={VIDEO_POSTER}
        muted
        loop
        playsInline
        preload="metadata"
        tabIndex={-1}
        disablePictureInPicture
        disableRemotePlayback
        controlsList="nodownload noremoteplayback nofullscreen"
        aria-label={t.screen}
        onLoadedMetadata={applySpeed}
        onPlay={applySpeed}
        className="pointer-events-none absolute inset-0 m-auto h-full w-full select-none bg-[#fffffc] object-contain object-center"
      />
      <span aria-hidden="true" className="absolute start-1/2 top-0 h-2 w-14 -translate-x-1/2 rounded-b-lg bg-[#0a0a0a] rtl:translate-x-1/2 sm:h-3 sm:w-20" />
      <button
        type="button"
        onClick={toggle}
        aria-label={paused ? t.play : t.pause}
        className={`absolute bottom-2 end-2 grid h-8 w-8 cursor-pointer place-items-center rounded-full border-2 border-black bg-white text-emerald-950 [box-shadow:2px_2px_0_0_#000] active:scale-95 sm:bottom-3 sm:end-3 sm:h-10 sm:w-10 ${FOCUS}`}
      >
        {paused ? <FiPlay className="h-4 w-4" aria-hidden="true" /> : <FiPause className="h-4 w-4" aria-hidden="true" />}
      </button>
    </LaptopFrame>
  );
});

const OfferTile = memo(({ item, tone, language, t }) => {
  const date = fmtDate(language, item.endDate);
  const big = item.value > 0 ? (item.percentage ? `${fmtNum(language, item.value)}%` : money(item.value)) : null;
  return (
    <div className={`flex min-w-0 flex-col justify-between rounded-[1.6cqw] border-[0.5cqw] border-black p-[1.8cqw] text-emerald-950 [box-shadow:calc(var(--dx)*0.6cqw)_0.6cqw_0_0_#000] ${tone}`}>
      <div dir="ltr" className="flex items-baseline gap-[0.8cqw]">
        {big && <span className="text-[5.4cqw] font-black leading-none tabular-nums">{big}</span>}
        {big && <span className="text-[1.9cqw] font-extrabold leading-none">{t.off}</span>}
      </div>
      <div className="min-w-0">
        <p className="line-clamp-2 text-[2.3cqw] font-bold leading-tight">{item.name}</p>
        <p className="mt-[0.8cqw] flex items-center gap-[0.8cqw] text-[1.8cqw] font-semibold opacity-75">
          <RiStore2Line className="h-[2.2cqw] w-[2.2cqw] flex-none" aria-hidden="true" />
          <span className="truncate">{item.shop || t.partner}</span>
        </p>
        <p className="mt-[0.4cqw] flex items-center gap-[0.8cqw] text-[1.8cqw] font-semibold opacity-75">
          <FiCalendar className="h-[2cqw] w-[2cqw] flex-none" aria-hidden="true" />
          <span className="truncate">{date ? fill(t.ends, { date }) : t.na}</span>
        </p>
      </div>
    </div>
  );
});

const OffersScreen = memo(({ items, language, t }) => (
  <LaptopFrame>
    <Link
      to="/offers"
      draggable={false}
      aria-label={t.offersCta}
      className={`absolute inset-0 flex flex-col gap-[2cqw] p-[2.6cqw] outline-none ${FOCUS}`}
    >
      <div className="flex items-center justify-between gap-[2cqw]">
        <div className="flex items-center gap-[1.4cqw]">
          <span aria-hidden="true" className="h-[3.6cqw] w-[3.6cqw] rounded-[1cqw] border-[0.4cqw] border-black bg-[#39ff88]" />
          <span className="text-[3cqw] font-black leading-none text-emerald-950">{t.offersBar}</span>
        </div>
        <span aria-hidden="true" className="flex w-[24cqw] items-center gap-[1cqw] rounded-full border-[0.4cqw] border-black bg-white px-[1.6cqw] py-[1cqw] text-[1.9cqw] font-semibold text-emerald-950/60">
          <FiSearch className="h-[2.2cqw] w-[2.2cqw] flex-none" />
          {t.search}
        </span>
      </div>
      <div aria-hidden="true" className="grid min-h-0 flex-1 grid-cols-3 grid-rows-2 gap-[2cqw]">
        {items.map((item, i) => (
          <OfferTile key={item.id} item={item} tone={TILE_TONES[i % TILE_TONES.length]} language={language} t={t} />
        ))}
      </div>
    </Link>
  </LaptopFrame>
));

const FONT_URL = 'https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800;900&display=swap';
const FONT_STACK = "'Poppins', 'Cairo', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif";

const useRootStyle = (darkMode, navOffset, navOffsetSm) =>
  useMemo(
    () => ({
      ...(darkMode ? THEMES.dark : THEMES.light),
      backgroundColor: 'var(--hs-bg)',
      fontFamily: FONT_STACK,
      '--hs-nav': `${navOffset}px`,
      '--hs-nav-sm': `${navOffsetSm}px`,
    }),
    [darkMode, navOffset, navOffsetSm],
  );

const ensurePoppins = () => {
  if (typeof document === 'undefined' || document.getElementById('navbar-font')) return;
  const link = document.createElement('link');
  link.id = 'navbar-font';
  link.rel = 'stylesheet';
  link.href = FONT_URL;
  link.crossOrigin = 'anonymous';
  link.referrerPolicy = 'no-referrer';
  link.onload = () => ScrollTrigger.refresh();
  document.head.appendChild(link);
};

const RepairSection = memo(({ darkMode, navOffset, navOffsetSm, language, t }) => {
  const [wrapRef, onScreen] = useOnScreen();
  const rootRef = useRef(null);
  const copyRef = useRef(null);
  const stageRef = useRef(null);
  const screenRef = useRef(null);
  const rootStyle = useRootStyle(darkMode, navOffset, navOffsetSm);

  const setRoot = useCallback((node) => {
    rootRef.current = node;
    if (typeof wrapRef === 'function') wrapRef(node);
    else if (wrapRef) wrapRef.current = node;
  }, [wrapRef]);

  useScrollFx({ rootRef, copyRef, stageRef, screenRef, intro: true });

  return (
    <section
      ref={setRoot}
      dir={languageDirection(language)}
      lang={language}
      aria-label={t.label}
      style={rootStyle}
      className="relative isolate w-full overflow-x-clip pt-[var(--hs-nav)] text-[var(--hs-ink)] [--dx:1] sm:pt-[var(--hs-nav-sm)] rtl:[--dx:-1]"
    >
      <div
        aria-hidden="true"
        style={darkMode ? PATTERN_DARK : PATTERN_LIGHT}
        className="pointer-events-none absolute inset-0 -z-10 select-none"
      />
      <div className={`${GRID} lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]`}>
        <div ref={copyRef} className={COPY}>
          <h1 className={H1}>
            <span>{t.titleA}</span>
            <span className={MARK}>{t.titleB}</span>
          </h1>
          <p className={LEAD}>{t.sub}</p>
          <Perks items={t.perks} />
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:gap-4">
            <Link to="/repair" draggable={false} className={`${BTN} ${FOCUS} bg-[#39ff88]`}>
              {t.cta}
              <FiArrowRight className="h-4 w-4 flex-none rtl:rotate-180" aria-hidden="true" />
            </Link>
            <Link to="/track" draggable={false} className={`${BTN} ${FOCUS} bg-white`}>
              {t.ctaAlt}
            </Link>
          </div>
        </div>
        <div ref={stageRef} style={STAGE_GREEN} className={STAGE}>
          <div ref={screenRef}>
            <VideoScreen active={onScreen} t={t} />
          </div>
        </div>
      </div>
    </section>
  );
});

const OffersSection = memo(({ darkMode, language, t }) => {
  const [wrapRef, onScreen] = useOnScreen();
  const [seen, setSeen] = useState(false);
  const rootRef = useRef(null);
  const copyRef = useRef(null);
  const stageRef = useRef(null);
  const screenRef = useRef(null);
  const accessToken = useAuthStore((s) => s.accessToken);
  const userId = useAuthStore((s) => s.userId);
  const rootStyle = useRootStyle(darkMode, 0, 0);

  const setRoot = useCallback((node) => {
    rootRef.current = node;
    if (typeof wrapRef === 'function') wrapRef(node);
    else if (wrapRef) wrapRef.current = node;
  }, [wrapRef]);

  useScrollFx({ rootRef, copyRef, stageRef, screenRef, intro: false });

  useEffect(() => { if (onScreen) setSeen(true); }, [onScreen]);

  const query = useQuery({
    queryKey: ['heroOffers', userId ?? 'anon'],
    queryFn: fetchOffers,
    select: selectOffers,
    enabled: !!accessToken && seen,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: retryPolicy,
  });

  const samples = useMemo(() => {
    const now = Date.now();
    return SAMPLE_META.map((m, i) => ({
      id: `sample-${i}`,
      name: t.samples[i],
      shop: SAMPLE_SHOPS[i],
      percentage: m.percentage,
      value: m.value,
      endDate: new Date(now + m.days * 86400000).toISOString(),
    }));
  }, [t]);

  const real = query.data || EMPTY;
  const items = real.length ? real : samples;

  return (
    <section
      ref={setRoot}
      dir={languageDirection(language)}
      lang={language}
      aria-label={t.offersLabel}
      style={rootStyle}
      className="relative w-full overflow-x-clip text-[var(--hs-ink)] [--dx:1] rtl:[--dx:-1]"
    >
      <div className={`${GRID} lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]`}>
        <div ref={stageRef} style={STAGE_AMBER} className={`${STAGE} order-2 lg:order-1`}>
          <div ref={screenRef}>
            <OffersScreen items={items} language={language} t={t} />
          </div>
        </div>
        <div ref={copyRef} className={`${COPY} order-1 lg:order-2`}>
          <h2 className={H1}>
            <span>{t.offersTitleA}</span>
            <span className={MARK}>{t.offersTitleB}</span>
          </h2>
          <p className={LEAD}>{t.offersSub}</p>
          <Perks items={t.offersPerks} />
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:gap-4">
            <Link to="/offers" draggable={false} className={`${BTN} ${FOCUS} bg-[#fbbf24]`}>
              {t.offersCta}
              <FiArrowRight className="h-4 w-4 flex-none rtl:rotate-180" aria-hidden="true" />
            </Link>
            <Link to="/shops" draggable={false} className={`${BTN} ${FOCUS} bg-white`}>
              {t.offersCtaAlt}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
});

const HeroShowcaseContent = ({ darkMode = false, navOffset = 150, navOffsetSm = 132 }) => {
  const language = useAppLanguage();
  const t = TEXT[language] || TEXT.en;

  useSmoothScroll();
  useEffect(() => { ensurePoppins(); }, []);

  return (
    <>
      <RepairSection darkMode={darkMode} navOffset={navOffset} navOffsetSm={navOffsetSm} language={language} t={t} />
      <OffersSection darkMode={darkMode} language={language} t={t} />
    </>
  );
};

const HeroShowcaseMemo = memo(HeroShowcaseContent);

const HeroShowcase = (props) => (
  <QueryClientProvider client={queryClient}>
    <HeroShowcaseMemo {...props} />
  </QueryClientProvider>
);

export default memo(HeroShowcase);