// Mail transport interface plus the two implementations: Postmark
// (production) and a logging transport (development).

export interface OutgoingEmail {
  to: string;
  subject: string;
  text: string;
  html: string;
  /** Postmark tag, e.g. "verify" — groups messages in their dashboard. */
  tag: string;
  /** Echoed back in delivery webhooks. */
  metadata: Record<string, string>;
}

export type SendResult =
  | { ok: true; messageId: string }
  /** `permanent`: retrying can't help (bad address, inactive recipient). */
  | { ok: false; permanent: boolean; error: string };

export interface Mailer {
  send(email: OutgoingEmail): Promise<SendResult>;
}

// Postmark error codes that mean "this recipient will never work".
// https://postmarkapp.com/developer/api/overview#error-codes
const PERMANENT_POSTMARK_CODES = new Set([300, 406]);

export function createPostmarkMailer(options: {
  token: string;
  from: string;
  messageStream: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}): Mailer {
  const fetchImpl = options.fetchImpl ?? fetch;
  return {
    async send(email) {
      let response: Response;
      try {
        response = await fetchImpl('https://api.postmarkapp.com/email', {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'X-Postmark-Server-Token': options.token,
          },
          body: JSON.stringify({
            From: options.from,
            To: email.to,
            Subject: email.subject,
            TextBody: email.text,
            HtmlBody: email.html,
            Tag: email.tag,
            Metadata: email.metadata,
            MessageStream: options.messageStream,
            TrackOpens: true,
          }),
          signal: AbortSignal.timeout(options.timeoutMs ?? 15_000),
        });
      } catch (error) {
        return { ok: false, permanent: false, error: `network: ${(error as Error).message}` };
      }

      const body = (await response.json().catch(() => ({}))) as { MessageID?: string; ErrorCode?: number; Message?: string };
      if (response.ok && body.ErrorCode === 0 && body.MessageID) return { ok: true, messageId: body.MessageID };
      const code = body.ErrorCode ?? -1;
      return {
        ok: false,
        permanent: PERMANENT_POSTMARK_CODES.has(code),
        error: `postmark ${response.status} code=${code}: ${body.Message ?? 'unknown error'}`,
      };
    },
  };
}

/** Development transport: prints the email (including links) to the server log. */
export function createLogMailer(log: (line: string) => void = console.info): Mailer {
  let counter = 0;
  return {
    async send(email) {
      counter += 1;
      log(`\n[mail:log] to=${email.to} tag=${email.tag}\n[mail:log] subject: ${email.subject}\n${email.text}\n`);
      return { ok: true, messageId: `log-${Date.now()}-${counter}` };
    },
  };
}
