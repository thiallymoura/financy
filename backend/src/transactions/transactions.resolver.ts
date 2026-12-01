import { Inject, UseGuards } from '@nestjs/common';
import { Args, ID, Int, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { SessionGuard } from '../auth/guards/session.guard.js';
import { TrustedOriginGuard } from '../auth/guards/trusted-origin.guard.js';
import type { UserProfile } from '../users/models/user-profile.js';
import { CreateTransactionInput } from './inputs/create-transaction.input.js';
import { TransactionFilterInput } from './inputs/transaction-filter.input.js';
import { UpdateTransactionInput } from './inputs/update-transaction.input.js';
import { TransactionPage } from './models/transaction-page.js';
import './models/transaction-type.js';
import { Transaction } from './models/transaction.js';
import { TransactionsService } from './transactions.service.js';

@Resolver(() => Transaction)
export class TransactionsResolver {
  constructor(
    @Inject(TransactionsService) private readonly service: TransactionsService,
  ) {}

  @Query(() => TransactionPage)
  @UseGuards(SessionGuard)
  transactions(
    @CurrentUser() user: UserProfile,
    @Args('filter', { type: () => TransactionFilterInput, nullable: true })
    filter: TransactionFilterInput | null | undefined,
    @Args('page', { type: () => Int, defaultValue: 1 }) page: number,
    @Args('pageSize', { type: () => Int, defaultValue: 10 }) pageSize: number,
  ): Promise<TransactionPage> {
    return this.service.list(user.id, filter, page, pageSize);
  }

  @Mutation(() => Transaction)
  @UseGuards(TrustedOriginGuard, SessionGuard)
  createTransaction(
    @CurrentUser() user: UserProfile,
    @Args('input', { type: () => CreateTransactionInput })
    input: CreateTransactionInput,
  ): Promise<Transaction> {
    return this.service.create(user.id, input);
  }

  @Mutation(() => Transaction)
  @UseGuards(TrustedOriginGuard, SessionGuard)
  updateTransaction(
    @CurrentUser() user: UserProfile,
    @Args('id', { type: () => ID }) id: string,
    @Args('input', { type: () => UpdateTransactionInput })
    input: UpdateTransactionInput,
  ): Promise<Transaction> {
    return this.service.update(user.id, id, input);
  }

  @Mutation(() => Boolean)
  @UseGuards(TrustedOriginGuard, SessionGuard)
  deleteTransaction(
    @CurrentUser() user: UserProfile,
    @Args('id', { type: () => ID }) id: string,
  ): Promise<boolean> {
    return this.service.delete(user.id, id);
  }
}
