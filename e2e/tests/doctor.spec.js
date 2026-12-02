import { expect, test } from '@playwright/test';
import { DEMO, logIn } from '../support/session.js';

test.beforeEach(async ({ page }) => {
  await logIn(page, DEMO.doctor, { role: 'doctor' });
});

test('a doctor confirms a pending request from the dashboard', async ({ page }) => {
  const request = page.getByRole('listitem').filter({ hasText: 'Chest discomfort' });
  await expect(request).toContainText('Vikram Joshi');
  await request.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByText("You're all caught up.")).toBeVisible();

  await page.getByRole('link', { name: 'Appointments' }).click();
  const visit = page.getByRole('listitem').filter({ hasText: 'Chest discomfort' });
  await expect(visit).toContainText('Confirmed');
  await expect(visit.getByRole('button', { name: 'Mark complete' })).toBeVisible();
});

test('a doctor only sees their own patients, and prescribes on a record', async ({ page }) => {
  await page.getByRole('link', { name: 'Patients', exact: true }).click();
  const patients = page.locator('a[href^="/doctor/patient/"]');
  await expect(patients).toHaveCount(2); // Asha and Vikram booked Dr. Rao; nobody else did
  await patients.filter({ hasText: 'Vikram Joshi' }).click();

  const record = page.locator('article').filter({ hasText: 'Angina' });
  await record.getByRole('button', { name: 'Add prescription' }).click();
  const form = page.getByRole('dialog');
  await form.getByLabel('Drug name').fill('Isosorbide mononitrate 20 mg');
  await form.getByLabel('Time', { exact: true }).fill('Morning');
  await form.getByLabel('Meal time').selectOption('after');
  await form.getByRole('button', { name: 'Save prescription' }).click();

  await expect(record).toContainText('Isosorbide mononitrate 20 mg');
  await expect(record).toContainText('Prescribed by Dr. Rohan Rao');
  await expect(record.getByRole('button', { name: 'Add prescription' })).toHaveCount(0);
});
