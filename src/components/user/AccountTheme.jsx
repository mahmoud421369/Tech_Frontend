import React, { memo } from 'react';
import {
  FiPackage, FiMapPin, FiBell, FiPieChart, FiTool, FiInfo,
} from 'react-icons/fi';
import { RiAccountBoxLine, RiAccountBoxFill } from 'react-icons/ri';

export const NOON_ICONS = {
  orders: FiPackage,
  repairs: FiTool,
  notifications: FiBell,
  analytics: FiPieChart,
  profile: RiAccountBoxLine,
  addresses: FiMapPin,
  about: FiInfo,
};

export const NOON_LINKS = Object.freeze({});

export const NOON_LINK_LABELS = Object.freeze({});

export const NOON_NAV_GROUPS = [
  { id: 'activity', ids: ['orders', 'repairs', 'notifications', 'analytics'] },
  { id: 'account', ids: ['profile', 'addresses', 'about'] },
];

const GREEN = '#39ff88';
const AMBER = '#fbbf24';
const SKY = '#7dd3fc';
const VIOLET = '#c4b5fd';
const ROSE = '#fb7185';
const CARD = 'var(--nb-card)';
const INK = 'var(--nb-ink)';

const ART = {
  orders: (
    <>
      <path d="M24 7 L41 15 L24 23 L7 15 Z" fill={AMBER} />
      <path d="M7 15 L24 23 V41 L7 33 Z" fill={CARD} />
      <path d="M24 23 L41 15 V33 L24 41 Z" fill={SKY} />
      <path d="M15.5 11 L32.5 19" />
    </>
  ),
  repairs: (
    <>
      <circle cx="24" cy="24" r="14" stroke={INK} strokeWidth="6" strokeDasharray="5.5 5.5" />
      <circle cx="24" cy="24" r="11" fill={SKY} />
      <circle cx="24" cy="24" r="4" fill={GREEN} />
    </>
  ),
  notifications: (
    <>
      <path d="M24 7 C17 7 13 12 13 19 V27 L8 33 H40 L35 27 V19 C35 12 31 7 24 7 Z" fill={AMBER} />
      <path d="M20 38 a4 4 0 0 0 8 0" />
      <circle cx="36" cy="11" r="4.5" fill={ROSE} />
    </>
  ),
  analytics: (
    <>
      <rect x="7" y="26" width="9" height="14" rx="2" fill={SKY} />
      <rect x="19.5" y="16" width="9" height="24" rx="2" fill={GREEN} />
      <rect x="32" y="8" width="9" height="32" rx="2" fill={VIOLET} />
      <path d="M5 43 H43" />
    </>
  ),
  profile: (
    <>
      <path d="M8 41 C8 32 15 27 24 27 S40 32 40 41 Z" fill={SKY} />
      <circle cx="24" cy="16" r="8" fill={AMBER} />
    </>
  ),
  addresses: (
    <>
      <path d="M24 6 C16 6 11 12 11 19 C11 28 24 42 24 42 S37 28 37 19 C37 12 32 6 24 6 Z" fill={ROSE} />
      <circle cx="24" cy="19" r="5" fill={CARD} />
    </>
  ),
  about: (
    <>
      <circle cx="24" cy="24" r="17" fill={SKY} />
      <path d="M24 22 V32" />
      <circle cx="24" cy="15.5" r="1.6" fill={INK} />
    </>
  ),
  status: (
    <>
      <rect x="5" y="14" width="24" height="19" rx="2" fill={GREEN} />
      <path d="M29 20 H36 L43 27 V33 H29 Z" fill={CARD} />
      <circle cx="14" cy="35" r="4.5" fill={CARD} />
      <circle cx="35" cy="35" r="4.5" fill={CARD} />
    </>
  ),
  info: (
    <>
      <rect x="9" y="6" width="30" height="36" rx="3" fill={VIOLET} />
      <path d="M16 16 H32 M16 24 H32 M16 32 H26" />
    </>
  ),
  items: (
    <>
      <path d="M24 7 L41 15 L24 23 L7 15 Z" fill={AMBER} />
      <path d="M7 15 L24 23 V41 L7 33 Z" fill={CARD} />
      <path d="M24 23 L41 15 V33 L24 41 Z" fill={SKY} />
      <path d="M15.5 11 L32.5 19" />
    </>
  ),
  shop: (
    <>
      <path d="M6 18 L10 8 H38 L42 18 Z" fill={ROSE} />
      <rect x="9" y="18" width="30" height="23" fill={CARD} />
      <rect x="20" y="27" width="8" height="14" fill={AMBER} />
      <path d="M6 18 a6 6 0 0 0 12 0 a6 6 0 0 0 12 0 a6 6 0 0 0 12 0" />
    </>
  ),
  price: (
    <>
      <circle cx="24" cy="24" r="17" fill={AMBER} />
      <circle cx="24" cy="24" r="11" />
      <path d="M24 16 V32" />
      <path d="M28 20 C27 17 20 17 20 21 S28 22 28 27 S21 31 20 28" />
    </>
  ),
  problem: (
    <>
      <path d="M10 38 L12 30 L32 10 L38 16 L18 36 Z" fill={AMBER} />
      <path d="M28 14 L34 20" />
      <path d="M10 38 L12 30 L18 36 Z" fill={CARD} />
    </>
  ),
  logout: (
    <>
      <path d="M9 7 H27 V41 H9 Z" fill={ROSE} />
      <path d="M24 24 H42" />
      <path d="M36 18 L42 24 L36 30" />
      <circle cx="21" cy="24" r="1.5" fill={INK} />
    </>
  ),
};

const hasArt = (name) => Object.prototype.hasOwnProperty.call(ART, name);

export const NoonArt = memo(({ name, className = 'h-8 w-8' }) => (
  <svg
    viewBox="0 0 48 48" className={className} fill="none" stroke="var(--nb-ink)" strokeWidth="2"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"
  >
    {hasArt(name) ? ART[name] : ART.about}
  </svg>
));

export const NOON_CSS = `
.nb{--nb-bg:#f7f7fa;--nb-bd:#e5e7eb;--nb-line:#e5e7eb;--nb-line2:#d9dbe0;--nb-sh2:none;--nb-sh3:none;--nb-sh4:none;--nb-sh8:0 20px 50px rgba(0,0,0,.28);font-size:14px;line-height:20px}
.nb.nb-dark{--nb-bg:#111113;--nb-bd:rgba(255,255,255,.12);--nb-line:rgba(255,255,255,.1);--nb-line2:rgba(255,255,255,.16)}
.nb h1{font-size:24px;line-height:32px;font-weight:700;letter-spacing:0}
.nb h1+p{font-size:14px;line-height:20px;font-weight:400}
.nb h2{letter-spacing:0}
.nb-card,.nb-panel{border:1px solid var(--nb-bd);border-radius:8px;box-shadow:none}
.nb-dot{border:1px dashed var(--nb-line2);border-radius:8px}
.nb-head{border:1px solid var(--nb-line);border-radius:8px}
.nb-band{border-bottom:1px solid var(--nb-bd)}
.nb-big{box-shadow:var(--nb-sh8)}
.nb-btn{border:1px solid var(--nb-bd);border-radius:8px;box-shadow:none;font-size:14px;font-weight:600}
@media (hover:hover){.nb-btn:hover:not(:disabled){box-shadow:none;transform:none}}
.nb-btn:active:not(:disabled){transform:none;box-shadow:none;opacity:.88}
.nb-btn-a,.nb-btn-on{border:1px solid var(--nb-btn);box-shadow:none}
.nb-btn-d,.nb-btn-o{border:1px solid transparent;box-shadow:none}
@media (hover:hover){.nb-btn-d:hover:not(:disabled),.nb-btn-o:hover:not(:disabled){border-color:transparent}}
.nb-tab-on{box-shadow:inset 0 -2px 0 var(--nb-accent)}
@media (hover:hover){.nb-btn.nb-tab-on:hover:not(:disabled){box-shadow:inset 0 -2px 0 var(--nb-accent)}}
.nb-field{border:1px solid var(--nb-bd);border-radius:8px;box-shadow:none}
@media (hover:hover){.nb-field:hover{box-shadow:none;border-color:var(--nb-muted)}}
.nb-field:focus-within{outline:0;border-color:var(--nb-accent);box-shadow:0 0 0 1px var(--nb-accent)}
.nb .nb-field.h-12{height:44px}
.nb label.mb-2.block{font-size:12px;line-height:16px;font-weight:600}
.nb-menu{border:1px solid var(--nb-bd);border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.14)}
.nb-opt{font-size:14px;line-height:20px;padding:10px 12px}
.nb-chip{border:0;border-radius:8px;background:transparent}
.nb-avatar{border:0;box-shadow:none;background:var(--nb-btn);color:var(--nb-on)}
.nb-navitem{border:0;border-radius:8px;padding:8px 12px;gap:12px;font-size:14px;line-height:20px;font-weight:500}
.nb-navitem[aria-current=page]{border:0;box-shadow:none;background:var(--nb-gray);font-weight:700}
.nb-navitem[aria-current=page]::before{inset-block:10px;inset-inline-start:0;width:3px}
.nb-navitem .nb-chip{width:24px;height:24px}
.nb-navitem .nb-chip svg{width:20px;height:20px}
.nb .border-2{border-width:1px}
.nb .border-t-2{border-top-width:1px}
.nb .border-b-2{border-bottom-width:1px}
.nb .divide-y-2>:not([hidden])~:not([hidden]){border-top-width:1px}
.nb .rounded-2xl{border-radius:8px}
`;

export const NoonProfileCard = memo(({ firstName, lastName, email, t }) => {
  const full = [firstName, lastName].filter(Boolean).join(' ');
  return (
    <div className="nb-panel flex items-center gap-3 p-4">
      <span aria-hidden="true" className="nb-avatar !h-12 !w-12">
        <RiAccountBoxFill className="h-6 w-6" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="nb-muted text-xs font-medium">{t('hello', 'Hello')}</p>
        <p className="truncate text-base font-bold leading-6">{full || '—'}</p>
        {email && <p dir="ltr" className="nb-muted truncate text-xs font-medium rtl:text-end">{email}</p>}
      </div>
    </div>
  );
});