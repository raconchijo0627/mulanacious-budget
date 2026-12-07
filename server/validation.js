export class HttpError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const fail = (message, status = 400) => {
  throw new HttpError(status, message, "INVALID_REQUEST");
};

export function object(value, label = "Request") {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(`${label} must be an object.`);
  return value;
}

export function text(value, label, { min = 1, max = 120, optional = false } = {}) {
  if (optional && (value === undefined || value === null)) return null;
  if (typeof value !== "string") fail(`${label} must be text.`);
  const normalized = value.trim();
  if (normalized.length < min || normalized.length > max) fail(`${label} must be ${min}-${max} characters.`);
  return normalized;
}

export function email(value) {
  const normalized = text(value, "Email", { max: 254 }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) fail("Enter a valid email address.");
  return normalized;
}

export function username(value) {
  const normalized = text(value, "Username", { min: 3, max: 30 }).toLowerCase();
  if (!/^[a-z0-9_]+$/.test(normalized)) fail("Username may contain only letters, numbers, and underscores.");
  return normalized;
}

export function password(value) {
  if (typeof value !== "string" || value.length < 10 || value.length > 256) {
    fail("Password must be 10-256 characters.");
  }
  return value;
}

export function pin(value) {
  if (typeof value !== "string" || !/^\d{4}$/.test(value)) fail("PIN must contain exactly 4 digits.");
  return value;
}

export function uuid(value, label = "ID") {
  if (typeof value !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
    fail(`${label} is invalid.`);
  }
  return value;
}

export function entityId(value, label = "ID") {
  if (typeof value !== "string" || !/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,99}$/.test(value)) {
    fail(`${label} is invalid.`);
  }
  return value;
}

const numeric = (value, label, { min = 0, max = 1_000_000_000 } = {}) => {
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) fail(`${label} is invalid.`);
  return value;
};

const money = (value, label, options) => {
  const amount = numeric(value, label, options);
  if (Math.abs(Math.round(amount * 100) - amount * 100) > 1e-8) fail(`${label} may have at most 2 decimal places.`);
  return amount;
};

const bool = (value, label) => {
  if (typeof value !== "boolean") fail(`${label} must be true or false.`);
  return value;
};

const date = (value, label, optional = false) => {
  if (optional && (value === null || value === undefined || value === "")) return null;
  const parsed = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T00:00:00Z`)
    : null;
  if (!parsed || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    fail(`${label} must be a date in YYYY-MM-DD format.`);
  }
  return value;
};

function list(value, label, max = 1000) {
  if (!Array.isArray(value) || value.length > max) fail(`${label} must be an array of at most ${max} items.`);
  return value;
}

function optionalEntityId(value, label) {
  return value === null || value === undefined || value === "" ? null : entityId(value, label);
}

function optionalProfileId(value, label) {
  return value === null || value === undefined || value === "" ? null : uuid(value, label);
}

function privacy(value) {
  if (value !== "shared" && value !== "private") fail("Visibility must be shared or private.");
  return value;
}

export function validateSnapshot(input) {
  object(input, "Snapshot");
  if (input.version !== 1) fail("Unsupported data version.");
  const settings = object(input.settings, "Settings");
  const currency = text(settings.currency, "Currency", { min: 3, max: 3 }).toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) fail("Currency must be a three-letter code.");
  const timezone = text(settings.timezone ?? "Asia/Manila", "Timezone", { max: 80 });
  try {
    new Intl.DateTimeFormat("en", { timeZone: timezone });
  } catch {
    fail("Timezone is invalid.");
  }
  const monthStart = numeric(settings.monthStart ?? 1, "Month start", { min: 1, max: 28 });
  if (!Number.isInteger(monthStart)) fail("Month start must be a whole number.");
  const theme = text(settings.theme ?? "system", "Theme", { max: 20 });
  if (!["system", "light", "dark"].includes(theme)) fail("Theme is invalid.");
  const familyMode = settings.familyMode === undefined ? true : bool(settings.familyMode, "Family mode");
  const revision = input.revision;
  if (revision !== undefined && (!Number.isSafeInteger(revision) || revision < 0)) fail("Revision is invalid.");

  const members = list(input.members, "Members").map((row) => {
    object(row, "Member");
    const color = text(row.color, "Member color", { max: 40 });
    if (!/^#[0-9a-f]{3,8}$/i.test(color)) fail("Member color must be a hexadecimal color.");
    return {
      id: entityId(row.id),
      name: text(row.name, "Member name", { max: 80 }),
      color,
      avatar: text(row.avatar ?? "", "Member avatar", { min: 0, max: 300 }),
      isPrimary: bool(row.isPrimary, "isPrimary"),
      role: text(row.role ?? "Member", "Member role", { max: 30 }),
      profileId: optionalProfileId(row.profileId, "Profile ID"),
      createdByProfileId: optionalProfileId(row.createdByProfileId, "Creator profile ID"),
    };
  });
  const categories = list(input.categories, "Categories").map((row) => {
    object(row, "Category");
    if (!["income", "expense"].includes(row.type)) fail("Category type is invalid.");
    const icon = text(row.icon ?? "", "Category icon", { min: 0, max: 80 });
    const color = text(row.color ?? "", "Category color", { min: 0, max: 40 });
    if (icon && !/^[a-z0-9-]+$/i.test(icon)) fail("Category icon is invalid.");
    if (!/^#[0-9a-f]{3,8}$/i.test(color)) fail("Category color must be a hexadecimal color.");
    const order = numeric(row.order, "Category order", { min: 0, max: 10000 });
    if (!Number.isInteger(order)) fail("Category order must be a whole number.");
    return {
      id: entityId(row.id),
      name: text(row.name, "Category name", { max: 80 }),
      type: row.type,
      icon,
      color,
      budget: row.budget === null || row.budget === undefined ? null : money(row.budget, "Category budget"),
      order,
      visibility: privacy(row.visibility ?? "shared"),
      createdByProfileId: optionalProfileId(row.createdByProfileId, "Creator profile ID"),
    };
  });
  const transactions = list(input.transactions, "Transactions").map((row) => {
    object(row, "Transaction");
    const amount = money(row.amount, "Transaction amount", { min: -1_000_000_000, max: 1_000_000_000 });
    if (amount === 0) fail("Transaction amount must not be zero.");
    return {
      id: entityId(row.id),
      memberId: optionalEntityId(row.memberId, "Member ID"),
      categoryId: optionalEntityId(row.categoryId, "Category ID"),
      amount,
      date: date(row.date, "Transaction date"),
      source: text(row.source ?? "", "Transaction source", { min: 0, max: 80 }),
      note: text(row.note ?? "", "Transaction note", { min: 0, max: 1000 }),
      repeatMonthly: row.repeatMonthly === undefined ? false : bool(row.repeatMonthly, "repeatMonthly"),
      visibility: privacy(row.visibility ?? "shared"),
      createdByProfileId: optionalProfileId(row.createdByProfileId, "Creator profile ID"),
    };
  });
  const goals = list(input.goals, "Goals").map((row) => {
    object(row, "Goal");
    return {
      id: entityId(row.id),
      name: text(row.name, "Goal name", { max: 120 }),
      target: money(row.target, "Goal target", { min: 0.01 }),
      current: money(row.current ?? 0, "Goal current", { max: 1_000_000_000 }),
      deadline: date(row.deadline, "Goal deadline", true),
      memberId: optionalEntityId(row.memberId, "Member ID"),
      visibility: privacy(row.visibility ?? "shared"),
      createdByProfileId: optionalProfileId(row.createdByProfileId, "Creator profile ID"),
    };
  });
  const budgets = list(input.budgets ?? [], "Budgets").map((row) => {
    object(row, "Budget");
    return {
      id: entityId(row.id),
      categoryId: entityId(row.categoryId, "Category ID"),
      amount: money(row.amount, "Budget amount", { min: 0.01 }),
      visibility: privacy(row.visibility),
      memberId: optionalEntityId(row.memberId, "Member ID"),
      createdByProfileId: optionalProfileId(row.createdByProfileId, "Creator profile ID"),
    };
  });

  for (const [label, rows] of Object.entries({ members, categories, transactions, goals, budgets })) {
    if (new Set(rows.map((row) => row.id)).size !== rows.length) fail(`${label} contain duplicate IDs.`);
  }
  const memberIds = new Set(members.map((row) => row.id));
  const categoryIds = new Set(categories.map((row) => row.id));
  for (const row of transactions) {
    if (row.memberId && !memberIds.has(row.memberId)) fail("Transaction references an unknown member.");
    if (row.categoryId && !categoryIds.has(row.categoryId)) fail("Transaction references an unknown category.");
  }
  for (const row of goals) if (row.memberId && !memberIds.has(row.memberId)) fail("Goal references an unknown member.");
  for (const row of budgets) if (!categoryIds.has(row.categoryId)) fail("Budget references an unknown category.");

  return {
    version: 1,
    settings: { currency, timezone, monthStart, theme, familyMode },
    members,
    categories,
    transactions,
    goals,
    budgets,
    revision: revision ?? 0,
  };
}

export function validateImport(input) {
  const snapshot = validateSnapshot({
    ...object(input, "Snapshot"),
    settings: input.settings ?? { currency: "PHP", timezone: "Asia/Manila", monthStart: 1, theme: "system" },
    members: input.members ?? [],
    categories: input.categories ?? [],
    transactions: input.transactions ?? [],
    goals: input.goals ?? [],
    budgets: input.budgets ?? [],
    revision: input.revision ?? 0,
  });
  return {
    transactions: snapshot.transactions,
    goals: snapshot.goals,
    budgets: snapshot.budgets,
  };
}
