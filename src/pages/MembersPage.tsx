import { MemberIdentityGate } from '../features/members/components/MemberIdentityGate';
import { normalizeSearchText } from '../utils/searchText';
import { useState } from 'react';
import { useMemberDirectory } from '../features/members/hooks/useMemberDirectory';

export function MembersPage() {
  return (
    <MemberIdentityGate>
      {(memberId) => <LinkedMemberDirectory key={memberId} />}
    </MemberIdentityGate>
  );
}

function LinkedMemberDirectory() {
  const [search, setSearch] = useState('');
  const { members, loading, error } = useMemberDirectory();

  if (loading) {
    return <main className="page-shell members-directory">Cargando miembros...</main>;
  }

  const visible = members.filter((member) =>
    normalizeSearchText(
      `${member.publicName || member.displayName} ${(member.favoriteSystems ?? []).join(' ')}`,
    ).includes(normalizeSearchText(search)),
  );

  return (
    <main className="page-shell members-directory">
      <p className="eyebrow">Comunidad</p>
      <h1>Miembros</h1>

      <p className="intro">Conocé a quienes forman parte de Sierpes del Sur.</p>

      <label className="members-directory__search">
        Encontrá jugadores
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Nombre o sistema favorito"
        />
      </label>
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : members.length === 0 ? (
        <p>No hay miembros para mostrar.</p>
      ) : (
        <div className="members-directory__grid">
          {visible.map((member) => (
            <article key={member.memberId}>
              <h2>{member.publicName || member.displayName}</h2>

              {member.publicName && member.publicName !== member.displayName ? (
                <p>{member.displayName}</p>
              ) : null}

              {member.bio ? <p>{member.bio}</p> : null}

              {member.favoriteSystems && member.favoriteSystems.length > 0 ? (
                <p>Sistemas favoritos: {member.favoriteSystems.join(', ')}</p>
              ) : null}
            </article>
          ))}
        </div>
      )}
      {!loading && !error && members.length > 0 && visible.length === 0 && (
        <p>No encontramos socios con esa búsqueda.</p>
      )}
    </main>
  );
}
