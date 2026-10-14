import {onCall} from "firebase-functions/v2/https";
import {manageLibraryBooksOperation} from "./manageLibraryBooksOperation";
export * from "./manageLibraryBooksOperation";

export const manageLibraryBooks = onCall(manageLibraryBooksOperation);
