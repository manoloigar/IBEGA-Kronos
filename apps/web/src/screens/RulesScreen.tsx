import { LftRuleDto, LftRulePayload, legalPayloadForYear } from "@kronos/domain";
import { FormEvent, useEffect, useState } from "react";
import { ApiError, fetchRules, publishRule } from "../api";
import { Card, Label, Row } from "../ui";

function formatVigencia(isoDate: string) {
  const [year, month, day] = isoDate.split("-");
  return `${Number(day)}-${month}-${year}`;
}

export function RulesScreen({
  token,
  onLogout,
  canPublish,
}: {
  token: string;
  onLogout: () => void;
  canPublish: boolean;
}) {
  const [rules, setRules] = useState<LftRuleDto[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [vigenteDesde, setVigenteDesde] = useState("2027-01-01");
  const [origen, setOrigen] = useState("Publicación de ejemplo desde RH");
  const [tope, setTope] = useState("46");
  const [extra, setExtra] = useState("9");

  async function reload() {
    setRules(await fetchRules(token));
  }

  useEffect(() => {
    void reload().catch((caught: unknown) => {
      if (caught instanceof ApiError && caught.status === 401) onLogout();
      else setError(caught instanceof Error ? caught.message : "No se pudieron cargar las reglas.");
    });
  }, [token, onLogout]);

  async function onPublish(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const year = Number(vigenteDesde.slice(0, 4));
    const payload: LftRulePayload = {
      ...legalPayloadForYear(year),
      topeSemanalHoras: Number(tope),
      extraSemanalHoras: Number(extra),
    };
    try {
      await publishRule(token, { vigenteDesde, origen, payload });
      await reload();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No se pudo publicar la versión.");
    } finally {
      setBusy(false);
    }
  }

  const latest = rules.at(-1);

  return (
    <div className="stack">
      <Card>
        <Label>Vigencias publicadas</Label>
        <p className="copy muted">
          Las reglas no se editan: se publica una versión nueva con fecha de vigencia. El libro de
          jornada no cambia cuando cambia el tope.
        </p>
        {rules.map((rule) => (
          <div key={rule.id} className="rule-block">
            <Row
              label={`Versión ${rule.version}`}
              value={`${rule.payload.topeSemanalHoras} h semanales · ${rule.payload.extraSemanalHoras} h extra · desde ${formatVigencia(rule.vigenteDesde)}`}
            />
            <Row label="Jornada diurna" value={`${rule.payload.jornadaDiurnaHoras} h · ${rule.payload.diurnaInicio} a ${rule.payload.diurnaFin} · art. 61`} />
            <Row label="Jornada nocturna" value={`${rule.payload.jornadaNocturnaHoras} h · ${rule.payload.nocturnaInicio} a ${rule.payload.nocturnaFin} · art. 61`} />
            <Row label="Jornada mixta" value={`${rule.payload.jornadaMixtaHoras} h · periodo nocturno menor a ${rule.payload.mixtaUmbralHoras} h`} />
            <Row label="Descanso" value={`${rule.payload.descansoMinutos} min mínimo en jornada continua · arts. 63 y 64`} />
            <Row
              label="Horas extra"
              value={`${rule.payload.extraSemanalHoras} h/semana · máx. ${rule.payload.extraDiariaHoras} h/día en ${rule.payload.extraDiasMax} días`}
            />
            <Row label="Tope diario total" value={`${rule.payload.topeDiarioTotalHoras} h · ordinaria + extra`} />
            <p className="quiet-left">Origen: {rule.origen}</p>
          </div>
        ))}
        {latest ? (
          <p className="quiet-left">Última versión publicada: {latest.version}.</p>
        ) : (
          <p className="empty">Todavía no hay versiones publicadas.</p>
        )}
      </Card>

      <Card>
        <Label>Publicar versión nueva</Label>
        <p className="copy muted">
          Publicar no modifica las versiones anteriores. Usa esta acción para un tope interno o para
          cargar una regla nueva cuando cambie la ley.
        </p>
        {canPublish ? null : (
          <p className="copy muted">Solo RH puede publicar una versión nueva.</p>
        )}
        {canPublish ? (
        <form className="rule-form" onSubmit={(event) => void onPublish(event)}>
          <label>
            Vigente desde
            <input
              type="date"
              value={vigenteDesde}
              onChange={(event) => setVigenteDesde(event.target.value)}
              required
            />
          </label>
          <label>
            Tope semanal (horas)
            <input
              inputMode="decimal"
              value={tope}
              onChange={(event) => setTope(event.target.value)}
              required
            />
          </label>
          <label>
            Extra semanal (horas)
            <input
              inputMode="decimal"
              value={extra}
              onChange={(event) => setExtra(event.target.value)}
              required
            />
          </label>
          <label>
            Origen
            <textarea
              value={origen}
              onChange={(event) => setOrigen(event.target.value)}
              rows={3}
              required
            />
          </label>
          {error ? (
            <p className="banner bad" role="alert">
              {error}
            </p>
          ) : null}
          <button className="primary" type="submit" disabled={busy}>
            {busy ? "Publicando…" : "Publicar versión"}
          </button>
        </form>
        ) : null}
      </Card>
    </div>
  );
}
