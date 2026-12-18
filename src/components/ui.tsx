import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { ArrowRight, Check, Plus, X, type LucideIcon } from "lucide-react";
import { Link } from "react-router";
import { motion } from "motion/react";

export function Button({ children, className = "", variant = "primary", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "danger" }) {
  return <button type="button" className={`button button-${variant} ${className}`} {...props}>{children}</button>;
}

export function IconButton({ icon: Icon, label, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: LucideIcon; label: string }) {
  return <button type="button" className="icon-button" aria-label={label} title={label} {...props}><Icon size={19} /></button>;
}

export function SectionLink({ to, children }: { to: string; children: ReactNode }) {
  return <Link className="section-link" to={to}>{children}<ArrowRight size={16} /></Link>;
}

export function PageTitle({ icon: Icon, title, description, action, onAction }: {
  icon: LucideIcon; title: string; description: string; action?: string; onAction?: () => void;
}) {
  return <div className="page-title">
    <div>
      <span className="page-symbol"><Icon size={23} /></span>
      <h1>{title}</h1>
      <p>{description}</p>
    </div>
    {action && <Button onClick={onAction}><Plus size={18} />{action}</Button>}
  </div>;
}

export function Empty({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children?: ReactNode }) {
  return <div className="empty"><span><Icon size={24} /></span><strong>{title}</strong>{children && <p>{children}</p>}</div>;
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    dialog?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => { dialog?.close(); };
  }, []);
  return <dialog ref={ref} className="sheet" aria-label={title}
    onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <motion.div className="sheet-content" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }}>
      <div className="sheet-heading"><h2>{title}</h2><IconButton icon={X} label="Fermer" onClick={onClose} /></div>
      {children}
    </motion.div>
  </dialog>;
}

export function Confirm({ title, children, action, onClose, onConfirm }: {
  title: string; children: ReactNode; action: string; onClose: () => void; onConfirm: () => void;
}) {
  return <Sheet title={title} onClose={onClose}>
    <p className="muted">{children}</p>
    <div className="sheet-actions">
      <Button variant="secondary" onClick={onClose}>Annuler</Button>
      <Button variant="danger" onClick={onConfirm}>{action}</Button>
    </div>
  </Sheet>;
}

export function CheckToggle({ checked, label, onToggle }: { checked: boolean; label: string; onToggle: () => void }) {
  return <label className="check-toggle">
    <input type="checkbox" checked={checked} onChange={onToggle} aria-label={label} />
    <span aria-hidden="true">{checked && <Check size={13} strokeWidth={3} />}</span>
  </label>;
}
