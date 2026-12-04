export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className={compact ? "brand brand-compact" : "brand"}>
      <img src="/ibega-corporation.svg" alt="IBEGA Corporation" />
      <p className="product">Kronos</p>
    </div>
  );
}
