// Integer paise <-> rupee strings. Rupees appear only at the UI edge.

const RUPEE_DECIMAL = /^(0|[1-9]\d{0,6})(\.\d{1,2})?$/;
export const MAX_BUDGET_PAISE = 100_000_000; // ₹10,00,000 sanity ceiling

/** Parse a plain decimal rupee string ("9000", "9000.50") into integer paise, or null if invalid. */
export function parseRupeesToPaise(input: string): number | null {
  const text = input.trim();
  if (!RUPEE_DECIMAL.test(text)) return null;
  const [whole, fraction = ''] = text.split('.');
  const paise = Number(whole) * 100 + Number((fraction + '00').slice(0, 2));
  if (!Number.isSafeInteger(paise) || paise <= 0 || paise > MAX_BUDGET_PAISE) return null;
  return paise;
}

/** Format integer paise as Indian rupees: 900000 -> "₹9,000"; 900050 -> "₹9,000.50". */
export function formatPaise(paise: number): string {
  const sign = paise < 0 ? '-' : '';
  const abs = Math.abs(Math.trunc(paise));
  const rupees = Math.floor(abs / 100);
  const remainder = abs % 100;
  const body = rupees.toLocaleString('en-IN');
  return `${sign}₹${body}${remainder ? `.${String(remainder).padStart(2, '0')}` : ''}`;
}

/** Integer paise as an editable rupee decimal string: 900000 -> "9000", 900050 -> "9000.50". */
export function paiseToRupeeInput(paise: number): string {
  const rupees = Math.floor(paise / 100);
  const remainder = paise % 100;
  return remainder ? `${rupees}.${String(remainder).padStart(2, '0')}` : String(rupees);
}
