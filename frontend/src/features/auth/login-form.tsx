import { zodResolver } from '@hookform/resolvers/zod';
import { LockKeyhole, Mail, UserPlus } from 'lucide-react';
import { Controller, useForm } from 'react-hook-form';

import { FeedbackState } from '@/components/shared/feedback-state';
import { Field } from '@/components/shared/field';
import { PasswordField } from '@/components/shared/password-field';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';

import { AuthFooter, AuthLayout } from './auth-layout';
import { signInSchema } from './auth-schemas';
import { useSession } from './session-context';
import { useAuthSubmit } from './use-auth-submit';

export function LoginForm({
  notice,
  accountCreated,
}: {
  notice?: string;
  accountCreated: boolean;
}) {
  const session = useSession();
  const form = useForm({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '', rememberMe: false },
  });
  const { errors, isSubmitting } = form.formState;
  const submit = useAuthSubmit(
    form,
    'signIn',
    ['email', 'password', 'rememberMe'],
    session.signIn,
  );
  const failure = errors.root?.server?.message ?? notice;

  return (
    <AuthLayout
      title="Fazer login"
      description="Entre na sua conta para continuar"
    >
      <form
        noValidate
        onSubmit={submit}
        aria-busy={isSubmitting}
        className="grid gap-4"
      >
        {accountCreated && (
          <p role="status" className="text-label text-positive">
            Conta criada. Faça login para continuar.
          </p>
        )}
        {failure && <FeedbackState state="error" message={failure} />}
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
          autoComplete="current-password"
          icon={<LockKeyhole />}
          error={errors.password?.message}
          {...form.register('password')}
        />
        <div className="grid gap-2">
          <div className="flex items-center gap-2">
            <Controller
              name="rememberMe"
              control={form.control}
              render={({ field }) => (
                <Checkbox
                  id="remember-me"
                  name={field.name}
                  ref={field.ref}
                  checked={field.value}
                  onBlur={field.onBlur}
                  onCheckedChange={(checked) =>
                    field.onChange(checked === true)
                  }
                  aria-invalid={errors.rememberMe ? true : undefined}
                  aria-describedby={
                    errors.rememberMe ? 'remember-me-error' : undefined
                  }
                />
              )}
            />
            <Label htmlFor="remember-me" data-choice className="text-caption">
              Lembrar-me
            </Label>
          </div>
          {errors.rememberMe && (
            <p id="remember-me-error" className="text-caption text-destructive">
              {errors.rememberMe.message}
            </p>
          )}
        </div>
        <Button type="submit" loading={isSubmitting} className="w-full">
          Entrar
        </Button>
        {isSubmitting && (
          <p role="status" className="sr-only">
            Enviando login…
          </p>
        )}
      </form>
      <AuthFooter
        text="Ainda não tem uma conta?"
        to="/criar-conta"
        action="Criar conta"
        icon={<UserPlus aria-hidden="true" />}
      />
    </AuthLayout>
  );
}
