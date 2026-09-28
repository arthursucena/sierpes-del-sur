export type AppRole = 'member' | 'admin';

export interface AuthenticatedUser {
  uid: string;
  email: string;
  memberId?: string;
  role: AppRole;
}

export interface RegistrationInput {
  email: string;
  password: string;
}

export type AccountLinkStatus =
  'unverified-email' | 'no-member' | 'duplicate-member' | 'ready' | 'linked';
