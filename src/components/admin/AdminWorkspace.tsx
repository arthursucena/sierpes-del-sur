import type { ReactNode } from 'react';
export type AdminSection = 'socios' | 'mesas' | 'biblioteca' | 'eventos' | 'merch' | 'campanas';
const sections: { id: AdminSection; label: string; description: string }[] = [
  { id: 'socios', label: 'Socios', description: 'Padrón y legajos' },
  { id: 'mesas', label: 'Mesas', description: 'Reservas y asistencias' },
  { id: 'biblioteca', label: 'Biblioteca', description: 'Catálogo del club' },
  { id: 'eventos', label: 'Eventos', description: 'Encuentros y jornadas' },
  { id: 'campanas', label: 'Campañas', description: 'Agenda y diario' },
  { id: 'merch', label: 'Tienda', description: 'Productos y pedidos' },
];
interface AdminWorkspaceProps {
  email?: string;
  activeSection: AdminSection;
  onSectionChange: (section: AdminSection) => void;
  metrics: { members: number | null; activeMembers: number | null; tables: number | null };
  children: ReactNode;
}
export function AdminWorkspace({
  email,
  activeSection,
  onSectionChange,
  metrics,
  children,
}: AdminWorkspaceProps) {
  return (
    <main className="page-shell admin-page">
      <header className="admin-workspace-header">
        <div>
          <p className="eyebrow">SIERPES DEL SUR / PANEL DE CONTROL</p>
          <h1>Administración</h1>
          <p className="intro">Gestioná el club desde un solo lugar.</p>
        </div>
        {email && <span className="admin-workspace-account">{email}</span>}
      </header>
      <dl className="admin-overview">
        <div>
          <dt>Socios registrados</dt>
          <dd>{metrics.members ?? '—'}</dd>
        </div>
        <div>
          <dt>Socios activos</dt>
          <dd>{metrics.activeMembers ?? '—'}</dd>
        </div>
        <div>
          <dt>Mesas registradas</dt>
          <dd>{metrics.tables ?? '—'}</dd>
        </div>
      </dl>
      <div className="admin-workspace-body">
        <nav className="admin-workspace-tabs" aria-label="Secciones administrativas">
          {sections.map(({ id, label, description }) => (
            <button
              key={id}
              type="button"
              className={activeSection === id ? 'is-active' : ''}
              aria-current={activeSection === id ? 'page' : undefined}
              onClick={() => onSectionChange(id)}
            >
              <strong>{label}</strong>
              <span>{description}</span>
            </button>
          ))}
        </nav>
        {children}
      </div>
    </main>
  );
}
