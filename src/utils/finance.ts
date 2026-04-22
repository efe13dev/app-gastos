import type { Expense, HouseholdMember, Settlement } from "../types";

const round2 = (value: number): number => Math.round(value * 100) / 100;

export const calculateSettlement = (
  expenses: Expense[],
  members: HouseholdMember[]
): Settlement => {
  if (members.length < 2) {
    return {
      message: "Invita a la otra persona para calcular quién debe a quién.",
      amount: 0,
      debtor: null,
      creditor: null
    };
  }

  const netByUser = new Map<string, number>();
  for (const member of members) {
    netByUser.set(member.user_id, 0);
  }

  for (const expense of expenses) {
    if (expense.split_mode === "for_other") {
      const debtorId = expense.owed_by_user_id;
      if (!debtorId || debtorId === expense.paid_by_user_id) {
        continue;
      }

      netByUser.set(
        expense.paid_by_user_id,
        (netByUser.get(expense.paid_by_user_id) ?? 0) + expense.amount
      );
      netByUser.set(debtorId, (netByUser.get(debtorId) ?? 0) - expense.amount);
      continue;
    }

    const half = expense.amount / 2;
    netByUser.set(
      expense.paid_by_user_id,
      (netByUser.get(expense.paid_by_user_id) ?? 0) + half
    );

    const otherMember = members.find((member) => member.user_id !== expense.paid_by_user_id);
    if (otherMember) {
      netByUser.set(otherMember.user_id, (netByUser.get(otherMember.user_id) ?? 0) - half);
    }
  }

  const [first, second] = members;
  const firstNet = round2(netByUser.get(first.user_id) ?? 0);

  if (Math.abs(firstNet) < 0.01) {
    return {
      message: "Cuentas saldadas. Nadie debe nada ahora mismo.",
      amount: 0,
      debtor: null,
      creditor: null
    };
  }

  if (firstNet > 0) {
    return {
      message: `${second.display_name} debe ${firstNet.toFixed(2)} € a ${first.display_name}`,
      amount: firstNet,
      debtor: second.display_name,
      creditor: first.display_name
    };
  }

  const value = Math.abs(firstNet);
  return {
    message: `${first.display_name} debe ${value.toFixed(2)} € a ${second.display_name}`,
    amount: value,
    debtor: first.display_name,
    creditor: second.display_name
  };
};

export const formatCurrency = (value: number): string =>
  `${value.toFixed(2)} €`;
