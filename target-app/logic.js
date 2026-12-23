export function splitBill(total, people) {
  if (typeof total !== 'number' || Number.isNaN(total)) {
    return { error: 'total must be a number', status: 400 };
  }
  const perPerson = Number((total / people).toFixed(2));
  return { status: 200, total, people, perPerson };
}

export function applyDiscount(amount, percent) {
  if (typeof amount !== 'number' || typeof percent !== 'number') {
    return { error: 'amount and percent must be numbers', status: 400 };
  }
  const finalAmount = Number((amount - (amount * percent) / 100).toFixed(2));
  return { status: 200, original: amount, percent, finalAmount };
}

export function buildUserSlug(name) {
  if (typeof name !== 'string') {
    return { error: 'name must be a string', status: 400 };
  }
  const trimmed = name.trim();
  if (!trimmed) {
    return { error: 'name cannot be empty', status: 400 };
  }
  const slug = trimmed
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  if (!slug) {
    return { error: 'name must contain alphanumeric characters', status: 400 };
  }
  return { status: 200, slug };
}

export function summarizeInvoice(invoice) {
  if (!invoice || typeof invoice !== 'object' || !Array.isArray(invoice.items)) {
    return { error: 'invoice must be an object with an items array', status: 400 };
  }
  for (const item of invoice.items) {
    if (!item || typeof item !== 'object' || typeof item.price !== 'number' || typeof item.qty !== 'number' || item.price < 0 || item.qty < 0) {
      return { error: 'each item must have valid numeric price and qty', status: 400 };
    }
  }
  const subtotal = invoice.items.reduce((sum, item) => sum + item.price * item.qty, 0);
  return { status: 200, itemCount: invoice.items.length, subtotal: Number(subtotal.toFixed(2)) };
}

const SAMPLE_ITEMS = [
  { id: 1, title: 'Omega crash-safe workflow' },
  { id: 2, title: 'Tirion headless code fixer' },
  { id: 3, title: 'SonarQube quality gate' },
  { id: 4, title: 'Morning handover report' },
];

export function searchCatalog(query) {
  if (typeof query !== 'string') {
    return { error: 'query must be a string', status: 400 };
  }
  let pattern;
  try {
    pattern = new RegExp(query, 'i');
  } catch {
    return { error: 'Invalid regular expression', status: 400 };
  }
  const matches = SAMPLE_ITEMS.filter((item) => pattern.test(item.title));
  return { status: 200, count: matches.length, matches };
}
