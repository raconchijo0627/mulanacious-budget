import { randomUUID } from "node:crypto";
import { getPool, withTransaction } from "./db.js";
import { sendOtp } from "./mailer.js";
import {
  cookie,
  digest,
  hashSecret,
  hashToken,
  parseCookies,
  randomCode,
  randomToken,
  safeEqual,
  verifySecret,
} from "./security.js";
import {
  email as validateEmail,
  HttpError,
  object,
  password as validatePassword,
  pin as validatePin,
  text,
  username as validateUsername,
  uuid,
  validateImport,
  validateSnapshot,
} from "./validation.js";

const SESSION_COOKIE = "mb_session";
const TRUST_COOKIE = "mb_trusted";
const SESSION_DAYS = 30;
const TRUST_DAYS = 30;
const PROFILE_IDLE_MINUTES = 15;
const OTP_MINUTES = 5;
const MAX_BODY_BYTES = 1024 * 1024;
const APP_SECRET = () => {
  const secret = process.env.APP_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) throw new Error("APP_SECRET must contain at least 32 bytes.");
  return secret;
};
const secureCookies = () => process.env.NODE_ENV === "production" || process.env.VERCEL === "1";
const notFound = () => new HttpError(404, "Not found.", "NOT_FOUND");
const unauthorized = () => new HttpError(401, "Please sign in to continue.", "UNAUTHENTICATED");
const forbidden = () => new HttpError(403, "You do not have permission to do that.", "FORBIDDEN");
const conflict = (message) => new HttpError(409, message, "CONFLICT");
const invalid = (message) => new HttpError(400, message, "INVALID_REQUEST");
const roleRank = { Viewer: 1, Member: 2, Owner: 3 };

function defaultHouseholdSettings() {
  const currency = (process.env.DEFAULT_CURRENCY || "PHP").toUpperCase();
  const timezone = process.env.DEFAULT_TIMEZONE || "Asia/Manila";
  if (!/^[A-Z]{3}$/.test(currency)) throw new Error("DEFAULT_CURRENCY must be a three-letter code.");
  try {
    new Intl.DateTimeFormat("en", { timeZone: timezone });
  } catch {
    throw new Error("DEFAULT_TIMEZONE must be a valid timezone.");
  }
  return { currency, timezone };
}

let dummyPasswordHash;
async function dummyHash() {
  dummyPasswordHash ??= await hashSecret(randomToken());
  return dummyPasswordHash;
}

function setCookie(res, name, value, options = {}) {
  const existing = res.getHeader("Set-Cookie");
  res.setHeader("Set-Cookie", [...(existing ? (Array.isArray(existing) ? existing : [existing]) : []), cookie(name, value, {
    secure: secureCookies(),
    ...options,
  })]);
}

function clearCookie(res, name) {
  setCookie(res, name, "", { clear: true });
}

function originAllowed(req) {
  const origin = req.headers.origin;
  if (!origin) return false;
  const expected = process.env.APP_ORIGIN;
  if (!expected && (process.env.NODE_ENV === "production" || process.env.VERCEL === "1")) return false;
  let allowed;
  try {
    if (expected) allowed = new URL(expected).origin;
    else {
      const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
      const protocol = String(req.headers["x-forwarded-proto"] || (req.socket?.encrypted ? "https" : "http"))
        .split(",")[0].trim();
      if (!host) return false;
      allowed = `${protocol}://${host}`;
    }
    return new URL(origin).origin === allowed;
  } catch {
    return false;
  }
}

async function readBody(req) {
  const declaredLength = Number(req.headers["content-length"] || 0);
  if (declaredLength > MAX_BODY_BYTES) throw new HttpError(413, "Request body is too large.", "PAYLOAD_TOO_LARGE");
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === "object") {
      if (Buffer.byteLength(JSON.stringify(req.body)) > MAX_BODY_BYTES) {
        throw new HttpError(413, "Request body is too large.", "PAYLOAD_TOO_LARGE");
      }
      return object(req.body);
    }
    if (typeof req.body === "string") {
      if (!req.body.trim()) return {};
      if (Buffer.byteLength(req.body) > MAX_BODY_BYTES) throw new HttpError(413, "Request body is too large.", "PAYLOAD_TOO_LARGE");
      try {
        return object(JSON.parse(req.body));
      } catch {
        throw invalid("Request body must be valid JSON.");
      }
    }
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new HttpError(413, "Request body is too large.", "PAYLOAD_TOO_LARGE");
    chunks.push(chunk);
  }
  const rawBody = Buffer.concat(chunks).toString("utf8");
  if (!rawBody.trim()) return {};
  try {
    return object(JSON.parse(rawBody));
  } catch {
    throw invalid("Request body must be valid JSON.");
  }
}

function getClientAddress(req) {
  const forwarded = req.headers["x-forwarded-for"];
  return (typeof forwarded === "string" ? forwarded.split(",")[0] : req.socket?.remoteAddress) || "unknown";
}

async function enforceLimit(key, max, minutes = 60) {
  const bucketKey = digest(key, APP_SECRET());
  const result = await getPool().query(
    `INSERT INTO rate_limits (bucket_key, count, window_started_at)
     VALUES ($1, 1, now())
     ON CONFLICT (bucket_key) DO UPDATE SET
       count = CASE
         WHEN rate_limits.window_started_at <= now() - ($2::text || ' minutes')::interval THEN 1
         ELSE rate_limits.count + 1
       END,
       window_started_at = CASE
         WHEN rate_limits.window_started_at <= now() - ($2::text || ' minutes')::interval THEN now()
         ELSE rate_limits.window_started_at
       END
     RETURNING count`,
    [bucketKey, minutes],
  );
  if (result.rows[0].count > max) throw new HttpError(429, "Too many requests. Please try again later.", "RATE_LIMITED");
}

async function requireSession(req) {
  const token = parseCookies(req.headers.cookie)[SESSION_COOKIE];
  if (!token || token.length > 200) throw unauthorized();
  const { rows } = await getPool().query(
    `UPDATE sessions AS s
        SET profile_id = CASE
              WHEN s.profile_id IS NOT NULL
               AND (s.profile_last_active_at IS NULL
                    OR s.profile_last_active_at <= now() - ($2::text || ' minutes')::interval)
              THEN NULL
              ELSE s.profile_id
            END,
            profile_last_active_at = CASE
              WHEN s.profile_id IS NULL
                OR s.profile_last_active_at IS NULL
                OR s.profile_last_active_at <= now() - ($2::text || ' minutes')::interval
              THEN NULL
              ELSE now()
            END,
            last_seen_at = now()
      WHERE s.token_hash = $1 AND s.expires_at > now()
      RETURNING s.id AS session_id, s.user_id, s.household_id, s.profile_id, s.expires_at,
                (SELECT email FROM users WHERE id = s.user_id) AS email,
                (SELECT username FROM users WHERE id = s.user_id) AS username`,
    [hashToken(token), PROFILE_IDLE_MINUTES],
  );
  if (!rows[0]) throw unauthorized();
  return rows[0];
}

async function requireContext(session) {
  if (!session.profile_id || !session.household_id) {
    throw new HttpError(409, "Select a profile and household first.", "CONTEXT_REQUIRED");
  }
  const { rows } = await getPool().query(
    `SELECT m.role AS membership_role, p.is_main, p.default_role,
            hp.role AS profile_role, bm.id AS budget_member_id
       FROM memberships m
       JOIN profiles p ON p.id = $3 AND p.user_id = $2
       LEFT JOIN household_profiles hp ON hp.household_id = m.household_id AND hp.profile_id = p.id
       LEFT JOIN budget_members bm ON bm.household_id = m.household_id AND bm.profile_id = p.id
      WHERE m.household_id = $1 AND m.user_id = $2`,
    [session.household_id, session.user_id, session.profile_id],
  );
  if (!rows[0]) throw new HttpError(403, "Household access is no longer available.", "MEMBERSHIP_REVOKED");
  const membershipRole = rows[0].membership_role;
  const profileRole = rows[0].profile_role || rows[0].default_role || (membershipRole === "Viewer" ? "Viewer" : "Member");
  const role = rows[0].is_main || roleRank[membershipRole] <= roleRank[profileRole]
    ? membershipRole
    : profileRole;
  return {
    role,
    isMain: rows[0].is_main,
    budgetMemberId: rows[0].budget_member_id ?? null,
  };
}

async function requireOwner(session) {
  const context = await requireContext(session);
  if (context.role !== "Owner") throw forbidden();
  return context;
}

async function assertOwnerInTransaction(client, session) {
  await client.query("SELECT id FROM households WHERE id = $1 FOR UPDATE", [session.household_id]);
  const { rows } = await client.query(
    "SELECT role FROM memberships WHERE household_id = $1 AND user_id = $2",
    [session.household_id, session.user_id],
  );
  if (rows[0]?.role !== "Owner") throw forbidden();
}

async function selectDefaultHousehold(client, userId) {
  const { rows } = await client.query(
    `SELECT household_id FROM memberships WHERE user_id = $1 ORDER BY joined_at, household_id LIMIT 1`,
    [userId],
  );
  return rows[0]?.household_id ?? null;
}

async function createSession(client, userId, householdId = undefined) {
  const token = randomToken();
  const resolvedHousehold = householdId === undefined
    ? await selectDefaultHousehold(client, userId)
    : householdId;
  await client.query(
    `INSERT INTO sessions (token_hash, user_id, household_id, expires_at)
     VALUES ($1, $2, $3, now() + interval '30 days')`,
    [hashToken(token), userId, resolvedHousehold],
  );
  return { token, householdId: resolvedHousehold };
}

async function addTrustedDevice(client, userId) {
  const token = randomToken();
  await client.query(
    `INSERT INTO trusted_devices (token_hash, user_id, expires_at)
     VALUES ($1, $2, now() + interval '30 days')`,
    [hashToken(token), userId],
  );
  return token;
}

function authResponse(res, sessionToken, trustedToken = null) {
  setCookie(res, SESSION_COOKIE, sessionToken, { maxAge: SESSION_DAYS * 86400 });
  if (trustedToken) setCookie(res, TRUST_COOKIE, trustedToken, { maxAge: TRUST_DAYS * 86400 });
}

async function createChallenge({ email, purpose, userId = null, payload = {}, code = randomCode() }) {
  const challengeId = randomUUID();
  await getPool().query(
    `INSERT INTO challenges (id, user_id, email, purpose, code_hash, payload, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6, now() + interval '${OTP_MINUTES} minutes')`,
    [challengeId, userId, email, purpose, digest(code, APP_SECRET()), JSON.stringify(payload)],
  );
  return { challengeId, code };
}

async function verifyChallenge(client, challengeId, code, purpose) {
  uuid(challengeId, "Challenge ID");
  if (typeof code !== "string" || !/^\d{6}$/.test(code)) throw invalid("Verification code is invalid.");
  const { rows } = await client.query("SELECT * FROM challenges WHERE id = $1 FOR UPDATE", [challengeId]);
  const challenge = rows[0];
  if (!challenge || challenge.purpose !== purpose || challenge.consumed_at || challenge.expires_at <= new Date() || challenge.attempts >= 5) {
    throw new HttpError(400, "The code is invalid or expired. Request a new code.", "INVALID_CODE");
  }
  if (!safeEqual(challenge.code_hash, digest(code, APP_SECRET()))) {
    await client.query("UPDATE challenges SET attempts = attempts + 1 WHERE id = $1", [challenge.id]);
    return { invalidCode: true };
  }
  await client.query("UPDATE challenges SET consumed_at = now() WHERE id = $1", [challenge.id]);
  return challenge;
}

async function startOtp(emailAddress, purpose, userId = null, payload = {}) {
  const code = randomCode();
  const challenge = await createChallenge({ email: emailAddress, purpose, userId, payload, code });
  await sendOtp(emailAddress, code, purpose);
  return challenge.challengeId;
}

async function createVerifiedAccount(client, challenge) {
  const payload = challenge.payload ?? {};
  const { rows: existing } = await client.query("SELECT id FROM users WHERE email = $1", [challenge.email]);
  if (existing[0] || payload.alreadyExists) {
    throw new HttpError(400, "The code is invalid or expired. Request a new code.", "INVALID_CODE");
  }
  const { rows: invitations } = payload.inviteId
    ? await client.query(
      `SELECT id, household_id, role FROM invites
        WHERE id = $1 AND email = $2 AND accepted_at IS NULL AND cancelled_at IS NULL AND expires_at > now()
        FOR UPDATE`,
      [payload.inviteId, challenge.email],
    )
    : { rows: [] };
  if (payload.inviteId && !invitations[0]) {
    throw new HttpError(400, "Invitation is invalid or expired.", "INVALID_INVITE");
  }
  const userResult = await client.query(
    `INSERT INTO users (email, username, password_hash) VALUES ($1, $2, $3) RETURNING id`,
    [challenge.email, payload.username, payload.passwordHash],
  );
  const userId = userResult.rows[0].id;
  const profileResult = await client.query(
    `INSERT INTO profiles (user_id, name, avatar, is_main, pin_hash)
     VALUES ($1, $2, '', true, $3) RETURNING id`,
    [userId, payload.name, payload.pinHash],
  );
  if (invitations[0]) {
    const invitation = invitations[0];
    await client.query(
      "INSERT INTO memberships (household_id, user_id, role) VALUES ($1, $2, $3)",
      [invitation.household_id, userId, invitation.role],
    );
    await client.query(
      `INSERT INTO budget_members
         (id, household_id, profile_id, name, color, avatar, is_primary, role, created_by_profile_id)
       VALUES ($1, $2, $3, $4, '#0EA5E9', '', true, $5, $6)
       ON CONFLICT (household_id, profile_id) WHERE profile_id IS NOT NULL DO NOTHING`,
      [
        profileResult.rows[0].id,
        invitation.household_id,
        profileResult.rows[0].id,
        payload.name,
        invitation.role,
        profileResult.rows[0].id,
      ],
    );
    await client.query("UPDATE invites SET accepted_at = now() WHERE id = $1", [invitation.id]);
    return { userId, householdId: invitation.household_id, inviteAccepted: true };
  }
  const defaults = defaultHouseholdSettings();
  const householdResult = await client.query(
    `INSERT INTO households (name, currency, timezone)
     VALUES ($1, $2, $3) RETURNING id`,
    [`${payload.name}'s Household`, defaults.currency, defaults.timezone],
  );
  await client.query(
    "INSERT INTO memberships (household_id, user_id, role) VALUES ($1, $2, 'Owner')",
    [householdResult.rows[0].id, userId],
  );
  await seedHouseholdData(client, householdResult.rows[0].id, profileResult.rows[0].id);
  return { userId, householdId: householdResult.rows[0].id, inviteAccepted: false };
}

const INITIAL_CATEGORIES = [
  ["c1", "Housing", "expense", "home", "#3B82F6"],
  ["c2", "Food & Dining", "expense", "utensils", "#22C55E"],
  ["c3", "Transportation", "expense", "car", "#F97316"],
  ["c4", "Utilities", "expense", "zap", "#A855F7"],
  ["c5", "Entertainment", "expense", "film", "#EC4899"],
  ["c6", "Shopping", "expense", "shopping-bag", "#F43F5E"],
  ["c7", "Healthcare", "expense", "heart-pulse", "#06B6D4"],
  ["c8", "Education", "expense", "graduation-cap", "#8B5CF6"],
  ["c9", "Personal Care", "expense", "sparkles", "#F97316"],
  ["c10", "Gifts & Donations", "expense", "gift", "#EAB308"],
  ["c11", "Salary", "income", "briefcase", "#10B981"],
  ["c12", "Freelance", "income", "laptop", "#06B6D4"],
  ["c13", "Investments", "income", "trending-up", "#8B5CF6"],
  ["c14", "Gifts Received", "income", "gift", "#EAB308"],
  ["c15", "Other Income", "income", "plus-circle", "#64748B"],
];

async function seedHouseholdData(client, householdId, profileId) {
  await client.query(
    `INSERT INTO budget_members
       (id, household_id, profile_id, name, color, avatar, is_primary, role, created_by_profile_id)
     SELECT id::text, $1, id, name, '#0EA5E9', '', true, 'Member', $2
       FROM profiles WHERE id = $2`,
    [householdId, profileId],
  );
  for (const [index, [id, name, type, icon, color]] of INITIAL_CATEGORIES.entries()) {
    await client.query(
      `INSERT INTO categories
         (id, household_id, name, type, icon, color, sort_order, created_by_profile_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [id, householdId, name, type, icon, color, index + 1, profileId],
    );
  }
}

async function authenticatedResult(client, userId, trustDevice, householdId = undefined) {
  const session = await createSession(client, userId, householdId);
  const trusted = trustDevice ? await addTrustedDevice(client, userId) : null;
  return {
    sessionToken: session.token,
    trustedToken: trusted,
    response: { authenticated: true, needsProfileSelection: true },
  };
}

async function authSignup(req, res, body) {
  const emailAddress = validateEmail(body.email);
  const username = validateUsername(body.username);
  const name = text(body.name, "Name", { max: 80 });
  const password = validatePassword(body.password);
  const userPin = validatePin(body.pin);
  await enforceLimit(`signup-ip:${getClientAddress(req)}`, 5);
  await enforceLimit(`signup-email:${emailAddress}`, 3);
  let inviteId = null;
  if (body.inviteToken !== undefined) {
    if (typeof body.inviteToken !== "string" || body.inviteToken.length < 20 || body.inviteToken.length > 200) {
      throw invalid("Invitation token is invalid.");
    }
    const { rows: invitations } = await getPool().query(
      `SELECT id FROM invites
        WHERE token_hash = $1 AND email = $2 AND accepted_at IS NULL AND cancelled_at IS NULL AND expires_at > now()`,
      [hashToken(body.inviteToken), emailAddress],
    );
    if (!invitations[0]) throw new HttpError(400, "Invitation is invalid or expired.", "INVALID_INVITE");
    inviteId = invitations[0].id;
  }
  const [passwordHash, pinHash] = await Promise.all([hashSecret(password), hashSecret(userPin)]);
  const { rows } = await getPool().query(
    "SELECT id FROM users WHERE email = $1 OR lower(username) = $2",
    [emailAddress, username],
  );
  const challengeId = await startOtp(emailAddress, "signup", null, {
    username,
    name,
    passwordHash,
    pinHash,
    inviteId,
    alreadyExists: Boolean(rows[0]),
  });
  return { challengeId };
}

async function authVerifyEmail(body, res) {
  const trustDevice = body.trustDevice === true;
  try {
    const result = await withTransaction(async (client) => {
      const challenge = await verifyChallenge(client, body.challengeId, body.code, "signup");
      if (challenge.invalidCode) return { invalid: true };
      const account = await createVerifiedAccount(client, challenge);
      const authenticated = await authenticatedResult(client, account.userId, trustDevice, account.householdId);
      return {
        ...authenticated,
        response: { ...authenticated.response, inviteAccepted: account.inviteAccepted },
      };
    });
    if (result.invalid) throw new HttpError(400, "The code is invalid or expired. Request a new code.", "INVALID_CODE");
    authResponse(res, result.sessionToken, result.trustedToken);
    return result.response;
  } catch (error) {
    if (error.code === "23505") throw new HttpError(400, "The code is invalid or expired. Request a new code.", "INVALID_CODE");
    throw error;
  }
}

async function authLogin(req, res, body) {
  const emailAddress = validateEmail(body.email);
  const password = validatePassword(body.password);
  await enforceLimit(`login-ip:${getClientAddress(req)}`, 20);
  const { rows } = await getPool().query("SELECT id, password_hash FROM users WHERE email = $1", [emailAddress]);
  const user = rows[0];
  const passwordIsValid = await verifySecret(password, user?.password_hash ?? await dummyHash());
  if (!user || !passwordIsValid) {
    await enforceLimit(`failed-login-email:${emailAddress}`, 10);
    throw new HttpError(401, "Email or password is incorrect.", "INVALID_CREDENTIALS");
  }
  const trustedToken = parseCookies(req.headers.cookie)[TRUST_COOKIE];
  if (trustedToken && trustedToken.length <= 200) {
    const trusted = await getPool().query(
      "SELECT id FROM trusted_devices WHERE user_id = $1 AND token_hash = $2 AND expires_at > now()",
      [user.id, hashToken(trustedToken)],
    );
    if (trusted.rows[0]) {
      const result = await withTransaction((client) => createSession(client, user.id));
      authResponse(res, result.token);
      return { authenticated: true, needsProfileSelection: true };
    }
  }
  await enforceLimit(`login-otp:${emailAddress}`, 5);
  const challengeId = await startOtp(emailAddress, "login", user.id);
  return { challengeId };
}

async function authVerifyLogin(body, res) {
  const result = await withTransaction(async (client) => {
    const challenge = await verifyChallenge(client, body.challengeId, body.code, "login");
    if (challenge.invalidCode) return { invalid: true };
    const trustDevice = body.trustDevice === true;
    return authenticatedResult(client, challenge.user_id, trustDevice);
  });
  if (result.invalid) throw new HttpError(400, "The code is invalid or expired. Request a new code.", "INVALID_CODE");
  authResponse(res, result.sessionToken, result.trustedToken);
  return result.response;
}

async function authResend(req, body) {
  const challengeId = uuid(body.challengeId, "Challenge ID");
  const result = await withTransaction(async (client) => {
    const { rows } = await client.query("SELECT * FROM challenges WHERE id = $1 FOR UPDATE", [challengeId]);
    const challenge = rows[0];
    if (!challenge || challenge.consumed_at || challenge.expires_at <= new Date() || challenge.send_count >= 5) {
      throw new HttpError(400, "This verification request is no longer available.", "CHALLENGE_EXPIRED");
    }
    if (Date.now() - new Date(challenge.last_sent_at).getTime() < 60_000) {
      throw new HttpError(429, "Wait at least 60 seconds before requesting another code.", "RESEND_TOO_SOON");
    }
    await enforceLimit(`otp-resend:${challenge.email}`, 5);
    const code = randomCode();
    await client.query(
      `UPDATE challenges SET code_hash = $2, attempts = 0, send_count = send_count + 1,
       last_sent_at = now(), expires_at = now() + interval '${OTP_MINUTES} minutes' WHERE id = $1`,
      [challenge.id, digest(code, APP_SECRET())],
    );
    return { email: challenge.email, purpose: challenge.purpose, code };
  });
  await sendOtp(result.email, result.code, result.purpose);
  return { message: "If this verification request is valid, a new code has been sent." };
}

async function authForgotPassword(req, body) {
  const emailAddress = validateEmail(body.email);
  await enforceLimit(`forgot-ip:${getClientAddress(req)}`, 10);
  await enforceLimit(`forgot-email:${emailAddress}`, 5);
  const { rows } = await getPool().query("SELECT id FROM users WHERE email = $1", [emailAddress]);
  if (rows[0]) {
    const challengeId = await startOtp(emailAddress, "reset_password", rows[0].id);
    return { message: "If an account exists, a verification code has been sent.", challengeId };
  }
  const { challengeId } = await createChallenge({
    email: emailAddress,
    purpose: "reset_password",
    userId: null,
  });
  return { message: "If an account exists, a verification code has been sent.", challengeId };
}

async function authResetPassword(body) {
  const password = validatePassword(body.password);
  const passwordHash = await hashSecret(password);
  const result = await withTransaction(async (client) => {
    const challenge = await verifyChallenge(client, body.challengeId, body.code, "reset_password");
    if (challenge.invalidCode) return { invalid: true };
    if (!challenge.user_id) throw new HttpError(400, "The code is invalid or expired. Request a new code.", "INVALID_CODE");
    await client.query("UPDATE users SET password_hash = $2, updated_at = now() WHERE id = $1", [challenge.user_id, passwordHash]);
    await client.query("DELETE FROM sessions WHERE user_id = $1", [challenge.user_id]);
    await client.query("DELETE FROM trusted_devices WHERE user_id = $1", [challenge.user_id]);
    return { updated: true };
  });
  if (result.invalid) throw new HttpError(400, "The code is invalid or expired. Request a new code.", "INVALID_CODE");
  return { message: "Password reset. Please sign in with your new password." };
}

async function authSession(req) {
  try {
    const session = await requireSession(req);
    const { rows: setupRows } = await getPool().query(
      `SELECT
         EXISTS (SELECT 1 FROM memberships WHERE user_id = $1) AS "hasHousehold",
         EXISTS (SELECT 1 FROM profiles WHERE user_id = $1 AND is_main) AS "hasMainProfile",
         EXISTS (SELECT 1 FROM profiles WHERE user_id = $1 AND is_main AND pin_hash IS NOT NULL) AS "hasPin"`,
      [session.user_id],
    );
    const setup = setupRows[0];
    const setupComplete = setup.hasHousehold && setup.hasMainProfile && setup.hasPin;
    const { rows: membership } = session.household_id
      ? await getPool().query(
        "SELECT role FROM memberships WHERE household_id = $1 AND user_id = $2",
        [session.household_id, session.user_id],
      )
      : { rows: [] };
    const active = Boolean(session.profile_id && membership[0]);
    return {
      authenticated: true,
      user: { id: session.user_id, email: session.email, username: session.username },
      setupComplete,
      setup,
      needsProfileSelection: !active || !setupComplete,
      currentProfileId: active ? session.profile_id : null,
      currentHouseholdId: membership[0] ? session.household_id : null,
    };
  } catch (error) {
    if (error.status === 401) return { authenticated: false };
    throw error;
  }
}

async function accountSetup(req, body) {
  const session = await requireSession(req);
  const profileName = body.profileName === undefined ? null : text(body.profileName, "Profile name", { max: 80 });
  const profilePin = body.pin === undefined ? null : validatePin(body.pin);
  const householdName = body.householdName === undefined
    ? null
    : text(body.householdName, "Household name", { max: 100 });

  const result = await withTransaction(async (client) => {
    await client.query("SELECT id FROM users WHERE id = $1 FOR UPDATE", [session.user_id]);
    const { rows: profiles } = await client.query(
      "SELECT id, name, pin_hash FROM profiles WHERE user_id = $1 AND is_main FOR UPDATE",
      [session.user_id],
    );
    let profile = profiles[0];
    if (!profile) {
      if (!profileName || !profilePin) {
        throw invalid("Enter a profile name and 4-digit PIN to finish setup.");
      }
      const pinHash = await hashSecret(profilePin);
      const { rows } = await client.query(
        `INSERT INTO profiles (user_id, name, avatar, is_main, pin_hash)
         VALUES ($1, $2, '', true, $3) RETURNING id, name`,
        [session.user_id, profileName, pinHash],
      );
      profile = rows[0];
    } else if (!profile.pin_hash) {
      if (!profilePin) throw invalid("Enter a 4-digit PIN to finish setting up your profile.");
      const pinHash = await hashSecret(profilePin);
      await client.query("UPDATE profiles SET pin_hash = $2 WHERE id = $1", [profile.id, pinHash]);
    }

    const { rows: memberships } = await client.query(
      `SELECT h.id, h.name, m.role FROM memberships m
         JOIN households h ON h.id = m.household_id
        WHERE m.user_id = $1 ORDER BY m.joined_at, h.id LIMIT 1`,
      [session.user_id],
    );
    let household = memberships[0];
    if (!household) {
      if (!householdName) throw invalid("Enter a household name to finish setup.");
      const defaults = defaultHouseholdSettings();
      const { rows } = await client.query(
        `INSERT INTO households (name, currency, timezone) VALUES ($1, $2, $3) RETURNING id, name`,
        [householdName, defaults.currency, defaults.timezone],
      );
      household = { ...rows[0], role: "Owner" };
      await client.query(
        "INSERT INTO memberships (household_id, user_id, role) VALUES ($1, $2, 'Owner')",
        [household.id, session.user_id],
      );
      await seedHouseholdData(client, household.id, profile.id);
    } else {
      await client.query(
        `INSERT INTO budget_members
           (id, household_id, profile_id, name, color, avatar, is_primary, role, created_by_profile_id)
         VALUES ($1, $2, $3, $4, '#0EA5E9', '', true, $5, $6)
         ON CONFLICT (household_id, profile_id) WHERE profile_id IS NOT NULL DO NOTHING`,
        [profile.id, household.id, profile.id, profile.name, household.role, profile.id],
      );
    }
    await client.query(
      "UPDATE sessions SET household_id = $2, profile_id = NULL, profile_last_active_at = NULL WHERE id = $1",
      [session.session_id, household.id],
    );
    return { setupComplete: true, needsProfileSelection: true };
  });
  return result;
}

async function authLogout(req, res, all = false) {
  const session = await requireSession(req);
  if (all) {
    await getPool().query("DELETE FROM sessions WHERE user_id = $1", [session.user_id]);
    await getPool().query("DELETE FROM trusted_devices WHERE user_id = $1", [session.user_id]);
    clearCookie(res, TRUST_COOKIE);
  } else {
    await getPool().query("DELETE FROM sessions WHERE id = $1", [session.session_id]);
  }
  clearCookie(res, SESSION_COOKIE);
  return { authenticated: false };
}

async function profilesList(req) {
  const session = await requireSession(req);
  const { rows } = await getPool().query(
    `SELECT id, name, avatar, is_main AS "isMain", default_role AS "defaultRole", (pin_hash IS NOT NULL) AS "hasPin"
       FROM profiles WHERE user_id = $1 ORDER BY is_main DESC, created_at`,
    [session.user_id],
  );
  return { profiles: rows };
}

async function profileSelect(req, body) {
  const session = await requireSession(req);
  await enforceLimit(`profile-select:${session.user_id}`, 30);
  const profileId = uuid(body.profileId, "Profile ID");
  const profilePin = validatePin(body.pin);
  const result = await withTransaction(async (client) => {
    const { rows } = await client.query(
      "SELECT * FROM profiles WHERE id = $1 AND user_id = $2 FOR UPDATE",
      [profileId, session.user_id],
    );
    const profile = rows[0];
    if (!profile) return { invalid: true };
    if (profile.pin_locked_until && profile.pin_locked_until > new Date()) {
      return { locked: true };
    }
    if (!(await verifySecret(profilePin, profile.pin_hash))) {
      await client.query(
        `UPDATE profiles
            SET pin_failed_attempts = CASE
                  WHEN pin_locked_until IS NOT NULL AND pin_locked_until <= now() THEN 1
                  ELSE LEAST(pin_failed_attempts + 1, 5)
                END,
                pin_locked_until = CASE
                  WHEN (CASE
                    WHEN pin_locked_until IS NOT NULL AND pin_locked_until <= now() THEN 1
                    ELSE pin_failed_attempts + 1
                  END) >= 5 THEN now() + interval '5 minutes'
                  ELSE NULL
                END
          WHERE id = $1`,
        [profileId],
      );
      return { invalid: true };
    }
    let householdId = session.household_id;
    const { rows: currentMembership } = householdId
      ? await client.query(
        "SELECT 1 FROM memberships WHERE household_id = $1 AND user_id = $2",
        [householdId, session.user_id],
      )
      : { rows: [] };
    if (!currentMembership[0]) householdId = await selectDefaultHousehold(client, session.user_id);
    if (!householdId) throw new HttpError(409, "Join or create a household first.", "HOUSEHOLD_REQUIRED");
    const { rows: membershipRows } = await client.query(
      "SELECT role FROM memberships WHERE household_id = $1 AND user_id = $2",
      [householdId, session.user_id],
    );
    let profileRole = membershipRows[0]?.role || "Member";
    if (!profile.is_main) {
      const { rows: profileRoleRows } = await client.query(
        "SELECT role FROM household_profiles WHERE household_id = $1 AND profile_id = $2",
        [householdId, profileId],
      );
      profileRole = profileRoleRows[0]?.role || profile.default_role
        || (membershipRows[0]?.role === "Viewer" ? "Viewer" : "Member");
      await client.query(
        `INSERT INTO household_profiles (household_id, profile_id, role)
         VALUES ($1, $2, $3) ON CONFLICT (household_id, profile_id) DO NOTHING`,
        [householdId, profileId, profileRole],
      );
    }
    await client.query(
      `INSERT INTO budget_members
         (id, household_id, profile_id, name, color, avatar, is_primary, role, created_by_profile_id)
       VALUES ($1, $2, $3, $4, '#0EA5E9', '', $5, $6, $7)
       ON CONFLICT (household_id, profile_id) WHERE profile_id IS NOT NULL DO NOTHING`,
      [profileId, householdId, profileId, profile.name, profile.is_main, profileRole, profileId],
    );
    await client.query(
      `UPDATE profiles SET pin_failed_attempts = 0, pin_locked_until = NULL WHERE id = $1`,
      [profileId],
    );
    await client.query(
      "UPDATE sessions SET profile_id = $2, household_id = $3, profile_last_active_at = now() WHERE id = $1",
      [session.session_id, profileId, householdId],
    );
    return { selected: true, profileId, householdId };
  });
  if (result.locked) throw new HttpError(423, "This profile is locked. Try again in 5 minutes.", "PROFILE_LOCKED");
  if (result.invalid) throw new HttpError(401, "Profile PIN is incorrect.", "INVALID_PIN");
  return {
    authenticated: true,
    needsProfileSelection: false,
    currentProfileId: result.profileId,
    currentHouseholdId: result.householdId,
  };
}

async function profileClearSelection(req) {
  const session = await requireSession(req);
  await getPool().query(
    "UPDATE sessions SET profile_id = NULL, profile_last_active_at = NULL WHERE id = $1",
    [session.session_id],
  );
  return { authenticated: true, needsProfileSelection: true, currentProfileId: null };
}

async function profileCreate(req, body) {
  const session = await requireSession(req);
  const context = await requireContext(session);
  if (!context.isMain) throw forbidden();
  const role = body.role ?? "Member";
  if (!["Member", "Viewer"].includes(role)) throw invalid("Profile role must be Member or Viewer.");
  if (roleRank[role] > roleRank[context.role]) throw forbidden();
  const name = text(body.name, "Profile name", { max: 80 });
  const avatar = text(body.avatar ?? "", "Avatar", { min: 0, max: 300 });
  const profilePin = validatePin(body.pin);
  const pinHash = await hashSecret(profilePin);
  const profile = await withTransaction(async (client) => {
    await client.query("SELECT id FROM users WHERE id = $1 FOR UPDATE", [session.user_id]);
    const { rows: countRows } = await client.query(
      "SELECT count(*)::int AS count FROM profiles WHERE user_id = $1",
      [session.user_id],
    );
    if (countRows[0].count >= 20) {
      throw new HttpError(409, "This account already has the maximum number of profiles.", "PROFILE_LIMIT");
    }
    const { rows } = await client.query(
      `INSERT INTO profiles (user_id, name, avatar, is_main, default_role, pin_hash)
       VALUES ($1, $2, $3, false, $4, $5) RETURNING id, name, avatar, is_main AS "isMain", default_role AS "defaultRole"`,
      [session.user_id, name, avatar, role, pinHash],
    );
    await client.query(
      "INSERT INTO household_profiles (household_id, profile_id, role) VALUES ($1, $2, $3)",
      [session.household_id, rows[0].id, role],
    );
    await client.query(
      `INSERT INTO budget_members
         (id, household_id, profile_id, name, color, avatar, is_primary, role, created_by_profile_id)
       VALUES ($1, $2, $3, $4, '#8B5CF6', $5, false, $6, $7)`,
      [rows[0].id, session.household_id, rows[0].id, name, avatar, role, session.profile_id],
    );
    return rows[0];
  });
  return { profile: { ...profile, hasPin: true } };
}

async function profilePinUpdate(req, body) {
  const session = await requireSession(req);
  const context = await requireContext(session);
  const profileId = uuid(body.profileId, "Profile ID");
  const action = body.action ?? "set";
  if (!["set", "reset"].includes(action)) throw invalid("PIN action must be set or reset.");
  if (!context.isMain) throw forbidden();
  const currentPassword = validatePassword(body.password);
  await enforceLimit(`profile-pin-reauth:${session.user_id}`, 10);
  const { rows: userRows } = await getPool().query("SELECT password_hash FROM users WHERE id = $1", [session.user_id]);
  if (!(await verifySecret(currentPassword, userRows[0]?.password_hash))) {
    throw new HttpError(401, "Password reauthentication failed.", "REAUTHENTICATION_FAILED");
  }
  const nextPin = validatePin(body.pin);
  const nextHash = await hashSecret(nextPin);
  const { rowCount } = await getPool().query(
    `UPDATE profiles SET pin_hash = $3, pin_failed_attempts = 0, pin_locked_until = NULL
     WHERE id = $1 AND user_id = $2`,
    [profileId, session.user_id, nextHash],
  );
  if (!rowCount) throw notFound();
  return { updated: true };
}

async function profilePinResetRequest(req, body) {
  const session = await requireSession(req);
  const password = validatePassword(body.password);
  await enforceLimit(`profile-pin-reauth:${session.user_id}`, 10);
  const { rows } = await getPool().query("SELECT password_hash FROM users WHERE id = $1", [session.user_id]);
  if (!(await verifySecret(password, rows[0]?.password_hash))) {
    throw new HttpError(401, "Password reauthentication failed.", "REAUTHENTICATION_FAILED");
  }
  const { rows: profiles } = await getPool().query(
    "SELECT id FROM profiles WHERE user_id = $1 AND is_main",
    [session.user_id],
  );
  if (!profiles[0]) throw notFound();
  await enforceLimit(`profile-pin-reset:${session.user_id}`, 5);
  const challengeId = await startOtp(session.email, "profile_pin_reset", session.user_id, {
    profileId: profiles[0].id,
  });
  return { challengeId };
}

async function profilePinResetVerify(req, body) {
  const session = await requireSession(req);
  const newPin = validatePin(body.newPin);
  const pinHash = await hashSecret(newPin);
  const result = await withTransaction(async (client) => {
    const challenge = await verifyChallenge(client, body.challengeId, body.code, "profile_pin_reset");
    if (challenge.invalidCode) return { invalid: true };
    if (challenge.user_id !== session.user_id || !challenge.payload?.profileId) {
      return { invalid: true };
    }
    const { rowCount } = await client.query(
      `UPDATE profiles SET pin_hash = $3, pin_failed_attempts = 0, pin_locked_until = NULL
        WHERE id = $1 AND user_id = $2 AND is_main`,
      [challenge.payload.profileId, session.user_id, pinHash],
    );
    if (!rowCount) return { invalid: true };
    return { updated: true };
  });
  if (result.invalid) throw new HttpError(400, "The code is invalid or expired. Request a new code.", "INVALID_CODE");
  return { updated: true };
}

async function householdsList(req) {
  const session = await requireSession(req);
  const { rows } = await getPool().query(
    `SELECT h.id, h.name, m.role, h.revision, h.currency, h.timezone,
            COALESCE(h.id = $2, false) AS "isCurrent"
       FROM memberships m JOIN households h ON h.id = m.household_id
      WHERE m.user_id = $1 ORDER BY m.joined_at, h.name`,
    [session.user_id, session.household_id],
  );
  return { households: rows };
}

async function householdMembersList(req) {
  const session = await requireSession(req);
  await requireOwner(session);
  const { rows } = await getPool().query(
    `SELECT m.user_id AS "userId", m.role, u.email, p.name
       FROM memberships m
       JOIN users u ON u.id = m.user_id
       LEFT JOIN profiles p ON p.user_id = m.user_id AND p.is_main
      WHERE m.household_id = $1
      ORDER BY m.joined_at, u.email`,
    [session.household_id],
  );
  return { members: rows };
}

async function householdInvitesList(req) {
  const session = await requireSession(req);
  await requireOwner(session);
  const { rows } = await getPool().query(
    `SELECT id AS "inviteId", email, role, expires_at AS "expiresAt"
       FROM invites
      WHERE household_id = $1 AND accepted_at IS NULL AND cancelled_at IS NULL AND expires_at > now()
      ORDER BY created_at DESC`,
    [session.household_id],
  );
  return { invites: rows };
}

async function householdCreate(req, body) {
  const session = await requireSession(req);
  await enforceLimit(`household-create:${session.user_id}`, 5);
  const householdName = text(body.name, "Household name", { max: 100 });
  const defaults = defaultHouseholdSettings();
  const result = await withTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO households (name, currency, timezone) VALUES ($1, $2, $3) RETURNING id, name`,
      [householdName, defaults.currency, defaults.timezone],
    );
    await client.query(
      "INSERT INTO memberships (household_id, user_id, role) VALUES ($1, $2, 'Owner')",
      [rows[0].id, session.user_id],
    );
    const { rows: profiles } = await client.query(
      "SELECT id FROM profiles WHERE user_id = $1 AND is_main",
      [session.user_id],
    );
    if (!profiles[0]) throw forbidden();
    await seedHouseholdData(client, rows[0].id, profiles[0].id);
    await client.query(
      "UPDATE sessions SET household_id = $2, profile_id = NULL, profile_last_active_at = NULL WHERE id = $1",
      [session.session_id, rows[0].id],
    );
    return rows[0];
  });
  return { household: result };
}

async function householdSwitch(req, body) {
  const session = await requireSession(req);
  const householdId = uuid(body.householdId, "Household ID");
  const { rows } = await getPool().query(
    "SELECT 1 FROM memberships WHERE household_id = $1 AND user_id = $2",
    [householdId, session.user_id],
  );
  if (!rows[0]) throw forbidden();
  await getPool().query(
    "UPDATE sessions SET household_id = $2, profile_id = NULL, profile_last_active_at = NULL WHERE id = $1",
    [session.session_id, householdId],
  );
  return { currentHouseholdId: householdId, needsProfileSelection: true };
}

async function householdInvite(req, body) {
  const session = await requireSession(req);
  await requireOwner(session);
  await enforceLimit(`household-invite:${session.user_id}:${session.household_id}`, 10);
  const targetEmail = validateEmail(body.email);
  const role = body.role;
  if (!["Member", "Viewer"].includes(role)) throw invalid("Invited role must be Member or Viewer.");
  const token = randomToken(32);
  const inviteResult = await withTransaction(async (client) => {
    await assertOwnerInTransaction(client, session);
    const { rows: users } = await client.query("SELECT id FROM users WHERE email = $1", [targetEmail]);
    if (users[0]) {
      const member = await client.query(
        "SELECT 1 FROM memberships WHERE household_id = $1 AND user_id = $2",
        [session.household_id, users[0].id],
      );
      if (member.rows[0]) throw conflict("This person is already a household member.");
    }
    return client.query(
      `INSERT INTO invites (household_id, email, role, token_hash, invited_by, expires_at)
       VALUES ($1, $2, $3, $4, $5, now() + interval '7 days')
       RETURNING id, expires_at`,
      [session.household_id, targetEmail, role, hashToken(token), session.user_id],
    );
  });
  const origin = process.env.APP_ORIGIN || new URL(req.headers.origin).origin;
  const inviteUrl = new URL("/account.html", origin);
  inviteUrl.searchParams.set("invite", token);
  const { sendInvite } = await import("./mailer.js");
  try {
    await sendInvite(targetEmail, inviteUrl.toString(), role);
  } catch {
    await getPool().query("DELETE FROM invites WHERE id = $1 AND accepted_at IS NULL", [inviteResult.rows[0].id]);
    throw new HttpError(503, "Invitation email could not be sent. Please try again later.", "EMAIL_UNAVAILABLE");
  }
  return {
    inviteId: inviteResult.rows[0].id,
    expiresAt: inviteResult.rows[0].expires_at,
    inviteUrl: inviteUrl.toString(),
  };
}

async function householdInviteAccept(req, body) {
  const session = await requireSession(req);
  await enforceLimit(`invite-accept-ip:${getClientAddress(req)}`, 30);
  if (typeof body.token !== "string" || body.token.length < 20 || body.token.length > 200) throw invalid("Invitation token is invalid.");
  const result = await withTransaction(async (client) => {
    const { rows } = await client.query(
      `SELECT * FROM invites WHERE token_hash = $1 FOR UPDATE`,
      [hashToken(body.token)],
    );
    const invite = rows[0];
    if (!invite || invite.cancelled_at || invite.email !== session.email ||
        (!invite.accepted_at && invite.expires_at <= new Date())) {
      throw new HttpError(400, "Invitation is invalid or expired.", "INVALID_INVITE");
    }
    const membership = await client.query(
      "SELECT 1 FROM memberships WHERE household_id = $1 AND user_id = $2",
      [invite.household_id, session.user_id],
    );
    if (invite.accepted_at && !membership.rows[0]) {
      throw new HttpError(400, "Invitation is invalid or expired.", "INVALID_INVITE");
    }
    if (!membership.rows[0]) {
      await client.query(
        "INSERT INTO memberships (household_id, user_id, role) VALUES ($1, $2, $3)",
        [invite.household_id, session.user_id, invite.role],
      );
    }
    const { rows: profiles } = await client.query(
      "SELECT id, name, is_main, default_role FROM profiles WHERE user_id = $1 ORDER BY is_main DESC, created_at",
      [session.user_id],
    );
    for (const profile of profiles) {
      const profileRole = roleRank[profile.default_role] <= roleRank[invite.role]
        ? profile.default_role
        : invite.role;
      if (!profile.is_main) {
        await client.query(
          `INSERT INTO household_profiles (household_id, profile_id, role)
           VALUES ($1, $2, $3) ON CONFLICT (household_id, profile_id) DO NOTHING`,
          [invite.household_id, profile.id, profileRole],
        );
      }
      await client.query(
        `INSERT INTO budget_members
           (id, household_id, profile_id, name, color, avatar, is_primary, role, created_by_profile_id)
         VALUES ($1, $2, $3, $4, '#0EA5E9', '', $5, $6, $7)
         ON CONFLICT (household_id, profile_id) WHERE profile_id IS NOT NULL DO NOTHING`,
        [
          profile.id,
          invite.household_id,
          profile.id,
          profile.name,
          profile.is_main,
          profile.is_main ? invite.role : profileRole,
          profiles.find((item) => item.is_main)?.id ?? profile.id,
        ],
      );
    }
    await client.query("UPDATE invites SET accepted_at = now() WHERE id = $1", [invite.id]);
    await client.query(
      "UPDATE sessions SET household_id = $2, profile_id = NULL, profile_last_active_at = NULL WHERE id = $1",
      [session.session_id, invite.household_id],
    );
    return { householdId: invite.household_id };
  });
  return { accepted: true, currentHouseholdId: result.householdId, needsProfileSelection: true };
}

async function householdInviteCancel(req, body) {
  const session = await requireSession(req);
  await requireOwner(session);
  const inviteId = uuid(body.inviteId, "Invite ID");
  await withTransaction(async (client) => {
    await assertOwnerInTransaction(client, session);
    const { rowCount } = await client.query(
      `UPDATE invites SET cancelled_at = now()
        WHERE id = $1 AND household_id = $2 AND accepted_at IS NULL AND cancelled_at IS NULL`,
      [inviteId, session.household_id],
    );
    if (!rowCount) throw notFound();
  });
  return { cancelled: true };
}

async function householdMemberRemove(req, body) {
  const session = await requireSession(req);
  await requireOwner(session);
  const userId = uuid(body.userId, "User ID");
  if (userId === session.user_id) throw conflict("You cannot remove your own owner membership.");
  await withTransaction(async (client) => {
    await assertOwnerInTransaction(client, session);
    const { rows } = await client.query(
      "SELECT role FROM memberships WHERE household_id = $1 AND user_id = $2 FOR UPDATE",
      [session.household_id, userId],
    );
    if (!rows[0]) throw notFound();
    if (rows[0].role === "Owner") throw conflict("Change this member's role before removing them.");
    await client.query("DELETE FROM memberships WHERE household_id = $1 AND user_id = $2", [session.household_id, userId]);
    await client.query(
      `UPDATE sessions
          SET household_id = NULL, profile_id = NULL, profile_last_active_at = NULL
        WHERE user_id = $1 AND household_id = $2`,
      [userId, session.household_id],
    );
  });
  return { removed: true };
}

async function householdMemberRole(req, body) {
  const session = await requireSession(req);
  await requireOwner(session);
  const userId = uuid(body.userId, "User ID");
  const role = body.role;
  if (!["Owner", "Member", "Viewer"].includes(role)) throw invalid("Role must be Owner, Member, or Viewer.");
  await withTransaction(async (client) => {
    await assertOwnerInTransaction(client, session);
    const { rows } = await client.query(
      "SELECT role FROM memberships WHERE household_id = $1 AND user_id = $2 FOR UPDATE",
      [session.household_id, userId],
    );
    if (!rows[0]) throw notFound();
    if (rows[0].role === "Owner" && role !== "Owner") {
      const { rows: owners } = await client.query(
        `SELECT count(*)::int AS count FROM memberships
          WHERE household_id = $1 AND role = 'Owner'`,
        [session.household_id],
      );
      if (owners[0].count <= 1) throw conflict("A household must have at least one owner.");
    }
    await client.query(
      "UPDATE memberships SET role = $3 WHERE household_id = $1 AND user_id = $2",
      [session.household_id, userId, role],
    );
  });
  return { updated: true };
}

const DATA_TABLES = {
  members: {
    table: "budget_members",
    columns: ["profile_id", "name", "color", "avatar", "is_primary", "role", "visibility"],
    values: (row) => [row.profileId, row.name, row.color, row.avatar, row.isPrimary, row.role, "shared"],
    output: (row) => ({
      id: row.id,
      profileId: row.profile_id,
      name: row.name,
      color: row.color,
      avatar: row.avatar,
      isPrimary: row.is_primary,
      role: row.role,
    }),
    tracksCreator: false,
  },
  categories: {
    table: "categories",
    columns: ["name", "type", "icon", "color", "budget", "sort_order", "visibility"],
    values: (row) => [row.name, row.type, row.icon, row.color, row.budget, row.order, "shared"],
    output: (row) => ({
      id: row.id,
      name: row.name,
      type: row.type,
      icon: row.icon,
      color: row.color,
      budget: row.budget === null ? null : Number(row.budget),
      order: row.sort_order,
    }),
    tracksCreator: false,
  },
  transactions: {
    table: "transactions",
    columns: ["member_id", "category_id", "amount", "transaction_date", "source", "note", "repeat_monthly", "visibility"],
    values: (row) => [row.memberId, row.categoryId, row.amount, row.date, row.source, row.note, row.repeatMonthly, row.visibility],
    output: (row) => ({
      id: row.id,
      memberId: row.member_id,
      categoryId: row.category_id,
      amount: Number(row.amount),
      date: row.transaction_date instanceof Date ? row.transaction_date.toISOString().slice(0, 10) : String(row.transaction_date).slice(0, 10),
      source: row.source,
      note: row.note,
      repeatMonthly: row.repeat_monthly,
      visibility: row.visibility,
      createdByProfileId: row.created_by_profile_id,
    }),
    tracksCreator: true,
  },
  goals: {
    table: "goals",
    columns: ["name", "target", "current", "deadline", "member_id", "visibility"],
    values: (row) => [row.name, row.target, row.current, row.deadline, row.memberId, row.visibility],
    output: (row) => ({
      id: row.id,
      name: row.name,
      target: Number(row.target),
      current: Number(row.current),
      deadline: row.deadline ? (row.deadline instanceof Date ? row.deadline.toISOString().slice(0, 10) : String(row.deadline).slice(0, 10)) : null,
      memberId: row.member_id,
      visibility: row.visibility,
      createdByProfileId: row.created_by_profile_id,
    }),
    tracksCreator: true,
  },
  budgets: {
    table: "budgets",
    columns: ["category_id", "amount", "visibility", "member_id"],
    values: (row) => [row.categoryId, row.amount, row.visibility, row.memberId],
    output: (row) => ({
      id: row.id,
      categoryId: row.category_id,
      amount: Number(row.amount),
      visibility: row.visibility,
      memberId: row.member_id,
      createdByProfileId: row.created_by_profile_id,
    }),
    tracksCreator: true,
  },
};

function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

function comparablePublicRows(rows) {
  return rows.map(({ createdByProfileId, visibility, ...row }) => row);
}

async function loadSnapshot(client, householdId, profileId, lock = false) {
  const { rows: households } = await client.query(
    `SELECT revision, currency, timezone, month_start, theme, family_mode FROM households WHERE id = $1${lock ? " FOR UPDATE" : ""}`,
    [householdId],
  );
  if (!households[0]) throw new HttpError(403, "Household access is no longer available.", "MEMBERSHIP_REVOKED");
  const household = households[0];
  const snapshot = {
    version: 1,
    settings: {
      currency: household.currency,
      timezone: household.timezone,
      monthStart: household.month_start,
      theme: household.theme,
      familyMode: household.family_mode,
    },
    members: [],
    categories: [],
    transactions: [],
    goals: [],
    budgets: [],
    revision: Number(household.revision),
  };
  for (const [key, config] of Object.entries(DATA_TABLES)) {
    const { rows } = await client.query(
      `SELECT * FROM ${config.table}
        WHERE household_id = $1 AND (visibility = 'shared' OR created_by_profile_id = $2)
        ORDER BY created_at, id`,
      [householdId, profileId],
    );
    snapshot[key] = rows.map(config.output);
  }
  return snapshot;
}

async function readHouseholdData(req) {
  const session = await requireSession(req);
  await requireContext(session);
  return loadSnapshot(getPool(), session.household_id, session.profile_id);
}

async function upsertDataRows(client, householdId, profileId, key, rows, currentRows, context) {
  const config = DATA_TABLES[key];
  const currentById = new Map(currentRows.map((row) => [row.id, row]));
  const supplied = new Set();
  for (const row of rows) {
    supplied.add(row.id);
    if (config.tracksCreator && row.createdByProfileId && row.createdByProfileId !== profileId) {
      throw forbidden();
    }
    const stored = currentById.get(row.id);
    const normalized = config.tracksCreator
      ? row
      : Object.fromEntries(
        Object.entries(row).filter(([field]) => field !== "createdByProfileId" && field !== "visibility"),
      );
    if (stored) {
      const currentOutput = config.output(stored);
      const normalizedCurrent = config.tracksCreator
        ? currentOutput
        : Object.fromEntries(
          Object.entries(currentOutput).filter(([field]) => field !== "createdByProfileId" && field !== "visibility"),
        );
      if (canonical(normalized) === canonical(normalizedCurrent)) continue;
      const ownsRow = stored.created_by_profile_id === profileId;
      const ownerCanEditShared = context.role === "Owner" && stored.visibility !== "private";
      if (!ownsRow && !ownerCanEditShared) throw forbidden();
      if (key === "members" && stored.profile_id && row.profileId !== stored.profile_id) throw forbidden();
      if (context.role === "Member" && config.tracksCreator && row.memberId !== context.budgetMemberId) {
        throw forbidden();
      }
      const values = config.values(row);
      const assignments = config.columns.map((column, index) => `${column} = $${index + 3}`).join(", ");
      await client.query(
        `UPDATE ${config.table} SET ${assignments}, updated_at = now()
          WHERE household_id = $1 AND id = $2`,
        [householdId, row.id, ...values],
      );
    } else {
      if (context.role === "Member" && config.tracksCreator && row.memberId !== context.budgetMemberId) {
        throw forbidden();
      }
      if (key === "members" && row.profileId) throw forbidden();
      const values = config.values(row);
      const columns = ["id", "household_id", ...config.columns, "created_by_profile_id"];
      const placeholders = columns.map((_, index) => `$${index + 1}`).join(", ");
      await client.query(
        `INSERT INTO ${config.table} (${columns.join(", ")}) VALUES (${placeholders})`,
        [row.id, householdId, ...values, profileId],
      );
    }
  }

  for (const stored of currentRows) {
    const ownsRow = stored.created_by_profile_id === profileId;
    const ownerCanDeleteShared = context.role === "Owner" && stored.visibility !== "private";
    if ((ownsRow || ownerCanDeleteShared) && !supplied.has(stored.id)) {
      await client.query(
        `DELETE FROM ${config.table} WHERE household_id = $1 AND id = $2`,
        [householdId, stored.id],
      );
    }
  }
}

async function updateHouseholdData(req, body) {
  const session = await requireSession(req);
  const context = await requireContext(session);
  if (context.role === "Viewer") throw forbidden();
  const snapshot = validateSnapshot(body);
  const result = await withTransaction(async (client) => {
    await client.query("SELECT id FROM households WHERE id = $1 FOR UPDATE", [session.household_id]);
    const membership = await client.query(
      "SELECT role FROM memberships WHERE household_id = $1 AND user_id = $2 FOR SHARE",
      [session.household_id, session.user_id],
    );
    if (!membership.rows[0]) throw new HttpError(403, "Household access is no longer available.", "MEMBERSHIP_REVOKED");
    if (context.role === "Viewer") throw forbidden();
    const currentSnapshot = await loadSnapshot(client, session.household_id, session.profile_id);
    if (snapshot.revision !== currentSnapshot.revision) {
      throw conflict("This household data changed elsewhere. Refresh and try again.");
    }
    if (context.role === "Member" && (
      canonical(snapshot.settings) !== canonical(currentSnapshot.settings)
      || canonical(comparablePublicRows(snapshot.members)) !== canonical(comparablePublicRows(currentSnapshot.members))
      || canonical(comparablePublicRows(snapshot.categories)) !== canonical(comparablePublicRows(currentSnapshot.categories))
    )) {
      throw forbidden();
    }

    if (context.role === "Owner") {
      await client.query(
        `UPDATE households
            SET currency = $2, timezone = $3, month_start = $4, theme = $5, family_mode = $6
          WHERE id = $1`,
        [
          session.household_id,
          snapshot.settings.currency,
          snapshot.settings.timezone,
          snapshot.settings.monthStart,
          snapshot.settings.theme,
          snapshot.settings.familyMode,
        ],
      );
    }

    const currentRows = {};
    for (const [key, config] of Object.entries(DATA_TABLES)) {
      const { rows } = await client.query(
        `SELECT * FROM ${config.table} WHERE household_id = $1 FOR UPDATE`,
        [session.household_id],
      );
      currentRows[key] = rows;
    }
    // Delete dependent rows first so omitted own data can be removed without touching another profile's data.
    for (const key of ["transactions", "budgets", "goals", "categories", "members"]) {
      const config = DATA_TABLES[key];
      const ids = new Set(snapshot[key].map((row) => row.id));
      for (const row of currentRows[key]) {
        const ownsRow = row.created_by_profile_id === session.profile_id;
        const ownerCanDeleteShared = context.role === "Owner" && row.visibility !== "private";
        if ((ownsRow || ownerCanDeleteShared) && !ids.has(row.id)) {
          await client.query(`DELETE FROM ${config.table} WHERE household_id = $1 AND id = $2`, [session.household_id, row.id]);
        }
      }
    }
    for (const key of ["members", "categories", "transactions", "goals", "budgets"]) {
      await upsertDataRows(
        client,
        session.household_id,
        session.profile_id,
        key,
        snapshot[key],
        currentRows[key],
        context,
      );
    }
    await client.query("UPDATE households SET revision = revision + 1 WHERE id = $1", [session.household_id]);
    return loadSnapshot(client, session.household_id, session.profile_id);
  });
  return { snapshot: result };
}

async function importHouseholdData(req, body) {
  const session = await requireSession(req);
  const context = await requireContext(session);
  if (context.role === "Viewer") throw forbidden();
  const validated = validateImport(body.snapshot ?? body.data ?? body);
  const result = await withTransaction(async (client) => {
    await client.query("SELECT id FROM households WHERE id = $1 FOR UPDATE", [session.household_id]);
    const { rows: membership } = await client.query(
      "SELECT role FROM memberships WHERE household_id = $1 AND user_id = $2 FOR SHARE",
      [session.household_id, session.user_id],
    );
    if (!membership[0]) throw new HttpError(403, "Household access is no longer available.", "MEMBERSHIP_REVOKED");
    if (membership[0].role === "Viewer") throw forbidden();
    const { rows: categories } = await client.query(
      `SELECT id FROM categories WHERE household_id = $1 AND visibility = 'shared'`,
      [session.household_id],
    );
    const { rows: members } = await client.query(
      `SELECT id FROM budget_members WHERE household_id = $1 AND visibility = 'shared'`,
      [session.household_id],
    );
    const categoryIds = new Set(categories.map((row) => row.id));
    const memberIds = new Set(members.map((row) => row.id));
    const inserted = { transactions: 0, goals: 0, budgets: 0 };
    for (const [key, rows] of Object.entries(validated)) {
      const config = DATA_TABLES[key];
      for (const row of rows) {
        if (row.createdByProfileId && row.createdByProfileId !== session.profile_id) throw forbidden();
        if (context.role === "Member" && row.memberId !== context.budgetMemberId) throw forbidden();
        if ((row.categoryId && !categoryIds.has(row.categoryId)) || (row.memberId && !memberIds.has(row.memberId))) {
          throw invalid("Imported records reference a member or category that is not in this household.");
        }
        const duplicate = await client.query(
          `SELECT 1 FROM ${config.table} WHERE household_id = $1 AND id = $2`,
          [session.household_id, row.id],
        );
        if (duplicate.rows[0]) continue;
        const values = config.values(row);
        const columns = ["id", "household_id", ...config.columns, "created_by_profile_id"];
        const placeholders = columns.map((_, index) => `$${index + 1}`).join(", ");
        await client.query(
          `INSERT INTO ${config.table} (${columns.join(", ")}) VALUES (${placeholders})`,
          [row.id, session.household_id, ...values, session.profile_id],
        );
        inserted[key] += 1;
      }
    }
    if (Object.values(inserted).some((count) => count > 0)) {
      await client.query("UPDATE households SET revision = revision + 1 WHERE id = $1", [session.household_id]);
    }
    return loadSnapshot(client, session.household_id, session.profile_id);
  });
  return { snapshot: result };
}

function routeParts(pathname) {
  return pathname.split("/").filter(Boolean);
}

async function dispatch(req, res, body) {
  const url = new URL(req.url, "http://localhost");
  const path = `/${routeParts(url.pathname).join("/")}`;
  const method = req.method.toUpperCase();
  if (path === "/api/auth/signup" && method === "POST") return authSignup(req, res, body);
  if (path === "/api/auth/verify-email" && method === "POST") return authVerifyEmail(body, res);
  if (path === "/api/auth/login" && method === "POST") return authLogin(req, res, body);
  if (path === "/api/auth/verify-login" && method === "POST") return authVerifyLogin(body, res);
  if (path === "/api/auth/resend" && method === "POST") return authResend(req, body);
  if (path === "/api/auth/forgot-password" && method === "POST") return authForgotPassword(req, body);
  if (path === "/api/auth/reset-password" && method === "POST") return authResetPassword(body);
  if (path === "/api/auth/session" && method === "GET") return authSession(req);
  if (path === "/api/auth/logout" && method === "POST") return authLogout(req, res);
  if (path === "/api/auth/logout-all" && method === "POST") return authLogout(req, res, true);

  if (path === "/api/account/setup" && method === "POST") return accountSetup(req, body);
  if (path === "/api/profiles" && method === "GET") return profilesList(req);
  if (path === "/api/profiles" && method === "POST") return profileCreate(req, body);
  if (path === "/api/profiles/select" && method === "POST") return profileSelect(req, body);
  if (path === "/api/profiles/clear-selection" && method === "POST") return profileClearSelection(req);
  if (path === "/api/profiles/pin" && method === "POST") return profilePinUpdate(req, body);
  if (path === "/api/profiles/pin/reset/request" && method === "POST") return profilePinResetRequest(req, body);
  if (path === "/api/profiles/pin/reset/verify" && method === "POST") return profilePinResetVerify(req, body);

  if (path === "/api/households" && method === "GET") return householdsList(req);
  if (path === "/api/households" && method === "POST") return householdCreate(req, body);
  if (path === "/api/households/members" && method === "GET") return householdMembersList(req);
  if (path === "/api/households/invites" && method === "GET") return householdInvitesList(req);
  if (path === "/api/households/switch" && method === "POST") return householdSwitch(req, body);
  if (path === "/api/households/invites" && method === "POST") return householdInvite(req, body);
  if (path === "/api/households/invites/accept" && method === "POST") return householdInviteAccept(req, body);
  if (path === "/api/households/invites/cancel" && method === "POST") return householdInviteCancel(req, body);
  if (path === "/api/households/members/remove" && method === "POST") return householdMemberRemove(req, body);
  if (path === "/api/households/members/role" && method === "POST") return householdMemberRole(req, body);

  if (path === "/api/data" && method === "GET") {
    const snapshot = await readHouseholdData(req);
    return { snapshot };
  }
  if (path === "/api/data" && method === "PUT") return updateHouseholdData(req, body);
  if (path === "/api/data/import" && method === "POST") return importHouseholdData(req, body);
  if (path === "/api/data/export" && method === "POST") {
    const snapshot = await readHouseholdData(req);
    return { snapshot };
  }
  throw notFound();
}

export async function handleRequest(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  try {
    if (!["GET", "HEAD", "POST", "PUT", "DELETE", "PATCH"].includes(req.method.toUpperCase())) {
      res.setHeader("Allow", "GET, POST, PUT");
      throw new HttpError(405, "Method not allowed.", "METHOD_NOT_ALLOWED");
    }
    if (!["GET", "HEAD"].includes(req.method.toUpperCase()) && !originAllowed(req)) {
      throw new HttpError(403, "Request origin is not allowed.", "INVALID_ORIGIN");
    }
    const body = ["GET", "HEAD"].includes(req.method.toUpperCase()) ? {} : await readBody(req);
    const data = await dispatch(req, res, body);
    res.statusCode = 200;
    res.end(JSON.stringify(data));
  } catch (error) {
    const databaseErrorStatus = {
      "23503": 409,
      "23505": 409,
      "23514": 400,
    }[error.code];
    const status = error instanceof HttpError ? error.status : (databaseErrorStatus || 500);
    if (status >= 500) console.error("API request failed", { code: error.code || "INTERNAL_ERROR" });
    res.statusCode = status;
    res.end(JSON.stringify({
      error: status >= 500
        ? "The request could not be completed."
        : error instanceof HttpError
          ? error.message
          : status === 409
            ? "The requested change conflicts with existing household data."
            : "The request contains invalid data.",
      code: error instanceof HttpError ? error.code : status === 500 ? "INTERNAL_ERROR" : "DATA_CONSTRAINT",
    }));
  }
}
