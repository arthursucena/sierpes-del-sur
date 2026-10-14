import { AuthPageLayout } from '../components/layout/AuthPageLayout';
import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <AuthPageLayout>
      <h1>Página no encontrada</h1>
      <Link to="/">Volver al inicio</Link>
    </AuthPageLayout>
  );
}
