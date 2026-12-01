import { Field, ObjectType, Int } from '@nestjs/graphql';
import { Transaction } from './transaction.js';
@ObjectType()
export class TransactionPage {
  @Field(() => [Transaction])
  items!: Transaction[];

  @Field(() => Int)
  page!: number;

  @Field(() => Int)
  pageSize!: number;

  @Field(() => Int)
  totalCount!: number;

  @Field(() => Int)
  totalPages!: number;
}
