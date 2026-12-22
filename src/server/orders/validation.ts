// Validation of POST /api/orders bodies. Shape first (zod), then the
// field rules shared with the checkout form (order-contract.ts).

import { z } from 'zod';
import { CHECKOUT_COUNTRIES, COMMERCE } from '../../data/commerce.ts';
import { LOCALES } from '../../i18n/index.ts';
import {
  EMAIL_PATTERN,
  FIELD_LIMITS,
  type CreateOrderRequest,
  type FieldErrorCode,
} from '../../lib/order-contract.ts';

const MAX_LINES = 50;

const requestSchema = z.object({
  idempotencyKey: z.string().uuid(),
  locale: z.enum(LOCALES),
  lines: z
    .array(
      z.object({
        productId: z.string().min(1).max(80),
        optionId: z.string().min(1).max(80),
        quantity: z.number().int().min(1).max(COMMERCE.maxLineQuantity),
      }),
    )
    .min(1)
    .max(MAX_LINES),
  expectedTotal: z.number().int().min(0),
  customer: z.object({
    name: z.string(),
    email: z.string(),
    emailConfirm: z.string(),
    country: z.string(),
    company: z.string().optional(),
    notes: z.string().optional(),
  }),
  consents: z.record(z.string(), z.string().max(40)),
  website: z.string().max(500).optional(),
});

export type ParsedOrderRequest = z.infer<typeof requestSchema>;

/** Shape check. Null means the body isn't something our checkout could send. */
export function parseOrderRequest(body: unknown): ParsedOrderRequest | null {
  const result = requestSchema.safeParse(body);
  return result.success ? result.data : null;
}

export interface CleanCustomer {
  name: string;
  email: string;
  country: string;
  company: string | null;
  notes: string | null;
}

const COUNTRIES = new Set<string>(CHECKOUT_COUNTRIES);

/** Field rules. Returns the cleaned customer or per-field error codes. */
export function validateCustomer(
  customer: CreateOrderRequest['customer'],
): { ok: true; customer: CleanCustomer } | { ok: false; fields: Record<string, FieldErrorCode> } {
  const fields: Record<string, FieldErrorCode> = {};
  const name = customer.name.trim();
  const email = customer.email.trim();
  const confirm = customer.emailConfirm.trim();
  const company = customer.company?.trim() || null;
  const notes = customer.notes?.trim() || null;

  if (!name) fields.name = 'required';
  else if (name.length > FIELD_LIMITS.name) fields.name = 'tooLong';

  if (!email) fields.email = 'required';
  else if (email.length > FIELD_LIMITS.email) fields.email = 'tooLong';
  else if (!EMAIL_PATTERN.test(email)) fields.email = 'email';

  if (!confirm) fields.emailConfirm = 'required';
  else if (confirm.toLowerCase() !== email.toLowerCase()) fields.emailConfirm = 'emailMismatch';

  if (!customer.country) fields.country = 'required';
  else if (!COUNTRIES.has(customer.country)) fields.country = 'invalid';

  if (company && company.length > FIELD_LIMITS.company) fields.company = 'tooLong';
  if (notes && notes.length > FIELD_LIMITS.notes) fields.notes = 'tooLong';

  if (Object.keys(fields).length > 0) return { ok: false, fields };
  return { ok: true, customer: { name, email, country: customer.country, company, notes } };
}
