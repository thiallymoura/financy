import { useOutletContext } from 'react-router';

import { Avatar } from '@/components/ui/avatar';
import { Card } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import type { ReadySession } from '@/features/auth/session-store';
import { formatUserInitials } from '@/lib/format-user-initials';

import { ProfileForm } from './profile-form';

export default function ProfilePage() {
  const { profile, updatingProfile } =
    useOutletContext<Extract<ReadySession, { kind: 'authenticated' }>>();
  return (
    <Card className="mx-auto grid w-full max-w-md gap-8 p-6 sm:p-8">
      <h1 className="sr-only">Perfil</h1>
      <div className="grid min-w-0 justify-items-center gap-6 text-center">
        <Avatar size="large" initials={formatUserInitials(profile.fullName)} />
        <div className="w-full min-w-0">
          <p className="wrap-anywhere text-card-title font-bold">
            {profile.fullName}
          </p>
          <p className="mt-1 wrap-anywhere text-copy text-muted-foreground">
            {profile.email}
          </p>
        </div>
      </div>
      <Separator aria-hidden="true" />
      <ProfileForm
        key={profile.id}
        profile={profile}
        updatingProfile={updatingProfile}
      />
    </Card>
  );
}
