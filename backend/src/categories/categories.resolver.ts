import { Inject, UseGuards } from '@nestjs/common';
import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { SessionGuard } from '../auth/guards/session.guard.js';
import { TrustedOriginGuard } from '../auth/guards/trusted-origin.guard.js';
import type { UserProfile } from '../users/models/user-profile.js';
import { CategoriesService } from './categories.service.js';
import { CreateCategoryInput } from './inputs/create-category.input.js';
import { UpdateCategoryInput } from './inputs/update-category.input.js';
import { CategoryStatistics } from './models/category-statistics.js';
import { Category } from './models/category.js';

@Resolver(() => Category)
export class CategoriesResolver {
  constructor(
    @Inject(CategoriesService) private readonly service: CategoriesService,
  ) {}

  @Query(() => [Category])
  @UseGuards(SessionGuard)
  categories(@CurrentUser() user: UserProfile): Promise<Category[]> {
    return this.service.list(user.id);
  }

  @Query(() => CategoryStatistics)
  @UseGuards(SessionGuard)
  categoryStatistics(
    @CurrentUser() user: UserProfile,
  ): Promise<CategoryStatistics> {
    return this.service.statistics(user.id);
  }

  @Mutation(() => Category)
  @UseGuards(TrustedOriginGuard, SessionGuard)
  createCategory(
    @CurrentUser() user: UserProfile,
    @Args('input', { type: () => CreateCategoryInput })
    input: CreateCategoryInput,
  ): Promise<Category> {
    return this.service.create(user.id, input);
  }

  @Mutation(() => Category)
  @UseGuards(TrustedOriginGuard, SessionGuard)
  updateCategory(
    @CurrentUser() user: UserProfile,
    @Args('id', { type: () => ID }) id: string,
    @Args('input', { type: () => UpdateCategoryInput })
    input: UpdateCategoryInput,
  ): Promise<Category> {
    return this.service.update(user.id, id, input);
  }

  @Mutation(() => Boolean)
  @UseGuards(TrustedOriginGuard, SessionGuard)
  deleteCategory(
    @CurrentUser() user: UserProfile,
    @Args('id', { type: () => ID }) id: string,
  ): Promise<boolean> {
    return this.service.delete(user.id, id);
  }
}
