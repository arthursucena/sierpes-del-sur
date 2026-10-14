import { handleApiRequest } from '../../server/api/index.js';

export default {
  fetch(request: Request): Promise<Response> {
    return handleApiRequest(request);
  },
};
