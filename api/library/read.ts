import { readDrivePdf } from '../../server/library/readDrivePdf.js';

export default {
  fetch(request: Request) {
    return readDrivePdf(request);
  },
};
