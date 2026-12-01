import { Field, InputType, ID } from '@nestjs/graphql';
import { TransactionType } from '../../generated/prisma/enums.js';
import { TransactionPeriodInput } from './transaction-period.input.js';

@InputType()
export class TransactionFilterInput {
  @Field(() => String, { nullable: true })
  description?: string | null;

  @Field(() => TransactionType, { nullable: true })
  type?: TransactionType | null;

  @Field(() => ID, { nullable: true })
  categoryId?: string | null;

  @Field(() => TransactionPeriodInput, { nullable: true })
  period?: TransactionPeriodInput | null;
}
