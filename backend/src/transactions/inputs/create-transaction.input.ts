import { Field, InputType, ID } from '@nestjs/graphql';
import { TransactionType } from '../../generated/prisma/enums.js';

@InputType()
export class CreateTransactionInput {
  @Field(() => String)
  description!: string;

  @Field(() => TransactionType)
  type!: TransactionType;

  @Field(() => String)
  date!: string;

  @Field(() => String)
  amount!: string;

  @Field(() => ID)
  categoryId!: string;
}
