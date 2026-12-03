import { Link, NavLink } from 'react-router';

import { FinancyBrand } from '@/components/shared/financy-brand';
import { Avatar } from '@/components/ui/avatar';
import { formatUserInitials } from '@/lib/format-user-initials';
import { cn } from '@/lib/utils';

const pages = [
  { to: '/', title: 'Dashboard' },
  { to: '/transacoes', title: 'Transações' },
  { to: '/categorias', title: 'Categorias' },
];

const focus =
  'rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

export function AuthenticatedHeader({ fullName }: { fullName: string }) {
  return (
    <header className="border-b border-border bg-card">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-12">
        <div className="grid grid-cols-[1fr_auto] items-center gap-x-2 gap-y-2 py-3 md:min-h-[68px] md:grid-cols-[1fr_auto_1fr] md:py-0">
          <Link
            to="/"
            aria-label="Financy, ir para o Dashboard"
            className={cn('col-start-1 row-start-1 justify-self-start', focus)}
          >
            <FinancyBrand compact />
          </Link>
          <nav
            aria-label="Navegação principal"
            className="col-span-2 col-start-1 row-start-2 flex flex-wrap justify-center gap-x-6 gap-y-1 md:col-span-1 md:col-start-2 md:row-start-1"
          >
            {pages.map(({ to, title }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  cn(
                    'inline-flex min-h-8 items-center text-label hover:text-primary hover:underline',
                    focus,
                    isActive
                      ? 'font-bold text-primary'
                      : 'text-muted-foreground',
                  )
                }
              >
                {title}
              </NavLink>
            ))}
          </nav>
          <NavLink
            to="/perfil"
            aria-label={'Perfil de ' + fullName}
            className={({ isActive }) =>
              cn(
                'col-start-2 row-start-1 inline-flex justify-self-end rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:col-start-3',
                isActive && 'ring-2 ring-ring ring-offset-2',
              )
            }
          >
            <Avatar initials={formatUserInitials(fullName)} />
          </NavLink>
        </div>
      </div>
    </header>
  );
}
