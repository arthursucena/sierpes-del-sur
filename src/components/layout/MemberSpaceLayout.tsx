import { Outlet } from 'react-router-dom';
import { useAccount } from '../../features/auth/hooks/useAccount';
import { signOutCurrentUser } from '../../features/auth/services/authService';
import { MemberSpaceShell } from './MemberSpaceShell';

export function MemberSpaceLayout() {
  const { account } = useAccount();
  return (
    <MemberSpaceShell
      isAdmin={account?.role === 'admin'}
      onSignOut={() => void signOutCurrentUser()}
    >
      <Outlet />
    </MemberSpaceShell>
  );
}
