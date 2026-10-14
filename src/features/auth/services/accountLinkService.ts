import { httpsCallable } from '../../../services/firebase/callable';

import { firebaseFunctions } from '../../../services/firebase/functions';
import type { AccountLinkStatus } from '../types/auth';

interface LinkMemberAccountResponse {
  status: 'linked' | 'visitor-created' | 'duplicate-member';
  memberId?: string;
}

const linkMemberAccountCallable = httpsCallable<void, LinkMemberAccountResponse>(
  firebaseFunctions,
  'linkMemberAccount',
);

export async function linkCurrentAccount(): Promise<AccountLinkStatus> {
  const result = await linkMemberAccountCallable();

  switch (result.data.status) {
    case 'linked':
      return 'linked';

    case 'visitor-created':
      return 'visitor-created';

    case 'duplicate-member':
      return 'duplicate-member';

    default:
      throw new Error('Unexpected account linking response');
  }
}
