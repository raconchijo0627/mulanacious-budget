import { handleRequest } from "../server/app.js";

export default async function api(req, res) {
  const url = new URL(req.url, "http://localhost");
  const routedPath = url.searchParams.get("_apiPath");
  if (routedPath !== null) {
    url.searchParams.delete("_apiPath");
    req.url = `/api/${routedPath}${url.search}`;
  }
  await handleRequest(req, res);
}
