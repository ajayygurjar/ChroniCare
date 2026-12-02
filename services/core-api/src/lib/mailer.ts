import nodemailer from 'nodemailer';
import type { Env } from '../config/env.js';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
}

export interface Mailer {
  send(message: MailMessage): Promise<void>;
}

interface MailLog {
  info(obj: object, msg: string): void;
  warn(obj: object, msg: string): void;
}

// Sends through SMTP when SMTP_URL is set. Without it nothing is sent: development prints the email
// (reset links included) so the flow can be tried locally, while production only notes that an email
// was dropped, because a reset link in a log is as good as a password.
export function createMailer(
  env: Pick<Env, 'NODE_ENV' | 'MAIL_FROM'> & { SMTP_URL?: string | undefined },
  log: MailLog,
): Mailer & { delivers: boolean } {
  if (env.SMTP_URL) {
    const transport = nodemailer.createTransport(env.SMTP_URL);
    return {
      delivers: true,
      async send(message) {
        await transport.sendMail({ from: env.MAIL_FROM, ...message });
      },
    };
  }

  const printBody = env.NODE_ENV !== 'production';
  return {
    delivers: false,
    send(message) {
      if (printBody) {
        log.info({ email: message }, 'Email not sent because SMTP_URL is not set. Here is what it would say');
      } else {
        log.warn({ subject: message.subject }, 'Email not sent: SMTP_URL is not set');
      }
      return Promise.resolve();
    },
  };
}
