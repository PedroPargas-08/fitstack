import type { SVGProps } from 'react';

/** Ícones lineares próprios — 24 px, traço 2 px, compartilhados pelos dois apps. */
const paths = {
  home: 'M3 11l9-7 9 7M5 10v10h5v-6h4v6h5V10',
  dumbbell: 'M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12',
  book: 'M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zM4 21V5M8 7h7',
  history: 'M3 12a9 9 0 103-6.7M3 4v5h5M12 7v5l3 2',
  user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  play: 'M7 5l12 7-12 7z',
  pause: 'M8 5v14M16 5v14',
  check: 'M5 12.5l4.5 4.5L19 7',
  x: 'M6 6l12 12M18 6L6 18',
  timer: 'M12 21a8 8 0 100-16 8 8 0 000 16zM12 9v4l2 2M9 2h6',
  chart: 'M4 4v16h16M8 16v-4M12 16V8M16 16v-6',
  download: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  upload: 'M12 20V9M7 14l5-5 5 5M5 4h14',
  copy: 'M9 9h10v12H9zM5 15V3h10',
  edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  fridge: 'M6 3h12v18H6zM6 10h12M9 6v1M9 13v3',
  utensils: 'M7 3v8M5 3v5a2 2 0 004 0V3M7 11v10M17 3c-2 0-3 3-3 7h3v11',
  cart: 'M3 4h2l2.5 11h11L21 7H6.5M9 20h.01M17 20h.01',
  camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 17a3.5 3.5 0 100-7 3.5 3.5 0 000 7z',
  alert: 'M12 3l10 18H2zM12 10v5M12 18h.01',
  info: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 11v6M12 7h.01',
  chevronRight: 'M9 5l7 7-7 7',
  chevronLeft: 'M15 5l-7 7 7 7',
  search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4',
  skip: 'M5 5l10 7-10 7zM19 5v14',
  flag: 'M5 21V4h11l-2 4 2 4H5',
  settings: 'M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M8 10v4M16 16v4',
  calendar: 'M4 6h16v15H4zM4 10h16M8 3v4M16 3v4',
  scale: 'M5 20h14l-2-13H7zM9 7a3 3 0 016 0',
  clock: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2',
  leaf: 'M5 19c0-9 5-14 15-14 0 10-5 15-14 15M5 19l7-7',
} as const;

export type IconName = keyof typeof paths;

export function Icon({
  name,
  size = 24,
  label,
  ...rest
}: { name: IconName; size?: number; label?: string } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
      {...rest}
    >
      <path d={paths[name]} />
    </svg>
  );
}

/** Símbolos dos logotipos (traço escuro sobre quadrado verde-lima). */
const logoGlyph = {
  calistrack: (
    <>
      <rect x="5" y="8" width="5" height="16" rx="2" />
      <rect x="22" y="8" width="5" height="16" rx="2" />
      <path d="M10 16h12" />
    </>
  ),
  nutristock: (
    <>
      <rect x="9" y="5" width="14" height="22" rx="3" />
      <path d="M9 13h14M13 17v4" />
    </>
  ),
};

export type AppKind = keyof typeof logoGlyph;

export function AppLogo({ kind, size = 32, mono = false }: { kind: AppKind; size?: number; mono?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <rect
        width="32"
        height="32"
        rx="9"
        fill={mono ? 'none' : 'var(--color-primary)'}
        stroke={mono ? 'currentColor' : 'none'}
        strokeWidth={mono ? 2 : 0}
      />
      <g
        fill="none"
        stroke={mono ? 'currentColor' : 'var(--color-on-primary)'}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {logoGlyph[kind]}
      </g>
    </svg>
  );
}
