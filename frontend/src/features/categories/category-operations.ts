import { gql, type TypedDocumentNode } from '@apollo/client';

import type { DashboardCategory } from '@/features/dashboard/dashboard-operations';

export type CategoryOption = DashboardCategory & {
  description: string | null;
  transactionCount: number;
};
export type CategoryInput = Omit<DashboardCategory, 'id'> & {
  description: string | null;
};
export type CategoryStatistics = {
  totalCategories: number;
  totalTransactions: number;
  mostUsedCategory: {
    category: DashboardCategory;
    transactionCount: number;
  } | null;
};

const categoryFields = gql`
  fragment CategoryFields on Category {
    id
    title
    description
    icon
    color
    transactionCount
  }
`;

export const CATEGORIES: TypedDocumentNode<{ categories: CategoryOption[] }> =
  gql`
    query Categories {
      categories {
        ...CategoryFields
      }
    }
    ${categoryFields}
  `;

export const CATEGORY_STATISTICS: TypedDocumentNode<{
  categoryStatistics: CategoryStatistics;
}> = gql`
  query CategoryStatistics {
    categoryStatistics {
      totalCategories
      totalTransactions
      mostUsedCategory {
        category {
          id
          title
          icon
          color
        }
        transactionCount
      }
    }
  }
`;

export const CREATE_CATEGORY: TypedDocumentNode<
  { createCategory: CategoryOption },
  { input: CategoryInput }
> = gql`
  mutation CreateCategory($input: CreateCategoryInput!) {
    createCategory(input: $input) {
      ...CategoryFields
    }
  }
  ${categoryFields}
`;

export const UPDATE_CATEGORY: TypedDocumentNode<
  { updateCategory: CategoryOption },
  { id: string; input: Partial<CategoryInput> }
> = gql`
  mutation UpdateCategory($id: ID!, $input: UpdateCategoryInput!) {
    updateCategory(id: $id, input: $input) {
      ...CategoryFields
    }
  }
  ${categoryFields}
`;

export const DELETE_CATEGORY: TypedDocumentNode<
  { deleteCategory: boolean },
  { id: string }
> = gql`
  mutation DeleteCategory($id: ID!) {
    deleteCategory(id: $id)
  }
`;
