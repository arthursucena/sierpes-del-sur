import {onCall} from "firebase-functions/v2/https";
import {createWeeklyTableSessionOperation} from "./createWeeklyTableSessionOperation";
export * from "./createWeeklyTableSessionOperation";

export const createWeeklyTableSession = onCall(createWeeklyTableSessionOperation);
