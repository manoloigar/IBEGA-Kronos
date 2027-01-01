import { FormEvent, useState } from "react";
import { login } from "../api";
import { Brand } from "../Brand";

export function LoginScreen({ onToken }: { onToken: (token: string) => void }) {
  const [employeeCode, setEmployeeCode] = useState("ANA-001");
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      onToken(await login(employeeCode, pin));
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "No hay conexión con el servidor.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-shell">
      <Brand />
      <h1 className="title">Registro de jornada</h1>
      <p className="lede">Se registra la hora real de este dispositivo.</p>
      <form className="panel" onSubmit={onSubmit}>
        <label>
          Código de empleado
          <input
            value={employeeCode}
            onChange={(event) => setEmployeeCode(event.target.value)}
            autoComplete="username"
            required
          />
        </label>
        <label>
          PIN
          <input
            value={pin}
            onChange={(event) => setPin(event.target.value)}
            inputMode="numeric"
            autoComplete="current-password"
            type="password"
            required
          />
        </label>
        {error ? (
          <p className="banner warn" role="alert">
            {error}
          </p>
        ) : null}
        <button className="primary" type="submit" disabled={busy}>
          {busy ? "Entrando…" : "Entrar"}
        </button>
        <p className="demo">
          <span>Persona de ejemplo</span>
          <span>
            <strong>ANA-001</strong> · PIN <strong>1234</strong>. Para publicar reglas: <strong>RH-001</strong>
          </span>
        </p>
      </form>
    </main>
  );
}
