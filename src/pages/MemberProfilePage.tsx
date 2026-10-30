import { useState } from 'react';

import { MemberIdentityGate } from '../features/members/components/MemberIdentityGate';
import { MemberAvatarEditor } from '../features/members/components/MemberAvatarEditor';
import { MemberProfileEditor } from '../features/members/components/MemberProfileEditor';
import { useMyMemberLegajo } from '../features/members/hooks/useMyMemberLegajo';
import { MemberProfileView } from '../features/members/components/MemberProfileView';
import { useMyMemberProfile } from '../features/members/hooks/useMyMemberProfile';

export function MemberProfilePage() {
  return (
    <MemberIdentityGate>{(memberId) => <LinkedMemberProfile key={memberId} memberId={memberId} />}</MemberIdentityGate>
  );
}

function LinkedMemberProfile({ memberId }: { memberId: string }) {
  const [saved, setSaved] = useState<null | {
    memberId: string;
    profile: import('../features/members/services/memberProfileService').MemberSocialProfile;
  }>(null);

  const { memberProfile, loading: profileLoading, error: profileError } = useMyMemberProfile(memberId);

  const { legajo, loading: legajoLoading, error: legajoError } = useMyMemberLegajo(memberId);

  if (profileLoading) {
    return <main className="page-shell">Cargando tu espacio...</main>;
  }

  if (profileError || !memberProfile) {
    return (
      <main className="member-access">
        <p className="eyebrow">LA GUARIDA</p>
        <h1>Mi perfil</h1>
        <p className="form-error" role="alert">
          {profileError ?? 'No pudimos cargar tu espacio.'}
        </p>
        <p>Revisá la conexión o volvé a intentar más tarde.</p>
      </main>
    );
  }

  const profile =
    saved?.memberId === memberProfile.memberId ? saved.profile : memberProfile.profile;
  const socialName = profile.publicName || legajo?.displayName || 'S';

  return (
    <MemberProfileView
      legajo={legajo}
      legajoLoading={legajoLoading}
      legajoError={legajoError}
      profile={profile}
      avatar={
        <MemberAvatarEditor
          key={memberProfile.memberId}
          memberId={memberProfile.memberId}
          initial={socialName.trim().charAt(0).toUpperCase() || 'S'}
        />
      }
      editor={
        <MemberProfileEditor
          profile={profile}
          onSaved={(updated) => setSaved({ memberId: memberProfile.memberId, profile: updated })}
        />
      }
    />
  );
}
