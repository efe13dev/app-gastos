import { FormEvent, useState } from "react";
import { supabase } from "../lib/supabase";

type AuthViewProps = {
  onAuthSuccess: () => Promise<void>;
};

export default function AuthView({ onAuthSuccess }: AuthViewProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAuth = async (event: FormEvent, mode: "login" | "signup") => {
    event.preventDefault();
    setLoading(true);
    setError(null);

    const payload = { email: email.trim(), password };
    const result =
      mode === "signup"
        ? await supabase.auth.signUp(payload)
        : await supabase.auth.signInWithPassword(payload);

    if (result.error) {
      setError(result.error.message);
      setLoading(false);
      return;
    }

    await onAuthSuccess();
    setLoading(false);
  };

  return (
    <section className="card auth-card">
      <h1>Gastos Comunes</h1>
      <p className="muted">Inicia sesión para compartir gastos con tu pareja.</p>

      <form className="stack" onSubmit={(event) => handleAuth(event, "login")}>
        <label>
          Email
          <input
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="tu@email.com"
          />
        </label>

        <label>
          Contraseña
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="******"
          />
        </label>

        {error ? <p className="error">{error}</p> : null}

        <div className="row">
          <button type="submit" disabled={loading}>
            {loading ? "Entrando..." : "Entrar"}
          </button>
          <button
            type="button"
            className="secondary"
            disabled={loading}
            onClick={(event) => handleAuth(event, "signup")}
          >
            {loading ? "Creando..." : "Crear cuenta"}
          </button>
        </div>
      </form>
    </section>
  );
}
