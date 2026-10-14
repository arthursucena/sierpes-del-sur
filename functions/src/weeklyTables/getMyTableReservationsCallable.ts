import {onCall} from "firebase-functions/v2/https";
import {getMyTableReservationsOperation} from "./getMyTableReservationsOperation";
export * from "./getMyTableReservationsOperation";

export const getMyTableReservations = onCall(getMyTableReservationsOperation);
