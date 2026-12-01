import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { CategoriesResolver } from './categories.resolver.js';
import { CategoriesService } from './categories.service.js';

@Module({
  imports: [AuthModule, PrismaModule],
  providers: [CategoriesResolver, CategoriesService],
})
export class CategoriesModule {}
