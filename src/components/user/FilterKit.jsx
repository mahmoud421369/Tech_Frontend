import React, {
  useState, useEffect, useLayoutEffect, useCallback, useRef, useId, memo, useSyncExternalStore,
} from 'react';
import {
  FiX, FiCheck, FiChevronDown, FiChevronLeft, FiChevronRight, FiSearch,
} from 'react-icons/fi';
import { gsap } from 'gsap';
import { useModalLock } from './ListingKit';

const LENIS_KEY = '__trLenis';
const DESKTOP_Q = '(min-width: 1024px)';
const REDUCED_Q = '(prefers-reduced-motion: reduce)';
const QUERY_MAX = 100;
const CTRL_RE = /[\p{Cc}\p{Cf}<>`\\]/gu;
const EASE = 'power3.out';

export const FOCUS = 'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ring)]';
export const PRESS = 'transition-[transform,background-color,color,border-color,opacity] duration-200 ease-out active:scale-[0.98] motion-reduce:transition-none';
export const HOVER_OK = '[@media(hover:hover)]';
export const ACCENT = 'border-[#39ff88] bg-[#39ff88] text-[#052e1e]';

const SURFACE = 'border border-solid border-[color:var(--ln)] bg-[color:var(--sf)] text-[color:var(--tx)]';
const BTN_BASE = `inline-flex min-h-10 cursor-pointer select-none items-center justify-center gap-2 rounded-lg border border-solid px-4 py-2 text-xs font-bold ${PRESS} ${FOCUS} disabled:cursor-not-allowed disabled:opacity-50`;
const BTN_GHOST = `${BTN_BASE} border-[color:var(--ln)] bg-[color:var(--sf)] text-[color:var(--tx)] ${HOVER_OK}:hover:border-[color:var(--nbh)] ${HOVER_OK}:hover:bg-[color:var(--sf2)]`;
const BTN_SOLID = `${BTN_BASE} ${ACCENT} ${HOVER_OK}:hover:border-[#7dffb0] ${HOVER_OK}:hover:bg-[#7dffb0]`;
const ICON_BTN = `inline-flex cursor-pointer select-none items-center justify-center rounded-lg border border-solid border-[color:var(--ln)] bg-[color:var(--sf)] text-[color:var(--tx)] ${PRESS} ${FOCUS} ${HOVER_OK}:hover:border-[color:var(--nbh)] ${HOVER_OK}:hover:bg-[color:var(--sf2)] disabled:cursor-not-allowed disabled:opacity-40`;

const KIT_CSS = `
.fk-solid{background-color:var(--sf,#fff)!important;opacity:1}
.fk-scroll{scrollbar-width:thin;scrollbar-color:var(--bd) transparent;overscroll-behavior:contain}
.fk-scroll-x{scrollbar-width:none;-ms-overflow-style:none}
.fk-scroll-x::-webkit-scrollbar{display:none}
.fk-layer{will-change:opacity;contain:layout paint style}
.fk-search:focus-within{border-color:var(--good);outline:3px solid var(--ring);outline-offset:2px}
.fk-search::-webkit-search-cancel-button{display:none}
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

export const fold = (s) => String(s ?? '')
  .normalize('NFKD')
  .replace(/[\u0300-\u036f\u064B-\u065F\u0670\u0640]/g, '')
  .toLowerCase();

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

export const useLenisPause = (active = true) => {
  useEffect(() => {
    if (!active) return undefined;
    getLenis()?.stop();
    return () => { getLenis()?.start(); };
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
      className={`group flex min-h-10 w-full cursor-pointer items-center gap-3 rounded-md px-2 text-start text-sm transition-colors duration-150 motion-reduce:transition-none ${FOCUS} ${HOVER_OK}:hover:bg-[color:var(--sf2)] disabled:cursor-not-allowed disabled:opacity-40 ${active ? 'bg-[color:var(--sf2)] font-semibold' : 'font-medium'}`}
    >
      <span
        aria-hidden="true"
        className={`inline-flex h-[18px] w-[18px] flex-shrink-0 items-center justify-center border border-solid transition-[background-color,border-color,transform] duration-150 motion-reduce:transition-none ${radio ? 'rounded-full' : 'rounded'} ${active ? `${ACCENT} scale-105` : 'border-[color:var(--bd)] bg-[color:var(--sf)]'}`}
      >
        {active && <FiCheck className="h-3 w-3" strokeWidth={4} />}
      </span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {count !== undefined && <span dir="ltr" className="text-xs tabular-nums text-[color:var(--mu)]">{count}</span>}
    </button>
  );
});

export const FilterGroup = memo(({
  title, art = null, children, showClear = false, onClear, clearLabel, defaultOpen = true,
}) => {
  const [open, setOpen] = useState(defaultOpen);
  const bodyId = useId();
  const toggle = useCallback(() => setOpen((v) => !v), []);
  return (
    <section className="border-b border-solid border-[color:var(--ln)] py-4 first:pt-0 last:border-b-0 last:pb-0">
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={toggle}
          className={`flex min-h-9 min-w-0 flex-1 cursor-pointer items-center rounded-md text-start text-base font-bold ${FOCUS}`}
        >
          <span className="flex min-w-0 items-center gap-2">
            {art}
            <span className="truncate">{title}</span>
          </span>
        </button>
        {showClear && (
          <button
            type="button"
            onClick={onClear}
            className={`flex-none cursor-pointer rounded border border-solid border-[color:var(--good)] px-2 py-0.5 text-[11px] font-semibold text-[color:var(--good)] ${PRESS} ${FOCUS}`}
          >
            {clearLabel}
          </button>
        )}
        <button type="button" tabIndex={-1} aria-hidden="true" onClick={toggle} className="flex h-9 w-7 flex-none cursor-pointer items-center justify-center">
          <FiChevronDown className={`h-4 w-4 transition-transform duration-300 motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} />
        </button>
      </div>
      <div
        id={bodyId}
        {...(open ? {} : { inert: '' })}
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ${open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="flex flex-col gap-0.5 p-1 pt-2">{children}</div>
        </div>
      </div>
    </section>
  );
});

export const FilterSidebar = memo(({ label, top, children }) => (
  <aside className="self-start lg:sticky lg:ps-2" style={{ top }} aria-label={label}>
    <div data-lenis-prevent className="fk-scroll max-h-[calc(100vh-8rem)] overflow-y-auto rounded-xl bg-[color:var(--sf)] p-4">
      {children}
    </div>
  </aside>
));

export const FilterDrawer = memo(({
  onClose, title, icon = null, closeLabel, clearLabel, applyLabel, hasFilters, onClear, isRTL = false, children,
}) => {
  const titleId = useId();
  const panelRef = useRef(null);
  const veilRef = useRef(null);
  const closing = useRef(false);
  const sign = isRTL ? 1 : -1;

  const requestClose = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    const panel = panelRef.current;
    const veil = veilRef.current;
    if (!panel || !veil || prefersReduced()) { onClose(); return; }
    gsap.timeline({ onComplete: onClose })
      .to(panel, { xPercent: sign * -100, duration: 0.2, ease: 'power2.in' }, 0)
      .to(veil, { opacity: 0, duration: 0.2, ease: 'power1.in' }, 0);
  }, [onClose, sign]);

  useModalLock(true, requestClose);
  useLenisPause(true);

  useLayoutEffect(() => {
    const panel = panelRef.current;
    const veil = veilRef.current;
    if (!panel || !veil || prefersReduced()) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo(veil, { opacity: 0 }, { opacity: 1, duration: 0.22, ease: 'power1.out' });
      gsap.fromTo(panel, { xPercent: sign * 100 * -1 * -1 }, { xPercent: 0, duration: 0.3, ease: EASE });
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
        className={`fk-solid absolute inset-y-0 start-0 flex w-[min(20rem,88vw)] flex-col overflow-hidden border-e border-solid border-[color:var(--ln)] text-[color:var(--tx)]`}
      >
        <div className="flex flex-none items-center justify-between gap-3 border-b border-solid border-[color:var(--ln)] px-4 py-3">
          <h2 id={titleId} className="flex min-w-0 items-center gap-2 text-base font-bold">
            {icon}<span className="truncate">{title}</span>
          </h2>
          <button type="button" onClick={requestClose} aria-label={closeLabel} className={`${ICON_BTN} h-9 w-9`}>
            <FiX aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>
        <div data-lenis-prevent data-fk-body className="fk-scroll flex-1 overflow-y-auto p-4">{children}</div>
        <div className="flex gap-3 border-t border-solid border-[color:var(--ln)] p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {hasFilters && <button type="button" onClick={onClear} className={`${BTN_GHOST} flex-1`}>{clearLabel}</button>}
          <button type="button" onClick={requestClose} className={`${BTN_SOLID} flex-[2]`}>{applyLabel}</button>
        </div>
      </div>
    </div>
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
        className={`flex w-full min-w-[8rem] cursor-pointer items-center justify-between gap-2 rounded-xl px-4 text-start text-sm font-semibold ${tall ? 'min-h-12 sm:min-h-14' : 'min-h-11'} ${SURFACE} ${PRESS} ${FOCUS} ${HOVER_OK}:hover:border-[color:var(--nbh)]`}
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
          className={`fk-scroll fk-solid absolute end-0 top-full z-30 mt-2 max-h-64 w-56 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-xl p-1 shadow-lg ${SURFACE}`}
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
                className={`flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-md px-3 py-2 text-sm ${
                  selected ? 'bg-[#39ff88] font-bold text-[#052e1e]' : i === active ? 'bg-[color:var(--sf2)] font-bold' : 'font-medium'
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

export const Chip = memo(({
  active = false, onClick, icon = null, children, ariaHaspopup,
}) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={ariaHaspopup ? undefined : active}
    aria-haspopup={ariaHaspopup}
    className={`inline-flex h-10 flex-none cursor-pointer items-center gap-2 whitespace-nowrap rounded-md border border-solid px-3 text-sm ${PRESS} ${FOCUS} ${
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
        <button type="button" onClick={() => nudge(-1)} aria-label={prevLabel} className={`${ICON_BTN} h-9 w-9 flex-none !rounded-full`}>
          <FiChevronLeft aria-hidden="true" className="h-4 w-4 rtl:rotate-180" />
        </button>
      )}
      <div ref={ref} className="fk-scroll-x flex min-w-0 flex-1 items-center gap-2 overflow-x-auto py-1">{children}</div>
      {edges.next && (
        <button type="button" onClick={() => nudge(1)} aria-label={nextLabel} className={`${ICON_BTN} h-9 w-9 flex-none !rounded-full`}>
          <FiChevronRight aria-hidden="true" className="h-4 w-4 rtl:rotate-180" />
        </button>
      )}
    </div>
  );
});

export const SearchField = memo(({
  value, onChange, placeholder, ariaLabel, clearLabel, max = QUERY_MAX, tall = false, className = '',
}) => {
  const onInput = useCallback((e) => onChange(sanitizeQuery(e.target.value, max)), [onChange, max]);
  const clear = useCallback(() => onChange(''), [onChange]);
  const onKeyDown = useCallback((e) => {
    if (e.key === 'Escape' && e.currentTarget.value) { e.preventDefault(); onChange(''); }
  }, [onChange]);
  return (
    <div
      role="search"
      className={`fk-search relative flex min-w-0 flex-1 basis-full items-center gap-3 rounded-xl border border-solid border-[color:var(--ln)] bg-[color:var(--sf)] ps-2 pe-3 transition-[border-color] duration-150 motion-reduce:transition-none sm:basis-0 ${tall ? 'h-12 sm:h-14' : 'h-11'} ${HOVER_OK}:hover:border-[color:var(--nbh)] ${className}`}
    >
      <span aria-hidden="true" className={`grid flex-none place-items-center rounded-lg bg-[#39ff88] text-[#052e1e] ${tall ? 'h-8 w-8 sm:h-10 sm:w-10' : 'h-8 w-8'}`}>
        <FiSearch className="h-4 w-4" strokeWidth={2.5} />
      </span>
      <input
        type="search"
        value={value}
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
        className="min-w-0 flex-1 bg-transparent text-base font-semibold outline-none placeholder:font-medium placeholder:text-[color:var(--mu)] sm:text-sm"
      />
      {value && (
        <button type="button" onClick={clear} aria-label={clearLabel} className={`flex h-8 w-8 flex-none cursor-pointer items-center justify-center rounded-full ${HOVER_OK}:hover:bg-[color:var(--sf2)] ${FOCUS}`}>
          <FiX aria-hidden="true" className="h-4 w-4" />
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
    <nav aria-label={navLabel} aria-busy={pending} className="flex flex-wrap items-center justify-center gap-2 pt-10">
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
          className={`${ICON_BTN} h-10 min-w-[2.5rem] px-2 text-sm font-bold tabular-nums ${x === page ? '!border-[#39ff88] !bg-[#39ff88] !text-[#052e1e]' : ''}`}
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
  count, countLabel, hasFilters, onClearAll, clearAllLabel, lead = null, children,
}) => (
  <div className="mb-5 space-y-4 border-b border-solid border-[color:var(--ln)] pb-5">
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
      <p role="status" className="flex min-w-0 items-center gap-3 text-base font-medium leading-7 sm:text-xl">
        {lead}
        <span className="min-w-0">
          <span dir="ltr" className="font-bold tabular-nums">{count}</span>{' '}{countLabel}
        </span>
      </p>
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
    {children}
  </div>
));