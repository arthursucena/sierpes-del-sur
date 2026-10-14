import {onCall} from "firebase-functions/v2/https";
import {removeWeeklyTableAttendanceOperation} from "./removeWeeklyTableAttendanceOperation";
export * from "./removeWeeklyTableAttendanceOperation";

export const removeWeeklyTableAttendance = onCall(removeWeeklyTableAttendanceOperation);
