export type Profile = {
  id: string;
  display_name: string;
};

export type Household = {
  id: string;
  name: string;
  invite_code: string;
};

export type HouseholdMember = {
  user_id: string;
  display_name: string;
};

export type ExpenseSplitMode = "shared_50" | "for_other";

export type Expense = {
  id: string;
  household_id: string;
  paid_by_user_id: string;
  split_mode: ExpenseSplitMode;
  owed_by_user_id: string | null;
  amount: number;
  date: string;
  note: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
};

export type Settlement = {
  message: string;
  amount: number;
  debtor: string | null;
  creditor: string | null;
};
