import {onCall} from "firebase-functions/v2/https";
import {deleteMemberParticipationOperation} from "./deleteMemberParticipationOperation";
export * from "./deleteMemberParticipationOperation";

export const deleteMemberParticipation = onCall(deleteMemberParticipationOperation);
