import type { DashboardData } from '@/features/dashboard/dashboard-operations';

export const emptyDashboard: DashboardData = {
  month: '2026-12',
  totalBalance: '0.00',
  monthlyIncome: '0.00',
  monthlyExpenses: '0.00',
  recentTransactions: [],
  monthlyCategorySummary: [],
};
