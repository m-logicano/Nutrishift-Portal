import { vi } from 'vitest';

export const mockSendMail = vi.fn().mockImplementation(async (mailOptions: unknown) => ({
  messageId: `<mock-${Date.now()}@test.nutrishift.com>`,
  response: '250 2.0.0 OK: message queued',
  accepted: [(mailOptions as { to?: string })?.to || 'test@example.com'],
  rejected: [],
}));

export const mockVerify = vi.fn().mockImplementation(async () => true);

export const mockTransporter = {
  sendMail: mockSendMail,
  verify: mockVerify,
};

const nodemailer = {
  createTransport: vi.fn().mockReturnValue(mockTransporter),
};

export default nodemailer;
export { nodemailer };
