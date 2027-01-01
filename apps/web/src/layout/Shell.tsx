import { SessionDto } from "@kronos/domain";
import { useEffect, useRef, useState } from "react";
import { fetchSession } from "../api";
import { Brand } from "../Brand";
import { ClockScreen } from "../screens/ClockScreen";
import { DayScreen } from "../screens/DayScreen";
import { ExportScreen } from "../screens/ExportScreen";
import { HrScreen } from "../screens/HrScreen";
import { IncidentsScreen } from "../screens/IncidentsScreen";
import { PhotosScreen } from "../screens/PhotosScreen";
import { RulesScreen } from "../screens/RulesScreen";
import { SupervisorScreen } from "../screens/SupervisorScreen";
import { Icon, IconName } from "./icons";

export type ScreenId =
  | "checado"
  | "dia"
  | "incidencias"
  | "supervisor"
  | "rh"
  | "reglas"
  | "exportar"
  | "fotos";

const NAV: { id: ScreenId; label: string; icon: IconName }[] = [
  { id: "checado", label: "Checado", icon: "clock" },
  { id: "dia", label: "Mi día", icon: "day" },
  { id: "incidencias", label: "Incidencias", icon: "alert" },
];

const MORE: { id: ScreenId; label: string; detail: string; icon: IconName }[] = [
  { id: "supervisor", label: "Supervisor", detail: "Equipo asignado, autorizaciones y firmas", icon: "team" },
  { id: "rh", label: "RH", detail: "Tablero, alertas de topes y acuerdos", icon: "board" },
  { id: "reglas", label: "Reglas", detail: "Jornadas y topes LFT por vigencia", icon: "rules" },
  { id: "exportar", label: "Exportar", detail: "Paquete para STPS o juicio, estilo Legal", icon: "export" },
  { id: "fotos", label: "Fotos", detail: "Módulo de fotos en calidad original", icon: "photo" },
];

const TITLES: Record<ScreenId, string> = {
  checado: "Checado",
  dia: "Mi día y mi semana",
  incidencias: "Incidencias y correcciones",
  supervisor: "Supervisor · Equipo",
  rh: "Tablero de RH",
  reglas: "Reglas LFT",
  exportar: "Exportación STPS o juicio",
  fotos: "Módulo de fotos",
};

function isCompactLayout() {
  const scale = new URLSearchParams(window.location.search).get("escala");
  if (scale === "200" && window.innerWidth < 1200) return true;
  return window.innerWidth < 768;
}

function unsafeClipTarget(content: HTMLElement, edge: number) {
  const glyphPad = 4;
  const gap = 8;
  let target = edge;

  const hideIfUnsafe = (rect: DOMRect, text: boolean) => {
    if (rect.height < 2 || rect.width < 2) return;
    if (rect.top >= edge - 0.5) return;
    const unsafe = text ? rect.bottom + glyphPad > edge : rect.bottom > edge - 0.5;
    if (unsafe) target = Math.min(target, rect.top - gap);
  };

  const walker = document.createTreeWalker(content, NodeFilter.SHOW_TEXT);
  let node: Node | null = walker.nextNode();
  while (node) {
    if (node.textContent?.trim()) {
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const rect of range.getClientRects()) hideIfUnsafe(rect, true);
    }
    node = walker.nextNode();
  }
  for (const element of content.querySelectorAll("button, input, img, svg, .dropzone")) {
    hideIfUnsafe(element.getBoundingClientRect(), false);
  }
  return target;
}

function snapClipToWholeLines(content: HTMLElement) {
  content.style.marginBottom = "0px";
  void content.offsetHeight;
  let cut = 0;
  for (let pass = 0; pass < 6; pass += 1) {
    const edge = content.getBoundingClientRect().bottom;
    const extra = Math.ceil(edge - unsafeClipTarget(content, edge));
    if (extra <= 0) return;
    if (cut + extra > content.clientHeight - 180) {
      content.style.marginBottom = cut > 0 ? `${cut}px` : "0px";
      return;
    }
    cut += extra;
    content.style.marginBottom = `${cut}px`;
    void content.offsetHeight;
  }
}

function readScreen(): ScreenId {
  const value = new URLSearchParams(window.location.search).get("pantalla");
  if (
    value === "checado" ||
    value === "dia" ||
    value === "incidencias" ||
    value === "supervisor" ||
    value === "rh" ||
    value === "reglas" ||
    value === "exportar" ||
    value === "fotos"
  ) {
    return value;
  }
  return "checado";
}

export function Shell({
  token,
  onLogout,
}: {
  token: string;
  onLogout: () => void;
}) {
  const [screen, setScreen] = useState<ScreenId>(readScreen);
  const [moreOpen, setMoreOpen] = useState(false);
  const [compact, setCompact] = useState(() => isCompactLayout());
  const [session, setSession] = useState<SessionDto | null>(null);
  const contentRef = useRef<HTMLElement>(null);
  const legal = screen === "exportar";

  useEffect(() => {
    const onResize = () => setCompact(isCompactLayout());
    window.addEventListener("resize", onResize);
    window.addEventListener("popstate", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("popstate", onResize);
    };
  }, []);

  useEffect(() => {
    void fetchSession(token).then(setSession).catch(() => undefined);
  }, [token, screen]);

  useEffect(() => {
    const content = contentRef.current;
    if (!content) return;
    let frame = 0;
    const run = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => snapClipToWholeLines(content));
    };
    run();
    void document.fonts?.ready.then(run);
    content.addEventListener("scroll", run, { passive: true });
    window.addEventListener("resize", run);
    const observer = new MutationObserver(run);
    observer.observe(content, { childList: true, subtree: true, characterData: true });
    const scaleObserver = new MutationObserver(run);
    scaleObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => {
      cancelAnimationFrame(frame);
      content.removeEventListener("scroll", run);
      window.removeEventListener("resize", run);
      observer.disconnect();
      scaleObserver.disconnect();
      content.style.marginBottom = "0px";
    };
  }, [compact, screen, moreOpen, session]);

  function go(next: ScreenId) {
    setScreen(next);
    setMoreOpen(false);
    const url = new URL(window.location.href);
    url.searchParams.set("pantalla", next);
    window.history.replaceState({}, "", url);
  }

  const moreActive = MORE.some((item) => item.id === screen);

  let body = null;
  if (screen === "checado") {
    body = (
      <ClockScreen
        token={token}
        onLogout={onLogout}
        compact={compact}
        onNavigate={(next) => go(next)}
      />
    );
  }
  if (screen === "dia") body = <DayScreen token={token} onLogout={onLogout} compact={compact} />;
  if (screen === "incidencias") body = <IncidentsScreen compact={compact} />;
  if (screen === "supervisor") body = <SupervisorScreen compact={compact} />;
  if (screen === "rh") body = <HrScreen compact={compact} onNavigate={(next) => go(next)} />;
  if (screen === "reglas") body = <RulesScreen token={token} onLogout={onLogout} />;
  if (screen === "exportar") body = <ExportScreen />;
  if (screen === "fotos") body = <PhotosScreen compact={compact} />;

  return (
    <div
      className={`kronos-app${legal ? " legal" : ""}`}
      data-screen={screen}
      data-compact={compact ? "true" : "false"}
    >
      <header className="kronos-header">
        <div className="header-brand">
          <Brand compact />
        </div>
        <div className="header-meta">
          {!compact && session ? (
            <>
              <span className="header-company">
                {session.company.legalName} · {session.workplace.name}
              </span>
              <span className="header-person">
                {session.person.fullName} · Trabajadora
              </span>
            </>
          ) : (
            <span className="header-online">En línea</span>
          )}
          <button className="text" type="button" onClick={onLogout}>
            Salir
          </button>
        </div>
      </header>

      {!compact ? (
        <nav className="kronos-nav" aria-label="Navegación principal">
          <p className="nav-group">Mi jornada</p>
          {NAV.map((item) => (
            <NavButton
              key={item.id}
              item={item}
              active={screen === item.id}
              vertical
              onClick={() => go(item.id)}
            />
          ))}
          <p className="nav-group">Supervisión y RH</p>
          {MORE.map((item) => (
            <NavButton
              key={item.id}
              item={item}
              active={screen === item.id}
              vertical
              onClick={() => go(item.id)}
            />
          ))}
        </nav>
      ) : null}

      <main className="kronos-content" ref={contentRef}>
        <div className="content-head">
          {screen === "checado" && compact ? <span /> : <h1>{TITLES[screen]}</h1>}
          <p className="example-tag">Datos de ejemplo donde se indica</p>
        </div>
        <div className="content-body">{body}</div>
      </main>

      {compact && moreOpen ? (
        <div className="more-sheet" role="dialog" aria-label="Más opciones">
          {MORE.map((item) => (
            <button
              key={item.id}
              type="button"
              className={screen === item.id ? "more-item active" : "more-item"}
              onClick={() => go(item.id)}
            >
              <Icon name={item.icon} />
              <span>
                <strong>{item.label}</strong>
                <small>{item.detail}</small>
              </span>
            </button>
          ))}
        </div>
      ) : null}

      {compact ? (
        <nav className="kronos-tabbar" aria-label="Navegación principal">
          {NAV.map((item) => (
            <NavButton
              key={item.id}
              item={item}
              active={screen === item.id}
              vertical={false}
              onClick={() => go(item.id)}
            />
          ))}
          <NavButton
            item={{ id: "supervisor", label: "Más", icon: "more" }}
            active={moreActive || moreOpen}
            vertical={false}
            onClick={() => setMoreOpen((value) => !value)}
          />
        </nav>
      ) : null}
    </div>
  );
}

function NavButton({
  item,
  active,
  vertical,
  onClick,
}: {
  item: { id: string; label: string; icon: IconName };
  active: boolean;
  vertical: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={`nav-btn${vertical ? " vertical" : ""}${active ? " active" : ""}`}
      aria-current={active ? "page" : undefined}
      onClick={onClick}
    >
      <Icon name={item.icon} color={active ? "#FFFFFF" : "#A3A3A3"} />
      <span>{item.label}</span>
    </button>
  );
}
