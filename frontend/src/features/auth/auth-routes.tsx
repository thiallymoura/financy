import { lazy, Suspense, useEffect, useState } from 'react';
import {
  Navigate,
  useLocation,
  useNavigate,
  useOutletContext,
} from 'react-router';

import { FeedbackState } from '@/components/shared/feedback-state';

import { AuthLayout } from './auth-layout';
import type { ReadySession } from './session-store';

const LoginForm = lazy(() =>
  import('./login-form').then(({ LoginForm }) => ({ default: LoginForm })),
);
const RegisterForm = lazy(() =>
  import('./register-form').then(({ RegisterForm }) => ({
    default: RegisterForm,
  })),
);
const loadingForm = (
  <AuthLayout title="Carregando formulário">
    <FeedbackState state="loading" message="Aguarde um momento…" />
  </AuthLayout>
);

const DashboardPage = lazy(() => import('@/features/dashboard/dashboard-page'));

function LoginScreen({ notice }: { notice?: string }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [accountCreated] = useState(
    () => location.state?.accountCreated === true,
  );

  useEffect(() => {
    if (location.state?.accountCreated === true) {
      void navigate(location.pathname + location.search + location.hash, {
        replace: true,
        state: null,
      });
    }
  }, [location, navigate]);

  return (
    <Suspense fallback={loadingForm}>
      <LoginForm notice={notice} accountCreated={accountCreated} />
    </Suspense>
  );
}

export function RootRoute() {
  const state = useOutletContext<ReadySession>();
  if (state.kind === 'guest') return <LoginScreen notice={state.notice} />;

  return (
    <Suspense
      fallback={
        <FeedbackState state="loading" message="Carregando Dashboard…" />
      }
    >
      <DashboardPage fullName={state.profile.fullName} />
    </Suspense>
  );
}

export function RegisterRoute() {
  const state = useOutletContext<ReadySession>();
  return state.kind === 'guest' ? (
    <Suspense fallback={loadingForm}>
      <RegisterForm />
    </Suspense>
  ) : (
    <Navigate to="/" replace />
  );
}
