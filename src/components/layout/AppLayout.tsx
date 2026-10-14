import { lazy, Suspense } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../features/auth/hooks/useAuth';

const RadioConsole = lazy(() =>
  import('../../features/radio/components/RadioConsole').then((module) => ({
    default: module.RadioConsole,
  })),
);
const memberPaths = new Set(['/mi-perfil', '/mi-legajo', '/miembros', '/campanas', '/admin']);

/** The station remains mounted across both public and private route changes. */
export function AppLayout() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const isMemberSpace = memberPaths.has(pathname.replace(/\/+$/, ''));
  return (
    <>
      <Outlet />
      {user?.emailVerified && (
        <Suspense fallback={null}>
          <RadioConsole
            key={user.uid}
            memberKey={user.uid}
            showLauncher={isMemberSpace}
            compactLauncher={pathname.replace(/\/+$/, '') === '/admin'}
          />
        </Suspense>
      )}
    </>
  );
}
