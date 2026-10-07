import { useEffect, useState } from 'react';

import { useAccount } from '../features/auth/hooks/useAccount';
import { EventAdminSection } from '../features/events/components/EventAdminSection';
import { MemberForm } from '../features/members/components/MemberForm';
import { MemberLegajoPanel } from '../features/members/components/MemberLegajoPanel';
import { getMembers } from '../features/members/services/memberService';
import type { Member } from '../features/members/types/member';
import { WeeklyTableAdminSection } from '../features/weekly-tables/components/WeeklyTableAdminSection';
import { WeeklyTableAttendanceAdminSection } from '../features/weekly-tables/components/WeeklyTableAttendanceAdminSection';
import { TableReservationAdminSection } from '../features/weekly-tables/components/TableReservationAdminSection';
import { useWeeklyTableAdmin } from '../features/weekly-tables/hooks/useWeeklyTableAdmin';
import { useWeeklyTableAttendanceAdmin } from '../features/weekly-tables/hooks/useWeeklyTableAttendanceAdmin';

export function AdminPage() {
  const { account } = useAccount();
  const weeklyTableAdmin = useWeeklyTableAdmin();
  const weeklyTableAttendanceAdmin = useWeeklyTableAttendanceAdmin();

  const [members, setMembers] = useState<Member[]>([]);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadInitialMembers() {
      try {
        const memberRecords = await getMembers();

        if (active) {
          setMembers(memberRecords);
          setError(null);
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

    void loadInitialMembers();

    return () => {
      active = false;
    };
  }, []);

  async function refreshMembers() {
    try {
      const memberRecords = await getMembers();
      setMembers(memberRecords);
      setError(null);
    } catch (loadError) {
      console.error('Error refreshing members:', loadError);
      setError('El legajo fue creado, pero no pudimos actualizar el padrón.');
    }
  }

  return (
    <main className="page-shell admin-page">
      <p className="eyebrow">Administración</p>
      <h1>Sierpes del Sur</h1>
      <p className="intro">Sesión administrativa activa para {account?.email}.</p>

      <section aria-labelledby="new-member-heading">
        <h2 id="new-member-heading">Nuevo miembro</h2>
        <p>
          Crear un legajo registra a la persona en Sierpes del Sur. No crea una cuenta de acceso.
        </p>
        <MemberForm onCreated={refreshMembers} />
      </section>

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
                <th scope="col">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {members.map((member) => (
                <tr key={member.id}>
                  <td>{member.displayName}</td>
                  <td>{member.email}</td>
                  <td>{member.status === 'active' ? 'Activo' : 'Inactivo'}</td>
                  <td>{member.joinedAt}</td>
                  <td>
                    <button
                      type="button"
                      onClick={() => setSelectedMemberId(member.id)}
                    >
                      Ver legajo
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {selectedMemberId && (
        <MemberLegajoPanel
          memberId={selectedMemberId}
          onClose={() => setSelectedMemberId(null)}
        />
      )}

      <EventAdminSection members={members} />

      <WeeklyTableAdminSection admin={weeklyTableAdmin} />

      <WeeklyTableAttendanceAdminSection
        admin={weeklyTableAttendanceAdmin}
        members={members}
        weeklyTables={weeklyTableAdmin.weeklyTables}
      />


      <TableReservationAdminSection
        weeklyTables={weeklyTableAdmin.weeklyTables}
        adjustConfirmedCount={weeklyTableAdmin.adjustConfirmedCount}
      />
    </main>
  );
}
