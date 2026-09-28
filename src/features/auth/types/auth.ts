export type AppRole = 'member' | 'admin';

export interface AuthenticatedUser {
  uid: string;
  email: string;
  memberId?: string;
  role: AppRole;
}
