export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className={compact ? "brand brand-compact" : "brand"}>
      <div className="brand-mark">
        <img src="/ibega-corporation.svg" alt="IBEGA Corporation" />
      </div>
      <p className="product">Kronos</p>
    </div>
  );
}
