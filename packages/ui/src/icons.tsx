import {
  BookOpen, Calendar, Camera, ChartColumn, Check, ChevronLeft, ChevronRight, Clock, Copy, Download, Dumbbell,
  FileText, Flag, Gamepad2, Globe, History, House, ImagePlus, Info, Languages, Leaf, Lock, MessageSquare, Mic,
  Minus, Moon, Pause, Pencil, Play, Plus, RefreshCw, Refrigerator, Ruler, ScanBarcode, Search, ShoppingCart,
  SkipForward, SlidersHorizontal, Timer, Trash, TrendingUp, TriangleExclamationPoint, Upload, User, Utensils,
  Video, Volume2, Weight, WifiOff, X, type LucideIcon,
} from 'lucide-react';
import type { SVGProps } from 'react';

/** Ícones Lucide (ISC) — 24 px, traço 2 px, mesma biblioteca nos três apps. */
const icons = {
  home: House, dumbbell: Dumbbell, book: BookOpen, history: History, user: User, plus: Plus, minus: Minus,
  play: Play, pause: Pause, check: Check, x: X, timer: Timer, chart: ChartColumn, download: Download,
  upload: Upload, copy: Copy, edit: Pencil, trash: Trash, fridge: Refrigerator, utensils: Utensils,
  cart: ShoppingCart, camera: Camera, alert: TriangleExclamationPoint, info: Info, chevronRight: ChevronRight,
  chevronLeft: ChevronLeft, search: Search, skip: SkipForward, flag: Flag, settings: SlidersHorizontal,
  calendar: Calendar, scale: Weight, clock: Clock, leaf: Leaf, mic: Mic, volume: Volume2, message: MessageSquare,
  gamepad: Gamepad2, video: Video, globe: Globe, wifiOff: WifiOff, languages: Languages, trending: TrendingUp,
  barcode: ScanBarcode, image: ImagePlus, file: FileText, lock: Lock, refresh: RefreshCw, ruler: Ruler, moon: Moon,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof icons;

export function Icon({
  name,
  size = 24,
  label,
  ...rest
}: { name: IconName; size?: number; label?: string } & SVGProps<SVGSVGElement>) {
  const C = icons[name];
  return (
    <C
      size={size}
      strokeWidth={2}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
      {...(rest as object)}
    />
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
  linguatrack: (
    <g transform="translate(4 4)">
      <path d="M5 8l6 6M4 14l6-6 2-3M2 5h12M7 2h1M22 22l-5-10-5 10M14 18h6" />
    </g>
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
