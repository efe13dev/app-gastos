import type { Expense, HouseholdMember } from "../types";

const escapeCsv = (value: string): string => `"${value.replace(/"/g, '""')}"`;

export const exportExpensesCsv = (
  expenses: Expense[],
  members: HouseholdMember[],
  fileName: string
): void => {
  const memberNameMap = new Map(members.map((m) => [m.user_id, m.display_name]));
  const headers = ["fecha", "pagado_por", "tipo", "debe", "importe", "nota"];

  const lines = expenses.map((expense) => {
    const payer = memberNameMap.get(expense.paid_by_user_id) ?? "Desconocido";
    const debtor = expense.owed_by_user_id
      ? memberNameMap.get(expense.owed_by_user_id) ?? "Desconocido"
      : "";
    const splitType = expense.split_mode === "for_other" ? "pago_para_otra_persona" : "compartido_50_50";

    return [
      escapeCsv(expense.date),
      escapeCsv(payer),
      escapeCsv(splitType),
      escapeCsv(debtor),
      escapeCsv(expense.amount.toFixed(2)),
      escapeCsv(expense.note ?? "")
    ].join(",");
  });

  const content = [headers.join(","), ...lines].join("\n");
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = fileName;
  link.click();

  URL.revokeObjectURL(url);
};
