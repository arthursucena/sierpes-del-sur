import {onCall} from "firebase-functions/v2/https";
import {recordMemberParticipationOperation} from "./recordMemberParticipationOperation";
export * from "./recordMemberParticipationOperation";

export const recordMemberParticipation = onCall(recordMemberParticipationOperation);
