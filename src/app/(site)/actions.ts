"use server";

import { createHash } from "node:crypto";
import { after } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requestMeta } from "@/lib/auth/session";
import { bodyHash, formSeconds, issueFormToken, scoreMessage, SPAM_THRESHOLD, tooFast } from "@/lib/spam";
import { getPublishedSite } from "@/lib/site/store";

export type ContactState = {
  status: "idle" | "ok" | "error";
  message?: string;
  errors?: Partial<Record<"name" | "email" | "body", string>>;
  values?: { name: string; email: string; body: string };
};

const schema = z.object({
  name: z.string().trim().min(1, "Add your name").max(100, "Keep your name under 100 characters"),
  email: z.string().trim().email("Enter an email address I can reply to"),
  body: z.string().trim().min(10, "Tell me a little more, at least a sentence").max(5000, "Keep the message under 5,000 characters"),
  timing: z.string().trim().max(60).optional(),
  budget: z.string().trim().max(60).optional(),
});

async function notify(name: string, email: string, body: string) {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.NOTIFY_EMAIL_TO;
  const from = process.env.NOTIFY_EMAIL_FROM;
  if (!key || !to || !from) return;
  try {
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to, reply_to: email, subject: `New message from ${name}`, text: `${name} <${email}>\n\n${body}` }),
      signal: AbortSignal.timeout(5000),
    });
  } catch (err) {
    console.warn("[contact] Notification email failed:", (err as Error).message);
  }
}

/** A signed timestamp for the contact form, fetched when the form opens. */
export async function contactFormToken() {
  return issueFormToken();
}

export async function sendMessage(_prev: ContactState, form: FormData): Promise<ContactState> {
  const site = await getPublishedSite();
  if (!site.features.contactForm) return { status: "error", message: "The contact form is turned off. Email me instead." };

  const values = {
    name: String(form.get("name") ?? ""),
    email: String(form.get("email") ?? ""),
    body: String(form.get("body") ?? ""),
  };

  // Bot traps, answered with a fake success so bots learn nothing: a hidden field people never
  // fill in, and a server-signed token that proves the form was open for a few seconds.
  if (String(form.get("website") ?? "")) return { status: "ok" };
  const seconds = formSeconds(String(form.get("ft") ?? ""));
  if (seconds === null || tooFast(seconds)) return { status: "ok" };

  const parsed = schema.safeParse({
    ...values,
    timing: String(form.get("timing") ?? "") || undefined,
    budget: String(form.get("budget") ?? "") || undefined,
  });
  if (!parsed.success) {
    const errors: ContactState["errors"] = {};
    for (const issue of parsed.error.issues) {
      const k = issue.path[0] as "name" | "email" | "body";
      if (!errors[k]) errors[k] = issue.message;
    }
    return { status: "error", message: "Check the highlighted fields.", errors, values };
  }

  const { ip, userAgent } = await requestMeta();
  const ipHash = ip ? createHash("sha256").update(`${process.env.ANALYTICS_SALT ?? ""}|${ip}`).digest("hex").slice(0, 32) : null;
  const hash = bodyHash(parsed.data.body);
  const since = (ms: number) => ({ gte: new Date(Date.now() - ms) });
  const [hour, day, repeats] = await Promise.all([
    ipHash ? db.message.count({ where: { ipHash, createdAt: since(3600_000) } }) : 0,
    ipHash ? db.message.count({ where: { ipHash, createdAt: since(86400_000) } }) : 0,
    db.message.count({ where: { bodyHash: hash, createdAt: since(30 * 86400_000) } }),
  ]);
  if (hour >= 5 || day >= 15) return { status: "error", message: "You have sent several messages recently. Email me directly instead.", values };

  const blockedWords = site.features.spamWords.split(",");
  const verdict = scoreMessage(parsed.data, { blockedWords, repeats });
  const spam = verdict.score >= SPAM_THRESHOLD;

  await db.message.create({
    data: {
      ...parsed.data,
      timing: parsed.data.timing ?? null,
      budget: parsed.data.budget ?? null,
      ipHash,
      userAgent,
      bodyHash: hash,
      spamScore: verdict.score,
      spamReason: verdict.reasons.join(" · ") || null,
      status: spam ? "SPAM" : "NEW",
    },
  });
  // Spam is kept for review but never emailed. The message is already saved, so the visitor gets
  // their confirmation without waiting for the email service.
  if (!spam) after(() => notify(parsed.data.name, parsed.data.email, parsed.data.body));
  return { status: "ok", message: site.contact.successMessage };
}
