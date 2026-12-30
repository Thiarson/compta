import { randomUUID } from 'node:crypto';

import { API_URL, MAIL_URL } from './env';

import type { SentEmail } from './mail-server';

export interface TestUser {
  username: string;
  email: string;
  password: string;
}

export const newEmail = () => `user-${randomUUID().slice(0, 8)}@example.test`;

export async function waitForEmailLink(to: string, subject: string, timeoutMs = 10_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const response = await fetch(`${MAIL_URL}/emails?to=${encodeURIComponent(to)}`);
    const emails = (await response.json()) as SentEmail[];
    const email = emails.findLast((candidate) => candidate.subject.includes(subject));
    const link = email?.html.match(/href="([^"]+)"/)?.[1];
    if (link) return link;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`No "${subject}" email for ${to} within ${timeoutMs}ms`);
}

async function post(path: string, body: unknown) {
  const response = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error(`POST ${path} failed: ${response.status} ${await response.text()}`);
  }
}

// Registers and verifies a user through the API.
// Each call spends one of the 5 registrations the API allows per 10 minutes, so the suite
// as a whole is budgeted: sign-up journey 1, session 1, password reset 1, accounts 2.
export async function createVerifiedUser(): Promise<TestUser> {
  const user = { username: 'Test User', email: newEmail(), password: 'correct-horse-1' };

  await post('/auth/register', user);
  const link = await waitForEmailLink(user.email, 'Verify your Compta email');
  await post('/auth/verify-email', { verificationToken: new URL(link).searchParams.get('token') });

  return user;
}
