import { handleRequest } from "../server/app.js";

export default async function api(req, res) {
  await handleRequest(req, res);
}
