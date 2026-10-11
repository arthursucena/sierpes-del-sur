import { MemberSpaceNavigation } from '../features/members/components/MemberSpaceNavigation';
import { useMemberDirectory } from '../features/members/hooks/useMemberDirectory';

export function MembersPage() {
  const { members, loading, error } = useMemberDirectory();

  if (loading) {
    return <main className="page-shell members-directory">Cargando miembros...</main>;
  }

  return (
    <main className="page-shell members-directory">
      <MemberSpaceNavigation />
      <p className="eyebrow">Comunidad</p>
      <h1>Miembros</h1>

      <p className="intro">
        Conocé a quienes forman parte de Sierpes del Sur.
      </p>

      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : members.length === 0 ? (
        <p>No hay miembros para mostrar.</p>
      ) : (
        <div>
          {members.map((member) => (
            <article key={member.memberId}>
              <h2>{member.publicName || member.displayName}</h2>

              {member.publicName && member.publicName !== member.displayName ? (
                <p>{member.displayName}</p>
              ) : null}

              {member.bio ? <p>{member.bio}</p> : null}

              {member.favoriteSystems && member.favoriteSystems.length > 0 ? (
                <p>
                  Sistemas favoritos: {member.favoriteSystems.join(', ')}
                </p>
              ) : null}
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
