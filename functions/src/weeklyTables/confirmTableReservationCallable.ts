import {onCall} from "firebase-functions/v2/https";
import {confirmTableReservationOperation} from "./confirmTableReservationOperation";
export * from "./confirmTableReservationOperation";

export const confirmTableReservation = onCall(confirmTableReservationOperation);
