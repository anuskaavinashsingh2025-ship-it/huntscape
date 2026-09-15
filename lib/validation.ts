/**
 * Registration Number Validation Rules:
 * - Format: 2 digits (21-26 for year of admission) + 3 letters (branch) + 4 numbers (student ID).
 * - Example: 23BCT9832
 * - Case-insensitive match, but normalized to uppercase.
 */
export const REGISTRATION_NUMBER_REGEX = /^(2[1-6])[A-Za-z]{3}\d{4}$/;

export function normalizeRegistrationNumber(raw: string): string {
  return raw.trim().toUpperCase();
}

export function validateRegistrationNumber(raw: string): { isValid: boolean; error?: string; normalized: string } {
  const normalized = normalizeRegistrationNumber(raw);

  if (!normalized) {
    return {
      isValid: false,
      error: 'Registration number is required.',
      normalized: '',
    };
  }

  if (!REGISTRATION_NUMBER_REGEX.test(normalized)) {
    return {
      isValid: false,
      error: 'Invalid format. Expected e.g. 23BCT9832 (Year 21-26, 3-letter branch, 4-digit ID).',
      normalized,
    };
  }

  return {
    isValid: true,
    normalized,
  };
}
