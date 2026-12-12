// One-time bootstrap script (run manually or via emulator)
// Creates the first Super Admin with username/password

import * as admin from "firebase-admin";
import * as bcrypt from "bcryptjs";

admin.initializeApp();
const db = admin.firestore();

async function bootstrapSuperAdmin() {
  const username = "superadmin";
  const password = "CHANGE_ME_IMMEDIATELY"; // Change this
  const passwordHash = await bcrypt.hash(password, 10);

  const ref = db.collection("admins").doc("superadmin-bootstrap");
  await ref.set({
    uid: ref.id,
    username,
    passwordHash,
    label: "Super Administrateur",
    role: "superadmin",
    status: "active",
    quotaBytesLimit: -1,
    quotaBytesUsed: 0,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  });

  console.log("Super Admin bootstrapped. Username:", username);
  console.log("IMPORTANT: Change the password immediately after first login.");
}

bootstrapSuperAdmin().catch(console.error);
