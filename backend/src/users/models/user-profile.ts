import { Field, ID, ObjectType } from '@nestjs/graphql';
import type { Prisma } from '../../generated/prisma/client.js';

export const userProfileSelect = {
  id: true,
  fullName: true,
  email: true,
} satisfies Prisma.UserSelect;

@ObjectType()
export class UserProfile {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  fullName!: string;

  @Field(() => String)
  email!: string;
}
