"use server";

import { createHash } from "node:crypto";
import { z } from "zod";
import { db } from "@/lib/db";
import { requestMeta } from "@/lib/auth/session";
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

export async function sendMessage(_prev: ContactState, form: FormData): Promise<ContactState> {
  const site = await getPublishedSite();
  if (!site.features.contactForm) return { status: "error", message: "The contact form is turned off. Email me instead." };

  const values = {
    name: String(form.get("name") ?? ""),
    email: String(form.get("email") ?? ""),
    body: String(form.get("body") ?? ""),
  };

  // Spam traps: a hidden field people never fill in, and a minimum time on the form.
  if (String(form.get("website") ?? "")) return { status: "ok" };
  const started = Number(form.get("t") ?? 0);
  if (!started || Date.now() - started < 2500) return { status: "ok" };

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
  if (ipHash) {
    const recent = await db.message.count({ where: { ipHash, createdAt: { gte: new Date(Date.now() - 3600_000) } } });
    if (recent >= 5) return { status: "error", message: "You have sent several messages in the last hour. Email me directly instead.", values };
  }

  await db.message.create({
    data: { ...parsed.data, timing: parsed.data.timing ?? null, budget: parsed.data.budget ?? null, ipHash, userAgent },
  });
  await notify(parsed.data.name, parsed.data.email, parsed.data.body);
  return { status: "ok", message: site.contact.successMessage };
}
