import { ClinicSettings, Doctor, Patient } from '@/types';

/**
 * Sanitizes and formats a phone number to E.164 format (+91XXXXXXXXXX).
 * Strips spaces, dashes, parentheses. Prepends +91 if not already present.
 * Returns null if the number is invalid (not 10 digits after stripping).
 */
export function formatPhone(raw: string): string | null {
  // Strip everything except digits and leading +
  const stripped = raw.replace(/[^\d+]/g, '');
  let digits = stripped.startsWith('+') ? stripped.slice(1) : stripped;

  // If it already has 91 country code (12 digits total), validate as-is
  if (digits.startsWith('91') && digits.length === 12) {
    return '+' + digits;
  }

  // Accept bare 10-digit Indian mobile number
  if (digits.length === 10) {
    return '+91' + digits;
  }

  return null; // invalid
}

/**
 * Validates that the formatted phone is a valid Indian mobile number.
 * Pattern: +91[6-9]XXXXXXXXX
 */
export function isValidIndianPhone(phone: string): boolean {
  return /^\+91[6-9]\d{9}$/.test(phone);
}

/**
 * Builds a wa.me deep link with a pre-filled, URL-encoded message.
 * Throws if the patient phone is invalid.
 *
 * PRD §12.1 — exact implementation spec.
 */
export function buildWhatsAppLink(
  patient: Patient,
  clinicSettings: ClinicSettings,
  doctor: Doctor | null
): string {
  if (!isValidIndianPhone(patient.phone)) {
    throw new Error(
      `Invalid phone number for patient "${patient.name}": ${patient.phone}. Please edit the patient record.`
    );
  }

  // Strip the leading '+' for the wa.me URL path
  const digitsOnly = patient.phone.replace('+', '');

  // Render template by substituting placeholders
  let message = clinicSettings.messageTemplate;
  message = message.replaceAll('{patientName}', patient.name);
  message = message.replaceAll('{clinicName}', clinicSettings.clinicName);
  message = message.replaceAll('{clinicPhone}', clinicSettings.phone);
  message = message.replaceAll('{doctorName}', doctor ? doctor.name : '');

  // Trim trailing whitespace from empty doctor substitution
  message = message.trim();

  const encodedMessage = encodeURIComponent(message);
  return `https://wa.me/${digitsOnly}?text=${encodedMessage}`;
}

/**
 * Default message template (PRD §8.3)
 */
export const DEFAULT_MESSAGE_TEMPLATE =
  'Hello {patientName}, this is a reminder from {clinicName}. Your follow-up appointment is due. Please call us at {clinicPhone} to confirm. Thank you!';

/**
 * Renders a message template preview with sample data for the settings page.
 */
export function renderTemplatePreview(template: string): string {
  return template
    .replaceAll('{patientName}', 'Rahul Sharma')
    .replaceAll('{clinicName}', 'Bright Smile Dental')
    .replaceAll('{clinicPhone}', '+919876543210')
    .replaceAll('{doctorName}', 'Dr. Mehta');
}

/**
 * Returns today's date as an ISO date string (YYYY-MM-DD) in local time.
 */
export function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Computes the next repeat due date given a base date and interval.
 */
export function computeNextDueDate(
  baseDate: string,
  repeatEvery: number,
  repeatUnit: 'days' | 'weeks' | 'months'
): string {
  const d = new Date(baseDate + 'T00:00:00');
  if (repeatUnit === 'days') d.setDate(d.getDate() + repeatEvery);
  if (repeatUnit === 'weeks') d.setDate(d.getDate() + repeatEvery * 7);
  if (repeatUnit === 'months') d.setMonth(d.getMonth() + repeatEvery);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Returns true if a Waiting follow-up should be resurfaced (7+ days since waitingSince).
 */
export function shouldResurface(waitingSince: number | null): boolean {
  if (!waitingSince) return false;
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  return Date.now() - waitingSince >= sevenDaysMs;
}
