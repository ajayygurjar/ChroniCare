-- Removes schema that no feature uses: prescription uploads, the prescription source, an admin
-- role, a payment status and consultation fees. Every prescription is written by a doctor on a
-- medical-history record (the only way the API creates one), so both links become required.

-- Prescriptions
ALTER TABLE "prescriptions" DROP CONSTRAINT "prescriptions_upload_id_fkey";
ALTER TABLE "prescriptions"
  DROP COLUMN "upload_id",
  DROP COLUMN "source",
  ALTER COLUMN "doctor_id" SET NOT NULL,
  ALTER COLUMN "medical_history_id" SET NOT NULL;
DROP TABLE "prescription_uploads";
DROP TYPE "upload_status";
DROP TYPE "prescription_source";

-- Doctor profiles
ALTER TABLE "doctor_profiles" DROP COLUMN "consultation_fee_minor";

-- Postgres cannot drop a value from an enum, so the two enums below are swapped for new types.

-- appointment_status without 'pending_payment'. The double-booking index filters on status,
-- so it is dropped before the swap and created again after it (same definition as in init).
DROP INDEX "appointments_doctor_slot_active_key";
ALTER TYPE "appointment_status" RENAME TO "appointment_status_old";
CREATE TYPE "appointment_status" AS ENUM ('pending', 'confirmed', 'completed', 'cancelled');
ALTER TABLE "appointments" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "appointments"
  ALTER COLUMN "status" TYPE "appointment_status" USING ("status"::text::"appointment_status");
ALTER TABLE "appointments" ALTER COLUMN "status" SET DEFAULT 'pending';
DROP TYPE "appointment_status_old";
CREATE UNIQUE INDEX "appointments_doctor_slot_active_key"
  ON "appointments" ("doctor_id", "scheduled_at")
  WHERE "status" IN ('pending', 'confirmed');

-- role without 'admin'
ALTER TYPE "role" RENAME TO "role_old";
CREATE TYPE "role" AS ENUM ('patient', 'doctor');
ALTER TABLE "users" ALTER COLUMN "role" TYPE "role" USING ("role"::text::"role");
DROP TYPE "role_old";
