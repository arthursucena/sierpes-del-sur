import {onCall} from "firebase-functions/v2/https";
import {getMyMemberLegajoOperation} from "./getMyMemberLegajoOperation";
export * from "./getMyMemberLegajoOperation";

export const getMyMemberLegajo = onCall(getMyMemberLegajoOperation);
