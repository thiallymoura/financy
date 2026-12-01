import { Field, InputType, ID } from '@nestjs/graphql';
import { TransactionType } from '../../generated/prisma/enums.js';

@InputType()
export class UpdateTransactionInput {
  @Field(() => String, { nullable: true })
  description?: string | null;

  @Field(() => TransactionType, { nullable: true })
  type?: TransactionType | null;

  @Field(() => String, { nullable: true })
  date?: string | null;

  @Field(() => String, { nullable: true })
  amount?: string | null;

  @Field(() => ID, { nullable: true })
  categoryId?: string | null;
}
