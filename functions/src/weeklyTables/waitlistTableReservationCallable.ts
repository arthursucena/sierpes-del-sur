import {onCall} from "firebase-functions/v2/https";
import {waitlistTableReservationOperation} from "./waitlistTableReservationOperation";
export * from "./waitlistTableReservationOperation";

export const waitlistTableReservation = onCall(waitlistTableReservationOperation);
