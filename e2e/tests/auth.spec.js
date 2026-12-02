import { expect, test } from '@playwright/test';
import { WEB_URL } from '../support/env.js';
import { startMailbox } from '../support/mailbox.js';
import { DEMO, logIn } from '../support/session.js';

test('a patient stays signed in after a reload, and logging out ends the session', async ({ page }) => {
  await logIn(page, DEMO.patient);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Asha');

  await page.reload();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Asha');

  await page.getByRole('button', { name: /Asha Kapoor/ }).click();
  await page.getByText('Log out', { exact: true }).click();
  await expect(page).toHaveURL(`${WEB_URL}/`);

  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/auth$/);
});

test('the login screen says so when an account has the other role', async ({ page }) => {
  await page.goto('/auth');
  await page.getByRole('radio', { name: 'Doctor' }).click();
  await page.getByLabel('Email').fill(DEMO.patient);
  await page.getByLabel('Password', { exact: true }).fill('Demo-password-1');
  await page.getByRole('button', { name: 'Log in' }).click();

  await expect(page.getByText('This account is not registered as a doctor.')).toBeVisible();
  await expect(page).toHaveURL(/\/auth$/);
});

test('a forgotten password is reset through the link in the email, and the link works once', async ({ page, request }) => {
  const mailbox = await startMailbox();
  try {
    const email = `e2e.reset.${Date.now()}@example.com`;
    const newPassword = 'a brand new passphrase';
    const signup = await request.post('/api/auth/signup', {
      data: {
        role: 'patient',
        email,
        password: 'the old passphrase',
        firstName: 'Nisha',
        lastName: 'Rao',
        gender: 'Female',
        dateOfBirth: '1995-08-14',
        phone: '98111 22334',
        address: 'Wakad, Pune',
      },
    });
    expect(signup.status()).toBe(201);

    await page.goto('/auth');
    await page.getByRole('link', { name: 'Forgot password?' }).click();
    await expect(page.getByRole('heading', { name: 'Reset your password' })).toBeVisible();
    await page.getByLabel('Email').fill(email);
    await page.getByRole('button', { name: 'Send reset link' }).click();
    await expect(page.getByText('If an account exists for that email')).toBeVisible();

    const mail = await mailbox.latestTo(email);
    const link = mail.text.match(/\S+\/reset-password\?token=[\w-]+/)?.[0];
    expect(link?.startsWith(`${WEB_URL}/reset-password`)).toBe(true);

    await page.goto(link);
    await page.getByLabel('New password', { exact: true }).fill(newPassword);
    await page.getByLabel('Repeat the new password', { exact: true }).fill(newPassword);
    await page.getByRole('button', { name: 'Save new password' }).click();
    await expect(page.getByText('Your password has been changed.')).toBeVisible();

    await logIn(page, email, { password: newPassword });

    await page.goto(link);
    await page.getByLabel('New password', { exact: true }).fill('yet another passphrase');
    await page.getByLabel('Repeat the new password', { exact: true }).fill('yet another passphrase');
    await page.getByRole('button', { name: 'Save new password' }).click();
    await expect(page.getByText('This reset link is invalid or has expired.')).toBeVisible();
  } finally {
    await mailbox.close();
  }
});
