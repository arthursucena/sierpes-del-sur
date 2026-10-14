export interface WhatsAppOrderLine {
  productName: string;
  variantLabel: string;
  quantity: number;
  subtotal: number;
}

const currency = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
  maximumFractionDigits: 0,
});

export function isValidWhatsAppNumber(phone: string): boolean {
  return /^\d{10,15}$/.test(phone.trim());
}

/** Build a reviewable inquiry, without placing or reserving an order. */
export function buildWhatsAppOrderUrl(
  phone: string,
  lines: WhatsAppOrderLine[],
  total: number,
): string {
  const number = phone.trim();
  if (!isValidWhatsAppNumber(number)) throw new Error('INVALID_WHATSAPP_NUMBER');
  if (!lines.length || !Number.isSafeInteger(total) || total < 0) {
    throw new Error('INVALID_ORDER');
  }
  const details = lines
    .map((line) => {
      if (
        !Number.isSafeInteger(line.quantity) ||
        line.quantity < 1 ||
        line.quantity > 99 ||
        !Number.isSafeInteger(line.subtotal) ||
        line.subtotal < 0
      ) {
        throw new Error('INVALID_ORDER');
      }
      return (
        `• ${line.productName} (${line.variantLabel})\n` +
        `  Cantidad: ${line.quantity}\n  Subtotal: ${currency.format(line.subtotal)}`
      );
    })
    .join('\n\n');
  const message = [
    '¡Hola! ¿Cómo andan?',
    '',
    'Quisiera consultar para comprar estos productos de Sierpes del Sur:',
    '',
    details,
    '',
    `*Total: ${currency.format(total)}*`,
    '',
    '¿Me cuentan cómo coordinamos el pago y la entrega?',
    '',
    '¡Muchas gracias!',
  ].join('\n');
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}
