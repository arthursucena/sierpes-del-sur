import {onCall} from "firebase-functions/v2/https";
import {getMyMemberProfileOperation} from "./getMyMemberProfileOperation";
export * from "./getMyMemberProfileOperation";

export const getMyMemberProfile = onCall(getMyMemberProfileOperation);
