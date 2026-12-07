import test from "node:test";
import assert from "node:assert/strict";
import { handleRequest } from "../server/app.js";
import api from "../api/index.js";

function mockResponse() {
  const headers = {};
  return {
    headers,
    statusCode: 0,
    body: "",
    setHeader(name, value) {
      headers[name.toLowerCase()] = value;
    },
    getHeader(name) {
      return headers[name.toLowerCase()];
    },
    end(value = "") {
      this.body = value;
    },
  };
}

test("mutating API requests reject cross-origin requests", async () => {
  const res = mockResponse();
  await handleRequest({
    method: "POST",
    url: "/api/auth/logout",
    headers: { origin: "https://attacker.example", host: "budget.example" },
    socket: {},
  }, res);

  assert.equal(res.statusCode, 403);
  assert.equal(JSON.parse(res.body).code, "INVALID_ORIGIN");
});

test("unknown API routes return a JSON 404 without a database", async () => {
  const res = mockResponse();
  await handleRequest({
    method: "GET",
    url: "/api/unknown",
    headers: { host: "budget.example" },
    socket: {},
  }, res);

  assert.equal(res.statusCode, 404);
  assert.equal(JSON.parse(res.body).code, "NOT_FOUND");
});

test("Vercel function routes rewritten API paths to the shared handler", async () => {
  const res = mockResponse();
  await api({
    method: "GET",
    url: "/api?_apiPath=unknown",
    headers: { host: "budget.example" },
    socket: {},
  }, res);

  assert.equal(res.statusCode, 404);
  assert.equal(res.headers["content-type"], "application/json; charset=utf-8");
  assert.equal(JSON.parse(res.body).code, "NOT_FOUND");
});
