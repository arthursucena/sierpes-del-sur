import {onCall} from "firebase-functions/v2/https";
import {getDriveLibraryReaderOperation} from "./getDriveLibraryReaderOperation";
export * from "./getDriveLibraryReaderOperation";

export const getDriveLibraryReader = onCall(getDriveLibraryReaderOperation);
