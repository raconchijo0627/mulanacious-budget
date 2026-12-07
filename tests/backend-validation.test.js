import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  email,
  pin,
  username,
  validateImport,
  validateSnapshot,
} from "../server/validation.js";
import {
  hashSecret,
  parseCookies,
  safeEqual,
  verifySecret,
} from "../server/security.js";

const makeSnapshot = () => ({
  version: 1,
  settings: { currency: "php", timezone: "Asia/Manila", monthStart: 1, theme: "system" },
  members: [{
    id: randomUUID(), name: "Main", color: "#123456", avatar: "", isPrimary: true, role: "Owner",
  }],
  categories: [{
    id: randomUUID(), name: "Food", type: "expense", icon: "food", color: "#fff", budget: 1200, order: 0,
  }],
  transactions: [{
    id: randomUUID(), memberId: null, categoryId: null, amount: 25.5, date: "2026-12-01",
    source: "expense", note: "", repeatMonthly: false, visibility: "private",
    createdByProfileId: randomUUID(),
  }],
  goals: [],
  budgets: [],
  revision: 3,
});

test("validates normalized email, four-digit PIN, and snapshot defaults", () => {
  assert.equal(email("  PERSON@EXAMPLE.COM "), "person@example.com");
  assert.equal(pin("0420"), "0420");
  assert.equal(username(" New_User "), "new_user");
  const snapshot = validateSnapshot(makeSnapshot());
  assert.equal(snapshot.settings.currency, "PHP");
  assert.equal(snapshot.settings.timezone, "Asia/Manila");
  assert.equal(snapshot.transactions[0].repeatMonthly, false);
});

test("accepts existing app IDs and signed expenses in snapshots", () => {
  const legacy = makeSnapshot();
  legacy.members[0].id = "m1";
  legacy.members[0].role = undefined;
  legacy.categories[0].id = "c1";
  legacy.transactions[0].id = "id-1733570000-a1b2c3";
  legacy.transactions[0].memberId = "m1";
  legacy.transactions[0].categoryId = "c1";
  legacy.transactions[0].amount = -25.5;
  legacy.transactions[0].source = undefined;
  legacy.transactions[0].repeatMonthly = undefined;
  const snapshot = validateSnapshot(legacy);
  assert.equal(snapshot.transactions[0].amount, -25.5);
  assert.equal(snapshot.transactions[0].source, "");
  assert.equal(snapshot.members[0].role, "Member");
  snapshot.transactions[0].amount = -1.15;
  assert.equal(validateSnapshot(snapshot).transactions[0].amount, -1.15);
});

test("rejects malformed or oversized data and invalid cross references", () => {
  assert.throws(() => email("not-an-email"));
  assert.throws(() => pin("42"));
  assert.throws(() => username("a!b"));
  const invalidDate = makeSnapshot();
  invalidDate.transactions[0].date = "2026-02-31";
  assert.throws(() => validateSnapshot(invalidDate));
  const unknownCategory = makeSnapshot();
  unknownCategory.transactions[0].categoryId = randomUUID();
  assert.throws(() => validateSnapshot(unknownCategory));
  const tooMany = makeSnapshot();
  tooMany.categories = Array.from({ length: 1001 }, (_, index) => ({
    id: randomUUID(), name: `Category ${index}`, type: "expense", order: index,
  }));
  assert.throws(() => validateSnapshot(tooMany));
});

test("imports expose only mergeable entry collections", () => {
  const imported = validateImport(makeSnapshot());
  assert.deepEqual(Object.keys(imported).sort(), ["budgets", "goals", "transactions"]);
});

test("secret hashes verify without exposing the original secret", async () => {
  const encoded = await hashSecret("correct horse battery staple");
  assert.notEqual(encoded, "correct horse battery staple");
  assert.equal(await verifySecret("correct horse battery staple", encoded), true);
  assert.equal(await verifySecret("wrong password", encoded), false);
  assert.equal(await verifySecret("wrong", "invalid"), false);
});

test("cookie parser and constant-time equality handle normal and malformed values", () => {
  assert.deepEqual(parseCookies("a=hello%20world; b=two"), { a: "hello world", b: "two" });
  assert.equal(safeEqual("same", "same"), true);
  assert.equal(safeEqual("same", "other"), false);
});
