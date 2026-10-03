export type AppRole = 'visitor' | 'member' | 'admin';

export interface AuthenticatedUser {
  uid: string;
  email: string;
  role: AppRole;
  memberId?: string;
}

export interface RegistrationInput {
  email: string;
  password: string;
}

export type AccountLinkStatus =
  | 'unverified-email'
  | 'no-member'
  | 'duplicate-member'
  | 'visitor-created'
  | 'ready'
  | 'linked';
