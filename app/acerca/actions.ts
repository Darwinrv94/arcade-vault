"use server";

import { Resend } from "resend";
import { CONTACT_LIMITS, type ContactInput, type ContactResult } from "@/lib/contact";

const DEFAULT_FROM = "Arcade Vault <onboarding@resend.dev>";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ERR_EMPTY = "COMPLETA TODOS LOS CAMPOS.";
const ERR_EMAIL = "CORREO ELECTRÓNICO NO VÁLIDO.";
const ERR_LENGTH = "MENSAJE DEMASIADO LARGO.";
const ERR_SEND = "NO PUDIMOS ENVIAR EL MENSAJE. INTÉNTALO MÁS TARDE.";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Server Actions receive untrusted input: coerce anything that is not a string.
function str(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function buildHtml(name: string, email: string, msg: string): string {
  const n = escapeHtml(name);
  const e = escapeHtml(email);
  const m = escapeHtml(msg).replace(/\r?\n/g, "<br>");
  const label =
    "font-family:'Courier New',monospace;font-size:11px;letter-spacing:2px;color:#ff006e;padding:0 0 6px;";
  const value =
    "font-family:'Courier New',monospace;font-size:14px;line-height:1.6;color:#e6e6f0;padding:0 0 20px;";

  return `<!doctype html>
<html lang="es"><body style="margin:0;padding:0;background:#0a0a0f;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0a0a0f;padding:32px 16px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#12121a;border:1px solid #00f5ff;">
<tr><td style="padding:20px 24px;border-bottom:1px solid #2a2a3a;font-family:'Courier New',monospace;font-size:18px;font-weight:700;letter-spacing:3px;color:#00f5ff;">
ARCADE <span style="color:#ff006e;">VAULT</span>
<div style="font-size:11px;font-weight:400;letter-spacing:2px;color:#8a8aa0;padding-top:6px;">&gt; NUEVO MENSAJE DE CONTACTO</div>
</td></tr>
<tr><td style="padding:24px;">
<div style="${label}">NOMBRE</div>
<div style="${value}">${n}</div>
<div style="${label}">CORREO ELECTRÓNICO</div>
<div style="${value}"><a href="mailto:${e}" style="color:#00f5ff;">${e}</a></div>
<div style="${label}">MENSAJE</div>
<div style="${value}">${m}</div>
</td></tr>
<tr><td style="padding:14px 24px;border-top:1px solid #2a2a3a;font-family:'Courier New',monospace;font-size:10px;letter-spacing:2px;color:#5a5a70;">
RESPONDE A ESTE CORREO PARA CONTESTAR A ${n.toUpperCase()}.
</td></tr>
</table>
</td></tr>
</table>
</body></html>`;
}

function buildText(name: string, email: string, msg: string): string {
  return [
    "ARCADE VAULT — NUEVO MENSAJE DE CONTACTO",
    "",
    `NOMBRE: ${name}`,
    `CORREO ELECTRÓNICO: ${email}`,
    "",
    "MENSAJE:",
    msg,
  ].join("\n");
}

export async function sendContactMessage(input: ContactInput): Promise<ContactResult> {
  const name = str(input?.name).trim();
  const email = str(input?.email).trim();
  const msg = str(input?.msg).trim();
  const website = str(input?.website);

  // Honeypot filled: pretend success, send nothing.
  if (website.trim() !== "") return { ok: true, name };

  if (!name || !email || !msg) return { ok: false, error: ERR_EMPTY };
  if (
    name.length > CONTACT_LIMITS.name ||
    email.length > CONTACT_LIMITS.email ||
    msg.length > CONTACT_LIMITS.msg
  ) {
    return { ok: false, error: ERR_LENGTH };
  }
  if (!EMAIL_RE.test(email)) return { ok: false, error: ERR_EMAIL };

  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.CONTACT_TO_EMAIL;
  const from = process.env.CONTACT_FROM_EMAIL || DEFAULT_FROM;
  if (!apiKey || !to) {
    console.error("[contact] Missing RESEND_API_KEY or CONTACT_TO_EMAIL");
    return { ok: false, error: ERR_SEND };
  }

  // Strip CR/LF so the name cannot inject headers through the subject.
  const subjectName = name.replace(/[\r\n]+/g, " ");

  try {
    const resend = new Resend(apiKey);
    const { error } = await resend.emails.send({
      from,
      to,
      replyTo: email,
      subject: `[Arcade Vault] Mensaje de ${subjectName}`,
      html: buildHtml(name, email, msg),
      text: buildText(name, email, msg),
    });
    if (error) {
      console.error("[contact] Resend error:", error);
      return { ok: false, error: ERR_SEND };
    }
  } catch (err) {
    console.error("[contact] Resend request failed:", err);
    return { ok: false, error: ERR_SEND };
  }

  return { ok: true, name };
}
