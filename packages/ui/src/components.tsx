import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { AppLogo, Icon, type AppKind, type IconName } from './icons';
import { parseNum } from './util';

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

/* ---------------- AppShell / Header / BottomNav ---------------- */

export interface NavItem<T extends string> {
  id: T;
  label: string;
  icon: IconName;
}

export function Header({ kind, name, right }: { kind: AppKind; name: string; right?: ReactNode }) {
  return (
    <header className="shell-header">
      <div className="brand">
        <AppLogo kind={kind} size={32} />
        <span className="ellipsis">{name}</span>
      </div>
      <div className="row">{right}</div>
    </header>
  );
}

export function BottomNav<T extends string>({
  items,
  current,
  onNavigate,
}: {
  items: NavItem<T>[];
  current: T;
  onNavigate: (id: T) => void;
}) {
  return (
    <nav className="bottom-nav" aria-label="Navegação principal">
      {items.map((it) => (
        <button
          key={it.id}
          type="button"
          className="nav-item"
          aria-current={it.id === current ? 'page' : undefined}
          onClick={() => onNavigate(it.id)}
        >
          <Icon name={it.icon} />
          <span>{it.label}</span>
        </button>
      ))}
    </nav>
  );
}

export function AppShell<T extends string>({
  kind,
  name,
  nav,
  current,
  onNavigate,
  headerRight,
  children,
}: {
  kind: AppKind;
  name: string;
  nav: NavItem<T>[];
  current: T;
  onNavigate: (id: T) => void;
  headerRight?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="shell">
      <Header kind={kind} name={name} right={headerRight} />
      <main className="shell-main" id="conteudo">
        {children}
      </main>
      <BottomNav items={nav} current={current} onNavigate={onNavigate} />
    </div>
  );
}

/* ---------------- Button ---------------- */

export function Button({
  variant = 'primary',
  size,
  block,
  icon,
  loading,
  children,
  className,
  disabled,
  ...rest
}: {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm';
  block?: boolean;
  icon?: IconName;
  loading?: boolean;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cx(
        'btn',
        `btn-${variant}`,
        size === 'sm' && 'btn-sm',
        block && 'btn-block',
        !children && 'btn-icon',
        className,
      )}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <span className="spinner" aria-hidden="true" /> : icon && <Icon name={icon} size={20} />}
      {children}
    </button>
  );
}

/* ---------------- Card / MetricCard / Badge / ProgressBar ---------------- */

export function Card({
  title,
  action,
  children,
  className,
  onClick,
}: {
  title?: ReactNode;
  action?: ReactNode;
  children?: ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  const head =
    title || action ? (
      <div className="row-between" style={{ marginBottom: 'var(--space-3)' }}>
        {title && <h2 className="t-subtitle">{title}</h2>}
        {action}
      </div>
    ) : null;
  if (onClick) {
    return (
      <button type="button" className={cx('card card-interactive', className)} onClick={onClick}>
        {head}
        {children}
      </button>
    );
  }
  return (
    <section className={cx('card', className)}>
      {head}
      {children}
    </section>
  );
}

export function MetricCard({
  label,
  value,
  unit,
  hint,
  icon,
  progress,
}: {
  label: string;
  value: ReactNode;
  unit?: string;
  hint?: ReactNode;
  icon?: IconName;
  progress?: number;
}) {
  return (
    <div className="card metric">
      <div className="row t-caption">
        {icon && <Icon name={icon} size={16} />}
        <span>{label}</span>
      </div>
      <div>
        <span className="metric-value">{value}</span>
        {unit && <span className="metric-unit">{unit}</span>}
      </div>
      {progress !== undefined && <ProgressBar value={progress} label={label} />}
      {hint && <div className="t-caption">{hint}</div>}
    </div>
  );
}

export function Badge({ tone, children }: { tone?: 'primary' | 'danger'; children: ReactNode }) {
  return <span className={cx('badge', tone && `badge-${tone}`)}>{children}</span>;
}

export function ProgressBar({ value, label }: { value: number; label: string }) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <div
      className="progress"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
    >
      <span style={{ width: `${pct}%` }} />
    </div>
  );
}

/* ---------------- Formulários ---------------- */

function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label?: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="field">
      {label && (
        <label className="field-label" htmlFor={id}>
          {label}
        </label>
      )}
      {children}
      {error ? (
        <span className="field-error" id={`${id}-msg`} role="alert">
          {error}
        </span>
      ) : (
        hint && (
          <span className="field-hint" id={`${id}-msg`}>
            {hint}
          </span>
        )
      )}
    </div>
  );
}

export function Input({
  label,
  hint,
  error,
  id,
  ...rest
}: { label?: string; hint?: string; error?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <Field id={fid} label={label} hint={hint} error={error}>
      <input
        id={fid}
        className="input"
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? `${fid}-msg` : undefined}
        {...rest}
      />
    </Field>
  );
}

/** Campo numérico que aceita vírgula decimal sem perder o texto digitado. */
export function NumberInput({
  value,
  onValue,
  ...rest
}: { value: number | null; onValue: (n: number | null) => void; label?: string; hint?: string; error?: string } & Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'value' | 'onChange'
>) {
  const show = (v: number | null) => (v === null ? '' : String(v).replace('.', ','));
  const [text, setText] = useState(show(value));
  useEffect(() => {
    if (parseNum(text) !== value) setText(show(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <Input
      inputMode="decimal"
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        onValue(parseNum(e.target.value));
      }}
      {...rest}
    />
  );
}

export function Textarea({
  label,
  hint,
  id,
  ...rest
}: { label?: string; hint?: string } & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <Field id={fid} label={label} hint={hint}>
      <textarea id={fid} className="textarea" {...rest} />
    </Field>
  );
}

export function Select({
  label,
  hint,
  error,
  id,
  options,
  ...rest
}: {
  label?: string;
  hint?: string;
  error?: string;
  options: { value: string; label: string }[];
} & SelectHTMLAttributes<HTMLSelectElement>) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <Field id={fid} label={label} hint={hint} error={error}>
      <select id={fid} className="select" aria-invalid={error ? true : undefined} {...rest}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ---------------- Modal ---------------- */

export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const el = ref.current;
    const first = el?.querySelector<HTMLElement>('input, select, textarea, button:not([data-close])');
    (first ?? el)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      prev?.focus?.();
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal stack" role="dialog" aria-modal="true" aria-labelledby={titleId} ref={ref} tabIndex={-1}>
        <div className="row-between">
          <h2 className="t-subtitle" id={titleId}>
            {title}
          </h2>
          <Button variant="ghost" icon="x" aria-label="Fechar" data-close onClick={onClose} />
        </div>
        {children}
        {footer && <div className="row wrap" style={{ justifyContent: 'flex-end' }}>{footer}</div>}
      </div>
    </div>
  );
}

/* ---------------- Toast ---------------- */

type ToastMsg = { id: number; text: string; tone: 'success' | 'error' };
const ToastCtx = createContext<(text: string, tone?: 'success' | 'error') => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastMsg[]>([]);
  const push = useCallback((text: string, tone: 'success' | 'error' = 'success') => {
    const id = Date.now() + Math.random();
    setItems((s) => [...s, { id, text, tone }]);
    setTimeout(() => setItems((s) => s.filter((t) => t.id !== id)), 3500);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toast-region" aria-live="polite" role="status">
        {items.map((t) => (
          <div key={t.id} className={cx('toast', t.tone === 'error' && 'toast-error')}>
            <Icon name={t.tone === 'error' ? 'alert' : 'check'} size={20} />
            <span>{t.text}</span>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export const useToast = () => useContext(ToastCtx);

/* ---------------- Alert / EmptyState / Skeleton ---------------- */

export function Alert({ tone, icon, children }: { tone?: 'danger' | 'primary'; icon?: IconName; children: ReactNode }) {
  return (
    <div className={cx('alert', tone && `alert-${tone}`)} role={tone === 'danger' ? 'alert' : undefined}>
      <Icon name={icon ?? (tone === 'danger' ? 'alert' : 'info')} size={18} style={{ flexShrink: 0 }} />
      <div>{children}</div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: IconName;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <Icon name={icon} />
      </div>
      <p className="t-subtitle" style={{ color: 'var(--color-text)' }}>
        {title}
      </p>
      {description && <p>{description}</p>}
      {action}
    </div>
  );
}

export function Skeleton({ height = 20, width = '100%' }: { height?: number; width?: number | string }) {
  return <div className="skeleton" style={{ height, width }} aria-hidden="true" />;
}

/* ---------------- Chart (SVG, com unidades, legenda e marcadores por forma) ---------------- */

export interface ChartSeries {
  label: string;
  points: { x: string; y: number | null }[];
  dashed?: boolean;
}

const seriesColors = ['var(--color-primary)', 'var(--color-chart-2)', 'var(--color-muted)'];

function Marker({ i, x, y, color }: { i: number; x: number; y: number; color: string }) {
  if (i % 3 === 1) return <rect x={x - 4} y={y - 4} width={8} height={8} fill={color} />;
  if (i % 3 === 2) return <path d={`M${x} ${y - 5}L${x + 5} ${y + 4}H${x - 5}Z`} fill={color} />;
  return <circle cx={x} cy={y} r={4} fill={color} />;
}

export function Chart({
  series,
  unit,
  kind = 'line',
  title,
  height = 180,
}: {
  series: ChartSeries[];
  unit: string;
  kind?: 'line' | 'bar';
  title: string;
  height?: number;
}) {
  const W = 340;
  const H = height;
  const pad = { l: 36, r: 8, t: 12, b: 28 };
  const labels = series[0]?.points.map((p) => p.x) ?? [];
  const values = series.flatMap((s) => s.points.map((p) => p.y)).filter((v): v is number => v !== null);
  if (labels.length === 0 || values.length === 0) {
    return <EmptyState icon="chart" title="Sem dados ainda" description="Registre para ver o gráfico." />;
  }
  const maxRaw = Math.max(...values, 0);
  const max = maxRaw === 0 ? 1 : niceMax(maxRaw);
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const n = labels.length;
  const xAt = (i: number) => pad.l + (n === 1 ? iw / 2 : kind === 'bar' ? ((i + 0.5) * iw) / n : (i * iw) / (n - 1));
  const yAt = (v: number) => pad.t + ih - (v / max) * ih;
  const ticks = [0, max / 2, max];
  const every = Math.ceil(n / 6);
  const fmt = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  const summary = series
    .map((s) => `${s.label}: ${s.points.map((p) => `${p.x} ${p.y ?? 'sem dado'}`).join(', ')}`)
    .join('. ');
  return (
    <figure className="chart" style={{ margin: 0 }}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${title} (${unit}). ${summary}`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={yAt(t)} y2={yAt(t)} stroke="var(--color-border)" strokeWidth={1} />
            <text x={pad.l - 6} y={yAt(t) + 4} textAnchor="end" fontSize={11} fill="var(--color-muted)">
              {fmt(t)}
            </text>
          </g>
        ))}
        <text x={pad.l - 6} y={pad.t - 2} textAnchor="end" fontSize={10} fill="var(--color-muted)">
          {unit}
        </text>
        {labels.map((l, i) =>
          i % every === 0 || i === n - 1 ? (
            <text key={i} x={xAt(i)} y={H - 8} textAnchor="middle" fontSize={11} fill="var(--color-muted)">
              {l}
            </text>
          ) : null,
        )}
        {series.map((s, si) => {
          const color = seriesColors[si % seriesColors.length];
          if (kind === 'bar') {
            const bw = Math.max(4, (iw / n) * (0.7 / series.length));
            return s.points.map((p, i) =>
              p.y === null ? null : (
                <rect
                  key={i}
                  x={xAt(i) - (bw * series.length) / 2 + si * bw}
                  y={yAt(p.y)}
                  width={bw - 1}
                  height={Math.max(0, pad.t + ih - yAt(p.y))}
                  rx={3}
                  fill={color}
                  opacity={si === 0 ? 1 : 0.6}
                />
              ),
            );
          }
          let d = '';
          s.points.forEach((p, i) => {
            if (p.y === null) return;
            d += `${d === '' ? 'M' : 'L'}${xAt(i)} ${yAt(p.y)}`;
          });
          return (
            <g key={si}>
              <path
                d={d}
                fill="none"
                stroke={color}
                strokeWidth={2}
                strokeDasharray={s.dashed ? '5 4' : undefined}
              />
              {!s.dashed &&
                s.points.map((p, i) => (p.y === null ? null : <Marker key={i} i={si} x={xAt(i)} y={yAt(p.y)} color={color} />))}
            </g>
          );
        })}
      </svg>
      <figcaption className="chart-legend">
        {series.map((s, si) => (
          <span key={s.label}>
            <svg width="18" height="10" aria-hidden="true">
              {s.dashed ? (
                <line x1="0" x2="18" y1="5" y2="5" stroke={seriesColors[si]} strokeWidth="2" strokeDasharray="4 3" />
              ) : (
                <Marker i={si} x={9} y={5} color={seriesColors[si % seriesColors.length]} />
              )}
            </svg>
            {s.label} ({unit})
          </span>
        ))}
      </figcaption>
    </figure>
  );
}

function niceMax(v: number) {
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (v <= m * p) return m * p;
  return 10 * p;
}
