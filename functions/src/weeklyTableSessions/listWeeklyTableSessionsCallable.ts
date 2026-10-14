import {onCall} from "firebase-functions/v2/https";
import {listWeeklyTableSessionsOperation} from "./listWeeklyTableSessionsOperation";
export * from "./listWeeklyTableSessionsOperation";

export const listWeeklyTableSessions = onCall(listWeeklyTableSessionsOperation);
