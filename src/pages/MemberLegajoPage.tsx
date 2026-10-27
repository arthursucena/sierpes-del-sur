import { MemberIdentityGate } from '../features/members/components/MemberIdentityGate';
import { useMyMemberLegajo } from '../features/members/hooks/useMyMemberLegajo';

import { MemberLegajoView } from '../features/members/components/MemberLegajoView';

export function MemberLegajoPage() {
  return (
    <MemberIdentityGate>{(memberId) => <LinkedMemberLegajo key={memberId} memberId={memberId} />}</MemberIdentityGate>
  );
}

function LinkedMemberLegajo({ memberId }: { memberId: string }) {
  const { legajo, loading, error } = useMyMemberLegajo(memberId);

  if (loading) {
    return <main className="member-access">Cargando legajo...</main>;
  }

  if (error || !legajo) {
    return (
      <main className="member-access">
        <p className="eyebrow">Mi espacio</p>
        <h1>Mi legajo</h1>

        <p className="form-error" role="alert">
          {error ?? 'No pudimos cargar tu legajo.'}
        </p>
      </main>
    );
  }

  return <MemberLegajoView legajo={legajo} />;
}
