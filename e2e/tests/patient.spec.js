import { expect, test } from '@playwright/test';
import { DEMO, isoDateInDays, logIn } from '../support/session.js';

test('a new patient signs up, then updates their details', async ({ page }) => {
  const email = `e2e.signup.${Date.now()}@example.com`;
  await page.goto('/auth');
  await page.getByRole('button', { name: 'Create an account' }).click();

  await page.getByLabel('First name').fill('Kavya');
  await page.getByLabel('Last name').fill('Menon');
  await page.getByLabel('Gender').selectOption('Female');
  await page.getByLabel('Date of birth').fill('1998-02-11');
  await page.getByLabel('Phone').fill('98222 33445');
  await page.getByRole('button', { name: 'Continue' }).click();

  await page.getByLabel('Address').fill('Kharadi, Pune');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('kavya passphrase 1');
  await page.getByLabel('Confirm password', { exact: true }).fill('kavya passphrase 1');
  await page.getByRole('button', { name: 'Create account' }).click();

  await page.waitForURL('**/dashboard');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Kavya');

  await page.getByRole('button', { name: /Kavya Menon/ }).click();
  await page.getByText('Your profile', { exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Your profile' })).toBeVisible();
  await page.getByLabel('Phone').fill('98222 99999');
  await page.getByLabel('Address').fill('Viman Nagar, Pune');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Your details are saved.')).toBeVisible();

  await page.getByRole('link', { name: 'Home' }).click();
  const details = page.locator('.cc-card').filter({ hasText: 'Your details' });
  await expect(details).toContainText('Viman Nagar, Pune');
  await expect(details).toContainText('98222 99999');
});

test('a patient books a visit, then cancels it', async ({ page }) => {
  await logIn(page, DEMO.patient);
  await page.goto('/appointments');
  await page.getByRole('button', { name: 'Book visit' }).click();

  const form = page.getByRole('dialog');
  await form.getByRole('radio', { name: /Dr\. Meera Iyer/ }).click();
  await form.getByLabel('Date').fill(isoDateInDays(10));
  await form.getByRole('radio', { name: '11:00' }).click();
  await form.getByLabel('Reason for visit').fill('Thyroid follow-up');
  await form.getByRole('button', { name: 'Request appointment' }).click();
  await expect(form).toBeHidden();

  const visit = page.getByRole('listitem').filter({ hasText: 'Thyroid follow-up' });
  await expect(visit).toContainText('Dr. Meera Iyer');
  await expect(visit).toContainText('Pending');

  await visit.getByRole('button', { name: 'Cancel visit' }).click();
  const confirm = page.getByRole('dialog');
  await expect(confirm).toContainText('Your visit with Dr. Meera Iyer');
  await confirm.getByRole('button', { name: 'Cancel visit' }).click();

  await expect(page.getByText('Appointment cancelled successfully!')).toBeVisible();
  await expect(visit).toHaveCount(0); // gone from the upcoming list
});

test('a patient adds a record, corrects it, then deletes it', async ({ page }) => {
  await logIn(page, DEMO.patient);
  await page.goto('/patient/history');

  await page.getByRole('button', { name: 'Add record' }).click();
  const form = page.getByRole('dialog');
  await form.getByLabel('Diagnosis').fill('Migrane');
  await form.getByLabel('Notes').fill('Hydrate and rest in a dark room.');
  await form.getByRole('button', { name: 'Save record' }).click();
  await expect(form).toBeHidden();

  const typo = page.locator('article').filter({ hasText: 'Migrane' });
  await typo.getByRole('button', { name: 'Edit Migrane' }).click();
  await expect(form.getByLabel('Diagnosis')).toHaveValue('Migrane');
  await form.getByLabel('Diagnosis').fill('Migraine');
  await form.getByRole('button', { name: 'Save changes' }).click();
  await expect(form).toBeHidden();

  const record = page.locator('article').filter({ hasText: 'Migraine' });
  await expect(record).toContainText('Hydrate and rest in a dark room.');
  await expect(typo).toHaveCount(0);

  await record.getByRole('button', { name: 'Delete Migraine' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete record' }).click();
  await expect(record).toHaveCount(0);
});

test('a record a doctor has prescribed on cannot be changed', async ({ page }) => {
  await logIn(page, DEMO.patient);
  await page.goto('/patient/history');

  const prescribed = page.locator('article').filter({ hasText: 'Hypertension (Stage 1)' });
  await expect(prescribed).toContainText('Amlodipine 5 mg');
  await expect(prescribed.getByRole('button')).toHaveCount(0);

  const open = page.locator('article').filter({ hasText: 'Seasonal allergy' });
  await expect(open.getByRole('button', { name: 'Edit Seasonal allergy' })).toBeVisible();
});
