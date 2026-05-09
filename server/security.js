import crypto from 'node:crypto';

export function hashSecret(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

export function issueSecret(prefix = 'vf') {
  return `${prefix}_${crypto.randomBytes(16).toString('hex')}`;
}

export function passwordMeetsPolicy(password) {
  const value = String(password ?? '');
  return (
    value.length >= 10 &&
    /[A-Z]/.test(value) &&
    /\d/.test(value) &&
    /[^A-Za-z0-9]/.test(value)
  );
}
