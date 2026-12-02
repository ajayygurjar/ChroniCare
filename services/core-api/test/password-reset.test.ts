import { createHash } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaClient } from '../src/lib/prisma.js';
import { PASSWORD, buildApp, createTestPrisma, register, resetDatabase } from './helpers.js';

let prisma: PrismaClient;
let built: Awaited<ReturnType<typeof buildApp>>;

beforeAll(async () => {
  prisma = createTestPrisma();
  built = await buildApp(prisma);
});
beforeEach(async () => {
  await resetDatabase(prisma);
  built.mailer.sent.length = 0;
});
afterAll(() => prisma.$disconnect());

const NEW_PASSWORD = 'a brand new passphrase';

const requestReset = (email: string) => request(built.app).post('/api/auth/forgot-password').send({ email });
const resetWith = (token: string, password = NEW_PASSWORD) =>
  request(built.app).post('/api/auth/reset-password').send({ token, password });
const login = (email: string, password: string) => request(built.app).post('/api/auth/login').send({ email, password });

/** The token from the link in the most recent email. */
function lastToken(): string {
  const mail = built.mailer.sent.at(-1);
  if (!mail) throw new Error('no email was sent');
  const match = /\/reset-password\?token=([\w-]+)/.exec(mail.text);
  if (!match) throw new Error(`no reset link in: ${mail.text}`);
  return match[1]!;
}

describe('POST /api/auth/forgot-password', () => {
  it('answers the same for known and unknown emails, and emails a link only to real accounts', async () => {
    const patient = await register(built.app, 'patient');

    const known = await requestReset(` ${patient.email.toUpperCase()} `);
    const unknown = await requestReset('nobody@example.com');

    expect(known.status).toBe(202);
    expect(unknown.status).toBe(202);
    expect(unknown.body).toEqual(known.body);
    expect(built.mailer.sent).toHaveLength(1);
    expect(built.mailer.sent[0]).toMatchObject({ to: patient.email });
    expect(built.mailer.sent[0]!.text).toContain(`${built.config.appUrl}/reset-password?token=`);
  });

  it('stores only a hash of the token, valid for 30 minutes', async () => {
    const patient = await register(built.app, 'patient');
    await requestReset(patient.email);
    const token = lastToken();

    const rows = await prisma.passwordResetToken.findMany();
    expect(rows).toHaveLength(1);
    expect(rows[0]!.tokenHash).toBe(createHash('sha256').update(token).digest('hex'));
    const minutesLeft = (rows[0]!.expiresAt.getTime() - Date.now()) / 60_000;
    expect(minutesLeft).toBeGreaterThan(29);
    expect(minutesLeft).toBeLessThanOrEqual(30);
  });

  it('rejects something that is not an email address', async () => {
    const res = await requestReset('not-an-email');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('validation_error');
  });
});

describe('POST /api/auth/reset-password', () => {
  it('sets the new password: the old one stops working and the new one works', async () => {
    const patient = await register(built.app, 'patient');
    await requestReset(patient.email);

    const res = await resetWith(lastToken());

    expect(res.status).toBe(204);
    expect((await login(patient.email, PASSWORD)).status).toBe(401);
    expect((await login(patient.email, NEW_PASSWORD)).status).toBe(200);
  });

  it('signs the account out of every existing session', async () => {
    const patient = await register(built.app, 'patient');
    await requestReset(patient.email);
    await resetWith(lastToken());

    const refresh = await request(built.app).post('/api/auth/refresh').set('Cookie', patient.cookie);
    expect(refresh.status).toBe(401);
  });

  it('accepts a link only once', async () => {
    const patient = await register(built.app, 'patient');
    await requestReset(patient.email);
    const token = lastToken();

    expect((await resetWith(token)).status).toBe(204);
    const again = await resetWith(token, 'yet another passphrase');
    expect(again.status).toBe(400);
    expect(again.body.error.code).toBe('invalid_reset_token');
    expect((await login(patient.email, NEW_PASSWORD)).status).toBe(200);
  });

  it('refuses an expired link and leaves the password alone', async () => {
    const patient = await register(built.app, 'patient');
    await requestReset(patient.email);
    await prisma.passwordResetToken.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });

    const res = await resetWith(lastToken());
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('invalid_reset_token');
    expect((await login(patient.email, PASSWORD)).status).toBe(200);
  });

  it('keeps only the newest link after asking twice', async () => {
    const patient = await register(built.app, 'patient');
    await requestReset(patient.email);
    const first = lastToken();
    await requestReset(patient.email);
    const second = lastToken();

    expect((await resetWith(first)).body.error.code).toBe('invalid_reset_token');
    expect((await resetWith(second)).status).toBe(204);
  });

  it('refuses a made-up token, and a too-short password without using up the link', async () => {
    const madeUp = await resetWith('made-up-token');
    expect(madeUp.status).toBe(400);
    expect(madeUp.body.error.code).toBe('invalid_reset_token');

    const patient = await register(built.app, 'patient');
    await requestReset(patient.email);
    const short = await resetWith(lastToken(), 'short');
    expect(short.status).toBe(400);
    expect(short.body.error.code).toBe('validation_error');
    expect((await resetWith(lastToken())).status).toBe(204);
  });
});
