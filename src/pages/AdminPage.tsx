import { useEffect, useState } from 'react';

import { useAccount } from '../features/auth/hooks/useAccount';
import { EventAdminSection } from '../features/events/components/EventAdminSection';
import { LibraryAdminPanel } from '../features/library/components/LibraryAdminPanel';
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

  const [activeSection, setActiveSection] = useState<
    'socios' | 'mesas' | 'biblioteca' | 'eventos' | 'merch'
  >('socios');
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
      <header className="admin-workspace-header">
        <div>
          <p className="eyebrow">SIERPES DEL SUR / PANEL DE CONTROL</p>
          <h1>Administración</h1>
          <p className="intro">Gestioná el club desde un solo lugar.</p>
        </div>
        <span className="admin-workspace-account">{account?.email}</span>
      </header>

      <nav className="admin-workspace-tabs" aria-label="Secciones administrativas">
        {([
          ['socios', 'Socios'],
          ['mesas', 'Mesas'],
          ['biblioteca', 'Biblioteca'],
          ['eventos', 'Eventos'],
          ['merch', 'Merch'],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={activeSection === id ? 'is-active' : ''}
            aria-current={activeSection === id ? 'page' : undefined}
            onClick={() => setActiveSection(id)}
          >
            {label}
          </button>
        ))}
      </nav>

      <div className="admin-workspace-content">
      <div hidden={activeSection !== 'socios'} className="admin-workspace-section">
      <div className="admin-members-layout">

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

      </div>
      {selectedMemberId && (
        <MemberLegajoPanel
          memberId={selectedMemberId}
          onClose={() => setSelectedMemberId(null)}
        />
      )}

      </div>

      {activeSection === 'biblioteca' && (
        <div className="admin-workspace-section">
          <LibraryAdminPanel />
        </div>
      )}

      {activeSection === 'eventos' && (
        <div className="admin-workspace-section">
          <EventAdminSection members={members} />
        </div>
      )}

      <div hidden={activeSection !== 'mesas'} className="admin-workspace-section">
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
      </div>

      {activeSection === 'merch' && (
        <section className="admin-workspace-section admin-workspace-placeholder">
          <h2>Merchandising</h2>
          <p>La administración del catálogo de productos estará disponible próximamente.</p>
        </section>
      )}
      </div>
    </main>
  );
}
