import React, {
  useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef, memo,
} from 'react';
import {
  FiCheck, FiChevronDown, FiZap, FiActivity, FiClock, FiShield, FiDollarSign, FiRefreshCw, FiCreditCard,
  FiAlertTriangle, FiLock,
} from 'react-icons/fi';
import gsap from 'gsap';
import Lenis from 'lenis';
import api from '../common/api/api';
import { UI3D_CSS, Defs3D } from '../components/user/Ui3D';
import { EXTRAS_CSS, Toaster, toast, EmptyState3D } from '../components/user/UiExtras';
import {
  BTN, BTN_MD, BTN_PRIMARY, CARD, PANEL, TH, SCROLL_CSS,
  toTs, fmt, formatPrice, tpl, renderTpl, shortId, errText, confirmDialog,
  useDarkMode, useShopLocale, StatCard, RowsDropdown, Pagination, SectionTitle,
} from '../components/shop/TableKit';
import { ensureShopAssets } from '../common/utils/shopFonts';
import { CHECKOUT_PATHS, startCardCheckout, redirectToGateway } from '../common/utils/onlinePayment';

ensureShopAssets();

const PLAN = 'COMMISSION';
const PRICE_PER_MONTH = 1000;
const DURATIONS = Object.freeze(Array.from({ length: 12 }, (_, i) => i + 1));
const TAB_KEYS = Object.freeze(['all', 'active', 'expired']);
const SKELETON_ROWS = Object.freeze([0, 1, 2, 3]);
const SKELETON_COLS = Object.freeze([0, 1, 2, 3]);
const MAX_ROWS = 1000;
const DAY_MS = 86_400_000;
const EXPIRY_WARN_DAYS = 7;
const ANIMATED_ROWS_MAX = 12;
const DESKTOP_QUERY = '(min-width: 768px)';
const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';

const CARD_TEXT = Object.freeze({
  en: { pay: 'Pay by card or wallet', title: 'Pay online?', confirm: 'Continue to payment', failed: 'Could not start the payment' },
  ar: { pay: 'ادفع بالبطاقة أو المحفظة', title: 'الدفع أونلاين؟', confirm: 'المتابعة إلى الدفع', failed: 'تعذر بدء عملية الدفع' },
  fr: { pay: 'Payer par carte ou portefeuille', title: 'Payer en ligne ?', confirm: 'Continuer vers le paiement', failed: 'Impossible de démarrer le paiement' },
});

const EXTRA = Object.freeze({
  en: {
    expiredNotice: 'Your subscription is not active. Choose a duration below to activate it.',
    expiresOne: 'Your subscription ends within a day.',
    expiresSoon: 'Your subscription ends in {n} days.',
    summary: 'Order summary',
    monthlyPrice: 'Monthly price',
    securePay: 'Card payments are completed on the secure payment gateway.',
    daysLeft: '{n} days left',
  },
  ar: {
    expiredNotice: 'اشتراكك غير نشط. اختر المدة أدناه لتفعيله.',
    expiresOne: 'ينتهي اشتراكك خلال يوم واحد.',
    expiresSoon: 'ينتهي اشتراكك خلال {n} أيام.',
    summary: 'ملخص الطلب',
    monthlyPrice: 'السعر الشهري',
    securePay: 'تتم عمليات الدفع بالبطاقة على بوابة الدفع الآمنة.',
    daysLeft: 'متبقي {n} يوم',
  },
  fr: {
    expiredNotice: "Votre abonnement n'est pas actif. Choisissez une durée ci-dessous pour l'activer.",
    expiresOne: "Votre abonnement se termine d'ici un jour.",
    expiresSoon: 'Votre abonnement se termine dans {n} jours.',
    summary: 'Récapitulatif',
    monthlyPrice: 'Prix mensuel',
    securePay: 'Les paiements par carte se font sur la passerelle de paiement sécurisée.',
    daysLeft: '{n} jours restants',
  },
});

const PAGE_CSS = `${UI3D_CSS}${EXTRAS_CSS}${SCROLL_CSS}
html.lenis,html.lenis body{height:auto}
.lenis.lenis-smooth{scroll-behavior:auto!important}
.lenis.lenis-stopped{overflow:hidden}
.lenis.lenis-smooth [data-lenis-prevent]{overscroll-behavior:contain}
.sub-row{content-visibility:auto;contain-intrinsic-size:auto 150px}
`;
const STYLE_EL = <style>{PAGE_CSS}</style>;
const INK = '#04261a';
const ACTIVE_CHIP = Object.freeze({ background: '#34d399', color: INK });
const EXPIRED_CHIP = Object.freeze({ background: '#ef4444', color: '#ffffff' });
const DOTTED_STYLE = Object.freeze({ borderStyle: 'dotted' });
const CHECK_STYLE = Object.freeze({ background: '#34d399' });
const ORANGE_STYLE = Object.freeze({ background: '#f97316', color: '#ffffff', textShadow: '0 1px 2px rgba(0,0,0,0.45)', opacity: 1 });
const INK_STYLE = Object.freeze({ color: 'var(--nb-ink)' });
const GRAY_STYLE = Object.freeze({ background: 'var(--nb-gray)' });
const WARN_STYLE = Object.freeze({ background: '#facc15', color: INK });
const DANGER_STYLE = Object.freeze({ background: '#ef4444', color: '#ffffff' });
const BANNER_ICON_STYLE = Object.freeze({ background: '#ffffff', color: INK });
const HEAD_CLS = 'sticky top-0 z-10 nb-gray shadow-[0_2px_0_0_var(--nb-line)]';

const prefersReduced = () => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(REDUCED_QUERY).matches;

let activeLenis = null;

const useMediaQuery = (query) => {
  const [matches, setMatches] = useState(() => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(query).matches);
  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const mq = window.matchMedia(query);
    const handler = () => setMatches(mq.matches);
    handler();
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [query]);
  return matches;
};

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

const confirmPaused = async (options) => {
  activeLenis?.stop();
  try {
    return await confirmDialog(options);
  } finally {
    activeLenis?.start();
  }
};

const payError = (err, e) => {
  const status = err?.response?.status;
  const data = err?.response?.data || {};
  const raw = String(data.message || '').slice(0, 500);
  const code = String(data.error_code || data.code || '').slice(0, 50);
  if (/amount_cents|amount must|price must/i.test(raw)) return e.amount;
  if (/payment not found/i.test(raw)) return e.paymentNotFound;
  if (/not a cash payment/i.test(raw)) return e.notCash;
  if (/no enum constant|paymentstatus|cannot be converted|invalid status/i.test(raw)) return e.badStatus;
  if (/not found/i.test(raw) || status === 404) return e.notFound;
  if (/already completed/i.test(raw)) return e.alreadyCompleted;
  if (/duplicate|unprocessable/i.test(raw) || status === 422) return e.duplicate;
  if (status === 401) return e.session;
  if (status === 403) return e.forbidden;
  if (status >= 500 || /RUNTIME_ERROR|RT_001/i.test(`${raw} ${code}`)) return e.unexpected;
  return errText(err);
};

const isActiveSub = (end) => toTs(end) > Date.now();

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

const TabBtn = memo(({ k, active, label, count, onSelect }) => {
  const click = useCallback(() => onSelect(k), [onSelect, k]);
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={click}
      style={DOTTED_STYLE}
      className={`${BTN} h-10 flex-shrink-0 !border-dotted px-3 text-xs uppercase rtl:tracking-normal md:h-9 ${active ? 'nb-btn-on' : ''}`}
    >
      {label}
      <span className="nb-chip !px-1.5" style={active ? undefined : GRAY_STYLE}>{count}</span>
    </button>
  );
});

const DropdownOption = memo(({ id, opt, selected, highlighted, onPick }) => {
  const click = useCallback(() => onPick(opt.value), [onPick, opt.value]);
  return (
    <li
      id={id}
      role="option"
      aria-selected={selected}
      onClick={click}
      className={`flex cursor-pointer items-center justify-between gap-2 px-3 py-2.5 text-xs font-extrabold uppercase rtl:tracking-normal ${selected ? 'nb-btn-on' : highlighted ? 'nb-gray' : ''}`}
    >
      <span>{opt.label}</span>
      {selected && <FiCheck size={12} aria-hidden="true" />}
    </li>
  );
});

const MonthsDropdown = memo(({ value, options, onChange, ariaLabel }) => {
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const rootRef = useRef(null);
  const listRef = useRef(null);

  const selectedIdx = useMemo(
    () => Math.max(0, options.findIndex((o) => o.value === value)),
    [options, value],
  );
  const current = options[selectedIdx];

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown, { passive: true });
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
    };
  }, [open]);

  useEffect(() => {
    if (open) listRef.current?.children[hi]?.scrollIntoView({ block: 'nearest' });
  }, [open, hi]);

  const toggle = useCallback(() => {
    if (!open) setHi(selectedIdx);
    setOpen(!open);
  }, [open, selectedIdx]);

  const pick = useCallback((v) => {
    onChange(v);
    setOpen(false);
  }, [onChange]);

  const onKeyDown = useCallback((e) => {
    const last = options.length - 1;
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        if (!open) { setHi(selectedIdx); setOpen(true); } else setHi((i) => Math.min(last, i + 1));
        break;
      case 'ArrowUp':
        e.preventDefault();
        if (!open) { setHi(selectedIdx); setOpen(true); } else setHi((i) => Math.max(0, i - 1));
        break;
      case 'Home':
        if (open) { e.preventDefault(); setHi(0); }
        break;
      case 'End':
        if (open) { e.preventDefault(); setHi(last); }
        break;
      case 'Enter':
      case ' ':
        if (open) {
          e.preventDefault();
          const opt = options[hi];
          if (opt) pick(opt.value);
        }
        break;
      case 'Escape':
        if (open) { e.preventDefault(); setOpen(false); }
        break;
      case 'Tab':
        setOpen(false);
        break;
      default:
    }
  }, [open, options, hi, selectedIdx, pick]);

  const onKeyUp = useCallback((e) => {
    if (e.key === ' ' && open) e.preventDefault();
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        aria-activedescendant={open ? `months-opt-${hi}` : undefined}
        onClick={toggle}
        onKeyDown={onKeyDown}
        onKeyUp={onKeyUp}
        className={`${BTN} h-11 w-full !justify-between px-3 text-xs uppercase rtl:tracking-normal md:h-10`}
      >
        <span>{current?.label}</span>
        <FiChevronDown size={14} aria-hidden="true" className={`transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <ul
          ref={listRef}
          role="listbox"
          aria-label={ariaLabel}
          data-lenis-prevent
          className={`${CARD} slim-scroll absolute inset-x-0 top-full z-30 mt-2 max-h-56 overflow-auto !p-0`}
        >
          {options.map((o, i) => (
            <DropdownOption
              key={o.value}
              id={`months-opt-${i}`}
              opt={o}
              selected={o.value === value}
              highlighted={i === hi}
              onPick={pick}
            />
          ))}
        </ul>
      )}
    </div>
  );
});

const PlanCard = memo(({ t, priceLabel, nf }) => (
  <div
    aria-current="true"
    className={`${BTN} nb-btn-on flex w-full items-start justify-between p-3.5 text-start`}
  >
    <span className="space-y-1">
      <span className="block text-[10px] font-bold uppercase opacity-80 rtl:tracking-normal">{t.plans[PLAN].badge}</span>
      <span className="block text-xs font-extrabold uppercase rtl:tracking-normal">{t.plans[PLAN].label}</span>
      <span className="block text-base font-extrabold tabular-nums">
        {formatPrice(PRICE_PER_MONTH, priceLabel, nf)} <span className="text-[10px] font-semibold opacity-80">{t.perMonth}</span>
      </span>
    </span>
    <span className="nb-ico h-5 w-5 flex-shrink-0" style={CHECK_STYLE}><FiCheck size={12} aria-hidden="true" /></span>
  </div>
));

const StatusBanner = memo(({ kind, text }) => (
  <div role="status" style={kind === 'expired' ? DANGER_STYLE : WARN_STYLE} className={`${PANEL} flex items-center gap-3 px-4 py-3`}>
    <span className="nb-ico h-9 w-9 flex-shrink-0" style={BANNER_ICON_STYLE}><FiAlertTriangle size={16} aria-hidden="true" /></span>
    <p className="min-w-0 flex-1 text-xs font-extrabold leading-snug sm:text-sm">{text}</p>
  </div>
));

const SummaryRow = memo(({ label, value, strong }) => (
  <div className="flex items-center justify-between gap-3">
    <span className={`nb-muted text-[10px] font-bold uppercase rtl:tracking-normal ${strong ? '!text-[var(--nb-ink)]' : ''}`}>{label}</span>
    <span className={`tabular-nums ${strong ? 'text-xl font-extrabold' : 'text-xs font-extrabold'}`}>{value}</span>
  </div>
));

const SubRow = memo(({ sub, t, priceLabel, fm }) => (
  <tr data-row>
    <td className="whitespace-nowrap px-3 py-3">
      <p className="text-xs font-extrabold">{t.plans[sub.type]?.label || sub.type || '—'}</p>
      <p dir="ltr" className="nb-muted text-start text-[10px] font-bold tabular-nums">#{shortId(sub.id)}</p>
    </td>
    <td className="whitespace-nowrap px-3 py-3 text-[13px] font-extrabold tabular-nums">{formatPrice(sub.totalAmount, priceLabel, fm.number)}</td>
    <td className="whitespace-nowrap px-3 py-3">
      <p className="text-xs font-extrabold">{fmt(fm.date, sub.startDate)}</p>
      <p className="nb-muted text-[10px] font-semibold">{tpl(t.history.to, { d: fmt(fm.date, sub.endDate) })}</p>
    </td>
    <td className="whitespace-nowrap px-3 py-3">
      <span className="nb-chip !normal-case" style={sub.active ? ACTIVE_CHIP : EXPIRED_CHIP}>
        {sub.active ? t.status.active : t.status.expired}
      </span>
    </td>
  </tr>
));

const SubCard = memo(({ sub, t, priceLabel, fm }) => (
  <article data-row className={`${CARD} sub-row space-y-3 p-3.5`}>
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="truncate text-sm font-extrabold">{t.plans[sub.type]?.label || sub.type || '—'}</p>
        <p dir="ltr" className="nb-muted text-start text-[10px] font-bold tabular-nums">#{shortId(sub.id)}</p>
      </div>
      <span className="nb-chip flex-shrink-0 !normal-case" style={sub.active ? ACTIVE_CHIP : EXPIRED_CHIP}>
        {sub.active ? t.status.active : t.status.expired}
      </span>
    </div>
    <div className="grid grid-cols-2 gap-2">
      <div className={`${PANEL} min-w-0 p-2.5`}>
        <p className="nb-muted mb-1 truncate text-[10px] font-bold uppercase rtl:tracking-normal">{t.history.columns.amount}</p>
        <p className="truncate text-sm font-extrabold tabular-nums">{formatPrice(sub.totalAmount, priceLabel, fm.number)}</p>
      </div>
      <div className={`${PANEL} min-w-0 p-2.5`}>
        <p className="nb-muted mb-1 truncate text-[10px] font-bold uppercase rtl:tracking-normal">{t.history.columns.validity}</p>
        <p className="text-xs font-extrabold">{fmt(fm.date, sub.startDate)}</p>
        <p className="nb-muted text-[10px] font-semibold">{tpl(t.history.to, { d: fmt(fm.date, sub.endDate) })}</p>
      </div>
    </div>
  </article>
));

const Subscriptions = () => {
  const darkMode = useDarkMode();
  const loc = useShopLocale();
  const { language, L, fm, dir, font } = loc;
  const t = L.subs;
  const tt = L.table;
  const nf = fm.number;
  const ct = CARD_TEXT[language] || CARD_TEXT.en;
  const X = EXTRA[language] || EXTRA.en;
  const isDesktop = useMediaQuery(DESKTOP_QUERY);

  useSmoothScroll();

  const [currentSub, setCurrentSub] = useState(null);
  const [currentKnown, setCurrentKnown] = useState(false);
  const [allSubs, setAllSubs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [duration, setDuration] = useState(1);
  const [tab, setTab] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  const pageRef = useRef(null);
  const listRef = useRef(null);
  const submittingRef = useRef(false);
  const abortRef = useRef(null);
  const mountedRef = useRef(true);
  const locRef = useRef(loc);

  useEffect(() => { locRef.current = loc; }, [loc]);
  useEffect(() => { document.title = t.docTitle; }, [t.docTitle]);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const fetchData = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const { signal } = controller;
    setLoading(true);
    const [cur, all] = await Promise.allSettled([
      api.get('/api/subscriptions', { signal }),
      api.get('/api/subscriptions/all', { signal }),
    ]);
    if (signal.aborted || !mountedRef.current) return;
    if (cur.status === 'fulfilled') {
      const d = cur.value.data;
      const first = Array.isArray(d) ? d[0] : d;
      setCurrentSub(isPlainObject(first) ? first : null);
      setCurrentKnown(true);
    }
    if (all.status === 'fulfilled') {
      const d = all.value.data;
      const list = Array.isArray(d) ? d : Array.isArray(d?.content) ? d.content : [];
      setAllSubs(
        list
          .slice(0, MAX_ROWS)
          .filter(isPlainObject)
          .map((s) => ({ ...s, active: isActiveSub(s.endDate) })),
      );
    }
    if (cur.status === 'rejected' && all.status === 'rejected') {
      const x = locRef.current.L.subs;
      toast({ icon: 'error', title: x.toasts.loadFail, text: payError(cur.reason, x.errors) });
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchData();
    return () => abortRef.current?.abort();
  }, [fetchData]);

  useEffect(() => {
    const onShow = (e) => {
      if (!e.persisted) return;
      submittingRef.current = false;
      setSubmitting(false);
      fetchData();
    };
    window.addEventListener('pageshow', onShow);
    return () => window.removeEventListener('pageshow', onShow);
  }, [fetchData]);

  const handleCash = useCallback(async () => {
    if (submittingRef.current) return;
    const { L: LL, fm: ff } = locRef.current;
    const x = LL.subs;
    if (!DURATIONS.includes(duration)) {
      toast({ icon: 'error', title: x.toasts.invalidChoice, text: x.toasts.invalidChoiceText });
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    try {
      let isConfirmed = false;
      try {
        ({ isConfirmed } = await confirmPaused({
          title: x.confirm.cashTitle,
          text: `${x.plans[PLAN].label} · ${x.durations[duration] || ff.number.format(duration)} · ${formatPrice(PRICE_PER_MONTH * duration, LL.table.price, ff.number)}`,
          icon: 'question',
          confirmButtonText: x.confirm.cashBtn,
          cancelButtonText: LL.table.cancel,
          confirmButtonColor: '#10b981',
        }));
      } catch {
        toast({ icon: 'error', title: x.toasts.confirmFail, text: x.toasts.confirmFailText });
        return;
      }
      if (!isConfirmed || !mountedRef.current) return;
      await api.post('/api/subscriptions/cash', { months: duration, type: PLAN });
      if (!mountedRef.current) return;
      toast({ icon: 'success', title: x.toasts.cashSent });
      fetchData();
    } catch (err) {
      const y = locRef.current.L.subs;
      toast({ icon: 'error', title: y.toasts.failed, text: payError(err, y.errors) });
    } finally {
      submittingRef.current = false;
      if (mountedRef.current) setSubmitting(false);
    }
  }, [duration, fetchData]);

  const handleCard = useCallback(async () => {
    if (submittingRef.current) return;
    const { L: LL, fm: ff, language: lang } = locRef.current;
    const x = LL.subs;
    const c = CARD_TEXT[lang] || CARD_TEXT.en;
    if (!DURATIONS.includes(duration)) {
      toast({ icon: 'error', title: x.toasts.invalidChoice, text: x.toasts.invalidChoiceText });
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    let redirecting = false;
    try {
      let isConfirmed = false;
      try {
        ({ isConfirmed } = await confirmPaused({
          title: c.title,
          text: `${x.plans[PLAN].label} · ${x.durations[duration] || ff.number.format(duration)} · ${formatPrice(PRICE_PER_MONTH * duration, LL.table.price, ff.number)}`,
          icon: 'question',
          confirmButtonText: c.confirm,
          cancelButtonText: LL.table.cancel,
          confirmButtonColor: '#10b981',
        }));
      } catch {
        toast({ icon: 'error', title: x.toasts.confirmFail, text: x.toasts.confirmFailText });
        return;
      }
      if (!isConfirmed || !mountedRef.current) return;
      const url = await startCardCheckout(CHECKOUT_PATHS.subscription(), { months: duration, type: PLAN });
      redirecting = true;
      redirectToGateway(url);
    } catch (err) {
      const y = locRef.current.L.subs;
      const message = err?.message === 'INVALID_PAYMENT_URL' ? y.errors.unexpected : payError(err, y.errors);
      toast({ icon: 'error', title: c.failed, text: message });
    } finally {
      if (!redirecting) submittingRef.current = false;
      if (mountedRef.current && !redirecting) setSubmitting(false);
    }
  }, [duration]);

  const refresh = useCallback(() => { fetchData(); }, [fetchData]);

  const sorted = useMemo(() => [...allSubs].sort((a, b) => toTs(b.startDate) - toTs(a.startDate)), [allSubs]);
  const counts = useMemo(() => {
    const active = allSubs.reduce((n, s) => n + (s.active ? 1 : 0), 0);
    return { all: allSubs.length, active, expired: allSubs.length - active };
  }, [allSubs]);
  const filtered = useMemo(
    () => (tab === 'all' ? sorted : sorted.filter((s) => s.active === (tab === 'active'))),
    [sorted, tab],
  );

  useEffect(() => { setCurrentPage(1); }, [tab, rowsPerPage]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / rowsPerPage));
  const page = Math.min(currentPage, totalPages);
  const paginated = useMemo(
    () => filtered.slice((page - 1) * rowsPerPage, page * rowsPerPage),
    [filtered, page, rowsPerPage],
  );
  const from = filtered.length ? (page - 1) * rowsPerPage + 1 : 0;
  const to = Math.min(page * rowsPerPage, filtered.length);

  const activeNow = isActiveSub(currentSub?.endDate);
  const daysLeft = useMemo(
    () => (currentSub?.endDate ? Math.max(0, Math.ceil((toTs(currentSub.endDate) - Date.now()) / DAY_MS)) : 0),
    [currentSub],
  );

  const banner = useMemo(() => {
    if (!currentKnown || loading) return null;
    if (!activeNow) return { kind: 'expired', text: X.expiredNotice };
    if (daysLeft <= 1) return { kind: 'warn', text: X.expiresOne };
    if (daysLeft <= EXPIRY_WARN_DAYS) return { kind: 'warn', text: tpl(X.expiresSoon, { n: nf.format(daysLeft) }) };
    return null;
  }, [currentKnown, loading, activeNow, daysLeft, X, nf]);

  const statCards = useMemo(() => [
    { label: t.stats.status.label, value: activeNow ? t.stats.status.active : t.stats.status.expired, description: t.stats.status.desc, icon: FiShield, tone: activeNow ? 'em' : 'ro' },
    { label: t.stats.expiry.label, value: currentSub?.endDate ? fmt(fm.date, currentSub.endDate) : '—', description: activeNow ? tpl(X.daysLeft, { n: nf.format(daysLeft) }) : t.stats.expiry.desc, icon: FiClock, tone: 'am' },
    { label: t.stats.plan.label, value: currentSub?.type ? (t.plans[currentSub.type]?.label || currentSub.type) : t.stats.plan.none, description: t.stats.plan.desc, icon: FiZap, tone: 'sky' },
    { label: t.stats.ops.label, value: nf.format(allSubs.length), description: t.stats.ops.desc, icon: FiActivity, tone: 'vi' },
  ], [currentSub, allSubs.length, activeNow, daysLeft, t, fm, nf, X]);

  const durationOptions = useMemo(
    () => DURATIONS.map((m) => ({ value: m, label: t.durations[m] || nf.format(m) })),
    [t, nf],
  );

  const total = PRICE_PER_MONTH * duration;
  const listKey = `${page}|${tab}|${rowsPerPage}|${isDesktop}`;
  const showSkeleton = loading && allSubs.length === 0;
  const showEmpty = !showSkeleton && paginated.length === 0;

  useLayoutEffect(() => {
    if (!pageRef.current || prefersReduced()) return undefined;
    const ctx = gsap.context(() => {
      gsap.from('[data-intro]', {
        autoAlpha: 0,
        y: 14,
        duration: 0.45,
        stagger: 0.08,
        ease: 'power2.out',
        clearProps: 'transform,opacity,visibility',
      });
    }, pageRef);
    return () => ctx.revert();
  }, [language]);

  useEffect(() => {
    if (loading || prefersReduced() || !listRef.current) return undefined;
    const nodes = Array.from(listRef.current.querySelectorAll('[data-row]')).slice(0, ANIMATED_ROWS_MAX);
    if (!nodes.length) return undefined;
    const tween = gsap.fromTo(
      nodes,
      { autoAlpha: 0, y: 8 },
      { autoAlpha: 1, y: 0, duration: 0.28, stagger: 0.025, ease: 'power2.out', clearProps: 'transform,opacity,visibility', overwrite: true },
    );
    return () => {
      tween.kill();
      gsap.set(nodes, { clearProps: 'transform,opacity,visibility' });
    };
  }, [listKey, loading]);

  return (
    <div
      ref={pageRef}
      dir={dir}
      lang={language}
      style={font}
      className="nb-page mt-16 min-h-screen overflow-x-hidden py-5 text-start sm:py-6 lg:ps-52"
    >
      {STYLE_EL}
      <Defs3D />
      <Toaster darkMode={darkMode} />

      <div key={language} className="mx-auto max-w-7xl space-y-4 px-3 sm:space-y-6 sm:px-6">
        <div data-intro className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <span className="nb-bar" aria-hidden="true" />
            <h1 className="mt-2 text-2xl font-extrabold leading-[1.15] tracking-tight rtl:tracking-normal sm:text-3xl">
              {t.title[0]}{t.title[1]}
            </h1>
            <p className="nb-muted mt-2 text-xs font-semibold">{t.subtitle}</p>
          </div>
          <button type="button" onClick={refresh} disabled={loading} aria-label={tt.refresh} title={tt.refresh} className={`${BTN_MD} h-11 uppercase rtl:tracking-normal md:h-10`}>
            <FiRefreshCw size={14} className={loading ? 'animate-spin motion-reduce:animate-none' : ''} aria-hidden="true" /> {tt.refresh}
          </button>
        </div>

        <div data-intro className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {statCards.map((s) => <StatCard key={s.label} {...s} />)}
        </div>

        {banner && <StatusBanner kind={banner.kind} text={banner.text} />}

        <div className="grid grid-cols-1 items-start gap-4 sm:gap-5 lg:grid-cols-3">
          <section data-intro className={`${CARD} space-y-5 p-4 sm:p-5 lg:sticky lg:top-20 lg:col-span-1`}>
            <div className="space-y-3">
              <SectionTitle>{t.choosePlan}</SectionTitle>
              <PlanCard t={t} priceLabel={tt.price} nf={nf} />
            </div>

            <div className="space-y-3">
              <SectionTitle>{t.durationTitle}</SectionTitle>
              <MonthsDropdown value={duration} options={durationOptions} onChange={setDuration} ariaLabel={t.durationAria} />
            </div>

            <div className="space-y-3">
              <SectionTitle>{X.summary}</SectionTitle>
              <div className={`${PANEL} space-y-2.5 px-4 py-3`}>
                <SummaryRow label={t.plans[PLAN].label} value={t.durations[duration] || nf.format(duration)} />
                <SummaryRow label={X.monthlyPrice} value={formatPrice(PRICE_PER_MONTH, tt.price, nf)} />
                <div className="nb-line border-t-2 border-dotted pt-2.5">
                  <SummaryRow label={t.totalDue} value={formatPrice(total, tt.price, nf)} strong />
                </div>
              </div>
            </div>

            <div className="space-y-3">
            
              <button
                type="button"
                disabled={submitting}
                aria-busy={submitting}
                onClick={handleCash}
                style={ORANGE_STYLE}
                className={`${BTN_PRIMARY} h-12 w-full !bg-[#f97316] !text-white text-[13px] font-extrabold uppercase rtl:tracking-normal disabled:!opacity-80 md:h-11`}
              >
                <FiDollarSign size={14} aria-hidden="true" /> {t.payCash}
              </button>
              
            </div>
          </section>

          <section data-intro className={`${CARD} min-w-0 overflow-hidden lg:col-span-2`}>
            <div className="nb-gray nb-line flex flex-wrap items-center justify-between gap-2 border-b-2 px-4 py-3.5 sm:px-5">
              <SectionTitle>{t.history.title}</SectionTitle>
              <RowsDropdown value={rowsPerPage} onChange={setRowsPerPage} label={tt.rows} formatNumber={nf.format} />
            </div>

            <div role="tablist" aria-label={t.history.tabsAria} className="slim-scroll nb-line flex gap-2 overflow-x-auto border-b-2 p-3">
              {TAB_KEYS.map((key) => (
                <TabBtn key={key} k={key} active={tab === key} label={t.tabs[key]} count={nf.format(counts[key])} onSelect={setTab} />
              ))}
            </div>

            <div ref={listRef} aria-busy={loading}>
              {isDesktop ? (
                <div data-lenis-prevent className="slim-scroll max-h-[60vh] overflow-auto">
                  <table className="w-full min-w-[520px] border-collapse text-start">
                    <thead className={HEAD_CLS}>
                      <tr>
                        <th scope="col" className={TH}>{t.history.columns.type}</th>
                        <th scope="col" className={TH}>{t.history.columns.amount}</th>
                        <th scope="col" className={TH}>{t.history.columns.validity}</th>
                        <th scope="col" className={TH}>{t.history.columns.status}</th>
                      </tr>
                    </thead>
                    <tbody className="nb-rows">
                      {showSkeleton ? (
                        SKELETON_ROWS.map((i) => (
                          <tr key={i} className="animate-pulse motion-reduce:animate-none">
                            {SKELETON_COLS.map((j) => (
                              <td key={j} className="px-3 py-4"><div className="nb-gray nb-line h-3.5 w-full border-2" /></td>
                            ))}
                          </tr>
                        ))
                      ) : showEmpty ? (
                        <tr>
                          <td colSpan={4} className="px-6 py-12">
                            <EmptyState3D kind="box" title={t.history.emptyTitle} subtitle={t.history.emptySub} darkMode={darkMode} />
                          </td>
                        </tr>
                      ) : (
                        paginated.map((s) => (
                          <SubRow key={s.id ?? `${s.startDate}-${s.type}`} sub={s} t={t} priceLabel={tt.price} fm={fm} />
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              ) : showSkeleton ? (
                <div className="grid gap-3 p-3 sm:grid-cols-2" aria-hidden="true">
                  {SKELETON_ROWS.map((i) => (
                    <div key={i} className={`${CARD} animate-pulse space-y-3 p-3.5 motion-reduce:animate-none`}>
                      <div className="nb-gray nb-line h-4 w-2/3 border-2" />
                      <div className="grid grid-cols-2 gap-2">
                        <div className="nb-gray nb-line h-12 border-2" />
                        <div className="nb-gray nb-line h-12 border-2" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : showEmpty ? (
                <div className="px-4 py-10">
                  <EmptyState3D kind="box" title={t.history.emptyTitle} subtitle={t.history.emptySub} darkMode={darkMode} />
                </div>
              ) : (
                <div className="grid gap-3 p-3 sm:grid-cols-2">
                  {paginated.map((s) => (
                    <SubCard key={s.id ?? `${s.startDate}-${s.type}`} sub={s} t={t} priceLabel={tt.price} fm={fm} />
                  ))}
                </div>
              )}
            </div>

            {filtered.length > 0 && (
              <div className="nb-gray nb-line flex flex-col items-center justify-between gap-3 border-t-2 px-4 py-3 sm:flex-row">
                <p className="nb-muted text-center text-xs font-semibold">
                  {renderTpl(t.history.showing, {
                    range: <b className="tabular-nums" style={INK_STYLE}>{nf.format(from)}–{nf.format(to)}</b>,
                    total: <b className="tabular-nums" style={INK_STYLE}>{nf.format(filtered.length)}</b>,
                  })}
                </p>
                {totalPages > 1 && <Pagination page={page} total={totalPages} onChange={setCurrentPage} labels={tt} formatNumber={nf.format} />}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

export default memo(Subscriptions);