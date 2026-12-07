import React, {
  useState, useEffect, useLayoutEffect, useCallback, useRef, useId, useMemo, useDeferredValue, memo, useSyncExternalStore,
} from 'react';
import {
  FiX, FiCheck, FiChevronDown, FiChevronLeft, FiChevronRight, FiSearch, FiStar,
} from 'react-icons/fi';
import { gsap } from 'gsap';
import { useModalLock } from './ListingKit';

const LENIS_KEY = '__trLenis';
const DESKTOP_Q = '(min-width: 1024px)';
const REDUCED_Q = '(prefers-reduced-motion: reduce)';
const QUERY_MAX = 100;
const OPTION_MAX = 300;
const CTRL_RE = /[\p{Cc}\p{Cf}<>`\\]/gu;
const EASE = 'power3.out';
const THUMB = 22;

export const FOCUS = 'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ring)]';
export const PRESS = 'transition-[transform,background-color,color,border-color,opacity] duration-200 ease-out active:scale-[0.98] motion-reduce:transition-none';
export const HOVER_OK = '[@media(hover:hover)]';
export const ACCENT = 'border-[color:var(--ac)] bg-[color:var(--ac)] text-[color:var(--acx)]';

const ACCENT_HOVER = `${HOVER_OK}:hover:border-[color:var(--ach)] ${HOVER_OK}:hover:bg-[color:var(--ach)]`;
const SURFACE = 'border border-solid border-[color:var(--ln)] bg-[color:var(--sf)] text-[color:var(--tx)]';
const BTN_BASE = `inline-flex min-h-10 cursor-pointer select-none items-center justify-center gap-2 rounded-full border border-solid px-4 py-2 text-sm font-bold ${PRESS} ${FOCUS} disabled:cursor-not-allowed disabled:opacity-50`;
const BTN_GHOST = `${BTN_BASE} border-[color:var(--ln)] bg-[color:var(--sf)] text-[color:var(--tx)] ${HOVER_OK}:hover:border-[color:var(--nbh)] ${HOVER_OK}:hover:bg-[color:var(--sf2)]`;
const BTN_SOLID = `${BTN_BASE} ${ACCENT} ${ACCENT_HOVER}`;
const ICON_BTN = `inline-flex cursor-pointer select-none items-center justify-center rounded-full border border-solid border-[color:var(--ln)] bg-[color:var(--sf)] text-[color:var(--tx)] ${PRESS} ${FOCUS} ${HOVER_OK}:hover:border-[color:var(--nbh)] ${HOVER_OK}:hover:bg-[color:var(--sf2)] disabled:cursor-not-allowed disabled:opacity-40`;

const KIT_CSS = `
:where(:root){--ac:#39ff88;--ach:#7dffb0;--acx:#052e1e;--wbg:#fbefd3;--wbd:#e6c06a;--wtx:#3a2a06}
.fk-solid{background-color:var(--sf,#fff)!important;opacity:1}
.fk-scroll{scrollbar-width:thin;scrollbar-color:var(--bd) transparent;overscroll-behavior:contain}
.fk-scroll-x{scrollbar-width:none;-ms-overflow-style:none}
.fk-scroll-x::-webkit-scrollbar{display:none}
.fk-layer{will-change:opacity;contain:layout paint style}
.fk-noscroll{scrollbar-width:none;-ms-overflow-style:none;overscroll-behavior:contain}
.fk-noscroll::-webkit-scrollbar{display:none;width:0;height:0}
.fk-search{cursor:text;transition:border-color .15s ease,box-shadow .2s ease,background-color .15s ease}
@media(hover:hover){.fk-search:hover:not(:focus-within){border-color:var(--nbh);box-shadow:0 2px 10px rgba(0,0,0,.08)}}
.fk-search:focus-within{border-color:var(--good);box-shadow:0 4px 16px rgba(0,0,0,.12);outline:3px solid var(--ring);outline-offset:2px}
.fk-search::-webkit-search-cancel-button{display:none}
.fk-range{position:absolute;inset:0;width:100%;height:100%;margin:0;padding:0;background:transparent;pointer-events:none;-webkit-appearance:none;appearance:none;touch-action:pan-y}
.fk-range::-webkit-slider-runnable-track{height:${THUMB}px;background:transparent;border:0}
.fk-range::-moz-range-track{height:${THUMB}px;background:transparent;border:0}
.fk-range::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;pointer-events:auto;width:${THUMB}px;height:${THUMB}px;border-radius:9999px;background:var(--sf,#fff);border:2px solid var(--ac);box-shadow:0 1px 3px rgba(0,0,0,.18);cursor:grab}
.fk-range::-moz-range-thumb{pointer-events:auto;box-sizing:border-box;width:${THUMB}px;height:${THUMB}px;border-radius:9999px;background:var(--sf,#fff);border:2px solid var(--ac);box-shadow:0 1px 3px rgba(0,0,0,.18);cursor:grab}
.fk-range:active::-webkit-slider-thumb{cursor:grabbing}
.fk-range:active::-moz-range-thumb{cursor:grabbing}
.fk-range:focus-visible{outline:none}
.fk-range:focus-visible::-webkit-slider-thumb{outline:3px solid var(--ring);outline-offset:2px}
.fk-range:focus-visible::-moz-range-thumb{outline:3px solid var(--ring);outline-offset:2px}
`;

if (typeof document !== 'undefined' && !document.querySelector('style[data-filter-kit]')) {
  const tag = document.createElement('style');
  tag.setAttribute('data-filter-kit', 'true');
  tag.textContent = KIT_CSS;
  document.head.appendChild(tag);
}

export const prefersReduced = () => typeof window !== 'undefined'
  && typeof window.matchMedia === 'function'
  && window.matchMedia(REDUCED_Q).matches;

const getLenis = () => (typeof window === 'undefined' ? null : window[LENIS_KEY] || null);

export const sanitizeQuery = (v, max = QUERY_MAX) => String(v ?? '')
  .normalize('NFKC')
  .replace(CTRL_RE, '')
  .replace(/\s+/g, ' ')
  .replace(/^\s+/, '')
  .slice(0, max);

export const sanitizeNumber = (v, min, max, fallback = min) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
};

export const fold = (s) => String(s ?? '')
  .normalize('NFKD')
  .replace(/[\u0300-\u036f\u064B-\u065F\u0670\u0640]/g, '')
  .replace(/\u0649/g, '\u064A')
  .replace(/\u0629/g, '\u0647')
  .toLowerCase();

const formatters = new Map();
export const formatNumber = (n, locale) => {
  const key = locale || 'default';
  let f = formatters.get(key);
  if (!f) {
    try { f = new Intl.NumberFormat(locale); } catch { f = new Intl.NumberFormat(); }
    formatters.set(key, f);
  }
  return f.format(n);
};

const subscribeDesktop = (cb) => {
  const m = window.matchMedia(DESKTOP_Q);
  m.addEventListener('change', cb);
  return () => m.removeEventListener('change', cb);
};
const getDesktop = () => window.matchMedia(DESKTOP_Q).matches;
const getFalse = () => false;
export const useIsDesktop = () => useSyncExternalStore(subscribeDesktop, getDesktop, getFalse);

export const useDebounced = (value, delay = 300) => {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    if (!value) { setDebounced(value); return undefined; }
    const h = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(h);
  }, [value, delay]);
  return debounced;
};

let lenisLocks = 0;
const lockLenis = () => { if (lenisLocks++ === 0) getLenis()?.stop(); };
const unlockLenis = () => { if (lenisLocks > 0 && --lenisLocks === 0) getLenis()?.start(); };

export const useLenisPause = (active = true) => {
  useEffect(() => {
    if (!active) return undefined;
    lockLenis();
    return unlockLenis;
  }, [active]);
};

export const useScrollEdges = (ref, dep) => {
  const [edges, setEdges] = useState({ prev: false, next: false });
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const measure = () => {
      const max = el.scrollWidth - el.clientWidth;
      const pos = Math.abs(el.scrollLeft);
      const next = { prev: pos > 4, next: pos < max - 4 };
      setEdges((p) => (p.prev === next.prev && p.next === next.next ? p : next));
    };
    measure();
    el.addEventListener('scroll', measure, { passive: true });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    window.addEventListener('resize', measure, { passive: true });
    return () => {
      el.removeEventListener('scroll', measure);
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [ref, dep]);
  return edges;
};

export const FilterOption = memo(({ active, label, count, onClick, radio = false }) => {
  const disabled = count === 0 && !active;
  return (
    <button
      type="button"
      role={radio ? 'radio' : 'checkbox'}
      aria-checked={active}
      disabled={disabled}
      onClick={onClick}
      className={`group flex min-h-8 w-full cursor-pointer items-center gap-2.5 rounded-md px-2 text-start text-[13px] transition-colors duration-150 motion-reduce:transition-none ${FOCUS} ${HOVER_OK}:hover:bg-[color:var(--sf2)] disabled:cursor-not-allowed disabled:opacity-40 ${active ? 'bg-[color:var(--sf2)] font-semibold' : 'font-medium'}`}
    >
      <span
        aria-hidden="true"
        className={`inline-flex h-4 w-4 flex-shrink-0 items-center justify-center border border-solid transition-[background-color,border-color,transform] duration-150 motion-reduce:transition-none ${radio ? 'rounded-full' : 'rounded-md'} ${active ? `${ACCENT} scale-105` : 'border-[color:var(--bd)] bg-[color:var(--sf)]'}`}
      >
        {active && <FiCheck className="h-2.5 w-2.5" strokeWidth={4} />}
      </span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {count !== undefined && <span dir="ltr" className="text-[11px] tabular-nums text-[color:var(--mu)]">{count}</span>}
    </button>
  );
});

export const FilterGroup = memo(({
  title, art = null, children, showClear = false, onClear, clearLabel, defaultOpen = true, count = 0,
}) => {
  const [open, setOpen] = useState(defaultOpen);
  const bodyId = useId();
  const toggle = useCallback(() => setOpen((v) => !v), []);
  return (
    <section className="border-b border-solid border-[color:var(--ln)] py-3 first:pt-0 last:border-b-0 last:pb-0">
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={toggle}
          className={`flex min-h-9 min-w-0 flex-1 cursor-pointer items-center rounded-md text-start text-sm font-bold ${FOCUS}`}
        >
          <span className="flex min-w-0 items-center gap-2">
            {art}
            <span className="truncate">{title}</span>
            {count > 0 && (
              <span dir="ltr" className={`inline-flex h-4 min-w-[1rem] items-center justify-center rounded-full border border-solid px-1 text-[10px] font-bold tabular-nums ${ACCENT}`}>{count}</span>
            )}
          </span>
        </button>
        {showClear && (
          <button
            type="button"
            onClick={onClear}
            className={`flex-none cursor-pointer rounded-full border border-solid border-[color:var(--good)] px-2.5 py-0.5 text-[11px] font-semibold text-[color:var(--good)] ${PRESS} ${FOCUS}`}
          >
            {clearLabel}
          </button>
        )}
        <button type="button" tabIndex={-1} aria-hidden="true" onClick={toggle} className="flex h-9 w-7 flex-none cursor-pointer items-center justify-center">
          <span className="relative block h-3 w-3">
            <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 rounded bg-current" />
            <span className={`absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 rounded bg-current transition-transform duration-300 motion-reduce:transition-none ${open ? 'scale-y-0' : 'scale-y-100'}`} />
          </span>
        </button>
      </div>
      <div
        id={bodyId}
        {...(open ? {} : { inert: '' })}
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ${open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="flex flex-col gap-0 p-0.5 pt-1">{children}</div>
        </div>
      </div>
    </section>
  );
});

export const FilterSidebar = memo(({
  label, title = null, icon = null, className = '', bodyClassName = 'p-8 lg:p-10', children,
}) => {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || prefersReduced()) return undefined;
    const ctx = gsap.context(() => {
      gsap.from(el, { opacity: 0, y: 10, duration: 0.35, ease: EASE, clearProps: 'opacity,transform' });
    });
    return () => ctx.revert();
  }, []);
  return (
    <aside ref={ref} className={`h-auto w-full self-start ${className}`} aria-label={label}>
      <div className={`h-auto rounded-3xl border border-solid border-[color:var(--ln)] bg-[color:var(--sf)] ${bodyClassName}`}>
        {title && (
          <h2 className="mb-6 flex items-center gap-2 border-b border-solid border-[color:var(--ln)] pb-4 text-xl font-extrabold">
            {icon}<span className="min-w-0 truncate">{title}</span>
          </h2>
        )}
        {children}
      </div>
    </aside>
  );
});

export const FilterDrawer = memo(({
  onClose, title, icon = null, closeLabel, clearLabel, applyLabel, hasFilters, onClear, isRTL = false, children,
}) => {
  const titleId = useId();
  const panelRef = useRef(null);
  const veilRef = useRef(null);
  const closing = useRef(false);
  const closeTl = useRef(null);
  const sign = isRTL ? 1 : -1;

  const requestClose = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    const panel = panelRef.current;
    const veil = veilRef.current;
    if (!panel || !veil || prefersReduced()) { onClose(); return; }
    closeTl.current = gsap.timeline({ onComplete: onClose })
      .to(panel, { xPercent: sign * 100, duration: 0.2, ease: 'power2.in' }, 0)
      .to(veil, { opacity: 0, duration: 0.2, ease: 'power1.in' }, 0);
  }, [onClose, sign]);

  useModalLock(true, requestClose);
  useLenisPause(true);

  useEffect(() => () => { closeTl.current?.kill(); }, []);

  useLayoutEffect(() => {
    const panel = panelRef.current;
    const veil = veilRef.current;
    if (!panel || !veil || prefersReduced()) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo(veil, { opacity: 0 }, { opacity: 1, duration: 0.22, ease: 'power1.out' });
      gsap.fromTo(panel, { xPercent: sign * 100 }, { xPercent: 0, duration: 0.3, ease: EASE });
      gsap.from(panel.querySelectorAll('[data-fk-body] section'), {
        opacity: 0, y: 10, duration: 0.28, ease: EASE, stagger: 0.04, delay: 0.12, clearProps: 'opacity,transform',
      });
    });
    return () => ctx.revert();
  }, [sign]);

  return (
    <div className="fixed inset-0 z-[1100]" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <div ref={veilRef} className="fk-layer absolute inset-0 bg-[color:var(--scrim)]" onClick={requestClose} aria-hidden="true" />
      <div
        ref={panelRef}
        className="fk-solid absolute inset-y-0 start-0 flex w-[min(22rem,90vw)] flex-col overflow-hidden border-e border-solid border-[color:var(--ln)] text-[color:var(--tx)]"
      >
        <div className="flex flex-none items-center justify-between gap-3 border-b border-solid border-[color:var(--ln)] px-5 py-4">
          <h2 id={titleId} className="flex min-w-0 items-center gap-2 text-2xl font-extrabold">
            {icon}<span className="truncate">{title}</span>
          </h2>
          <button type="button" onClick={requestClose} aria-label={closeLabel} className={`${ICON_BTN} h-10 w-10`}>
            <FiX aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>
        <div data-lenis-prevent data-fk-body className="fk-scroll flex-1 overflow-y-auto px-5 py-4">{children}</div>
        <div className="flex gap-3 border-t border-solid border-[color:var(--ln)] p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {hasFilters && <button type="button" onClick={onClear} className={`${BTN_GHOST} flex-1`}>{clearLabel}</button>}
          <button type="button" onClick={requestClose} className={`${BTN_SOLID} flex-[2]`}>{applyLabel}</button>
        </div>
      </div>
    </div>
  );
});

export const SelectField = memo(({
  value, onChange, options, label, className = '',
}) => {
  const onSelect = useCallback((e) => onChange(e.target.value), [onChange]);
  return (
    <div className={`relative ${className}`}>
      <select
        value={value}
        onChange={onSelect}
        aria-label={label}
        className={`min-h-10 w-full cursor-pointer appearance-none rounded-xl ps-3.5 pe-9 text-[13px] font-medium ${SURFACE} ${PRESS} ${FOCUS} ${HOVER_OK}:hover:border-[color:var(--nbh)]`}
      >
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <FiChevronDown aria-hidden="true" className="pointer-events-none absolute end-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2" />
    </div>
  );
});

export const PriceRange = memo(({
  min, max, value, onChange, step = 1, locale, label, minLabel, maxLabel, formatValue,
}) => {
  const lo = sanitizeNumber(value?.[0], min, max, min);
  const hi = sanitizeNumber(value?.[1], min, max, max);
  const [draft, setDraft] = useState([lo, hi]);
  const draftRef = useRef([lo, hi]);
  const dragging = useRef(false);
  const timer = useRef(0);
  const live = useRef({ lo, hi, onChange });
  live.current = { lo, hi, onChange };

  useEffect(() => {
    if (dragging.current) return;
    draftRef.current = [lo, hi];
    setDraft([lo, hi]);
  }, [lo, hi]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const flush = useCallback(() => {
    window.clearTimeout(timer.current);
    const [a, b] = draftRef.current;
    const cur = live.current;
    if (a !== cur.lo || b !== cur.hi) cur.onChange([a, b]);
  }, []);

  const push = useCallback((next) => {
    draftRef.current = next;
    setDraft(next);
    if (!dragging.current) {
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(flush, 180);
    }
  }, [flush]);

  const onLo = useCallback((e) => {
    push([sanitizeNumber(e.target.value, min, draftRef.current[1], min), draftRef.current[1]]);
  }, [push, min]);

  const onHi = useCallback((e) => {
    push([draftRef.current[0], sanitizeNumber(e.target.value, draftRef.current[0], max, max)]);
  }, [push, max]);

  const onDown = useCallback(() => { dragging.current = true; }, []);
  const onUp = useCallback(() => { dragging.current = false; flush(); }, [flush]);

  const span = Math.max(1, max - min);
  const fa = (draft[0] - min) / span;
  const fb = (draft[1] - min) / span;
  const fmt = formatValue || ((n) => formatNumber(n, locale));
  const loOnTop = fa > 0.5;

  const shared = {
    min, max, step, type: 'range', onPointerDown: onDown, onPointerUp: onUp, onPointerCancel: onUp, onBlur: flush, className: 'fk-range',
  };

  return (
    <div className="px-0.5 pb-0.5 pt-2">
      <div className="relative" style={{ height: THUMB }}>
        <div aria-hidden="true" className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-[color:var(--ln)]" />
        <div
          aria-hidden="true"
          className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-[color:var(--ac)]"
          style={{
            insetInlineStart: `calc(${fa} * (100% - ${THUMB}px) + ${THUMB / 2}px)`,
            insetInlineEnd: `calc(${1 - fb} * (100% - ${THUMB}px) + ${THUMB / 2}px)`,
          }}
        />
        <input
          {...shared}
          value={draft[0]}
          onChange={onLo}
          aria-label={minLabel || label}
          aria-valuetext={fmt(draft[0])}
          style={{ zIndex: loOnTop ? 4 : 3 }}
        />
        <input
          {...shared}
          value={draft[1]}
          onChange={onHi}
          aria-label={maxLabel || label}
          aria-valuetext={fmt(draft[1])}
          style={{ zIndex: loOnTop ? 3 : 4 }}
        />
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-3 text-xs font-medium text-[color:var(--mu)]">
        <span dir="ltr" className="tabular-nums">{fmt(draft[0])}</span>
        <span dir="ltr" className="tabular-nums">{fmt(draft[1])}</span>
      </div>
    </div>
  );
});

const OptionRow = memo(({ option, active, onToggle, radio }) => {
  const click = useCallback(() => onToggle(option.value), [onToggle, option.value]);
  return <FilterOption active={active} label={option.label} count={option.count} onClick={click} radio={radio} />;
});

export const SortList = memo(({
  options, value, onChange, label,
}) => (
  <div role="radiogroup" aria-label={label} className="flex flex-col">
    {options.map((o) => (
      <OptionRow key={o.value} option={o} active={o.value === value} onToggle={onChange} radio />
    ))}
  </div>
));

export const FilterSwitch = memo(({ checked, onChange, label }) => {
  const click = useCallback(() => onChange(!checked), [onChange, checked]);
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={click}
      className={`flex min-h-9 w-full cursor-pointer items-center justify-between gap-3 rounded-md px-2 text-start text-[13px] font-medium ${FOCUS} ${HOVER_OK}:hover:bg-[color:var(--sf2)]`}
    >
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <span
        aria-hidden="true"
        className={`relative h-5 w-9 flex-none rounded-full border border-solid transition-colors duration-200 motion-reduce:transition-none ${checked ? 'border-[color:var(--ac)] bg-[color:var(--ac)]' : 'border-[color:var(--bd)] bg-[color:var(--sf2)]'}`}
      >
        <span
          className={`absolute top-1/2 h-3.5 w-3.5 -translate-y-1/2 rounded-full bg-white shadow transition-[inset-inline-start] duration-200 motion-reduce:transition-none ${checked ? 'start-[1.125rem]' : 'start-0.5'}`}
        />
      </span>
    </button>
  );
});

export const RatingFilter = memo(({
  value, onChange, options = [4, 3, 2, 1], suffix, label,
}) => (
  <div role="radiogroup" aria-label={label} className="flex flex-col">
    {options.map((n) => {
      const on = value === n;
      return (
        <FilterOption
          key={n}
          radio
          active={on}
          onClick={() => onChange(on ? null : n)}
          label={(
            <span className="flex items-center gap-1.5">
              <span aria-hidden="true" className="flex items-center gap-0.5">
                {Array.from({ length: 5 }, (_, i) => (
                  <FiStar key={i} className={`h-3.5 w-3.5 ${i < n ? 'fill-current text-amber-500' : 'text-[color:var(--bd)]'}`} />
                ))}
              </span>
              <span className="sr-only">{n}</span>
              <span>{suffix}</span>
            </span>
          )}
        />
      );
    })}
  </div>
));

export const ChipGroup = memo(({
  options, selected, onToggle, label,
}) => (
  <div role="group" aria-label={label} className="flex flex-wrap gap-1.5 p-0.5">
    {options.map((o) => {
      const on = selected.includes(o.value);
      return (
        <button
          key={o.value}
          type="button"
          aria-pressed={on}
          disabled={o.count === 0 && !on}
          onClick={() => onToggle(o.value)}
          className={`inline-flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-solid px-3 text-xs font-semibold ${PRESS} ${FOCUS} disabled:cursor-not-allowed disabled:opacity-40 ${
            on
              ? `${ACCENT} ${ACCENT_HOVER}`
              : `border-[color:var(--ln)] bg-[color:var(--sf)] text-[color:var(--tx)] ${HOVER_OK}:hover:border-[color:var(--nbh)] ${HOVER_OK}:hover:bg-[color:var(--sf2)]`
          }`}
        >
          <span>{o.label}</span>
          {o.count !== undefined && <span dir="ltr" className="tabular-nums opacity-70">{o.count}</span>}
        </button>
      );
    })}
  </div>
));

export const FilterOptionList = memo(({
  options, selected, onToggle, radio = false, searchable = false, searchPlaceholder, searchLabel, limit = 6,
  showMoreLabel, showLessLabel, emptyLabel,
}) => {
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState(false);
  const deferred = useDeferredValue(query);
  const sel = useMemo(() => new Set(selected), [selected]);
  const index = useMemo(() => options.map((o) => fold(o.label)), [options]);

  const filtered = useMemo(() => {
    const q = fold(deferred.trim());
    if (!q) return options.length > OPTION_MAX ? options.slice(0, OPTION_MAX) : options;
    const out = [];
    for (let i = 0; i < options.length && out.length < OPTION_MAX; i++) {
      if (index[i].includes(q)) out.push(options[i]);
    }
    return out;
  }, [options, index, deferred]);

  const visible = useMemo(() => {
    if (expanded || deferred) return filtered;
    return filtered.filter((o, i) => i < limit || sel.has(o.value));
  }, [filtered, expanded, deferred, limit, sel]);

  const extra = filtered.length - visible.length;
  const canToggle = !deferred && filtered.length > limit;
  const onInput = useCallback((e) => setQuery(sanitizeQuery(e.target.value, 60)), []);
  const toggleExpanded = useCallback(() => setExpanded((v) => !v), []);

  return (
    <>
      {searchable && (
        <div className="relative mb-1.5">
          <FiSearch aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[color:var(--mu)]" />
          <input
            type="search"
            value={query}
            onChange={onInput}
            placeholder={searchPlaceholder}
            aria-label={searchLabel || searchPlaceholder}
            maxLength={60}
            autoComplete="off"
            spellCheck={false}
            className={`h-9 w-full rounded-xl border border-solid border-[color:var(--ln)] bg-[color:var(--sf)] ps-9 pe-3 text-[13px] font-medium placeholder:text-[color:var(--mu)] ${FOCUS} ${HOVER_OK}:hover:border-[color:var(--nbh)] [&::-webkit-search-cancel-button]:hidden`}
          />
        </div>
      )}
      <div role={radio ? 'radiogroup' : 'group'} aria-label={searchLabel} className="flex flex-col">
        {visible.map((o) => (
          <OptionRow key={o.value} option={o} active={sel.has(o.value)} onToggle={onToggle} radio={radio} />
        ))}
      </div>
      {visible.length === 0 && <p className="px-2 py-1 text-xs text-[color:var(--mu)]">{emptyLabel}</p>}
      {(canToggle && (extra > 0 || expanded)) && (
        <button
          type="button"
          onClick={toggleExpanded}
          aria-expanded={expanded}
          className={`mt-1 cursor-pointer self-start rounded-md px-2 py-1 text-xs font-bold text-[color:var(--good)] underline underline-offset-4 ${FOCUS}`}
        >
          {expanded ? showLessLabel : `${showMoreLabel} (${extra})`}
        </button>
      )}
    </>
  );
});

export const Dropdown = memo(({
  value, onChange, options, label, icon = null, className = '', tall = false,
}) => {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const rootRef = useRef(null);
  const btnRef = useRef(null);
  const listRef = useRef(null);
  const uid = useId().replace(/:/g, '');
  const listId = `${uid}-list`;
  const selectedIdx = Math.max(0, options.findIndex((o) => o.value === value));
  const current = options[selectedIdx];

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (!rootRef.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  useEffect(() => { if (open) setActive(selectedIdx); }, [open, selectedIdx]);
  useEffect(() => { if (open) listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' }); }, [open, active]);

  useLayoutEffect(() => {
    const el = listRef.current;
    if (!open || !el || prefersReduced()) return undefined;
    const tween = gsap.fromTo(el, { opacity: 0, y: -6, scale: 0.98 }, {
      opacity: 1, y: 0, scale: 1, duration: 0.16, ease: EASE, transformOrigin: 'top', clearProps: 'transform,opacity',
    });
    return () => tween.kill();
  }, [open]);

  const choose = useCallback((i) => {
    const o = options[i];
    if (o) onChange(o.value);
    setOpen(false);
    btnRef.current?.focus();
  }, [options, onChange]);

  const onKeyDown = (e) => {
    const last = options.length - 1;
    switch (e.key) {
      case 'ArrowDown': e.preventDefault(); if (!open) setOpen(true); else setActive((i) => Math.min(i + 1, last)); break;
      case 'ArrowUp': e.preventDefault(); if (!open) setOpen(true); else setActive((i) => Math.max(i - 1, 0)); break;
      case 'Home': if (open) { e.preventDefault(); setActive(0); } break;
      case 'End': if (open) { e.preventDefault(); setActive(last); } break;
      case 'Enter':
      case ' ': e.preventDefault(); if (open) choose(active); else setOpen(true); break;
      case 'Escape': if (open) { e.preventDefault(); e.stopPropagation(); setOpen(false); } break;
      case 'Tab': setOpen(false); break;
      default:
    }
  };

  return (
    <div ref={rootRef} className={`relative ${open ? 'z-30' : ''} ${className}`}>
      <button
        ref={btnRef}
        type="button"
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? `${uid}-o${active}` : undefined}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={onKeyDown}
        className={`flex w-full min-w-[8rem] cursor-pointer items-center justify-between gap-2 rounded-full px-5 text-start text-sm font-semibold ${tall ? 'min-h-12 sm:min-h-14' : 'min-h-11'} ${SURFACE} ${PRESS} ${FOCUS} ${HOVER_OK}:hover:border-[color:var(--nbh)]`}
      >
        <span className="flex min-w-0 items-center gap-2">
          {icon}
          <span className="hidden text-[color:var(--mu)] sm:inline">{label}:</span>
          <span className="truncate font-bold">{current?.label}</span>
        </span>
        <FiChevronDown aria-hidden="true" className={`h-4 w-4 flex-shrink-0 transition-transform duration-150 motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={label}
          tabIndex={-1}
          data-lenis-prevent=""
          className={`fk-scroll fk-solid absolute end-0 top-full z-30 mt-2 max-h-64 w-56 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-2xl p-1 shadow-lg ${SURFACE}`}
        >
          {options.map((o, i) => {
            const selected = o.value === value;
            return (
              <li
                key={o.value}
                id={`${uid}-o${i}`}
                role="option"
                aria-selected={selected}
                onPointerEnter={() => setActive(i)}
                onClick={() => choose(i)}
                className={`flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm ${
                  selected ? 'bg-[color:var(--ac)] font-bold text-[color:var(--acx)]' : i === active ? 'bg-[color:var(--sf2)] font-bold' : 'font-medium'
                }`}
              >
                <span className="truncate">{o.label}</span>
                {selected && <FiCheck aria-hidden="true" className="h-4 w-4 flex-shrink-0" strokeWidth={3} />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
});

export const Pill = memo(({
  active = false, pressed, onClick, icon = null, children, ariaHaspopup, disabled = false, className = '',
}) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    aria-pressed={ariaHaspopup ? undefined : pressed}
    aria-haspopup={ariaHaspopup}
    className={`inline-flex h-11 flex-none cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full border border-solid px-5 text-base font-bold ${PRESS} ${FOCUS} disabled:cursor-not-allowed disabled:opacity-50 ${
      active
        ? `${ACCENT} ${ACCENT_HOVER}`
        : `border-[color:var(--ln)] bg-[color:var(--sf)] text-[color:var(--tx)] ${HOVER_OK}:hover:border-[color:var(--nbh)] ${HOVER_OK}:hover:bg-[color:var(--sf2)]`
    } ${className}`}
  >
    {icon}
    <span>{children}</span>
  </button>
));

export const ToggleChip = memo(({ checked, onChange, children }) => {
  const onClick = useCallback(() => onChange(!checked), [onChange, checked]);
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={onClick}
      className={`inline-flex h-11 flex-none cursor-pointer items-center gap-2.5 whitespace-nowrap rounded-full border border-solid px-4 text-base font-bold ${PRESS} ${FOCUS} ${
        checked
          ? 'border-[color:var(--wbd)] bg-[color:var(--wbg)] text-[color:var(--wtx)]'
          : `border-[color:var(--ln)] bg-[color:var(--sf)] text-[color:var(--tx)] ${HOVER_OK}:hover:border-[color:var(--nbh)]`
      }`}
    >
      <span
        aria-hidden="true"
        className={`inline-flex h-5 w-5 items-center justify-center rounded-md border-2 border-solid transition-colors duration-150 motion-reduce:transition-none ${
          checked ? 'border-[color:var(--wtx)] bg-[color:var(--wbd)] text-[color:var(--wtx)]' : 'border-[color:var(--bd)] bg-transparent'
        }`}
      >
        {checked && <FiCheck className="h-3 w-3" strokeWidth={4} />}
      </span>
      <span>{children}</span>
    </button>
  );
});

export const SegmentedControl = memo(({
  label, options, value, onChange, ariaLabel, isRTL = false, className = '',
}) => {
  const rootRef = useRef(null);
  const indRef = useRef(null);
  const btnRefs = useRef([]);
  const mounted = useRef(false);
  const idx = options.findIndex((o) => o.value === value);

  const place = useCallback((animate) => {
    const ind = indRef.current;
    const btn = btnRefs.current[idx];
    if (!ind) return;
    if (!btn) { gsap.set(ind, { opacity: 0 }); return; }
    const vars = {
      x: btn.offsetLeft, y: btn.offsetTop, width: btn.offsetWidth, height: btn.offsetHeight, opacity: 1,
    };
    if (animate && !prefersReduced()) gsap.to(ind, { ...vars, duration: 0.28, ease: EASE, overwrite: true });
    else gsap.set(ind, vars);
  }, [idx]);

  useLayoutEffect(() => {
    place(mounted.current);
    mounted.current = true;
  }, [place, options.length]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => place(false));
    ro.observe(root);
    return () => ro.disconnect();
  }, [place]);

  useEffect(() => () => { if (indRef.current) gsap.killTweensOf(indRef.current); }, []);

  const onKeyDown = useCallback((e) => {
    const last = options.length - 1;
    const fwd = isRTL ? 'ArrowLeft' : 'ArrowRight';
    const back = isRTL ? 'ArrowRight' : 'ArrowLeft';
    let next = -1;
    if (e.key === fwd || e.key === 'ArrowDown') next = Math.min(idx + 1, last);
    else if (e.key === back || e.key === 'ArrowUp') next = Math.max(idx - 1, 0);
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = last;
    if (next < 0) return;
    e.preventDefault();
    onChange(options[next].value);
    btnRefs.current[next]?.focus();
  }, [idx, options, onChange, isRTL]);

  return (
    <div
      ref={rootRef}
      role="radiogroup"
      aria-label={ariaLabel || label}
      onKeyDown={onKeyDown}
      className={`relative inline-flex items-center rounded-full border border-solid border-[color:var(--ln)] bg-[color:var(--sf)] p-1 ${className}`}
    >
      <span
        ref={indRef}
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0 rounded-full bg-[color:var(--ac)] opacity-0"
      />
      {label && <span aria-hidden="true" className="relative z-10 px-3 text-base font-medium text-[color:var(--mu)]">{label}</span>}
      {options.map((o, i) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            ref={(el) => { btnRefs.current[i] = el; }}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on || (idx < 0 && i === 0) ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={`relative z-10 h-9 min-w-[2.75rem] cursor-pointer rounded-full px-3 text-base font-bold transition-colors duration-200 motion-reduce:transition-none ${FOCUS} ${on ? 'text-[color:var(--acx)]' : `text-[color:var(--tx)] ${HOVER_OK}:hover:bg-[color:var(--sf2)]`}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
});

export const Chip = memo(({
  active = false, onClick, icon = null, children, ariaHaspopup,
}) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={ariaHaspopup ? undefined : active}
    aria-haspopup={ariaHaspopup}
    className={`inline-flex h-10 flex-none cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border border-solid px-4 text-sm ${PRESS} ${FOCUS} ${
      active
        ? 'border-[color:var(--good)] bg-[color:var(--sf)] font-semibold text-[color:var(--good)]'
        : `border-[color:var(--ln)] bg-[color:var(--sf)] font-medium ${HOVER_OK}:hover:border-[color:var(--nbh)]`
    }`}
  >
    {icon}
    <span className="max-w-[10rem] truncate">{children}</span>
    {active && <FiX aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2.5} />}
  </button>
));

export const CountBadge = memo(({ count }) => (
  <span dir="ltr" className={`inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded-full border border-solid px-1 text-[11px] font-bold tabular-nums ${ACCENT}`}>{count}</span>
));

export const ChipRail = memo(({
  isRTL = false, prevLabel, nextLabel, depKey, children,
}) => {
  const ref = useRef(null);
  const edges = useScrollEdges(ref, depKey);
  const nudge = useCallback((sign) => {
    const el = ref.current;
    if (!el) return;
    const flip = isRTL ? -1 : 1;
    el.scrollBy({ left: sign * flip * Math.max(200, el.clientWidth * 0.6), behavior: prefersReduced() ? 'auto' : 'smooth' });
  }, [isRTL]);
  return (
    <div className="flex items-center gap-2">
      {edges.prev && (
        <button type="button" onClick={() => nudge(-1)} aria-label={prevLabel} className={`${ICON_BTN} h-9 w-9 flex-none`}>
          <FiChevronLeft aria-hidden="true" className="h-4 w-4 rtl:rotate-180" />
        </button>
      )}
      <div ref={ref} data-lenis-prevent-wheel className="fk-scroll-x flex min-w-0 flex-1 items-center gap-2 overflow-x-auto py-1">{children}</div>
      {edges.next && (
        <button type="button" onClick={() => nudge(1)} aria-label={nextLabel} className={`${ICON_BTN} h-9 w-9 flex-none`}>
          <FiChevronRight aria-hidden="true" className="h-4 w-4 rtl:rotate-180" />
        </button>
      )}
    </div>
  );
});

export const SearchField = memo(({
  value, onChange, placeholder, ariaLabel, clearLabel, max = QUERY_MAX, tall = false, delay = 300, className = '',
}) => {
  const [local, setLocal] = useState(value ?? '');
  const inputRef = useRef(null);
  const timer = useRef(0);
  const sent = useRef(value ?? '');
  const cb = useRef(onChange);
  cb.current = onChange;

  useEffect(() => {
    const next = value ?? '';
    if (next === sent.current) return;
    window.clearTimeout(timer.current);
    sent.current = next;
    setLocal(next);
  }, [value]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const emit = useCallback((v) => {
    window.clearTimeout(timer.current);
    if (v === sent.current) return;
    sent.current = v;
    cb.current(v);
  }, []);

  const onInput = useCallback((e) => {
    const v = sanitizeQuery(e.target.value, max);
    setLocal(v);
    window.clearTimeout(timer.current);
    if (delay <= 0 || !v) { emit(v); return; }
    timer.current = window.setTimeout(() => emit(v), delay);
  }, [max, delay, emit]);

  const clear = useCallback(() => {
    setLocal('');
    emit('');
    inputRef.current?.focus();
  }, [emit]);

  const onKeyDown = useCallback((e) => {
    if (e.key === 'Enter') { emit(sanitizeQuery(e.currentTarget.value, max)); return; }
    if (e.key === 'Escape' && e.currentTarget.value) { e.preventDefault(); clear(); }
  }, [emit, clear, max]);

  const onBoxMouseDown = useCallback((e) => {
    if (e.target === inputRef.current || e.target.closest('button')) return;
    e.preventDefault();
    inputRef.current?.focus();
  }, []);

  return (
    <div
      role="search"
      onMouseDown={onBoxMouseDown}
      className={`fk-search group relative flex min-w-0 flex-1 basis-full items-center gap-3 rounded-full border border-solid border-[color:var(--ln)] bg-[color:var(--sf)] ps-6 pe-2.5 active:bg-[color:var(--sf2)] motion-reduce:transition-none sm:min-w-[18rem] sm:basis-0 lg:min-w-[22rem] ${tall ? 'h-14 sm:h-16' : 'h-12 sm:h-14'} ${className}`}
    >
      <FiSearch aria-hidden="true" className="h-5 w-5 flex-none text-[color:var(--mu)] transition-colors duration-150 group-focus-within:text-[color:var(--good)] motion-reduce:transition-none" />
      <input
        ref={inputRef}
        type="search"
        value={local}
        onChange={onInput}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        aria-label={ariaLabel}
        maxLength={max}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        enterKeyHint="search"
        inputMode="search"
        className="h-full min-w-0 flex-1 cursor-text bg-transparent text-base font-semibold outline-none placeholder:font-medium placeholder:text-[color:var(--mu)] sm:text-lg"
      />
      {local && (
        <button type="button" onClick={clear} aria-label={clearLabel} className={`flex h-9 w-9 flex-none cursor-pointer items-center justify-center rounded-full ${PRESS} ${HOVER_OK}:hover:bg-[color:var(--sf2)] ${FOCUS}`}>
          <FiX aria-hidden="true" className="h-5 w-5" />
        </button>
      )}
    </div>
  );
});

const pageWindow = (cur, total) => {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const set = new Set([1, total, cur - 1, cur, cur + 1]);
  if (cur <= 3) [2, 3, 4].forEach((x) => set.add(x));
  if (cur >= total - 2) [total - 1, total - 2, total - 3].forEach((x) => set.add(x));
  const nums = [...set].filter((x) => x >= 1 && x <= total).sort((a, b) => a - b);
  const out = [];
  nums.forEach((x, i) => { if (i && x - nums[i - 1] > 1) out.push(`gap-${x}`); out.push(x); });
  return out;
};

export const Pager = memo(({
  page, totalPages, onChange, pending = false, navLabel, prevLabel, nextLabel,
}) => {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label={navLabel} aria-busy={pending} className="flex flex-wrap items-center justify-center gap-2">
      <button type="button" className={`${ICON_BTN} h-10 w-10`} disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label={prevLabel}>
        <FiChevronLeft aria-hidden="true" className="h-4 w-4 rtl:rotate-180" />
      </button>
      {pageWindow(page, totalPages).map((x) => (typeof x === 'number' ? (
        <button
          key={x}
          type="button"
          onClick={() => onChange(x)}
          aria-label={String(x)}
          aria-current={x === page ? 'page' : undefined}
          className={`${ICON_BTN} h-10 min-w-[2.5rem] px-2 text-sm font-bold tabular-nums ${x === page ? '!border-[color:var(--ac)] !bg-[color:var(--ac)] !text-[color:var(--acx)]' : ''}`}
        >
          <span dir="ltr">{x}</span>
        </button>
      ) : <span key={x} aria-hidden="true" className="px-1 font-bold text-[color:var(--mu)]">…</span>))}
      <button type="button" className={`${ICON_BTN} h-10 w-10`} disabled={page >= totalPages} onClick={() => onChange(page + 1)} aria-label={nextLabel}>
        <FiChevronRight aria-hidden="true" className="h-4 w-4 rtl:rotate-180" />
      </button>
    </nav>
  );
});

export const FilterToolbar = memo(({
  count, countLabel, hasFilters, onClearAll, clearAllLabel, lead = null, end = null, below = null, children,
}) => (
  <div className="mb-6 space-y-4">
    <div className="flex flex-wrap items-center gap-x-3 gap-y-3">
      <p role="status" className="flex min-w-0 items-center gap-3 pe-1 text-xl font-extrabold leading-8 sm:text-2xl">
        {lead}
        <span className="min-w-0">
          <span dir="ltr" className="tabular-nums">{count}</span>{' '}{countLabel}
        </span>
      </p>
      {children}
      {end && <div className="ms-auto flex flex-wrap items-center gap-3">{end}</div>}
    </div>
    {(below || hasFilters) && (
      <div className="flex flex-wrap items-center gap-3">
        {below}
        {hasFilters && (
          <button
            type="button"
            onClick={onClearAll}
            className={`flex-none cursor-pointer whitespace-nowrap rounded-md px-2 text-sm font-bold text-[color:var(--good)] underline decoration-2 underline-offset-4 ${FOCUS}`}
          >
            {clearAllLabel}
          </button>
        )}
      </div>
    )}
  </div>
));

const DEFAULT_LABELS = {
  title: 'Filters',
  sortBy: 'Sort by',
  relevance: 'Relevance',
  cheapest: 'Cheapest',
  newest: 'Newest',
  category: 'Category',
  allCategories: 'All categories',
  price: 'Price (EGP)',
  minPrice: 'Minimum price',
  maxPrice: 'Maximum price',
  condition: 'Condition',
  conditionNew: 'New',
  conditionUsed: 'Used',
  conditionRefurbished: 'Refurbished',
  availability: 'Availability',
  inStock: 'In stock only',
  hasDiscount: 'Has discount',
  freeShipping: 'Free shipping',
  brand: 'Brand',
  shop: 'Shop',
  place: 'Place',
  rating: 'Rating',
  ratingSuffix: '& up',
  searchBrands: 'Search brands',
  searchShops: 'Search shops',
  searchPlaces: 'Search places',
  showMore: 'Show more',
  showLess: 'Show less',
  empty: 'No results',
  clear: 'Clear',
};

const EMPTY = [];

export const ProductFilterGroups = memo(({
  filters = {}, onChange, facets = {}, labels, priceBounds = [0, 100000], priceStep = 100, locale, hide = EMPTY,
}) => {
  const L = useMemo(() => ({ ...DEFAULT_LABELS, ...labels }), [labels]);
  const hidden = useMemo(() => new Set(hide), [hide]);
  const fRef = useRef(filters);
  const cbRef = useRef(onChange);
  fRef.current = filters;
  cbRef.current = onChange;

  const push = useCallback((patch) => { cbRef.current?.(patch); }, []);
  const toggleList = useCallback((key, v) => {
    const cur = fRef.current[key] || EMPTY;
    push({ [key]: cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v] });
  }, [push]);

  const onSort = useCallback((v) => push({ sort: v }), [push]);
  const onCategory = useCallback((v) => push({ category: v }), [push]);
  const onPrice = useCallback((v) => push({ price: v }), [push]);
  const onRating = useCallback((v) => push({ rating: v }), [push]);
  const onInStock = useCallback((v) => push({ inStock: v }), [push]);
  const onDiscount = useCallback((v) => push({ hasDiscount: v }), [push]);
  const onFree = useCallback((v) => push({ freeShipping: v }), [push]);
  const onCondition = useCallback((v) => toggleList('conditions', v), [toggleList]);
  const onBrand = useCallback((v) => toggleList('brands', v), [toggleList]);
  const onShop = useCallback((v) => toggleList('shops', v), [toggleList]);
  const onPlace = useCallback((v) => toggleList('places', v), [toggleList]);

  const clearCategory = useCallback(() => push({ category: 'all' }), [push]);
  const clearPrice = useCallback(() => push({ price: null }), [push]);
  const clearRating = useCallback(() => push({ rating: null }), [push]);
  const clearAvailability = useCallback(() => push({ inStock: false, hasDiscount: false, freeShipping: false }), [push]);
  const clearConditions = useCallback(() => push({ conditions: [] }), [push]);
  const clearBrands = useCallback(() => push({ brands: [] }), [push]);
  const clearShops = useCallback(() => push({ shops: [] }), [push]);
  const clearPlaces = useCallback(() => push({ places: [] }), [push]);

  const sortOptions = useMemo(() => facets.sorts || [
    { value: 'relevance', label: L.relevance },
    { value: 'cheapest', label: L.cheapest },
    { value: 'newest', label: L.newest },
  ], [facets.sorts, L]);

  const categoryOptions = useMemo(() => [
    { value: 'all', label: L.allCategories },
    ...(facets.categories || EMPTY),
  ], [facets.categories, L]);

  const conditionOptions = useMemo(() => facets.conditions || [
    { value: 'new', label: L.conditionNew },
    { value: 'used', label: L.conditionUsed },
    { value: 'refurbished', label: L.conditionRefurbished },
  ], [facets.conditions, L]);

  const [pMin, pMax] = priceBounds;
  const price = filters.price || priceBounds;
  const conditions = filters.conditions || EMPTY;
  const brands = filters.brands || EMPTY;
  const shops = filters.shops || EMPTY;
  const places = filters.places || EMPTY;
  const category = filters.category ?? 'all';
  const showFree = !hidden.has('freeShipping');
  const availabilityCount = [filters.inStock, filters.hasDiscount, showFree && filters.freeShipping].filter(Boolean).length;
  const priceActive = price[0] > pMin || price[1] < pMax;

  return (
    <>
      {!hidden.has('sort') && (
        <FilterGroup title={L.sortBy}>
          <SortList label={L.sortBy} value={filters.sort ?? 'relevance'} onChange={onSort} options={sortOptions} />
        </FilterGroup>
      )}
      {!hidden.has('category') && facets.categories?.length > 0 && (
        <FilterGroup title={L.category} showClear={category !== 'all'} onClear={clearCategory} clearLabel={L.clear}>
          <SelectField label={L.category} value={category} onChange={onCategory} options={categoryOptions} />
        </FilterGroup>
      )}
      {!hidden.has('price') && (
        <FilterGroup title={L.price} showClear={priceActive} onClear={clearPrice} clearLabel={L.clear}>
          <PriceRange
            min={pMin}
            max={pMax}
            step={priceStep}
            value={price}
            onChange={onPrice}
            locale={locale}
            label={L.price}
            minLabel={L.minPrice}
            maxLabel={L.maxPrice}
          />
        </FilterGroup>
      )}
      {!hidden.has('condition') && (
        <FilterGroup title={L.condition} count={conditions.length} showClear={conditions.length > 0} onClear={clearConditions} clearLabel={L.clear}>
          <ChipGroup label={L.condition} selected={conditions} onToggle={onCondition} options={conditionOptions} />
        </FilterGroup>
      )}
      {!hidden.has('availability') && (
        <FilterGroup title={L.availability} count={availabilityCount} showClear={availabilityCount > 0} onClear={clearAvailability} clearLabel={L.clear}>
          <FilterSwitch label={L.inStock} checked={!!filters.inStock} onChange={onInStock} />
          <FilterSwitch label={L.hasDiscount} checked={!!filters.hasDiscount} onChange={onDiscount} />
          {showFree && <FilterSwitch label={L.freeShipping} checked={!!filters.freeShipping} onChange={onFree} />}
        </FilterGroup>
      )}
      {!hidden.has('places') && facets.places?.length > 0 && (
        <FilterGroup title={L.place} count={places.length} showClear={places.length > 0} onClear={clearPlaces} clearLabel={L.clear} defaultOpen={false}>
          <FilterOptionList
            searchable
            searchPlaceholder={L.searchPlaces}
            searchLabel={L.place}
            options={facets.places}
            selected={places}
            onToggle={onPlace}
            showMoreLabel={L.showMore}
            showLessLabel={L.showLess}
            emptyLabel={L.empty}
          />
        </FilterGroup>
      )}
      {!hidden.has('shops') && facets.shops?.length > 0 && (
        <FilterGroup title={L.shop} count={shops.length} showClear={shops.length > 0} onClear={clearShops} clearLabel={L.clear} defaultOpen={false}>
          <FilterOptionList
            searchable
            searchPlaceholder={L.searchShops}
            searchLabel={L.shop}
            options={facets.shops}
            selected={shops}
            onToggle={onShop}
            showMoreLabel={L.showMore}
            showLessLabel={L.showLess}
            emptyLabel={L.empty}
          />
        </FilterGroup>
      )}
      {!hidden.has('brands') && facets.brands?.length > 0 && (
        <FilterGroup title={L.brand} count={brands.length} showClear={brands.length > 0} onClear={clearBrands} clearLabel={L.clear} defaultOpen={false}>
          <FilterOptionList
            searchable
            searchPlaceholder={L.searchBrands}
            searchLabel={L.brand}
            options={facets.brands}
            selected={brands}
            onToggle={onBrand}
            showMoreLabel={L.showMore}
            showLessLabel={L.showLess}
            emptyLabel={L.empty}
          />
        </FilterGroup>
      )}
      {!hidden.has('rating') && (
        <FilterGroup title={L.rating} showClear={!!filters.rating} onClear={clearRating} clearLabel={L.clear} defaultOpen={false}>
          <RatingFilter label={L.rating} value={filters.rating ?? null} onChange={onRating} suffix={L.ratingSuffix} />
        </FilterGroup>
      )}
    </>
  );
});

export const ProductFilters = memo(({
  className = '', bodyClassName, labels, ...rest
}) => {
  const L = useMemo(() => ({ ...DEFAULT_LABELS, ...labels }), [labels]);
  return (
    <FilterSidebar label={L.title} title={L.title} className={className} bodyClassName={bodyClassName}>
      <ProductFilterGroups labels={labels} {...rest} />
    </FilterSidebar>
  );
});