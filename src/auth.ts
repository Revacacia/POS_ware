// Selos demo auth — LOCAL ONLY (Sam, 2026-12-28).
// Accounts live in this device's localStorage so the full sign-up → onboarding
// → staff-PIN flow can be designed and tested before hosting exists.
// This is NOT production security: the password "hash" below is a demo-grade
// obfuscation, there is no server, no email verification, no password reset.
// Production swaps this module for a real backend auth API (hosting account
// needed — see STRATEGY.md) without touching the UI screens.
import type { Currency } from './lib';

export interface Account {
  businessName: string;
  ownerName: string;
  email: string;
  passwordHash: string;
  country: 'US' | 'NG' | 'GB';
  currency: Currency;
  createdAt: string;
}
export interface SignupInput {
  businessName: string;
  ownerName: string;
  email: string;
  password: string;
  country: Account['country'];
  currency: Currency;
}

const ACCOUNT_KEY = 'selos-v1-account';
const SESSION_KEY = 'selos-v1-session';

/** Demo-grade hash (FNV-1a + salt). Never use for real credentials. */
export function demoHash(password: string, salt: string): string {
  let h = 0x811c9dc5;
  const input = `${salt}:${password}:selos-demo`;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export function validateSignup(input: SignupInput): string | null {
  if (!input.businessName.trim()) return 'Enter your business name';
  if (!input.ownerName.trim()) return 'Enter your name';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) return 'Enter a valid email address';
  if (input.password.length < 8) return 'Password must be at least 8 characters';
  return null;
}

export function createAccount(input: SignupInput): Account {
  const email = input.email.trim().toLowerCase();
  return {
    businessName: input.businessName.trim(),
    ownerName: input.ownerName.trim(),
    email,
    passwordHash: demoHash(input.password, email),
    country: input.country,
    currency: input.currency,
    createdAt: new Date().toISOString(),
  };
}

export function authenticate(account: Account | null, email: string, password: string): boolean {
  if (!account) return false;
  const e = email.trim().toLowerCase();
  return account.email === e && account.passwordHash === demoHash(password, e);
}

export function loadAccount(): Account | null {
  try {
    const raw = localStorage.getItem(ACCOUNT_KEY);
    return raw ? (JSON.parse(raw) as Account) : null;
  } catch { return null; }
}
export function saveAccount(account: Account) {
  localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account));
}
export function loadSession(): string | null {
  try { return localStorage.getItem(SESSION_KEY); } catch { return null; }
}
export function saveSession(email: string) {
  localStorage.setItem(SESSION_KEY, email);
}
export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}
