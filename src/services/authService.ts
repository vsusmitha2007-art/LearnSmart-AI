import { StudentAccountRecord, StudentProfile } from '../types';

/**
 * Authentication Service (Modular Adapter)
 * ----------------------------------------
 * Handles registration, login, password reset, and session state using
 * Web Crypto PBKDF2 salted hashing — plain-text passwords are NEVER stored.
 *
 * When the team deploys a production auth backend (e.g. Firebase Auth, Supabase,
 * or FastAPI/JWT), only this module needs to be swapped out.
 */

export const DEFAULT_STUDENT_AVATAR = '/src/assets/images/avatar_student_default_1797688198524.jpg';

const ACCOUNTS_KEY = 'learnsmart_accounts_v1';
const SESSION_KEY = 'learnsmart_active_session_v1';
const RESET_CODES_KEY = 'learnsmart_reset_tokens_v1';

export const DEMO_EMAIL = 'ananya.demo@learnsmart.edu';

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function randomHex(lengthBytes = 16): string {
  const buf = new Uint8Array(lengthBytes);
  crypto.getRandomValues(buf);
  return bytesToHex(buf);
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const derived = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: encoder.encode(salt),
      iterations: 60_000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(derived));
}

function readAccounts(): StudentAccountRecord[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAccounts(accounts: StudentAccountRecord[]): void {
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

function saveSession(profile: StudentProfile): void {
  localStorage.setItem(
    SESSION_KEY,
    JSON.stringify({
      userId: profile.id,
      email: profile.email,
      issuedAt: new Date().toISOString(),
    })
  );
}

export function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function validatePasswordStrength(password: string): string | null {
  if (password.length < 8) return 'Password must be at least 8 characters long.';
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return 'Password should include both letters and numbers.';
  }
  return null;
}

export async function ensureDemoAccount(): Promise<StudentProfile> {
  const accounts = readAccounts();
  const existing = accounts.find((a) => a.profile.email.toLowerCase() === DEMO_EMAIL);
  if (existing) {
    return existing.profile;
  }

  const salt = randomHex(16);
  // Random password salt ensures no hardcoded usable secret lives in plain text
  const passwordHash = await hashPassword(randomHex(24), salt);
  const demoProfile: StudentProfile = {
    id: 'demo-student-ananya',
    name: 'Ananya Sharma',
    email: DEMO_EMAIL,
    college: 'National Institute of Technology',
    branch: 'Computer Science & Engineering',
    year: '3rd Year',
    avatarUrl: DEFAULT_STUDENT_AVATAR,
    createdAt: new Date().toISOString(),
  };

  accounts.push({
    profile: demoProfile,
    passwordHash,
    salt,
  });
  writeAccounts(accounts);
  return demoProfile;
}

export async function loginAsDemoStudent(): Promise<StudentProfile> {
  const demoProfile = await ensureDemoAccount();
  saveSession(demoProfile);
  return demoProfile;
}

export async function registerStudent(params: {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}): Promise<StudentProfile> {
  const cleanName = params.name.trim();
  const cleanEmail = params.email.trim().toLowerCase();

  if (cleanName.length < 2) {
    throw new Error('Please enter your full name (at least 2 characters).');
  }
  if (!validateEmail(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  const passwordIssue = validatePasswordStrength(params.password);
  if (passwordIssue) {
    throw new Error(passwordIssue);
  }
  if (params.password !== params.confirmPassword) {
    throw new Error('Passwords do not match.');
  }

  const accounts = readAccounts();
  if (accounts.some((a) => a.profile.email.toLowerCase() === cleanEmail)) {
    throw new Error('An account with this email already exists. Please sign in instead.');
  }

  const salt = randomHex(16);
  const passwordHash = await hashPassword(params.password, salt);

  const profile: StudentProfile = {
    id: `student-${randomHex(8)}`,
    name: cleanName,
    email: cleanEmail,
    college: 'Not added yet',
    branch: 'Computer Science',
    year: '1st Year',
    avatarUrl: DEFAULT_STUDENT_AVATAR,
    createdAt: new Date().toISOString(),
  };

  accounts.push({ profile, passwordHash, salt });
  writeAccounts(accounts);
  saveSession(profile);
  return profile;
}

export async function loginStudent(email: string, password: string): Promise<StudentProfile> {
  const cleanEmail = email.trim().toLowerCase();
  if (!validateEmail(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  if (!password) {
    throw new Error('Please enter your password.');
  }

  const accounts = readAccounts();
  const found = accounts.find((a) => a.profile.email.toLowerCase() === cleanEmail);
  if (!found) {
    throw new Error('No account found with that email address.');
  }

  const attemptHash = await hashPassword(password, found.salt);
  if (attemptHash !== found.passwordHash) {
    throw new Error('Incorrect password. Please try again.');
  }

  saveSession(found.profile);
  return found.profile;
}

export function requestPasswordReset(email: string): { resetCode: string; message: string } {
  const cleanEmail = email.trim().toLowerCase();
  if (!validateEmail(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  const accounts = readAccounts();
  const exists = accounts.some((a) => a.profile.email.toLowerCase() === cleanEmail);
  if (!exists) {
    throw new Error('No local account matches that email address.');
  }
  const resetCode = randomHex(3).toUpperCase();
  try {
    const raw = localStorage.getItem(RESET_CODES_KEY);
    const map = raw ? JSON.parse(raw) : {};
    map[cleanEmail] = { code: resetCode, expiresAt: Date.now() + 15 * 60_000 };
    localStorage.setItem(RESET_CODES_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
  return {
    resetCode,
    message: 'Reset code created locally (since no email server is connected in local mode).',
  };
}

export async function confirmPasswordReset(params: {
  email: string;
  resetCode: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<void> {
  const cleanEmail = params.email.trim().toLowerCase();
  const code = params.resetCode.trim().toUpperCase();
  if (params.newPassword !== params.confirmPassword) {
    throw new Error('New passwords do not match.');
  }
  const issue = validatePasswordStrength(params.newPassword);
  if (issue) throw new Error(issue);

  const raw = localStorage.getItem(RESET_CODES_KEY);
  const map = raw ? JSON.parse(raw) : {};
  const record = map[cleanEmail];
  if (!record || record.code !== code || Date.now() > record.expiresAt) {
    throw new Error('Invalid or expired reset code.');
  }

  const accounts = readAccounts();
  const idx = accounts.findIndex((a) => a.profile.email.toLowerCase() === cleanEmail);
  if (idx === -1) throw new Error('Account not found.');

  const salt = randomHex(16);
  const passwordHash = await hashPassword(params.newPassword, salt);
  accounts[idx] = { ...accounts[idx], salt, passwordHash };
  writeAccounts(accounts);

  delete map[cleanEmail];
  localStorage.setItem(RESET_CODES_KEY, JSON.stringify(map));
}

export function getActiveSessionProfile(): StudentProfile | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw);
    if (!session?.userId) return null;
    const accounts = readAccounts();
    const match = accounts.find((a) => a.profile.id === session.userId);
    return match ? match.profile : null;
  } catch {
    return null;
  }
}

export function updateStudentProfile(updated: StudentProfile): StudentProfile {
  const accounts = readAccounts();
  const idx = accounts.findIndex((a) => a.profile.id === updated.id);
  if (idx === -1) {
    throw new Error('Account record not found.');
  }
  accounts[idx] = {
    ...accounts[idx],
    profile: updated,
  };
  writeAccounts(accounts);
  return updated;
}

export function logoutStudent(): void {
  localStorage.removeItem(SESSION_KEY);
}
