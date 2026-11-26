// Vercel Function: plain JS over the app compiled by `nest build`, so the platform never type-checks src/ itself.
import { createRequestListener } from '../dist/serverless.js';

// One Nest app per function instance, reused by every request it serves.
const requestListener = createRequestListener();

export default async function handler(req, res) {
  (await requestListener)(req, res);
}
