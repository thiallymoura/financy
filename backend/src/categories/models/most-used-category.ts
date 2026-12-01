import { Field, Int, ObjectType } from '@nestjs/graphql';
import { TransactionCategory } from '../../transactions/models/transaction-category.js';

@ObjectType()
export class MostUsedCategory {
  @Field(() => TransactionCategory)
  category!: TransactionCategory;

  @Field(() => Int)
  transactionCount!: number;
}
