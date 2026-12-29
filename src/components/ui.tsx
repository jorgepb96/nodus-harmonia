import { Component, useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { X, type LucideIcon } from "lucide-react";
import { useLanguage, useT } from "../i18n";

export function Button({ children, primary = false, icon = false, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean; icon?: boolean }) {
  return <button type="button" {...props} className={`button ${primary ? "primary" : ""} ${icon ? "icon-button" : ""} ${props.className ?? ""}`}>{children}</button>;
}
export function Modal({ title, icon: Icon, children, onClose, wide = false }: { title: string; icon: LucideIcon; children: ReactNode; onClose: () => void; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null), t = useT(), close = useRef(onClose);
  useEffect(() => { close.current = onClose; }, [onClose]);
  useEffect(() => {
    const d = ref.current!, cancel = (e: Event) => { e.preventDefault(); close.current(); };
    d.showModal(); d.addEventListener("cancel", cancel);
    return () => { d.removeEventListener("cancel", cancel); d.close(); };
  }, []);
  return (
    <dialog ref={ref} className={`modal ${wide ? "wide" : ""}`} aria-label={title} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-box">
        <header><span className="modal-icon" aria-hidden="true"><Icon size={16} /></span><h2>{title}</h2><Button icon onClick={onClose} aria-label={t("Cerrar", "Close")}><X size={18} /></Button></header>
        <div className="modal-content">{children}</div>
      </div>
    </dialog>
  );
}
export function Segmented<V extends string | number>({ label, options, value, onChange, small }: { label: string; options: { value: V; label: ReactNode; title?: string; disabled?: boolean }[]; value: V; onChange: (v: V) => void; small?: boolean }) {
  return (
    <div role="group" aria-label={label} className={`segmented ${small ? "small" : ""}`}>
      {options.map((o) => <button type="button" key={String(o.value)} title={o.title} disabled={o.disabled} aria-pressed={o.value === value} onClick={() => onChange(o.value)}>{o.label}</button>)}
    </div>
  );
}
export function Switch({ checked, onChange, label, hint, id }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string; id?: string }) {
  return (
    <label className="switch"><span><strong>{label}</strong>{hint && <small>{hint}</small>}</span>
      <input id={id} type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} /><i aria-hidden="true" />
    </label>
  );
}
const STAR = "M10 1.6l2.6 5.4 5.9.8-4.3 4.1 1 5.9L10 15l-5.2 2.8 1-5.9L1.5 7.8l5.9-.8z";
export function Stars({ n, size = 16 }: { n: number; size?: number }) {
  const t = useT(), lang = useLanguage();
  return (
    <span className="stars" role="img" data-n={n} aria-label={`${n.toLocaleString(lang)} ${t("de 5 estrellas", "of 5 stars")}`}>
      {[0, 1, 2, 3, 4].map((i) => <svg key={i} width={size} height={size} viewBox="0 0 20 20" aria-hidden="true"><path className={i + 1 <= n ? "on" : ""} d={STAR} />{i < n && i + 1 > n && <path className="on half" d={STAR} />}</svg>)}
    </span>
  );
}
export function Ring({ value, size = 92, children, label }: { value: number; size?: number; children?: ReactNode; label: string }) {
  const r = size / 2 - 5, c = 2 * Math.PI * r;
  return (
    <div className="ring" style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg width={size} height={size} aria-hidden="true"><circle cx={size / 2} cy={size / 2} r={r} /><circle className="on" cx={size / 2} cy={size / 2} r={r} strokeDasharray={`${c * Math.min(1, value)} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} /></svg>
      <span>{children}</span>
    </div>
  );
}
export function Slider({ label, value, min = 0, max = 100, step = 1, onChange, format, compact }: { label: string; value: number; min?: number; max?: number; step?: number; onChange: (v: number) => void; format?: (v: number) => string; compact?: boolean }) {
  return (
    <label className={`slider ${compact ? "compact" : ""}`}>{!compact && <span>{label}</span>}
      <input type="range" aria-label={label} min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      {format && <output>{format(value)}</output>}
    </label>
  );
}
export class ErrorBoundary extends Component<{ children: ReactNode; message: string; action: string }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(e: Error) { console.error(e); }
  render() {
    return this.state.error ? <main className="page"><div className="empty" role="alert"><h2>{this.props.message}</h2><p><code>{this.state.error.message}</code></p><Button primary onClick={() => location.reload()}>{this.props.action}</Button></div></main> : this.props.children;
  }
}
