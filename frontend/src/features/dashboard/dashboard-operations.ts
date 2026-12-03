import { gql, type TypedDocumentNode } from '@apollo/client';

export type DashboardCategory = {
  id: string;
  title: string;
  icon: string;
  color: string;
};
export type RecentTransaction = {
  id: string;
  description: string;
  type: 'INCOME' | 'EXPENSE';
  date: string;
  amount: string;
  category: DashboardCategory;
};
export type MonthlyCategory = {
  category: DashboardCategory;
  transactionCount: number;
  volume: string;
};
export type DashboardData = {
  month: string;
  totalBalance: string;
  monthlyIncome: string;
  monthlyExpenses: string;
  recentTransactions: RecentTransaction[];
  monthlyCategorySummary: MonthlyCategory[];
};

export const DASHBOARD: TypedDocumentNode<{ dashboard: DashboardData }> = gql`
  query Dashboard {
    dashboard {
      month
      totalBalance
      monthlyIncome
      monthlyExpenses
      recentTransactions {
        id
        description
        type
        date
        amount
        category {
          ...DashboardCategoryFields
        }
      }
      monthlyCategorySummary {
        category {
          ...DashboardCategoryFields
        }
        transactionCount
        volume
      }
    }
  }

  fragment DashboardCategoryFields on TransactionCategory {
    id
    title
    icon
    color
  }
`;
