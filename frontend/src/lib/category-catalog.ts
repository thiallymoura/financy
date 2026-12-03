import {
  BriefcaseBusiness,
  CarFront,
  HeartPulse,
  PiggyBank,
  ShoppingCart,
  Ticket,
  ToolCase,
  Utensils,
  PawPrint,
  House,
  Gift,
  Dumbbell,
  BookOpen,
  BaggageClaim,
  Mailbox,
  ReceiptText,
  type LucideIcon,
} from 'lucide-react';

export const CATEGORY_COLORS = [
  'green',
  'blue',
  'purple',
  'pink',
  'red',
  'orange',
  'yellow',
] as const;
export type CategoryColor = (typeof CATEGORY_COLORS)[number];

export const CATEGORY_ICONS = [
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
] as const;
export type CategoryIcon = (typeof CATEGORY_ICONS)[number];

export const categoryIconComponents = {
  'briefcase-business': BriefcaseBusiness,
  'car-front': CarFront,
  'heart-pulse': HeartPulse,
  'piggy-bank': PiggyBank,
  'shopping-cart': ShoppingCart,
  ticket: Ticket,
  'tool-case': ToolCase,
  utensils: Utensils,
  'paw-print': PawPrint,
  house: House,
  gift: Gift,
  dumbbell: Dumbbell,
  'book-open': BookOpen,
  'baggage-claim': BaggageClaim,
  mailbox: Mailbox,
  'receipt-text': ReceiptText,
} satisfies Record<CategoryIcon, LucideIcon>;

export const categoryColorStyles = {
  green: {
    tag: 'bg-category-green-light text-category-green-dark',
    icon: 'bg-category-green-light text-category-green-base',
    glyph: 'text-category-green-dark',
    swatch: 'bg-category-green-base',
  },
  blue: {
    tag: 'bg-category-blue-light text-category-blue-dark',
    icon: 'bg-category-blue-light text-category-blue-base',
    glyph: 'text-category-blue-dark',
    swatch: 'bg-category-blue-base',
  },
  purple: {
    tag: 'bg-category-purple-light text-category-purple-dark',
    icon: 'bg-category-purple-light text-category-purple-base',
    glyph: 'text-category-purple-dark',
    swatch: 'bg-category-purple-base',
  },
  pink: {
    tag: 'bg-category-pink-light text-category-pink-dark',
    icon: 'bg-category-pink-light text-category-pink-base',
    glyph: 'text-category-pink-dark',
    swatch: 'bg-category-pink-base',
  },
  red: {
    tag: 'bg-category-red-light text-category-red-dark',
    icon: 'bg-category-red-light text-category-red-base',
    glyph: 'text-category-red-dark',
    swatch: 'bg-category-red-base',
  },
  orange: {
    tag: 'bg-category-orange-light text-category-orange-dark',
    icon: 'bg-category-orange-light text-category-orange-base',
    glyph: 'text-category-orange-dark',
    swatch: 'bg-category-orange-base',
  },
  yellow: {
    tag: 'bg-category-yellow-light text-category-yellow-text',
    icon: 'bg-category-yellow-light text-category-yellow-base',
    glyph: 'text-category-yellow-text',
    swatch: 'bg-category-yellow-base',
  },
} satisfies Record<
  CategoryColor,
  { tag: string; icon: string; glyph: string; swatch: string }
>;
