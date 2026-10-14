import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import '../../styles/auth-pages.css';

export function AuthPageLayout({ children }: { children: ReactNode }) {
  return (
    <main className="auth-page">
      <Link className="auth-brand" to="/">
        <img src="/images/sierpes-dragon-transparent.png" alt="" width="33" height="38" />
        <span>Sierpes del Sur</span>
      </Link>
      <section className="auth-card">{children}</section>
      <Link className="auth-back" to="/">
        ← Volver al club
      </Link>
    </main>
  );
}
