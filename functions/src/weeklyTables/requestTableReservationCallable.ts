import {onCall} from "firebase-functions/v2/https";
import {requestTableReservationOperation} from "./requestTableReservationOperation";
export * from "./requestTableReservationOperation";

export const requestTableReservation = onCall(requestTableReservationOperation);
