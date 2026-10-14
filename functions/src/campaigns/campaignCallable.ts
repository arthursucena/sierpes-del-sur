import {onCall} from "firebase-functions/v2/https";
import {campaignWorkspaceOperation} from "./campaignOperation";
export * from "./campaignOperation";

export const campaignWorkspace = onCall(campaignWorkspaceOperation);
