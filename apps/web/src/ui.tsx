import type { ReactNode } from "react";

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <section className={`panel ${className}`.trim()}>{children}</section>;
}

export function Label({ children }: { children: ReactNode }) {
  return <p className="kicker">{children}</p>;
}

export function Row({
  label,
  value,
  sub,
  warn = false,
}: {
  label: string;
  value: ReactNode;
  sub?: string;
  warn?: boolean;
}) {
  return (
    <div className="kv">
      <span className="kv-label">{label}</span>
      <span className={`kv-value${warn ? " warn" : ""}`}>
        <span>{value}</span>
        {sub ? <span className="hash">{sub}</span> : null}
      </span>
    </div>
  );
}

export function Kpi({
  label,
  value,
  detail,
  warn = false,
}: {
  label: string;
  value: string;
  detail?: string;
  warn?: boolean;
}) {
  return (
    <div className={`kpi${warn ? " warn" : ""}`}>
      <p className="kicker">{label}</p>
      <p className="kpi-value">{value}</p>
      {detail ? <p className={warn ? "kpi-detail warn" : "kpi-detail"}>{detail}</p> : null}
    </div>
  );
}

export function Notice({
  children,
  action,
}: {
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="notice-row">
      <p>{children}</p>
      {action}
    </div>
  );
}

export function Disclosure({
  title,
  summary,
  badge,
  open,
  onToggle,
  children,
}: {
  title: string;
  summary: string;
  badge?: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <div className="disclosure">
      <button
        type="button"
        className="disclosure-toggle"
        aria-expanded={open}
        onClick={onToggle}
      >
        <span className="disclosure-copy">
          <span className="disclosure-title">{title}</span>
          <span className="disclosure-summary">{summary}</span>
        </span>
        <span className="disclosure-meta">
          {badge ? <span className="badge">{badge}</span> : null}
          <span className={`chevron${open ? " open" : ""}`} aria-hidden="true">
            ⌄
          </span>
        </span>
      </button>
      {open ? <div className="disclosure-body">{children}</div> : null}
    </div>
  );
}

export function ExampleBanner({ children }: { children?: ReactNode }) {
  return (
    <p className="example-banner">
      {children ?? "Datos de ejemplo. No forman parte del libro de jornada."}
    </p>
  );
}
