import { Field, ObjectType, ID, GraphQLISODateTime } from '@nestjs/graphql';
import { TransactionType } from '../../generated/prisma/enums.js';
import { TransactionCategory } from './transaction-category.js';
@ObjectType()
export class Transaction {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  description!: string;

  @Field(() => TransactionType)
  type!: TransactionType;

  @Field(() => String)
  date!: string;

  @Field(() => String)
  amount!: string;

  @Field(() => TransactionCategory)
  category!: TransactionCategory;

  @Field(() => GraphQLISODateTime)
  createdAt!: Date;

  @Field(() => GraphQLISODateTime)
  updatedAt!: Date;
}
