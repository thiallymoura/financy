import { Field, InputType } from '@nestjs/graphql';

@InputType()
export class TransactionPeriodInput {
  @Field(() => String)
  startDate!: string;

  @Field(() => String)
  endDate!: string;
}
