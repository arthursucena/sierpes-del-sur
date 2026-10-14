import { createApiHandler } from './handler.js';
import { operations } from './operations.js';
export const handleApiRequest = createApiHandler(operations);
