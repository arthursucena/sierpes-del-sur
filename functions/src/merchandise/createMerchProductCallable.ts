import {onCall} from "firebase-functions/v2/https";
import {createMerchProductOperation} from "./createMerchProductOperation";
export * from "./createMerchProductOperation";

export const createMerchProduct = onCall(createMerchProductOperation);
