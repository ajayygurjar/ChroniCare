import { createHash, randomBytes } from 'node:crypto';
import type { Request } from 'express';
import { hashPassword } from '../../lib/password.js';
import { HttpError } from '../../middleware/errors.js';
import type { ModuleDeps } from '../types.js';

export const RESET_LINK_TTL_MINUTES = 30;

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

// Emails a one-time link to reset the password, if the email belongs to an account. The caller answers
// the same either way, so the form cannot be used to find out which emails have accounts.
export async function requestPasswordReset({ prisma, mailer, config }: ModuleDeps, req: Request, email: string) {
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true, email: true } });
  if (!user) return;

  const token = randomBytes(32).toString('base64url');
  // A new request replaces any earlier link, so only the newest email works.
  await prisma.$transaction([
    prisma.passwordResetToken.deleteMany({ where: { userId: user.id } }),
    prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + RESET_LINK_TTL_MINUTES * 60 * 1000),
      },
    }),
  ]);

  const link = `${config.appUrl}/reset-password?token=${token}`;
  // Not awaited: a slow mail server must not make known emails answer slower than unknown ones.
  mailer
    .send({
      to: user.email,
      subject: 'Reset your ChroniCare password',
      text:
        `Someone asked to reset the password for your ChroniCare account. If it was you, open this link ` +
        `within ${RESET_LINK_TTL_MINUTES} minutes to choose a new one:\n\n${link}\n\n` +
        `If it was not you, ignore this email and your password stays the same.\n`,
    })
    .catch((err: unknown) => req.log.error({ err }, 'could not send the password reset email'));
}

// Sets a new password with a link from the email. The link works once, and the account is signed out
// everywhere, so whoever might have had the old password loses access too.
export async function resetPassword({ prisma }: ModuleDeps, token: string, newPassword: string): Promise<void> {
  const passwordHash = await hashPassword(newPassword);

  const done = await prisma.$transaction(async (tx) => {
    const row = await tx.passwordResetToken.findUnique({ where: { tokenHash: hashToken(token) } });
    if (!row) return false;
    // Deleting the row first makes the link single-use even when two requests race with it.
    const used = await tx.passwordResetToken.deleteMany({ where: { id: row.id, expiresAt: { gt: new Date() } } });
    if (used.count !== 1) return false;

    await tx.user.update({ where: { id: row.userId }, data: { passwordHash } });
    await tx.passwordResetToken.deleteMany({ where: { userId: row.userId } });
    await tx.refreshToken.deleteMany({ where: { userId: row.userId } });
    return true;
  });

  if (!done) {
    throw new HttpError(400, 'invalid_reset_token', 'This reset link is invalid or has expired. Ask for a new one.');
  }
}
