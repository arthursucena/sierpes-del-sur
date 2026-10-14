import {onCall} from "firebase-functions/v2/https";
import {cancelTableReservationOperation} from "./cancelTableReservationOperation";
export * from "./cancelTableReservationOperation";

export const cancelTableReservation = onCall(cancelTableReservationOperation);
