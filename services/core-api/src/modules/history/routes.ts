import { Router } from 'express';
import { z } from 'zod';
import { isUniqueViolation } from '../../lib/prisma-errors.js';
import { caller, requireAuth, requireRole } from '../../middleware/auth.js';
import { HttpError } from '../../middleware/errors.js';
import { idParam, parse } from '../../middleware/validate.js';
import { assertCanViewPatient } from '../access.js';
import { historyDto, historyInclude } from '../dto.js';
import type { ModuleDeps } from '../types.js';

const diagnosis = z.string().trim().min(1, 'is required').max(200, 'is too long');
const notes = z.string().trim().max(5000, 'is too long');
const recordSchema = z.object({ diagnosis, notes: notes.default('') });
const recordUpdateSchema = z.object({ diagnosis: diagnosis.optional(), notes: notes.optional() });

// Why a change to a record touched no row: it is not this patient's (or does not exist), or it is
// locked because a doctor has prescribed on it.
async function explainLockedRecord(prisma: ModuleDeps['prisma'], patientId: string, id: string): Promise<never> {
  const record = await prisma.medicalHistory.findFirst({ where: { id, patientId }, select: { id: true } });
  if (!record) throw new HttpError(404, 'not_found', 'Record not found.');
  throw new HttpError(409, 'record_has_prescription', 'A doctor has prescribed on this record, so it can no longer be changed.');
}

const prescriptionSchema = z.object({
  drug: z.string().trim().min(1, 'is required').max(120, 'is too long'),
  time: z.string().trim().max(80, 'is too long').default(''),
  meal: z.enum(['before', 'after', 'with', 'any']).default('after'),
});

export function historyRouter({ prisma, tokens }: ModuleDeps): Router {
  const router = Router();
  router.use(requireAuth(tokens));

  // Patients keep their own medical history. (Reading it: GET /api/patients/:id/history.)
  router.post('/', requireRole('patient'), async (req, res) => {
    const input = parse(recordSchema, req.body);
    const { userId } = caller(req);
    const record = await prisma.medicalHistory.create({
      data: { patientId: userId, createdBy: userId, diagnosis: input.diagnosis, notes: input.notes || null },
      include: historyInclude,
    });
    res.status(201).json({ record: historyDto(record) });
  });

  // A patient can correct or remove their own record until a doctor prescribes on it. After that the
  // record belongs with the prescription and stays as it is. Both conditions (own record, no prescription)
  // are part of the write's WHERE clause instead of a separate read before it.
  router.patch('/:id', requireRole('patient'), async (req, res) => {
    const { id } = parse(idParam, req.params);
    const input = parse(recordUpdateSchema, req.body);
    const { userId } = caller(req);

    const changed = await prisma.medicalHistory.updateMany({
      where: { id, patientId: userId, prescription: { is: null } },
      data: {
        diagnosis: input.diagnosis,
        ...(input.notes !== undefined && { notes: input.notes || null }),
      },
    });
    if (changed.count === 0) await explainLockedRecord(prisma, userId, id);

    const record = await prisma.medicalHistory.findUniqueOrThrow({ where: { id }, include: historyInclude });
    res.json({ record: historyDto(record) });
  });

  router.delete('/:id', requireRole('patient'), async (req, res) => {
    const { id } = parse(idParam, req.params);
    const { userId } = caller(req);

    const removed = await prisma.medicalHistory.deleteMany({ where: { id, patientId: userId, prescription: { is: null } } });
    if (removed.count === 0) await explainLockedRecord(prisma, userId, id);
    res.status(204).end();
  });

  // A doctor writes the prescription for a record of one of their patients.
  router.post('/:id/prescription', requireRole('doctor'), async (req, res) => {
    const { id } = parse(idParam, req.params);
    const input = parse(prescriptionSchema, req.body);
    const doctor = caller(req);

    const record = await prisma.medicalHistory.findUnique({ where: { id }, select: { id: true, patientId: true } });
    if (!record) throw new HttpError(404, 'not_found', 'Record not found.');
    await assertCanViewPatient(prisma, doctor, record.patientId);

    try {
      await prisma.prescription.create({
        data: {
          patientId: record.patientId,
          doctorId: doctor.userId,
          medicalHistoryId: record.id,
          issuedAt: new Date(),
          items: { create: [{ drugName: input.drug, timing: input.time || null, mealRelation: input.meal }] },
        },
      });
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new HttpError(409, 'prescription_exists', 'This record already has a prescription.');
      }
      throw err;
    }

    const updated = await prisma.medicalHistory.findUniqueOrThrow({ where: { id }, include: historyInclude });
    res.status(201).json({ record: historyDto(updated) });
  });

  return router;
}
