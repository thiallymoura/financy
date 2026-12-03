import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router';

import { RegisterRoute, RootRoute } from '@/features/auth/auth-routes';
import { SessionBoundary } from '@/features/auth/session-boundary';
import type { SessionClientFactory } from '@/features/auth/session-store';
import { AuthenticatedLayout } from '@/layouts/authenticated-layout';
import { NotFoundPage } from '@/pages/not-found-page';

const TransactionsPage = lazy(
  () => import('@/features/transactions/transactions-page'),
);
const CategoriesPage = lazy(
  () => import('@/features/categories/categories-page'),
);
const ProfilePage = lazy(() => import('@/features/profile/profile-page'));

const DesignSystemPage = import.meta.env.DEV
  ? lazy(() => import('@/pages/design-system-page'))
  : undefined;

const HealthPage = import.meta.env.DEV
  ? lazy(() =>
      import('@/pages/health-page').then(({ HealthPage }) => ({
        default: HealthPage,
      })),
    )
  : undefined;

export function App({
  sessionClientFactory,
}: {
  sessionClientFactory?: SessionClientFactory;
}) {
  return (
    <Routes>
      <Route element={<SessionBoundary clientFactory={sessionClientFactory} />}>
        <Route path="/criar-conta" element={<RegisterRoute />} />
        <Route element={<AuthenticatedLayout />}>
          <Route index element={<RootRoute />} />
          <Route
            path="/transacoes"
            element={
              <Suspense fallback={<p role="status">Carregando transações…</p>}>
                <TransactionsPage />
              </Suspense>
            }
          />
          <Route
            path="/categorias"
            element={
              <Suspense fallback={<p role="status">Carregando categorias…</p>}>
                <CategoriesPage />
              </Suspense>
            }
          />
          <Route
            path="/perfil"
            element={
              <Suspense fallback={<p role="status">Carregando perfil…</p>}>
                <ProfilePage />
              </Suspense>
            }
          />
        </Route>
      </Route>
      {HealthPage && (
        <Route
          path="/health"
          element={
            <Suspense fallback={<p role="status">Carregando diagnóstico…</p>}>
              <HealthPage />
            </Suspense>
          }
        />
      )}
      {DesignSystemPage && (
        <Route
          path="/design-system"
          element={
            <Suspense fallback={<p role="status">Carregando galeria…</p>}>
              <DesignSystemPage />
            </Suspense>
          }
        />
      )}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
