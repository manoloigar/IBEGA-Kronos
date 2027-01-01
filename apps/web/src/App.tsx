import { useEffect, useState } from "react";
import { clearToken, loadToken } from "./api";
import { Shell } from "./layout/Shell";
import { LoginScreen } from "./screens/LoginScreen";

export function applyScale() {
  const scale = new URLSearchParams(window.location.search).get("escala");
  document.documentElement.classList.toggle("scale-200", scale === "200");
}

export function App() {
  const [token, setToken] = useState<string | null>(() => loadToken());
  useEffect(() => {
    applyScale();
  }, []);
  if (!token) return <LoginScreen onToken={setToken} />;
  return (
    <Shell
      token={token}
      onLogout={() => {
        clearToken();
        setToken(null);
      }}
    />
  );
}
