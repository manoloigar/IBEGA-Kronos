import { useState } from "react";
import { clearToken, loadToken } from "./api";
import { ClockScreen } from "./screens/ClockScreen";
import { LoginScreen } from "./screens/LoginScreen";

export function App() {
  const [token, setToken] = useState<string | null>(() => loadToken());
  if (!token) return <LoginScreen onToken={setToken} />;
  return (
    <ClockScreen
      token={token}
      onLogout={() => {
        clearToken();
        setToken(null);
      }}
    />
  );
}
