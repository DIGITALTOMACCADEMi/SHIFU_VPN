import * as functions from "firebase-functions";
import * as admin from "firebase-admin";
import * as bcrypt from "bcryptjs";

admin.initializeApp();
const db = admin.firestore();

/**
 * SHIFU VPN — Cloud Functions (Phase 2)
 * - Auth custom tokens for Super Admin & Resellers (username/password)
 * - Token creation with atomic quota checks
 * - Token validation for client app
 * - Reseller panel management
 */

// Helper: generate opaque token
function generateOpaqueToken(length = 32): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let result = "SHIFU_";
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

// === AUTH: Login Super Admin or Reseller with username/password ===
export const loginWithUsernamePassword = functions.https.onCall(async (data) => {
  const { username, password } = data;
  if (!username || !password) {
    throw new functions.https.HttpsError("invalid-argument", "Username and password required");
  }

  // Look up in admins collection (by username field)
  const adminsSnap = await db.collection("admins").where("username", "==", username).limit(1).get();
  if (adminsSnap.empty) {
    throw new functions.https.HttpsError("not-found", "Invalid credentials");
  }

  const adminDoc = adminsSnap.docs[0];
  const adminData = adminDoc.data();

  if (adminData.status !== "active") {
    throw new functions.https.HttpsError("permission-denied", "Account suspended");
  }

  const passwordValid = await bcrypt.compare(password, adminData.passwordHash || "");
  if (!passwordValid) {
    throw new functions.https.HttpsError("unauthenticated", "Invalid credentials");
  }

  // Issue custom token with claims
  const customToken = await admin.auth().createCustomToken(adminDoc.id, {
    role: adminData.role,
    username: adminData.username,
    panelId: adminData.panelId || null,
  });

  return { customToken, role: adminData.role, uid: adminDoc.id };
});

// === Create Reseller (Super Admin only) ===
export const createReseller = functions.https.onCall(async (data, context) => {
  if (!context.auth?.token.role || context.auth.token.role !== "superadmin") {
    throw new functions.https.HttpsError("permission-denied", "Super Admin only");
  }

  const { name, username, password, quotaGb, expiryDate, maxTokens, maxClients, description } = data;

  // Check uniqueness
  const existing = await db.collection("admins").where("username", "==", username).limit(1).get();
  if (!existing.empty) {
    throw new functions.https.HttpsError("already-exists", "Username already taken");
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const slug = name.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12) + "-" + Math.random().toString(36).slice(2, 8).toUpperCase();
  const panelId = db.collection("reseller_panels").doc().id;

  const resellerRef = db.collection("admins").doc();
  const panelRef = db.collection("reseller_panels").doc(panelId);

  await db.runTransaction(async (tx) => {
    tx.set(resellerRef, {
      uid: resellerRef.id,
      username,
      passwordHash,
      label: name,
      role: "reseller",
      status: "active",
      panelId,
      quotaBytesLimit: quotaGb * 1024 * 1024 * 1024,
      quotaBytesUsed: 0,
      maxTokens: maxTokens || 50,
      maxClients: maxClients || 0,
      expiryDate: admin.firestore.Timestamp.fromDate(new Date(expiryDate)),
      createdBy: context.auth!.uid,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    tx.set(panelRef, {
      panelId,
      slug,
      ownerUid: resellerRef.id,
      name,
      status: "active",
      url: `/reseller/${slug}`,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  });

  return {
    success: true,
    panelId,
    slug,
    url: `/reseller/${slug}`,
    username,
  };
});

// === Validate token for client app (opaque) ===
export const validateToken = functions.https.onCall(async (data) => {
  const { token, deviceId } = data;
  if (!token || !deviceId) {
    throw new functions.https.HttpsError("invalid-argument", "token and deviceId required");
  }

  const tokenSnap = await db.collection("access_tokens").where("token", "==", token).limit(1).get();
  if (tokenSnap.empty) {
    return { valid: false, reason: "not_found" };
  }

  const tokenDoc = tokenSnap.docs[0];
  const t = tokenDoc.data();

  if (t.status !== "active") return { valid: false, reason: "suspended" };
  if (t.expiryDate && t.expiryDate.toDate() < new Date()) return { valid: false, reason: "expired" };
  if (t.quotaBytes && t.consumedBytes >= t.quotaBytes) return { valid: false, reason: "quota_exhausted" };

  // Device association logic (simplified for Phase 2)
  // In full version: check max devices, associate if new, etc.

  return {
    valid: true,
    tokenId: tokenDoc.id,
    name: t.name,
    type: t.type,
    quotaBytes: t.quotaBytes,
    consumedBytes: t.consumedBytes || 0,
    expiryDate: t.expiryDate,
    maxDevices: t.maxDevices,
    maxSimultaneous: t.maxSimultaneous,
  };
});

// Placeholder for more functions (createToken, consumeQuota, etc.)
export const createToken = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError("unauthenticated", "Authentication required");
  }

  const { name, type, quotaGb, expiryDate, maxDevices, maxSimultaneous, userId } = data;
  const ownerUid = context.auth.uid;
  const role = context.auth.token.role;

  if (!name || !type || quotaGb === undefined) {
    throw new functions.https.HttpsError("invalid-argument", "name, type and quotaGb required");
  }

  const quotaBytes = Math.round(Number(quotaGb) * 1024 * 1024 * 1024);
  const tokenValue = generateOpaqueToken();

  const tokenRef = db.collection("access_tokens").doc();

  await db.runTransaction(async (tx) => {
    // Check reseller quota if applicable
    if (role === "reseller") {
      const adminRef = db.collection("admins").doc(ownerUid);
      const adminSnap = await tx.get(adminRef);
      if (!adminSnap.exists) throw new functions.https.HttpsError("not-found", "Reseller not found");
      const adminData = adminSnap.data()!;
      const used = adminData.quotaBytesUsed || 0;
      const limit = adminData.quotaBytesLimit || 0;
      if (limit >= 0 && used + quotaBytes > limit) {
        throw new functions.https.HttpsError("failed-precondition", "Quota insuffisant");
      }
      tx.update(adminRef, {
        quotaBytesUsed: used + quotaBytes,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    }

    tx.set(tokenRef, {
      token: tokenValue,
      name,
      type, // individual | shared
      ownerUid,
      ownerRole: role,
      quotaBytes,
      consumedBytes: 0,
      expiryDate: expiryDate ? admin.firestore.Timestamp.fromDate(new Date(expiryDate)) : null,
      maxDevices: maxDevices || 1,
      maxSimultaneous: maxSimultaneous || 1,
      userId: userId || null,
      status: "active",
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  });

  return {
    success: true,
    token: tokenValue,
    tokenId: tokenRef.id,
  };
});

// === Suspend / Reactivate token ===
export const suspendToken = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError("unauthenticated", "Authentication required");
  }

  const { tokenId, action } = data; // action: "suspend" | "reactivate"
  if (!tokenId || !action) {
    throw new functions.https.HttpsError("invalid-argument", "tokenId and action required");
  }

  const tokenRef = db.collection("access_tokens").doc(tokenId);
  const tokenSnap = await tokenRef.get();
  if (!tokenSnap.exists) {
    throw new functions.https.HttpsError("not-found", "Token not found");
  }

  const tokenData = tokenSnap.data()!;
  const isOwner = tokenData.ownerUid === context.auth.uid;
  const isSuper = context.auth.token.role === "superadmin";

  if (!isOwner && !isSuper) {
    throw new functions.https.HttpsError("permission-denied", "Not authorized");
  }

  const newStatus = action === "suspend" ? "suspended" : "active";
  await tokenRef.update({
    status: newStatus,
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  });

  return { success: true, status: newStatus };
});
