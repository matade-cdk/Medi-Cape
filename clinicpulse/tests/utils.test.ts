import { buildWhatsAppLink, formatPhone, isValidIndianPhone, renderTemplatePreview, shouldResurface, computeNextDueDate } from '../src/lib/utils';
import { Patient, ClinicSettings } from '../src/types';

const mockSettings: ClinicSettings = {
  clinicName: 'Bright Smile Dental',
  address: '123 MG Road',
  phone: '+919876543210',
  messageTemplate: 'Hello {patientName}, this is a reminder from {clinicName}. Please call {clinicPhone}. Doctor: {doctorName}.',
};

const mockPatient: Patient = {
  id: 'p1',
  name: 'Rahul Sharma',
  phone: '+919876543210',
  dob: null,
  doctorId: null,
  createdAt: Date.now(),
  archived: false,
};

// ─── buildWhatsAppLink ────────────────────────────────────────────────────────

test('builds correct wa.me URL with encoded message', () => {
  const url = buildWhatsAppLink(mockPatient, mockSettings, null);
  expect(url).toMatch(/^https:\/\/wa\.me\/919876543210\?text=/);
  expect(url).toContain('Rahul%20Sharma');
  expect(url).toContain('Bright%20Smile%20Dental');
});

test('throws on invalid phone number', () => {
  const badPatient = { ...mockPatient, phone: '+91123' };
  expect(() => buildWhatsAppLink(badPatient, mockSettings, null)).toThrow('Invalid phone number');
});

test('substitutes doctorName placeholder when doctor provided', () => {
  const url = buildWhatsAppLink(mockPatient, mockSettings, { id: 'd1', name: 'Dr. Mehta', specialization: 'Dentist' });
  expect(url).toContain('Dr.%20Mehta');
});

// ─── formatPhone ─────────────────────────────────────────────────────────────

test('formats 10-digit number to +91 E.164', () => {
  expect(formatPhone('9876543210')).toBe('+919876543210');
});

test('strips dashes and spaces', () => {
  expect(formatPhone('98765-43210')).toBe('+919876543210');
  expect(formatPhone('98765 43210')).toBe('+919876543210');
});

test('returns null for short number', () => {
  expect(formatPhone('12345')).toBeNull();
});

test('accepts already E.164 formatted number', () => {
  expect(formatPhone('+919876543210')).toBe('+919876543210');
});

// ─── isValidIndianPhone ───────────────────────────────────────────────────────

test('validates correct Indian number', () => {
  expect(isValidIndianPhone('+919876543210')).toBe(true);
});

test('rejects number starting with invalid digit', () => {
  expect(isValidIndianPhone('+911234567890')).toBe(false); // starts with 1
});

// ─── shouldResurface ─────────────────────────────────────────────────────────

test('resurfaces after 7 days', () => {
  const eightDaysAgo = Date.now() - 8 * 24 * 60 * 60 * 1000;
  expect(shouldResurface(eightDaysAgo)).toBe(true);
});

test('does not resurface before 7 days', () => {
  const threeDaysAgo = Date.now() - 3 * 24 * 60 * 60 * 1000;
  expect(shouldResurface(threeDaysAgo)).toBe(false);
});

// ─── computeNextDueDate ───────────────────────────────────────────────────────

test('computes next date in months', () => {
  expect(computeNextDueDate('2026-07-13', 3, 'months')).toBe('2026-10-13');
});

test('computes next date in days', () => {
  expect(computeNextDueDate('2026-07-13', 7, 'days')).toBe('2026-07-20');
});
