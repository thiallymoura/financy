import { Field, Int, ObjectType } from '@nestjs/graphql';
import { MostUsedCategory } from './most-used-category.js';

@ObjectType()
export class CategoryStatistics {
  @Field(() => Int)
  totalCategories!: number;

  @Field(() => Int)
  totalTransactions!: number;

  @Field(() => MostUsedCategory, { nullable: true })
  mostUsedCategory!: MostUsedCategory | null;
}
