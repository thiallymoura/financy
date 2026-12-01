import { Field, ObjectType } from '@nestjs/graphql';
import { Transaction } from '../../transactions/models/transaction.js';
import { MonthlyCategoryVolume } from './monthly-category-volume.js';

@ObjectType()
export class Dashboard {
  @Field(() => String)
  month!: string;

  @Field(() => String)
  totalBalance!: string;

  @Field(() => String)
  monthlyIncome!: string;

  @Field(() => String)
  monthlyExpenses!: string;

  @Field(() => [Transaction])
  recentTransactions!: Transaction[];

  @Field(() => [MonthlyCategoryVolume])
  monthlyCategorySummary!: MonthlyCategoryVolume[];
}
