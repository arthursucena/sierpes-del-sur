import {onCall} from "firebase-functions/v2/https";
import {updateMyMemberProfileOperation} from "./updateMyMemberProfileOperation";
export * from "./updateMyMemberProfileOperation";

export const updateMyMemberProfile = onCall(updateMyMemberProfileOperation);
