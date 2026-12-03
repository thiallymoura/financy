import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { CategoryIconTile } from '@/components/shared/category-icon';

import {
  CATEGORY_COLORS,
  CATEGORY_ICONS,
  categoryColorStyles,
  categoryIconComponents,
} from './category-catalog';

describe('catálogo visual', () => {
  it('preserva a ordem e a grafia das sete cores e dos dezesseis ícones do contrato', () => {
    expect(CATEGORY_COLORS).toEqual([
      'green',
      'blue',
      'purple',
      'pink',
      'red',
      'orange',
      'yellow',
    ]);
    expect(CATEGORY_ICONS).toEqual([
      'briefcase-business',
      'car-front',
      'heart-pulse',
      'piggy-bank',
      'shopping-cart',
      'ticket',
      'tool-case',
      'utensils',
      'paw-print',
      'house',
      'gift',
      'dumbbell',
      'book-open',
      'baggage-claim',
      'mailbox',
      'receipt-text',
    ]);
    expect(Object.keys(categoryColorStyles)).toEqual([...CATEGORY_COLORS]);
    expect(Object.keys(categoryIconComponents)).toEqual([...CATEGORY_ICONS]);
  });

  it.each(CATEGORY_ICONS)(
    'renderiza %s como ícone decorativo Lucide',
    (icon) => {
      const { container } = render(
        <CategoryIconTile icon={icon} color="blue" />,
      );
      expect(container.querySelector('[aria-hidden="true"] svg')).toHaveClass(
        'lucide-' + icon,
      );
    },
  );
});
