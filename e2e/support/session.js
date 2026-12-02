import { expect } from '@playwright/test';
import { DEMO_PASSWORD } from './env.js';

export const DEMO = {
  patient: 'demo.patient@example.com', // Asha Kapoor
  doctor: 'demo.doctor@example.com', // Dr. Rohan Rao
};

/** Logs in through the login screen and waits for the dashboard. */
export async function logIn(page, email, { role = 'patient', password = DEMO_PASSWORD } = {}) {
  await page.goto('/auth');
  // The router keeps the previous page up until the next one has loaded, so wait for this one.
  await expect(page.getByRole('heading', { name: 'Log in', exact: true })).toBeVisible();
  await page.getByRole('radio', { name: role === 'doctor' ? 'Doctor' : 'Patient' }).click();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await page.waitForURL('**/dashboard');
}

/** A date `days` from today as YYYY-MM-DD, on the browser's clock (see timezoneId in the config). */
export function isoDateInDays(days) {
  const date = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  return date.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}
