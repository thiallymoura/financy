import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { TransactionsResolver } from './transactions.resolver.js';
import { TransactionsService } from './transactions.service.js';

@Module({
  imports: [AuthModule, PrismaModule],
  providers: [TransactionsResolver, TransactionsService],
})
export class TransactionsModule {}
