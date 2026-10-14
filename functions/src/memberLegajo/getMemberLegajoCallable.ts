import {onCall} from "firebase-functions/v2/https";
import {getMemberLegajoOperation} from "./getMemberLegajoOperation";
export * from "./getMemberLegajoOperation";

export const getMemberLegajo = onCall(getMemberLegajoOperation);
