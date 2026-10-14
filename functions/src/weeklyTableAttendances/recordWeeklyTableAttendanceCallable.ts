import {onCall} from "firebase-functions/v2/https";
import {recordWeeklyTableAttendanceOperation} from "./recordWeeklyTableAttendanceOperation";
export * from "./recordWeeklyTableAttendanceOperation";

export const recordWeeklyTableAttendance = onCall(recordWeeklyTableAttendanceOperation);
