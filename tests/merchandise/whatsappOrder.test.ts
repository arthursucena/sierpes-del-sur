import { describe, expect, it } from 'vitest';
import { buildWhatsAppOrderUrl } from '../../src/features/merchandise/utils/whatsappOrder';
const lines = [{ productName: 'Remera Sierpes', variantLabel: 'M', quantity: 2, subtotal: 30000 }];
describe('WhatsApp order inquiry', () => {
  it('accepts an international number and encodes real line breaks', () => {
    const url = new URL(buildWhatsAppOrderUrl('5493411234567', lines, 30000));
    expect(url.pathname).toBe('/5493411234567');
    expect(url.searchParams.get('text')).toContain('Remera Sierpes (M)\n  Cantidad: 2\n');
    expect(url.searchParams.get('text')).not.toContain('\\n');
  });
  it('rejects malformed numbers rather than opening another destination', () => {
    for (const phone of ['', '123', '+5493411234567', '5493411234567?x=1']) {
      expect(() => buildWhatsAppOrderUrl(phone, lines, 30000)).toThrow();
    }
  });
  it('rejects empty orders, invalid quantities and unsafe totals', () => {
    expect(() => buildWhatsAppOrderUrl('5493411234567', [], 0)).toThrow();
    expect(() =>
      buildWhatsAppOrderUrl('5493411234567', [{ ...lines[0], quantity: 100 }], 30000),
    ).toThrow();
    expect(() => buildWhatsAppOrderUrl('5493411234567', lines, Infinity)).toThrow();
  });
});
