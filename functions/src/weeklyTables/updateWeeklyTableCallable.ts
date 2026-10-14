import {onCall} from "firebase-functions/v2/https";
import {updateWeeklyTableOperation} from "./updateWeeklyTableOperation";
export * from "./updateWeeklyTableOperation";

export const updateWeeklyTable = onCall(updateWeeklyTableOperation);
