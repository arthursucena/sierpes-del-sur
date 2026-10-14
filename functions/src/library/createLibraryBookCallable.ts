import {onCall} from "firebase-functions/v2/https";
import {createLibraryBookOperation} from "./createLibraryBookOperation";
export * from "./createLibraryBookOperation";

export const createLibraryBook = onCall(createLibraryBookOperation);
