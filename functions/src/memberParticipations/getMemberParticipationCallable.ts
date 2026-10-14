import {onCall} from "firebase-functions/v2/https";
import {getMemberParticipationOperation} from "./getMemberParticipationOperation";
export * from "./getMemberParticipationOperation";

export const getMemberParticipation = onCall(getMemberParticipationOperation);
