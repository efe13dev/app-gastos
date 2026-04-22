import type { Session } from "@supabase/supabase-js";
import { useCallback, useEffect, useMemo, useState } from "react";
import AuthView from "./components/AuthView";
import ExpenseForm from "./components/ExpenseForm";
import ExpenseList from "./components/ExpenseList";
import HouseholdSetup from "./components/HouseholdSetup";
import { isSupabaseConfigured, supabase } from "./lib/supabase";
import type { Expense, Household, HouseholdMember, Profile } from "./types";
import { exportExpensesCsv } from "./utils/csv";
import { calculateSettlement, formatCurrency } from "./utils/finance";

type MemberRow = { user_id: string };
type ProfileRow = { id: string; display_name: string };
type HouseholdRow = { id: string; name: string; invite_code: string };
type LocalExpenseStore = Omit<Expense, "household_id">;

const LOCAL_EXPENSES_KEY = "app-gastos.expenses";
const DEMO_HOUSEHOLD: Household = {
  id: "local-house",
  name: "Casa Efe y Tai",
  invite_code: "DEMO50"
};
const DEMO_PROFILE: Profile = { id: "local-efe", display_name: "Efe" };
const DEMO_MEMBERS: HouseholdMember[] = [
  { user_id: "local-efe", display_name: "Efe" },
  { user_id: "local-tai", display_name: "Tai" }
];

const currentMonth = (): string => new Date().toISOString().slice(0, 7);

const getMonthBounds = (month: string): { start: string; end: string } => {
  const [year, monthNumber] = month.split("-").map(Number);
  const startDate = new Date(year, monthNumber - 1, 1);
  const endDate = new Date(year, monthNumber, 0);

  const start = startDate.toISOString().slice(0, 10);
  const end = endDate.toISOString().slice(0, 10);
  return { start, end };
};

const readLocalExpenses = (): LocalExpenseStore[] => {
  const raw = localStorage.getItem(LOCAL_EXPENSES_KEY);
  if (!raw) {
    return [];
  }

  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed as LocalExpenseStore[];
  } catch {
    return [];
  }
};

const writeLocalExpenses = (expenses: LocalExpenseStore[]) => {
  localStorage.setItem(LOCAL_EXPENSES_KEY, JSON.stringify(expenses));
};

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [profile, setProfile] = useState<Profile | null>(null);
  const [household, setHousehold] = useState<Household | null>(null);
  const [members, setMembers] = useState<HouseholdMember[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);

  const [monthFilter, setMonthFilter] = useState<string>(currentMonth());

  const loadLocalMonthExpenses = useCallback((month: string) => {
    const { start, end } = getMonthBounds(month);
    const rows = readLocalExpenses()
      .filter((expense) => expense.date >= start && expense.date <= end)
      .sort((a, b) => {
        const byDate = b.date.localeCompare(a.date);
        if (byDate !== 0) {
          return byDate;
        }
        return b.created_at.localeCompare(a.created_at);
      })
      .map((expense) => ({ ...expense, household_id: DEMO_HOUSEHOLD.id }));

    setExpenses(rows);
  }, []);

  const loadSession = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setSession({ user: { id: DEMO_PROFILE.id } } as Session);
      return;
    }

    const { data, error: sessionError } = await supabase.auth.getSession();

    if (sessionError) {
      setError(sessionError.message);
    }

    setSession(data.session ?? null);
  }, [loadLocalMonthExpenses]);

  const loadHouseholdMembers = useCallback(async (householdId: string) => {
    if (!isSupabaseConfigured) {
      setMembers(DEMO_MEMBERS);
      return;
    }

    const { data: memberRows, error: membersError } = await supabase
      .from("household_members")
      .select("user_id")
      .eq("household_id", householdId);

    if (membersError) {
      throw membersError;
    }

    const userIds = ((memberRows ?? []) as MemberRow[]).map((row) => row.user_id);
    if (userIds.length === 0) {
      setMembers([]);
      return;
    }

    const { data: profileRows, error: profileError } = await supabase
      .from("profiles")
      .select("id, display_name")
      .in("id", userIds);

    if (profileError) {
      throw profileError;
    }

    const profileMap = new Map(
      ((profileRows ?? []) as ProfileRow[]).map((row) => [row.id, row])
    );

    const mappedMembers = userIds.map((userId) => {
      const row = profileMap.get(userId);
      return {
        user_id: userId,
        display_name: row?.display_name ?? "Sin nombre"
      };
    });

    setMembers(mappedMembers);
  }, []);

  const loadExpenses = useCallback(async (householdId: string, month: string) => {
    if (!isSupabaseConfigured) {
      loadLocalMonthExpenses(month);
      return;
    }

    const { start, end } = getMonthBounds(month);

    const { data, error: expensesError } = await supabase
      .from("expenses")
      .select(
        "id, household_id, paid_by_user_id, split_mode, owed_by_user_id, amount, date, note, created_by, created_at, updated_at"
      )
      .eq("household_id", householdId)
      .gte("date", start)
      .lte("date", end)
      .order("date", { ascending: false })
      .order("created_at", { ascending: false });

    if (expensesError) {
      throw expensesError;
    }

    setExpenses((data ?? []) as Expense[]);
  }, []);

  const loadAppData = useCallback(
    async (currentSession: Session | null, month = monthFilter) => {
      setSyncing(true);
      setError(null);

      if (!isSupabaseConfigured) {
        setProfile(DEMO_PROFILE);
        setHousehold(DEMO_HOUSEHOLD);
        setMembers(DEMO_MEMBERS);
        loadLocalMonthExpenses(month);
        setLoading(false);
        setSyncing(false);
        return;
      }

      if (!currentSession) {
        setProfile(null);
        setHousehold(null);
        setMembers([]);
        setExpenses([]);
        setSyncing(false);
        setLoading(false);
        return;
      }

      try {
        const userId = currentSession.user.id;

        const { data: profileData, error: profileError } = await supabase
          .from("profiles")
          .select("id, display_name")
          .eq("id", userId)
          .maybeSingle();

        if (profileError) {
          throw profileError;
        }

        setProfile((profileData as ProfileRow | null) ?? null);

        const { data: memberData, error: memberError } = await supabase
          .from("household_members")
          .select("household_id")
          .eq("user_id", userId)
          .maybeSingle();

        if (memberError) {
          throw memberError;
        }

        if (!memberData) {
          setHousehold(null);
          setMembers([]);
          setExpenses([]);
          setSyncing(false);
          return;
        }

        const householdId = (memberData as { household_id: string }).household_id;
        const { data: householdData, error: householdError } = await supabase
          .from("households")
          .select("id, name, invite_code")
          .eq("id", householdId)
          .single();

        if (householdError) {
          throw householdError;
        }

        setHousehold(householdData as HouseholdRow);
        await loadHouseholdMembers(householdId);
        await loadExpenses(householdId, month);
      } catch (loadError) {
        const message = loadError instanceof Error ? loadError.message : "Error cargando datos";
        setError(message);
      } finally {
        setSyncing(false);
        setLoading(false);
      }
    },
    [loadExpenses, loadHouseholdMembers, loadLocalMonthExpenses, monthFilter]
  );

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setProfile(DEMO_PROFILE);
      setHousehold(DEMO_HOUSEHOLD);
      setMembers(DEMO_MEMBERS);
      loadLocalMonthExpenses(monthFilter);
      setLoading(false);
      return;
    }

    let active = true;

    const setup = async () => {
      await loadSession();
      const { data } = await supabase.auth.getSession();
      if (active) {
        await loadAppData(data.session ?? null);
      }
    };

    void setup();

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((_event: string, authSession: Session | null) => {
      setSession(authSession);
      void loadAppData(authSession);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [loadAppData, loadLocalMonthExpenses, loadSession, monthFilter]);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      loadLocalMonthExpenses(monthFilter);
      return;
    }

    if (session && household) {
      void loadExpenses(household.id, monthFilter);
    }
  }, [household, loadExpenses, loadLocalMonthExpenses, monthFilter, session]);

  const handleSaveExpense = async (values: {
    amount: number;
    paidByUserId: string;
    splitMode: Expense["split_mode"];
    date: string;
    note: string;
  }) => {
    if (!household) {
      return;
    }

    const inferredOwedByUserId = values.splitMode === "for_other" ? values.paidByUserId : null;

    if (!isSupabaseConfigured) {
      const now = new Date().toISOString();
      const all = readLocalExpenses();

      if (editingExpense) {
        const updated = all.map((expense) =>
          expense.id === editingExpense.id
            ? {
                ...expense,
                amount: values.amount,
                paid_by_user_id: values.paidByUserId,
                split_mode: values.splitMode,
                owed_by_user_id: inferredOwedByUserId,
                date: values.date,
                note: values.note || null,
                updated_at: now
              }
            : expense
        );
        writeLocalExpenses(updated);
        setEditingExpense(null);
      } else {
        const created: LocalExpenseStore = {
          id: crypto.randomUUID(),
          paid_by_user_id: values.paidByUserId,
          split_mode: values.splitMode,
          owed_by_user_id: inferredOwedByUserId,
          amount: values.amount,
          date: values.date,
          note: values.note || null,
          created_by: DEMO_PROFILE.id,
          created_at: now,
          updated_at: now
        };
        writeLocalExpenses([created, ...all]);
      }

      loadLocalMonthExpenses(monthFilter);
      return;
    }

    if (!session) {
      return;
    }

    const payload = {
      household_id: household.id,
      paid_by_user_id: values.paidByUserId,
      split_mode: values.splitMode,
      owed_by_user_id: inferredOwedByUserId,
      amount: values.amount,
      date: values.date,
      note: values.note || null,
      created_by: session.user.id
    };

    if (editingExpense) {
      const { error: updateError } = await supabase
        .from("expenses")
        .update(payload)
        .eq("id", editingExpense.id);

      if (updateError) {
        throw updateError;
      }

      setEditingExpense(null);
    } else {
      const { error: insertError } = await supabase.from("expenses").insert(payload);
      if (insertError) {
        throw insertError;
      }
    }

    await loadExpenses(household.id, monthFilter);
  };

  const handleDeleteExpense = async (expenseId: string) => {
    if (!household) {
      return;
    }

    if (!isSupabaseConfigured) {
      const all = readLocalExpenses();
      writeLocalExpenses(all.filter((expense) => expense.id !== expenseId));
      if (editingExpense?.id === expenseId) {
        setEditingExpense(null);
      }
      loadLocalMonthExpenses(monthFilter);
      return;
    }

    const { error: deleteError } = await supabase.from("expenses").delete().eq("id", expenseId);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    if (editingExpense?.id === expenseId) {
      setEditingExpense(null);
    }

    await loadExpenses(household.id, monthFilter);
  };

  const handleExport = () => {
    const fileName = `gastos-${monthFilter}.csv`;
    exportExpensesCsv(expenses, members, fileName);
  };

  const settlement = useMemo(() => calculateSettlement(expenses, members), [expenses, members]);
  const totalMonth = useMemo(
    () => expenses.reduce((sum: number, item: Expense) => sum + item.amount, 0),
    [expenses]
  );

  if (loading) {
    return (
      <main className="app-shell center">
        <p>Cargando app...</p>
      </main>
    );
  }

  if (isSupabaseConfigured && !session) {
    return (
      <main className="app-shell center">
        <AuthView onAuthSuccess={async () => loadAppData(session)} />
      </main>
    );
  }

  if (isSupabaseConfigured && session && !household) {
    return (
      <main className="app-shell center">
        <HouseholdSetup userId={session.user.id} onReady={async () => loadAppData(session)} />
      </main>
    );
  }

  if (!household) {
    return (
      <main className="app-shell center">
        <p>Cargando hogar...</p>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <header className="hero">
        <div>
          <p className="kicker">Gastos compartidos y pagos directos</p>
          <h1>{household.name}</h1>
          {!isSupabaseConfigured ? (
            <p className="muted">Modo demo local (sin Supabase)</p>
          ) : null}
          <p className="muted">
            Código de invitación: <strong>{household.invite_code}</strong>
          </p>
          {profile ? <p className="muted">Sesión: {profile.display_name}</p> : null}
        </div>

        <div className="row">
          <button className="secondary" onClick={handleExport}>
            Exportar CSV
          </button>
          {isSupabaseConfigured ? (
            <button className="secondary" onClick={() => supabase.auth.signOut()}>
              Salir
            </button>
          ) : null}
        </div>
      </header>

      {error ? <p className="error card">{error}</p> : null}

      <section className="summary-grid">
        <article className="card highlight">
          <h2>Resumen del mes</h2>
          <p className="balance">{settlement.message}</p>
          <p className="muted">Total registrado: {formatCurrency(totalMonth)}</p>
        </article>

        <article className="card">
          <h3>Periodo</h3>
          <label>
            Mes
            <input
              type="month"
              value={monthFilter}
              onChange={(event) => setMonthFilter(event.target.value)}
            />
          </label>
          {syncing ? <p className="muted">Sincronizando...</p> : null}
        </article>
      </section>

      <ExpenseForm
        members={members}
        initialExpense={editingExpense}
        onSubmit={handleSaveExpense}
        onCancelEdit={() => setEditingExpense(null)}
      />

      <ExpenseList
        expenses={expenses}
        members={members}
        onEdit={(expense) => setEditingExpense(expense)}
        onDelete={handleDeleteExpense}
      />
    </main>
  );
}
