import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { DASHBOARD_CLOCK } from './dashboard-period.js';
import { DashboardResolver } from './dashboard.resolver.js';
import { DashboardService } from './dashboard.service.js';

@Module({
  imports: [AuthModule, PrismaModule],
  providers: [
    DashboardResolver,
    DashboardService,
    { provide: DASHBOARD_CLOCK, useValue: () => new Date() },
  ],
})
export class DashboardModule {}
