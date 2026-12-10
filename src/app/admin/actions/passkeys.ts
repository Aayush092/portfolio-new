"use server";

import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { z } from "zod";
import { logActivity } from "@/lib/activity";
import { isLimited, limitKey, recordAttempt } from "@/lib/auth/rate-limit";
import { assertUser, createSession, requestMeta } from "@/lib/auth/session";
import { guessPasskeyName, relyingParty, saveChallenge, takeChallenge } from "@/lib/auth/webauthn";
import { db } from "@/lib/db";
import { getPublishedSite } from "@/lib/site/store";
import { run } from "./_util";

export type PasskeyDTO = { id: string; name: string; createdAt: string; lastUsedAt: string | null; backedUp: boolean };

export async function listPasskeys(): Promise<PasskeyDTO[]> {
  const user = await assertUser();
  const rows = await db.passkey.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" } });
  return rows.map((p) => ({ id: p.id, name: p.name, createdAt: p.createdAt.toISOString(), lastUsedAt: p.lastUsedAt?.toISOString() ?? null, backedUp: p.backedUp }));
}

/** Step 1 of adding a passkey: options for the browser's "create a passkey" prompt. */
export async function passkeyRegistrationOptions() {
  return run(async () => {
    const user = await assertUser();
    const { rpID } = await relyingParty();
    const [site, existing] = await Promise.all([getPublishedSite(), db.passkey.findMany({ where: { userId: user.id }, select: { id: true, transports: true } })]);
    const options = await generateRegistrationOptions({
      rpName: `${site.profile.name || "Portfolio"} admin`,
      rpID,
      userName: user.email,
      userDisplayName: user.name,
      userID: new TextEncoder().encode(user.id),
      attestationType: "none",
      excludeCredentials: existing.map((p) => ({ id: p.id, transports: p.transports })),
      authenticatorSelection: { residentKey: "required", userVerification: "required" },
    });
    await saveChallenge(options.challenge, "register", user.id);
    return options;
  });
}

/** Step 2 of adding a passkey: checks what the browser made and stores the public key. */
export async function verifyPasskeyRegistration(response: RegistrationResponseJSON, name: string) {
  return run(async () => {
    const user = await assertUser();
    const challenge = await takeChallenge("register", user.id);
    if (!challenge) throw new Error("That took too long. Try adding the passkey again.");
    const { rpID, origin } = await relyingParty();
    const result = await verifyRegistrationResponse({ response, expectedChallenge: challenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true });
    if (!result.verified) throw new Error("The passkey couldn't be verified. Try again.");
    const info = result.registrationInfo;
    const { userAgent } = await requestMeta();
    const label = z.string().trim().max(60).parse(name) || guessPasskeyName(userAgent);
    await db.passkey.create({
      data: {
        id: info.credential.id,
        userId: user.id,
        publicKey: Buffer.from(info.credential.publicKey),
        counter: info.credential.counter,
        transports: info.credential.transports ?? [],
        deviceType: info.credentialDeviceType,
        backedUp: info.credentialBackedUp,
        name: label,
      },
    });
    await logActivity(user.id, "Added a passkey", label);
    return null;
  });
}

export async function renamePasskey(id: string, name: string) {
  return run(async () => {
    const user = await assertUser();
    const label = z.string().trim().min(1, "Give the passkey a name").max(60).parse(name);
    await db.passkey.updateMany({ where: { id, userId: user.id }, data: { name: label } });
    return null;
  });
}

export async function deletePasskey(id: string) {
  return run(async () => {
    const user = await assertUser();
    const row = await db.passkey.findFirst({ where: { id, userId: user.id } });
    if (!row) throw new Error("That passkey no longer exists.");
    await db.passkey.delete({ where: { id } });
    await logActivity(user.id, "Removed a passkey", row.name);
    return null;
  });
}

/** Sign-in step 1: a challenge for any passkey this site knows (the browser lists the choices). */
export async function passkeyLoginOptions() {
  return run(async () => {
    const { ip } = await requestMeta();
    if (await isLimited(limitKey("passkey", ip))) throw new Error("Too many attempts. Wait 15 minutes and try again.");
    const { rpID } = await relyingParty();
    const options = await generateAuthenticationOptions({ rpID, userVerification: "required" });
    await saveChallenge(options.challenge, "login");
    return options;
  });
}

/** Sign-in step 2: checks the signed challenge against the stored public key, then signs in. */
export async function verifyPasskeyLogin(response: AuthenticationResponseJSON) {
  return run(async () => {
    const { ip } = await requestMeta();
    const key = limitKey("passkey", ip);
    if (await isLimited(key)) throw new Error("Too many attempts. Wait 15 minutes and try again.");
    const challenge = await takeChallenge("login");
    if (!challenge) throw new Error("That took too long. Try signing in again.");
    const passkey = await db.passkey.findUnique({ where: { id: response.id } });
    if (!passkey) {
      await recordAttempt(key, false);
      throw new Error("This passkey isn't set up for this site. Sign in with your password, then add it in Settings.");
    }
    const { rpID, origin } = await relyingParty();
    const result = await verifyAuthenticationResponse({
      response,
      expectedChallenge: challenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      requireUserVerification: true,
      credential: { id: passkey.id, publicKey: new Uint8Array(passkey.publicKey), counter: passkey.counter, transports: passkey.transports },
    }).catch(() => ({ verified: false as const, authenticationInfo: null }));
    await recordAttempt(key, result.verified);
    if (!result.verified || !result.authenticationInfo) throw new Error("That passkey couldn't be verified. Try again.");
    await db.passkey.update({ where: { id: passkey.id }, data: { counter: result.authenticationInfo.newCounter, lastUsedAt: new Date() } });
    // A passkey proves both the device and the person (biometrics or PIN), so it replaces the two-step code.
    await createSession(passkey.userId, { verified: true });
    await db.user.update({ where: { id: passkey.userId }, data: { lastLoginAt: new Date() } });
    await logActivity(passkey.userId, "Signed in", "With a passkey");
    return null;
  });
}
