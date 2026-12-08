const { normalizePhone, isPlaceholderPhone, buildTicketSmsMessage, sendSMS } = require('./sms');

describe('sms utility', () => {
  test('normalizes Sri Lankan local and international phone numbers', () => {
    expect(normalizePhone('0781234567')).toBe('94781234567');
    expect(normalizePhone('+94 77 123 4567')).toBe('94771234567');
    expect(normalizePhone('771234567')).toBe('94771234567');
    expect(normalizePhone('0094711234567')).toBe('94711234567');
  });

  test('detects placeholder phone numbers', () => {
    expect(isPlaceholderPhone('0000000000')).toBe(true);
    expect(isPlaceholderPhone('')).toBe(true);
    expect(isPlaceholderPhone('0781234567')).toBe(false);
  });

  test('builds confirmation SMS with ticket details and link', () => {
    const msg = buildTicketSmsMessage({
      movieTitle: 'Gladiator II',
      cinemaName: 'Sky Light Malabe',
      date: '2026-12-08T00:00:00.000Z',
      startAt: '15:30',
      seatLabels: ['E4', 'E5'],
      bookingRef: '4D995F83',
      ticketUrl: 'http://localhost:3000/#/ticket/4d995f83-2dda',
    });
    expect(msg).toContain('Sky Lights Cinema');
    expect(msg).toContain('Gladiator II');
    expect(msg).toContain('E4, E5');
    expect(msg).toContain('4D995F83');
    expect(msg).toContain('http://localhost:3000/#/ticket/4d995f83-2dda');
  });

  test('falls back to console mode when no SMS provider env is configured', async () => {
    const result = await sendSMS({ to: '0781234567', message: 'Test ticket SMS' });
    expect(result.provider).toBe('console');
    expect(result.to).toBe('+94781234567');
  });
});
