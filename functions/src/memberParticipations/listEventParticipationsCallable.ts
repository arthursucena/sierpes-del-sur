import {onCall} from "firebase-functions/v2/https";
import {listEventParticipationsOperation} from "./listEventParticipationsOperation";
export * from "./listEventParticipationsOperation";

export const listEventParticipations = onCall(listEventParticipationsOperation);
