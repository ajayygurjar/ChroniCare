import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaClient } from '../src/lib/prisma.js';
import { PASSWORD, bearer, book, buildApp, createTestPrisma, inDays, register, resetDatabase, type Account } from './helpers.js';

let prisma: PrismaClient;
let app: Awaited<ReturnType<typeof buildApp>>['app'];

beforeAll(async () => {
  prisma = createTestPrisma();
  ({ app } = await buildApp(prisma));
});
beforeEach(() => resetDatabase(prisma));
afterAll(() => prisma.$disconnect());

const updateMe = (who: Account, body: Record<string, unknown>) =>
  request(app).patch('/api/auth/me').set(bearer(who.token)).send(body);

describe('PATCH /api/auth/me', () => {
  it("changes a patient's details and returns the updated profile", async () => {
    const patient = await register(app, 'patient');
    const res = await updateMe(patient, {
      firstName: 'Asha',
      lastName: 'Mehta',
      gender: 'Other',
      dateOfBirth: '1991-06-30',
      phone: '91234 56789',
      address: 'Aundh, Pune',
    });

    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({
      id: patient.id,
      lastName: 'Mehta',
      gender: 'Other',
      dateOfBirth: '1991-06-30',
      phone: '91234 56789',
      address: 'Aundh, Pune',
    });
    const me = await request(app).get('/api/auth/me').set(bearer(patient.token));
    expect(me.body.user.lastName).toBe('Mehta');
  });

  it('changes only the fields that are sent', async () => {
    const patient = await register(app, 'patient');
    const before = (await request(app).get('/api/auth/me').set(bearer(patient.token))).body.user;

    const res = await updateMe(patient, { phone: '90000 00000' });
    expect(res.status).toBe(200);
    expect(res.body.user).toEqual({ ...before, phone: '90000 00000' });
  });

  it("lets a doctor change their speciality and experience, and patients see the new name", async () => {
    const [patient, doctor] = [await register(app, 'patient'), await register(app, 'doctor')];
    await book(app, patient, doctor.id, inDays(3));

    const res = await updateMe(doctor, { lastName: 'Rao-Kulkarni', speciality: 'Cardiology', experience: 13 });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ lastName: 'Rao-Kulkarni', speciality: 'Cardiology', experience: 13 });

    const seen = await request(app).get('/api/appointments').set(bearer(patient.token));
    expect(seen.body.appointments[0].doctorName).toBe('Rohan Rao-Kulkarni');
  });

  it('checks values the way sign-up does', async () => {
    const [patient, doctor] = [await register(app, 'patient'), await register(app, 'doctor')];
    const tomorrow = inDays(1).toISOString().slice(0, 10);

    expect((await updateMe(patient, { firstName: '  ' })).status).toBe(400);
    expect((await updateMe(patient, { gender: 'Unknown' })).status).toBe(400);
    expect((await updateMe(patient, { dateOfBirth: tomorrow })).status).toBe(400);
    expect((await updateMe(patient, { phone: '1' })).status).toBe(400);
    expect((await updateMe(doctor, { experience: -1 })).status).toBe(400);
    expect((await updateMe(doctor, { speciality: '' })).status).toBe(400);
  });

  it('never changes the email or the password', async () => {
    const patient = await register(app, 'patient');
    const res = await updateMe(patient, { email: 'someone.else@example.com', password: 'a-new-password', phone: '90000 00000' });
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(patient.email);

    const login = await request(app).post('/api/auth/login').send({ email: patient.email, password: PASSWORD });
    expect(login.status).toBe(200);
  });

  it('needs a signed-in user', async () => {
    expect((await request(app).patch('/api/auth/me').send({ phone: '90000 00000' })).status).toBe(401);
  });
});
