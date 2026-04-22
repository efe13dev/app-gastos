import { FormEvent, useEffect, useState } from "react";
import type { Expense, ExpenseSplitMode, HouseholdMember } from "../types";

type ExpenseFormValues = {
  amount: string;
  paidByUserId: string;
  isShared: boolean;
  date: string;
  note: string;
};

type ExpenseFormProps = {
  members: HouseholdMember[];
  initialExpense?: Expense | null;
  onSubmit: (values: {
    amount: number;
    paidByUserId: string;
    splitMode: ExpenseSplitMode;
    date: string;
    note: string;
  }) => Promise<void>;
  onCancelEdit: () => void;
};

const todayIso = (): string => new Date().toISOString().slice(0, 10);

export default function ExpenseForm({
  members,
  initialExpense,
  onSubmit,
  onCancelEdit
}: ExpenseFormProps) {
  const [values, setValues] = useState<ExpenseFormValues>({
    amount: "",
    paidByUserId: "",
    isShared: true,
    date: todayIso(),
    note: ""
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialExpense) {
      setValues({
        amount: initialExpense.amount.toString(),
        paidByUserId: initialExpense.paid_by_user_id,
        isShared: (initialExpense.split_mode ?? "shared_50") === "shared_50",
        date: initialExpense.date,
        note: initialExpense.note ?? ""
      });
      return;
    }

    setValues((previous) => ({
      ...previous,
      amount: "",
      paidByUserId: "",
      isShared: true,
      date: todayIso(),
      note: ""
    }));
  }, [initialExpense, members]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    const parsedAmount = Number(values.amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError("El importe debe ser mayor que 0.");
      return;
    }

    if (!values.paidByUserId) {
      setError("Selecciona quién pagó.");
      return;
    }

    if (values.note.trim() === "") {
      setError("La nota es obligatoria.");
      return;
    }

    setSaving(true);
    try {
      await onSubmit({
        amount: Math.round(parsedAmount * 100) / 100,
        paidByUserId: values.paidByUserId,
        splitMode: values.isShared ? "shared_50" : "for_other",
        date: values.date,
        note: values.note.trim()
      });

      if (!initialExpense) {
        setValues({
          amount: "",
          paidByUserId: "",
          isShared: true,
          date: todayIso(),
          note: ""
        });
      }
    } catch (submitError) {
      const message = submitError instanceof Error ? submitError.message : "Error guardando gasto";
      setError(message);
    } finally {
      setSaving(false);
    }
  };

  const isFormReady =
    Number(values.amount) > 0 &&
    values.paidByUserId.trim() !== "" &&
    values.date.trim() !== "" &&
    values.note.trim() !== "";

  return (
    <section className="card">
      <h3>{initialExpense ? "Editar gasto" : "Nuevo gasto"}</h3>
      <form className="stack" onSubmit={handleSubmit}>
        <div className="grid two">
          <label>
            Importe (€)
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={values.amount}
              onChange={(event) =>
                setValues((previous) => ({ ...previous, amount: event.target.value }))
              }
            />
          </label>

          <label>
            Pagado por
            <select
              required
              value={values.paidByUserId}
              onChange={(event) =>
                setValues((previous) => ({ ...previous, paidByUserId: event.target.value }))
              }
            >
              <option value="" disabled>
                Selecciona quién pagó
              </option>
              {members.map((member) => (
                <option key={member.user_id} value={member.user_id}>
                  {member.display_name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={values.isShared}
            onChange={(event) =>
              setValues((previous) => ({ ...previous, isShared: event.target.checked }))
            }
          />
          Gasto compartido (50/50)
        </label>

        {!values.isShared ? (
          <p className="muted">
            No compartido: quien lo paga queda debiendo ese importe a la otra persona.
          </p>
        ) : null}

        <label>
          Fecha
          <input
            type="date"
            required
            value={values.date}
            onChange={(event) =>
              setValues((previous) => ({ ...previous, date: event.target.value }))
            }
          />
        </label>

        <label>
          Nota
          <input
            required
            value={values.note}
            onChange={(event) =>
              setValues((previous) => ({ ...previous, note: event.target.value }))
            }
            placeholder="Compra semanal, limpieza, etc."
          />
        </label>

        {error ? <p className="error">{error}</p> : null}

        <div className="row">
          <button
            type="submit"
            disabled={saving || !isFormReady}
            className={isFormReady ? "submit-btn ready" : "submit-btn"}
          >
            {saving ? "Guardando..." : initialExpense ? "Actualizar" : "Agregar"}
          </button>
          {initialExpense ? (
            <button type="button" className="secondary" onClick={onCancelEdit}>
              Cancelar edición
            </button>
          ) : null}
        </div>
      </form>
    </section>
  );
}
