import { simpleParser } from 'mailparser';
import { SMTPServer } from 'smtp-server';
import { MAIL_PORT } from './env.js';

// A fake mail server the API sends to during the run (SMTP_URL in playwright.config.js). It keeps every
// email in memory so a test can open the link inside, the same way a person would from their inbox.
export async function startMailbox() {
  const inbox = [];
  const waiting = new Set();

  const server = new SMTPServer({
    authOptional: true,
    disabledCommands: ['STARTTLS'], // plain SMTP on localhost
    async onData(stream, _session, done) {
      try {
        const mail = await simpleParser(stream);
        inbox.push({ to: mail.to?.text ?? '', subject: mail.subject ?? '', text: mail.text ?? '' });
        for (const check of waiting) check();
        done();
      } catch (err) {
        done(err);
      }
    },
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(MAIL_PORT, '127.0.0.1', resolve);
  });

  return {
    /** The newest email to `address`, waiting up to `timeout` ms for it to arrive. */
    latestTo(address, timeout = 10_000) {
      const find = () => inbox.findLast((mail) => mail.to.includes(address));
      return new Promise((resolve, reject) => {
        const found = find();
        if (found) return resolve(found);
        const check = () => {
          const mail = find();
          if (!mail) return;
          waiting.delete(check);
          clearTimeout(timer);
          resolve(mail);
        };
        const timer = setTimeout(() => {
          waiting.delete(check);
          reject(new Error(`No email to ${address} within ${timeout} ms`));
        }, timeout);
        waiting.add(check);
      });
    },
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}
