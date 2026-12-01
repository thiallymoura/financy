import { Inject, UseGuards } from '@nestjs/common';
import { Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { SessionGuard } from '../auth/guards/session.guard.js';
import type { UserProfile } from '../users/models/user-profile.js';
import { DashboardService } from './dashboard.service.js';
import { Dashboard } from './models/dashboard.js';

@Resolver(() => Dashboard)
export class DashboardResolver {
  constructor(
    @Inject(DashboardService) private readonly service: DashboardService,
  ) {}

  @Query(() => Dashboard)
  @UseGuards(SessionGuard)
  dashboard(@CurrentUser() user: UserProfile): Promise<Dashboard> {
    return this.service.get(user.id);
  }
}
