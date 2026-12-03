import { zodResolver } from '@hookform/resolvers/zod';
import { LogOut, Mail, User } from 'lucide-react';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';

import { FeedbackState } from '@/components/shared/feedback-state';
import { Field } from '@/components/shared/field';
import { Button } from '@/components/ui/button';
import { describeFormFailure } from '@/features/auth/auth-errors';
import type {
  UpdateProfileInput,
  UserProfile,
} from '@/features/auth/auth-operations';
import { fullNameSchema } from '@/features/auth/auth-schemas';
import { useSession } from '@/features/auth/session-context';

const profileSchema = z.object({ fullName: fullNameSchema });

export function ProfileForm({
  profile,
  updatingProfile,
}: {
  profile: UserProfile;
  updatingProfile: boolean;
}) {
  const session = useSession();
  const [saved, setSaved] = useState(false);
  const [failure, setFailure] = useState('');
  const {
    control,
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<UpdateProfileInput>({
    resolver: zodResolver(profileSchema),
    values: { fullName: profile.fullName },
    mode: 'onSubmit',
    reValidateMode: 'onChange',
  });
  const fullName = useWatch({
    control,
    name: 'fullName',
    defaultValue: profile.fullName,
  });
  const changed = fullName.trim() !== profile.fullName;

  async function save(input: UpdateProfileInput) {
    if (updatingProfile || input.fullName === profile.fullName) return;
    setFailure('');
    setSaved(false);
    try {
      const confirmed = await session.updateProfile(input);
      if (!confirmed) return;
      reset({ fullName: confirmed.fullName });
      setSaved(true);
    } catch (error) {
      const result = describeFormFailure(error, 'updateProfile');
      if (result.invalidInput && result.fields.includes('fullName')) {
        setError(
          'fullName',
          { message: 'Verifique o nome completo informado.' },
          { shouldFocus: true },
        );
      } else {
        setFailure(result.message);
      }
    }
  }

  return (
    <form
      noValidate
      className="grid min-w-0 gap-8"
      onSubmit={(event) => void handleSubmit(save)(event)}
    >
      <div className="grid min-w-0 gap-4" aria-busy={updatingProfile}>
        <Field
          label="Nome completo"
          autoComplete="name"
          readOnly={updatingProfile}
          error={errors.fullName?.message}
          icon={<User />}
          {...register('fullName', {
            onChange: () => {
              setSaved(false);
              setFailure('');
            },
          })}
        />
        <Field
          label="E-mail"
          readOnly
          value={profile.email}
          help="O e-mail não pode ser alterado"
          icon={<Mail />}
          className="bg-muted text-muted-foreground"
        />
      </div>
      <div className="grid gap-4">
        <p
          role="status"
          className={saved ? 'text-label text-positive' : 'sr-only'}
        >
          {saved ? 'Alterações salvas.' : ''}
        </p>
        {failure && <FeedbackState state="error" message={failure} />}
        <Button
          type="submit"
          loading={updatingProfile}
          disabled={!changed}
          className="w-full"
        >
          {updatingProfile ? 'Salvando…' : 'Salvar alterações'}
        </Button>
        <Button
          variant="secondary"
          className="w-full"
          onClick={() => void session.signOut()}
        >
          <LogOut aria-hidden="true" className="text-destructive" /> Sair da
          conta
        </Button>
      </div>
    </form>
  );
}
