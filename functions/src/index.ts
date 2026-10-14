import {initializeApp} from "firebase-admin/app";
import {setGlobalOptions} from "firebase-functions";

initializeApp();

setGlobalOptions({
  maxInstances: 10,
  region: "southamerica-east1",
});

export {linkMemberAccount} from "./auth/linkMemberAccountCallable";

export {
  requestTableReservation,
} from "./weeklyTables/requestTableReservationCallable";

export {
  getMyTableReservations,
} from "./weeklyTables/getMyTableReservationsCallable";

export {
  confirmTableReservation,
} from "./weeklyTables/confirmTableReservationCallable";

export {
  waitlistTableReservation,
} from "./weeklyTables/waitlistTableReservationCallable";

export {
  cancelTableReservation,
} from "./weeklyTables/cancelTableReservationCallable";

export {updateWeeklyTable} from "./weeklyTables/updateWeeklyTableCallable";

export {
  createWeeklyTableSession,
} from "./weeklyTableSessions/createWeeklyTableSessionCallable";

export {
  listWeeklyTableSessions,
} from "./weeklyTableSessions/listWeeklyTableSessionsCallable";

export {
  recordWeeklyTableAttendance,
} from "./weeklyTableAttendances/recordWeeklyTableAttendanceCallable";

export {
  removeWeeklyTableAttendance,
} from "./weeklyTableAttendances/removeWeeklyTableAttendanceCallable";

export {
  listWeeklyTableSessionAttendances,
} from "./weeklyTableAttendances/listWeeklyTableSessionAttendancesCallable";

export {
  recordMemberParticipation,
} from "./memberParticipations/recordMemberParticipationCallable";

export {
  getMemberParticipation,
} from "./memberParticipations/getMemberParticipationCallable";

export {
  listEventParticipations,
} from "./memberParticipations/listEventParticipationsCallable";

export {
  deleteMemberParticipation,
} from "./memberParticipations/deleteMemberParticipationCallable";

export {
  getMemberLegajo,
} from "./memberLegajo/getMemberLegajoCallable";

export {
  getMyMemberLegajo,
} from "./memberLegajo/getMyMemberLegajoCallable";

export {
  getMyMemberProfile,
} from "./memberProfiles/getMyMemberProfileCallable";

export {
  getMemberProfile,
} from "./memberProfiles/getMemberProfileCallable";

export {
  listMemberProfiles,
} from "./memberProfiles/listMemberProfilesCallable";

export {
  updateMyMemberProfile,
} from "./memberProfiles/updateMyMemberProfileCallable";

export {uploadMyAvatar} from "./memberAvatars/uploadMyAvatarCallable";

export {getMemberAvatar} from "./memberAvatars/getMemberAvatarCallable";

export {createLibraryBook} from "./library/createLibraryBookCallable";

export {manageLibraryBooks} from "./library/manageLibraryBooksCallable";

export {attachLibraryPdf} from "./library/attachLibraryPdfCallable";

export {readLibraryPdf} from "./library/readLibraryPdfHttp";

export {createMerchProduct} from "./merchandise/createMerchProductCallable";

export {campaignWorkspace} from "./campaigns/campaignCallable";

export {getDriveLibraryReader} from "./library/getDriveLibraryReaderCallable";
