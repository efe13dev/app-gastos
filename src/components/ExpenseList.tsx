import type { Expense, HouseholdMember } from "../types";
import { formatCurrency } from "../utils/finance";

type ExpenseListProps = {
  expenses: Expense[];
  members: HouseholdMember[];
  onEdit: (expense: Expense) => void;
  onDelete: (expenseId: string) => Promise<void>;
};

export default function ExpenseList({
  expenses,
  members,
  onEdit,
  onDelete
}: ExpenseListProps) {
  const memberNameMap = new Map(members.map((member) => [member.user_id, member.display_name]));

  const getExpenseSplitMessage = (expense: Expense): string => {
    const payerName = memberNameMap.get(expense.paid_by_user_id);
    if (!payerName) {
      return "-";
    }

    if (expense.split_mode === "for_other") {
      const debtorName = expense.owed_by_user_id
        ? memberNameMap.get(expense.owed_by_user_id)
        : null;

      if (!debtorName) {
        return "Pago directo (sin deudor definido)";
      }

      return `${debtorName} debe ${formatCurrency(expense.amount)} a ${payerName}`;
    }

    const otherMember = members.find((member) => member.user_id !== expense.paid_by_user_id);

    if (!otherMember) {
      return "-";
    }

    const half = expense.amount / 2;
    return `${otherMember.display_name} debe ${formatCurrency(half)} a ${payerName}`;
  };

  if (expenses.length === 0) {
    return (
      <section className="card">
        <h3>Historial</h3>
        <p className="muted">No hay gastos en este periodo.</p>
      </section>
    );
  }

  return (
    <section className="card">
      <h3>Historial</h3>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Pagó</th>
              <th>Tipo</th>
              <th>Importe</th>
              <th>Impacto</th>
              <th>Nota</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {expenses.map((expense) => (
              <tr key={expense.id}>
                <td data-label="Fecha">{expense.date}</td>
                <td data-label="Pagó">{memberNameMap.get(expense.paid_by_user_id) ?? "Desconocido"}</td>
                <td data-label="Tipo">
                  {expense.split_mode === "for_other" ? "Pago para otra persona" : "Compartido 50/50"}
                </td>
                <td data-label="Importe">{formatCurrency(expense.amount)}</td>
                <td data-label="Impacto">{getExpenseSplitMessage(expense)}</td>
                <td data-label="Nota">{expense.note ?? "-"}</td>
                <td className="actions-cell" data-label="Acciones">
                  <button className="link" onClick={() => onEdit(expense)}>
                    Editar
                  </button>
                  <button className="link danger" onClick={() => onDelete(expense.id)}>
                    Borrar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
