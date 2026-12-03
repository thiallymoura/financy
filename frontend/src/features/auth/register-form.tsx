import { zodResolver } from '@hookform/resolvers/zod';
import { LockKeyhole, LogIn, Mail, UserRound } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router';

import { FeedbackState } from '@/components/shared/feedback-state';
import { Field } from '@/components/shared/field';
import { PasswordField } from '@/components/shared/password-field';
import { Button } from '@/components/ui/button';

import { AuthFooter, AuthLayout } from './auth-layout';
import { signUpSchema } from './auth-schemas';
import { useSession } from './session-context';
import { useAuthSubmit } from './use-auth-submit';

export function RegisterForm() {
  const navigate = useNavigate();
  const session = useSession();
  const form = useForm({
    resolver: zodResolver(signUpSchema),
    defaultValues: { fullName: '', email: '', password: '' },
  });
  const { errors, isSubmitting } = form.formState;
  const passwordError = errors.password?.message;
  const submit = useAuthSubmit(
    form,
    'signUp',
    ['fullName', 'email', 'password'],
    async (values) => {
      if (await session.signUp(values)) {
        void navigate('/', { replace: true, state: { accountCreated: true } });
      }
    },
  );

  return (
    <AuthLayout
      title="Criar conta"
      description="Comece a controlar suas finanças hoje mesmo"
    >
      <form
        noValidate
        onSubmit={submit}
        aria-busy={isSubmitting}
        className="grid gap-4"
      >
        {errors.root?.server?.message && (
          <FeedbackState state="error" message={errors.root.server.message} />
        )}
        <Field
          label="Nome completo"
          placeholder="Seu nome completo"
          autoComplete="name"
          icon={<UserRound />}
          error={errors.fullName?.message}
          {...form.register('fullName')}
        />
        <Field
          label="E-mail"
          type="email"
          placeholder="mail@exemplo.com"
          autoComplete="username"
          icon={<Mail />}
          error={errors.email?.message}
          {...form.register('email')}
        />
        <PasswordField
          label="Senha"
          placeholder="Digite sua senha"
          autoComplete="new-password"
          icon={<LockKeyhole />}
          help={
            passwordError
              ? undefined
              : 'A senha deve ter no mínimo 8 caracteres'
          }
          error={passwordError}
          {...form.register('password')}
        />
        <Button type="submit" loading={isSubmitting} className="mt-2 w-full">
          Cadastrar
        </Button>
        {isSubmitting && (
          <p role="status" className="sr-only">
            Enviando cadastro…
          </p>
        )}
      </form>
      <AuthFooter
        text="Já tem uma conta?"
        to="/"
        action="Fazer login"
        icon={<LogIn aria-hidden="true" />}
      />
    </AuthLayout>
  );
}
