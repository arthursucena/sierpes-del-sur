import { useEffect, useState } from 'react';

import { useAccount } from '../features/auth/hooks/useAccount';
import { getMembers } from '../features/members/services/memberService';
import type { Member } from '../features/members/types/member';

export function AdminPage() {
  const { account } = useAccount();

  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadMembers() {
      try {
        setLoading(true);
        setError(null);

        const memberRecords = await getMembers();

        if (active) {
          setMembers(memberRecords);
        }
      } catch (loadError) {
        console.error('Error loading members:', loadError);

        if (active) {
          setError('No pudimos cargar los miembros.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadMembers();

    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="page-shell">
      <p className="eyebrow">Administración</p>
      <h1>Sierpes del Sur</h1>
      <p className="intro">Sesión administrativa activa para {account?.email}.</p>

      <section aria-labelledby="members-heading">
        <h2 id="members-heading">Miembros</h2>

        {loading && <p>Cargando miembros...</p>}

        {!loading && error && <p className="form-error">{error}</p>}

        {!loading && !error && members.length === 0 && <p>No hay miembros registrados.</p>}

        {!loading && !error && members.length > 0 && (
          <table>
            <thead>
              <tr>
                <th scope="col">Nombre</th>
                <th scope="col">Correo</th>
                <th scope="col">Estado</th>
                <th scope="col">Alta del legajo</th>
              </tr>
            </thead>
            <tbody>
              {members.map((member) => (
                <tr key={member.id}>
                  <td>{member.displayName}</td>
                  <td>{member.email}</td>
                  <td>{member.status === 'active' ? 'Activo' : 'Inactivo'}</td>
                  <td>{member.joinedAt}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}
