import assert from "node:assert/strict";
import test from "node:test";

globalThis.window = { addEventListener() {} };
const { Data } = await import("../data.js");

const snapshot = {
  revision: 1,
  settings: { currency: "PHP", timezone: "Asia/Manila", monthStart: 1 },
  members: [],
  categories: [],
  transactions: [
    { id: "shared-series", memberId: "member-1", categoryId: "category-1", amount: -1000, date: "2026-01-31", repeatMonthly: true, visibility: "shared" },
    { id: "private-series", memberId: "member-1", categoryId: "category-1", amount: -500, date: "2026-01-31", repeatMonthly: true, visibility: "private" }
  ],
  goals: [],
  budgets: []
};

test("monthly repeats appear on the matching date and clamp to shorter months", () => {
  Data.startAccount(snapshot, "profile-1");

  const january = Data.getTransactionsByMonth("2026-01");
  const february = Data.getTransactionsByMonth("2026-02");
  const decemberBeforeStart = Data.getTransactionsByMonth("2025-12");

  assert.equal(january.find(row => row.id === "shared-series").date, "2026-01-31");
  assert.equal(february.find(row => row.id === "shared-series::2026-02-28").date, "2026-02-28");
  assert.equal(decemberBeforeStart.length, 0);
});

test("private recurring transactions do not contribute to household totals", () => {
  Data.startAccount(snapshot, "profile-1");

  assert.deepEqual(Data.getIncomeExpense("2026-02"), {
    income: 0,
    expense: 1000,
    net: -1000
  });
});

test("monthly repeats respect budget periods that start mid-month", () => {
  Data.startAccount({
    ...snapshot,
    settings: { ...snapshot.settings, monthStart: 10 },
    transactions: [{ ...snapshot.transactions[0], date: "2026-01-05" }]
  }, "profile-1");

  assert.equal(Data.getTransactionsByMonth("2025-12", 10)[0].date, "2026-01-05");
  assert.equal(Data.getTransactionsByMonth("2026-01", 10)[0].date, "2026-02-05");
});
