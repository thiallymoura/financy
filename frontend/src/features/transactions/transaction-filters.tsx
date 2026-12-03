import { Search } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';

import { Field } from '@/components/shared/field';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { CategoryOption } from '@/features/categories/category-operations';
import { formatReferenceMonth } from '@/lib/format-finance';

import type { TransactionType } from './transaction-operations';
import { shiftMonth } from './transaction-schemas';

export type Filters = {
  description: string;
  type: TransactionType | '';
  categoryId: string;
  month: string;
};

const all = 'all';
const other = 'other';
const months = Array.from({ length: 12 }, (_, index) =>
  new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' }).format(
    Date.UTC(2000, index, 1),
  ),
);

export function TransactionFilters({
  filters,
  search,
  currentMonth,
  categories,
  categoriesLoading,
  categoriesFailed,
  onCategoriesRetry,
  onSearch,
  onFilters,
  onClear,
}: {
  filters: Filters;
  search: string;
  currentMonth: string;
  categories?: CategoryOption[];
  categoriesLoading: boolean;
  categoriesFailed: boolean;
  onCategoriesRetry: () => void;
  onSearch: (search: string) => void;
  onFilters: (filters: Partial<Filters>) => void;
  onClear: () => void;
}) {
  const [choosingMonth, setChoosingMonth] = useState(false);
  const [monthError, setMonthError] = useState('');
  const periodTrigger = useRef<HTMLButtonElement>(null);
  const yearInput = useRef<HTMLInputElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const recentMonths = Array.from({ length: 12 }, (_, index) =>
    shiftMonth(currentMonth, -index),
  );
  const extraMonth =
    filters.month && !recentMonths.includes(filters.month)
      ? [filters.month]
      : [];

  function closeMonth() {
    setChoosingMonth(false);
    setMonthError('');
    periodTrigger.current?.focus();
  }

  function applyMonth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const year = String(data.get('year')).trim();
    if (!/^\d{1,4}$/.test(year) || Number(year) === 0) {
      setMonthError('Informe um ano de 1 a 9999.');
      yearInput.current?.focus();
      return;
    }
    onFilters({
      month: year.padStart(4, '0') + '-' + String(data.get('month')),
    });
    closeMonth();
  }

  return (
    <Card className="relative grid min-w-0 grid-cols-1 gap-4 p-4 sm:p-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field
          label="Buscar"
          ref={searchInput}
          type="search"
          icon={<Search />}
          placeholder="Buscar por descrição"
          value={search}
          onChange={(event) => onSearch(event.target.value)}
        />
        <div className="grid gap-2">
          <Label htmlFor="filter-type">Tipo</Label>
          <Select
            value={filters.type || all}
            onValueChange={(type) =>
              onFilters({ type: type === all ? '' : (type as TransactionType) })
            }
          >
            <SelectTrigger id="filter-type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={all}>Todos</SelectItem>
              <SelectItem value="INCOME">Entrada</SelectItem>
              <SelectItem value="EXPENSE">Saída</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="grid min-w-0 gap-2">
          <Label htmlFor="filter-category">Categoria</Label>
          <Select
            value={filters.categoryId || all}
            onValueChange={(categoryId) =>
              onFilters({ categoryId: categoryId === all ? '' : categoryId })
            }
            disabled={
              categoriesLoading || categoriesFailed || !categories?.length
            }
          >
            <SelectTrigger id="filter-category">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={all}>Todas</SelectItem>
              {categories?.map(({ id, title }) => (
                <SelectItem key={id} value={id}>
                  {title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid min-w-0 gap-2">
          <Label htmlFor="filter-period">Período</Label>
          <Select
            value={filters.month || all}
            onValueChange={(month) => {
              if (month === other) {
                setChoosingMonth(true);
                requestAnimationFrame(() => yearInput.current?.focus());
              } else {
                onFilters({ month: month === all ? '' : month });
                setChoosingMonth(false);
              }
            }}
          >
            <SelectTrigger
              ref={periodTrigger}
              id="filter-period"
              className="capitalize"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={all}>Todo o histórico</SelectItem>
              {[...recentMonths, ...extraMonth].map((month) => (
                <SelectItem className="capitalize" key={month} value={month}>
                  {formatReferenceMonth(month).replace(' de ', ' / ')}
                </SelectItem>
              ))}
              <SelectItem value={other}>Escolher outro mês</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      {choosingMonth && (
        <form
          onSubmit={applyMonth}
          onKeyDown={(event) => {
            if (event.key === 'Escape') closeMonth();
          }}
        >
          <fieldset className="grid items-end gap-3 rounded-control border border-border p-3 sm:grid-cols-[1fr_1fr_auto_auto]">
            <legend className="px-1 text-label font-medium">Outro mês</legend>
            <div className="grid gap-2">
              <Label htmlFor="period-month">Mês</Label>
              <select
                id="period-month"
                name="month"
                defaultValue={(filters.month || currentMonth).slice(5)}
                className="min-h-control rounded-control border border-input bg-card px-3 capitalize focus-visible:outline-2 focus-visible:outline-ring"
              >
                {months.map((name, index) => (
                  <option key={name} value={String(index + 1).padStart(2, '0')}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
            <Field
              label="Ano"
              name="year"
              inputMode="numeric"
              defaultValue={(filters.month || currentMonth).slice(0, 4)}
              ref={yearInput}
              error={monthError}
            />
            <Button variant="secondary" size="small" onClick={closeMonth}>
              Cancelar
            </Button>
            <Button size="small" type="submit">
              Aplicar período
            </Button>
          </fieldset>
        </form>
      )}
      {categoriesFailed && (
        <div className="flex flex-wrap items-center gap-2">
          <p role="alert" className="text-caption text-destructive">
            Não foi possível carregar as categorias do filtro.
          </p>
          <Button size="small" variant="secondary" onClick={onCategoriesRetry}>
            Recarregar categorias
          </Button>
        </div>
      )}
      {(search ||
        filters.description ||
        filters.type ||
        filters.categoryId ||
        filters.month) && (
        <Button
          className="justify-self-start lg:absolute lg:right-6 lg:-bottom-7 lg:min-h-6 lg:border-0 lg:bg-transparent lg:px-1 lg:text-primary"
          size="small"
          variant="secondary"
          onClick={() => {
            setChoosingMonth(false);
            onClear();
            searchInput.current?.focus();
          }}
        >
          Limpar filtros
        </Button>
      )}
    </Card>
  );
}
