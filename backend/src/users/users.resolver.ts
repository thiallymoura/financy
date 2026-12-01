import { Inject, UseGuards } from '@nestjs/common';
import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { SessionGuard } from '../auth/guards/session.guard.js';
import { TrustedOriginGuard } from '../auth/guards/trusted-origin.guard.js';
import { UpdateProfileInput } from './inputs/update-profile.input.js';
import { UserProfile } from './models/user-profile.js';
import { UsersService } from './users.service.js';

@Resolver(() => UserProfile)
export class UsersResolver {
  constructor(@Inject(UsersService) private readonly users: UsersService) {}

  @Query(() => UserProfile)
  @UseGuards(SessionGuard)
  me(@CurrentUser() user: UserProfile): UserProfile {
    return user;
  }

  @Mutation(() => UserProfile)
  @UseGuards(TrustedOriginGuard, SessionGuard)
  updateProfile(
    @CurrentUser() user: UserProfile,
    @Args('input', { type: () => UpdateProfileInput })
    input: UpdateProfileInput,
  ): Promise<UserProfile> {
    return this.users.updateProfile(user.id, input);
  }
}
