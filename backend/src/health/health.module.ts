import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { HealthResolver } from './health.resolver.js';
import { HealthService } from './health.service.js';

@Module({
  imports: [PrismaModule],
  providers: [HealthResolver, HealthService],
})
export class HealthModule {}
