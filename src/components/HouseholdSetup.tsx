import { FormEvent, useState } from "react";
import { supabase } from "../lib/supabase";

type HouseholdSetupProps = {
  userId: string;
  onReady: () => Promise<void>;
};

const makeCode = (): string =>
  Math.random().toString(36).slice(2, 8).toUpperCase();

export default function HouseholdSetup({ userId, onReady }: HouseholdSetupProps) {
  const [displayName, setDisplayName] = useState("");
  const [householdName, setHouseholdName] = useState("Casa Efe y Tai");
  const [inviteCode, setInviteCode] = useState("");
  const [mode, setMode] = useState<"create" | "join">("create");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const upsertProfile = async () => {
    const { error: profileError } = await supabase
      .from("profiles")
      .upsert({ id: userId, display_name: displayName.trim() }, { onConflict: "id" });

    if (profileError) {
      throw profileError;
    }
  };

  const createHousehold = async () => {
    const generatedCode = makeCode();
    const { error: rpcError } = await supabase.rpc("create_household", {
      p_name: householdName.trim(),
      p_invite_code: generatedCode
    });

    if (rpcError) {
      throw rpcError;
    }
  };

  const joinHousehold = async () => {
    const code = inviteCode.trim().toUpperCase();
    const { error: rpcError } = await supabase.rpc("join_household", {
      p_invite_code: code
    });

    if (rpcError) {
      throw rpcError;
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);

    try {
      await upsertProfile();

      if (mode === "create") {
        await createHousehold();
      } else {
        await joinHousehold();
      }

      await onReady();
    } catch (submitError) {
      const message = submitError instanceof Error ? submitError.message : "Error inesperado";
      setError(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="card">
      <h2>Configurar hogar</h2>
      <p className="muted">Crea tu hogar o únete con código para compartir gastos.</p>

      <form className="stack" onSubmit={handleSubmit}>
        <label>
          Tu nombre
          <input
            required
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            placeholder="Efe o Tai"
          />
        </label>

        <div className="row">
          <button
            type="button"
            className={mode === "create" ? "tab active" : "tab"}
            onClick={() => setMode("create")}
          >
            Crear hogar
          </button>
          <button
            type="button"
            className={mode === "join" ? "tab active" : "tab"}
            onClick={() => setMode("join")}
          >
            Unirme con código
          </button>
        </div>

        {mode === "create" ? (
          <label>
            Nombre del hogar
            <input
              required
              value={householdName}
              onChange={(event) => setHouseholdName(event.target.value)}
            />
          </label>
        ) : (
          <label>
            Código de invitación
            <input
              required
              value={inviteCode}
              onChange={(event) => setInviteCode(event.target.value)}
              placeholder="ABC123"
            />
          </label>
        )}

        {error ? <p className="error">{error}</p> : null}

        <button type="submit" disabled={saving}>
          {saving ? "Guardando..." : "Continuar"}
        </button>
      </form>
    </section>
  );
}
