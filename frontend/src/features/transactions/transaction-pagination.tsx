import { ChevronLeft, ChevronRight } from 'lucide-react';

import { Button } from '@/components/ui/button';

import type { TransactionPage } from './transaction-operations';

export function TransactionPagination({
  result: { items, page, pageSize, totalCount, totalPages },
  onPage,
}: {
  result: TransactionPage;
  onPage: (page: number) => void;
}) {
  if (!items.length) return null;
  const start = (page - 1) * pageSize + 1;
  const firstPage = Math.max(1, Math.min(page - 1, totalPages - 2));
  const pages = Array.from(
    { length: Math.min(totalPages, 3) },
    (_, index) => firstPage + index,
  );
  return (
    <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-4 sm:px-6 sm:py-5">
      <p className="text-label text-muted-foreground" role="status">
        {start} a {start + items.length - 1} | {totalCount}{' '}
        {totalCount === 1 ? 'resultado' : 'resultados'}
      </p>
      <nav
        aria-label="Paginação de transações"
        className="flex flex-wrap gap-2"
      >
        <Button
          size="square"
          variant="icon"
          aria-label="Página anterior"
          tooltip="Página anterior"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          <ChevronLeft aria-hidden="true" />
        </Button>
        {pages.map((number) => (
          <Button
            key={number}
            size="square"
            variant={number === page ? 'primary' : 'secondary'}
            aria-current={number === page ? 'page' : undefined}
            aria-label={`Página ${number}`}
            onClick={() => onPage(number)}
          >
            {number}
          </Button>
        ))}
        <Button
          size="square"
          variant="icon"
          aria-label="Próxima página"
          tooltip="Próxima página"
          disabled={page >= totalPages}
          onClick={() => onPage(page + 1)}
        >
          <ChevronRight aria-hidden="true" />
        </Button>
      </nav>
    </footer>
  );
}
