import {onCall} from "firebase-functions/v2/https";
import {listMemberProfilesOperation} from "./listMemberProfilesOperation";
export * from "./listMemberProfilesOperation";

export const listMemberProfiles = onCall(listMemberProfilesOperation);
