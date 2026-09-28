import { useAccount } from '../features/auth/hooks/useAccount';

export function AdminPage() {
  const { account } = useAccount();

  return (
    <main className="page-shell">
      <p className="eyebrow">Administración</p>
      <h1>Sierpes del Sur</h1>
      <p className="intro">Sesión administrativa activa para {account?.email}.</p>
    </main>
  );
}
