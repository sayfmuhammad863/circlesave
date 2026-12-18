// Vercel serverless health entry (no key needed to report status).
import { makeHandler } from "../server/pi-backend.mjs";
export default makeHandler({ apiKey: process.env.PI_SERVER_API_KEY });
