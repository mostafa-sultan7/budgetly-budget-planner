export type AllocationMode = 'fixed' | 'percent';

export interface Budget {
  id: string;
  name: string;
  /** 1–12 */
  month: number;
  year: number;
  /** Planned monthly income, minor units. */
  income: number;
  /** Monthly spending limit, minor units. */
  totalAmount: number;
  allocationMode: AllocationMode;
  createdAt: string;
}

export interface BudgetCategory {
  id: string;
  budgetId: string;
  categoryName: string;
  color: string;
  /** Planned (allocated) money, minor units. */
  allocatedAmount: number;
  /** Percent of the spending limit in basis points (1% = 100) when allocation mode is percent. */
  percentBp: number | null;
  /** Actual money spent, derived from recorded expenses. */
  spentAmount: number;
  sortOrder: number;
}

export interface Expense {
  id: string;
  budgetCategoryId: string;
  amount: number;
  note: string;
  date: string;
  createdAt: string;
}

export interface BudgetWithTotals extends Budget {
  allocated: number;
  spent: number;
  categoryCount: number;
}
