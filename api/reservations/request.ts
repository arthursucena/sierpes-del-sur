import { handleApiRequest } from '../../server/api/index.js';
// Preserve the previously introduced endpoint and its unwrapped payload/response.
export default { fetch: (request: Request) => handleApiRequest(request, 'requestTableReservation') };
