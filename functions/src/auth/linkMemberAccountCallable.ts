import {onCall} from "firebase-functions/v2/https";
import {linkMemberAccountOperation} from "./linkMemberAccountOperation";
export * from "./linkMemberAccountOperation";

export const linkMemberAccount = onCall(linkMemberAccountOperation);
