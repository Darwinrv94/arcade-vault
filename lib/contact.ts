// Contact form contract shared by the client form and the Server Action.
// No secrets here: this module is safe to import from client components.

export const CONTACT_LIMITS = { name: 80, email: 254, msg: 2000 } as const;

export interface ContactInput {
  name: string;
  email: string;
  msg: string;
  website: string; // honeypot, must arrive empty
}

export type ContactResult =
  | { ok: true; name: string } // trimmed name, shown in the success terminal
  | { ok: false; error: string }; // ready-to-display message
