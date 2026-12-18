// Vercel serverless entry: same verified handler as server/pi-backend.mjs.
// PI_SERVER_API_KEY is read from the host env only; never commit it.
import { makeHandler } from "../../server/pi-backend.mjs";
export default makeHandler({ apiKey: process.env.PI_SERVER_API_KEY });
