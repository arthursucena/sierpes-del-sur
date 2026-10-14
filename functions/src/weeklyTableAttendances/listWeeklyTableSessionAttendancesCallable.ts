import {onCall} from "firebase-functions/v2/https";
import {listWeeklyTableSessionAttendancesOperation} from "./listWeeklyTableSessionAttendancesOperation";
export * from "./listWeeklyTableSessionAttendancesOperation";

export const listWeeklyTableSessionAttendances = onCall(listWeeklyTableSessionAttendancesOperation);
