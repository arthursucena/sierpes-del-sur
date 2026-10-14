import {onCall} from "firebase-functions/v2/https";
import {getMemberProfileOperation} from "./getMemberProfileOperation";
export * from "./getMemberProfileOperation";

export const getMemberProfile = onCall(getMemberProfileOperation);
