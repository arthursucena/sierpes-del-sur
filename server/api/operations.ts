import { createFileUpload, uploadMyAvatar, getMemberAvatar, attachLibraryPdf, cleanupExternalStorage } from '../storage/operations.js';
import type { CallableRequest } from '../../functions/src/transport/httpsError.js';
import { linkMemberAccountOperation } from '../../functions/src/auth/linkMemberAccountOperation.js';
import { campaignWorkspaceOperation } from '../../functions/src/campaigns/campaignOperation.js';
import { createLibraryBookOperation } from '../../functions/src/library/createLibraryBookOperation.js';
import { getDriveLibraryReaderOperation } from '../../functions/src/library/getDriveLibraryReaderOperation.js';
import { manageLibraryBooksOperation } from '../../functions/src/library/manageLibraryBooksOperation.js';
import { getMemberLegajoOperation } from '../../functions/src/memberLegajo/getMemberLegajoOperation.js';
import { getMyMemberLegajoOperation } from '../../functions/src/memberLegajo/getMyMemberLegajoOperation.js';
import { deleteMemberParticipationOperation } from '../../functions/src/memberParticipations/deleteMemberParticipationOperation.js';
import { getMemberParticipationOperation } from '../../functions/src/memberParticipations/getMemberParticipationOperation.js';
import { listEventParticipationsOperation } from '../../functions/src/memberParticipations/listEventParticipationsOperation.js';
import { recordMemberParticipationOperation } from '../../functions/src/memberParticipations/recordMemberParticipationOperation.js';
import { getMemberProfileOperation } from '../../functions/src/memberProfiles/getMemberProfileOperation.js';
import { getMyMemberProfileOperation } from '../../functions/src/memberProfiles/getMyMemberProfileOperation.js';
import { listMemberProfilesOperation } from '../../functions/src/memberProfiles/listMemberProfilesOperation.js';
import { updateMyMemberProfileOperation } from '../../functions/src/memberProfiles/updateMyMemberProfileOperation.js';
import { createMerchProductOperation } from '../../functions/src/merchandise/createMerchProductOperation.js';
import { listWeeklyTableSessionAttendancesOperation } from '../../functions/src/weeklyTableAttendances/listWeeklyTableSessionAttendancesOperation.js';
import { recordWeeklyTableAttendanceOperation } from '../../functions/src/weeklyTableAttendances/recordWeeklyTableAttendanceOperation.js';
import { removeWeeklyTableAttendanceOperation } from '../../functions/src/weeklyTableAttendances/removeWeeklyTableAttendanceOperation.js';
import { createWeeklyTableSessionOperation } from '../../functions/src/weeklyTableSessions/createWeeklyTableSessionOperation.js';
import { listWeeklyTableSessionsOperation } from '../../functions/src/weeklyTableSessions/listWeeklyTableSessionsOperation.js';
import { cancelTableReservationOperation } from '../../functions/src/weeklyTables/cancelTableReservationOperation.js';
import { confirmTableReservationOperation } from '../../functions/src/weeklyTables/confirmTableReservationOperation.js';
import { getMyTableReservationsOperation } from '../../functions/src/weeklyTables/getMyTableReservationsOperation.js';
import { requestTableReservationOperation } from '../../functions/src/weeklyTables/requestTableReservationOperation.js';
import { updateWeeklyTableOperation } from '../../functions/src/weeklyTables/updateWeeklyTableOperation.js';
import { waitlistTableReservationOperation } from '../../functions/src/weeklyTables/waitlistTableReservationOperation.js';
import type { AuthenticatedIdentity } from '../auth/requireAuth.js';

// The verified identity is the only source of authentication claims.
function adapt<T>(operation: (request: CallableRequest<T>) => Promise<unknown>) {
  return (data: unknown, identity: AuthenticatedIdentity) => operation({
    data: data as T,
    auth: { uid: identity.uid, token: {
      uid: identity.uid, sub: identity.uid, email: identity.email,
      email_verified: true,
    } },
  } as CallableRequest<T>);
}

export const operations = {
  createFileUpload, uploadMyAvatar, getMemberAvatar, attachLibraryPdf, cleanupExternalStorage,
  linkMemberAccount: adapt(linkMemberAccountOperation),
  campaignWorkspace: adapt(campaignWorkspaceOperation),
  createLibraryBook: adapt(createLibraryBookOperation),
  getDriveLibraryReader: adapt(getDriveLibraryReaderOperation),
  manageLibraryBooks: adapt(manageLibraryBooksOperation),
  getMemberLegajo: adapt(getMemberLegajoOperation),
  getMyMemberLegajo: adapt(getMyMemberLegajoOperation),
  deleteMemberParticipation: adapt(deleteMemberParticipationOperation),
  getMemberParticipation: adapt(getMemberParticipationOperation),
  listEventParticipations: adapt(listEventParticipationsOperation),
  recordMemberParticipation: adapt(recordMemberParticipationOperation),
  getMemberProfile: adapt(getMemberProfileOperation),
  getMyMemberProfile: adapt(getMyMemberProfileOperation),
  listMemberProfiles: adapt(listMemberProfilesOperation),
  updateMyMemberProfile: adapt(updateMyMemberProfileOperation),
  createMerchProduct: adapt(createMerchProductOperation),
  listWeeklyTableSessionAttendances: adapt(listWeeklyTableSessionAttendancesOperation),
  recordWeeklyTableAttendance: adapt(recordWeeklyTableAttendanceOperation),
  removeWeeklyTableAttendance: adapt(removeWeeklyTableAttendanceOperation),
  createWeeklyTableSession: adapt(createWeeklyTableSessionOperation),
  listWeeklyTableSessions: adapt(listWeeklyTableSessionsOperation),
  cancelTableReservation: adapt(cancelTableReservationOperation),
  confirmTableReservation: adapt(confirmTableReservationOperation),
  getMyTableReservations: adapt(getMyTableReservationsOperation),
  requestTableReservation: adapt(requestTableReservationOperation),
  updateWeeklyTable: adapt(updateWeeklyTableOperation),
  waitlistTableReservation: adapt(waitlistTableReservationOperation),
};
