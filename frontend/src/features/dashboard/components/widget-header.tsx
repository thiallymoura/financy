import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router';

export function WidgetHeader({
  title,
  action,
  to,
  detail,
}: {
  title: string;
  action: string;
  to: '/transacoes' | '/categorias';
  detail?: string;
}) {
  return (
    <div className="border-b border-border px-4 py-4 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-caption tracking-wide text-muted-foreground uppercase">
          {title}
        </h2>
        <Link
          to={to}
          className="inline-flex min-h-6 items-center gap-1 rounded-sm text-label font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {action}
          <ChevronRight aria-hidden="true" className="size-4" />
        </Link>
      </div>
      {detail && (
        <p className="mt-1 text-caption text-muted-foreground">{detail}</p>
      )}
    </div>
  );
}
