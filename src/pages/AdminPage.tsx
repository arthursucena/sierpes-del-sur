import { formatMemberDate } from '../features/members/presentation/legajoPresentation';
import { normalizeSearchText } from '../utils/searchText';
import { lazy, Suspense, useEffect, useState } from 'react';

import { AdminWorkspace, type AdminSection } from '../components/admin/AdminWorkspace';
import { useAccount } from '../features/auth/hooks/useAccount';
const CampaignWorkspace = lazy(() =>
  import('../features/campaigns/CampaignWorkspace').then((module) => ({
    default: module.CampaignWorkspace,
  })),
);
const EventAdminSection = lazy(() =>
  import('../features/events/components/EventAdminSection').then((module) => ({
    default: module.EventAdminSection,
  })),
);
const LibraryAdminPanel = lazy(() =>
  import('../features/library/components/LibraryAdminPanel').then((module) => ({
    default: module.LibraryAdminPanel,
  })),
);
const MerchProductAdminPanel = lazy(() =>
  import('../features/merchandise/components/MerchProductAdminPanel').then((module) => ({
    default: module.MerchProductAdminPanel,
  })),
);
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

  const [activeSection, setActiveSection] = useState<AdminSection>('socios');
  const [memberSearch, setMemberSearch] = useState('');
  const [memberStatus, setMemberStatus] = useState('all');
  const [visitedSections, setVisitedSections] = useState<ReadonlySet<AdminSection>>(
    () => new Set(['socios']),
  );
  function changeSection(section: AdminSection) {
    setActiveSection(section);
    setVisitedSections((current) => new Set([...current, section]));
  }
  const [showMemberForm, setShowMemberForm] = useState(false);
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

  const visibleMembers = members.filter(
    (member) =>
      (memberStatus === 'all' || member.status === memberStatus) &&
      normalizeSearchText(`${member.displayName} ${member.email}`).includes(
        normalizeSearchText(memberSearch),
      ),
  );

  return (
    <AdminWorkspace
      email={account?.email}
      activeSection={activeSection}
      onSectionChange={changeSection}
      metrics={{
        members: loading || error ? null : members.length,
        activeMembers:
          loading || error ? null : members.filter((member) => member.status === 'active').length,
        tables:
          weeklyTableAdmin.loading || weeklyTableAdmin.error
            ? null
            : weeklyTableAdmin.weeklyTables.length,
      }}
    >
      <Suspense fallback={<p role="status">Cargando herramientas...</p>}>
        <div className="admin-workspace-content">
          <div hidden={activeSection !== 'socios'} className="admin-workspace-section">
            <div className="admin-members-layout">
              <section
                id="new-member-form"
                aria-labelledby="new-member-heading"
                hidden={!showMemberForm}
              >
                <h2 id="new-member-heading">Nuevo socio</h2>
                <p>
                  Crear un legajo registra a la persona en Sierpes del Sur. No crea una cuenta de
                  acceso.
                </p>
                <MemberForm onCreated={refreshMembers} />
              </section>

              <section aria-labelledby="members-heading">
                <div className="admin-members-heading">
                  <h2 id="members-heading">Socios</h2>
                  <button
                    type="button"
                    className="admin-member-create-toggle"
                    aria-expanded={showMemberForm}
                    aria-controls="new-member-form"
                    onClick={() => setShowMemberForm((current) => !current)}
                  >
                    {showMemberForm ? 'Cerrar formulario' : '+ Nuevo socio'}
                  </button>
                </div>

                <div className="admin-member-filters">
                  <label>
                    Buscar socio
                    <input
                      type="search"
                      value={memberSearch}
                      onChange={(event) => setMemberSearch(event.target.value)}
                      placeholder="Nombre o correo"
                    />
                  </label>
                  <label>
                    Estado
                    <select
                      value={memberStatus}
                      onChange={(event) => setMemberStatus(event.target.value)}
                    >
                      <option value="all">Todos</option>
                      <option value="active">Activos</option>
                      <option value="inactive">Inactivos</option>
                    </select>
                  </label>
                </div>
                {!loading && !error && members.length > 0 && (
                  <p role="status">
                    {visibleMembers.length}{' '}
                    {visibleMembers.length === 1 ? 'socio encontrado' : 'socios encontrados'}
                  </p>
                )}
                {loading && <p>Cargando miembros...</p>}

                {!loading && error && <p className="form-error">{error}</p>}

                {!loading && !error && members.length === 0 && <p>No hay miembros registrados.</p>}

                {!loading && !error && members.length > 0 && visibleMembers.length === 0 && (
                  <p role="status">No encontramos socios con esos filtros.</p>
                )}
                {!loading && !error && visibleMembers.length > 0 && (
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
                      {visibleMembers.map((member) => (
                        <tr key={member.id}>
                          <td>{member.displayName}</td>
                          <td>{member.email}</td>
                          <td>{member.status === 'active' ? 'Activo' : 'Inactivo'}</td>
                          <td>{formatMemberDate(member.joinedAt, true)}</td>
                          <td>
                            <button type="button" onClick={() => setSelectedMemberId(member.id)}>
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

          {visitedSections.has('biblioteca') && (
            <div hidden={activeSection !== 'biblioteca'} className="admin-workspace-section">
              <LibraryAdminPanel />
            </div>
          )}

          {visitedSections.has('eventos') && (
            <div hidden={activeSection !== 'eventos'} className="admin-workspace-section">
              <EventAdminSection members={members} />
            </div>
          )}

          <div hidden={activeSection !== 'mesas'} className="admin-workspace-section admin-tables-workspace">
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

          {visitedSections.has('merch') && (
            <div hidden={activeSection !== 'merch'} className="admin-workspace-section">
              <MerchProductAdminPanel />
            </div>
          )}
        </div>
      </Suspense>
      {visitedSections.has('campanas') && (
        <section className="admin-workspace-section" hidden={activeSection !== 'campanas'}>
          <Suspense fallback={<p role="status">Cargando campañas...</p>}>
            <CampaignWorkspace embedded />
          </Suspense>
        </section>
      )}
    </AdminWorkspace>
  );
}
