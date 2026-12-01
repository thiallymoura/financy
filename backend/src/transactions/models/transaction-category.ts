import { Field, ObjectType, ID } from '@nestjs/graphql';

@ObjectType()
export class TransactionCategory {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  title!: string;

  @Field(() => String)
  icon!: string;

  @Field(() => String)
  color!: string;
}
