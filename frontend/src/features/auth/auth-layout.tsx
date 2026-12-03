import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { FinancyBrand } from '@/components/shared/financy-brand';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';

export function AuthLayout({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto flex w-full max-w-[30rem] flex-col items-center gap-6 px-4 pt-8 pb-8 sm:gap-10 sm:pt-10 sm:pb-6">
      <div className="flex h-8 w-[134px] items-center justify-center">
        <FinancyBrand />
      </div>
      <Card className="w-full p-6 sm:p-8">
        <header className="mb-6 text-center sm:mb-8">
          <h1 className="text-card-title font-bold">{title}</h1>
          {description && (
            <p className="mt-1 text-copy text-muted-foreground">
              {description}
            </p>
          )}
        </header>
        {children}
      </Card>
    </main>
  );
}

export function AuthFooter({
  text,
  to,
  action,
  icon,
}: {
  text: string;
  to: '/' | '/criar-conta';
  action: string;
  icon: ReactNode;
}) {
  return (
    <div className="mt-6 grid gap-4">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-caption text-muted-foreground">
        <Separator aria-hidden="true" />
        <span>ou</span>
        <Separator aria-hidden="true" />
      </div>
      <p className="mt-2 text-center text-label text-muted-foreground">
        {text}
      </p>
      <Button asChild variant="secondary" className="w-full">
        <Link to={to}>
          {icon}
          {action}
        </Link>
      </Button>
    </div>
  );
}
