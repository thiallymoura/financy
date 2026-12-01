import { Field, Int, ObjectType } from '@nestjs/graphql';
import { TransactionCategory } from '../../transactions/models/transaction-category.js';

@ObjectType()
export class MonthlyCategoryVolume {
  @Field(() => TransactionCategory)
  category!: TransactionCategory;

  @Field(() => Int)
  transactionCount!: number;

  @Field(() => String)
  volume!: string;
}
