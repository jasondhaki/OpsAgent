// Owner-facing wording for enum values and pipeline codes. One place, so the queue, ticket,
// trace and demo all say the same thing. Unknown values fall back to humanize().
import type { GateDecision } from './contracts';
import { humanize } from './format';

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const lookup = (map: Record<string, string>) => (k: string) => map[k] ?? cap(humanize(k));

export const intentLabel = lookup({
  shipping_payment: 'Delivery and payment',
  custom_bulk_order: 'Custom or bulk order',
  complaint_return: 'Complaint or return',
  payment_issue: 'Payment problem',
});

export const statusLabel = lookup({ error: 'Failed' });

export const languageLabel = lookup({ bn: 'বাংলা', en: 'English', mixed: 'Banglish or mixed' });

export const riskLabel = lookup({
  refund_request: 'Refund request',
  prompt_injection_suspected: 'Tries to instruct the AI',
  personal_data_shared: 'Contains personal data',
  other_sensitive: 'Sensitive topic',
});

export const eventLabel = lookup({
  ingested: 'Message received',
  classified: 'Message classified',
  context_gathered: 'Knowledge base searched',
  drafted: 'Reply drafted',
  gate_evaluated: 'Gate checked',
  autosent: 'Reply sent automatically',
  ai_unavailable: 'AI was unavailable',
  closed_spam: 'Closed as spam',
  lead_status_changed: 'Lead status changed',
});

export function actorLabel(actor: string): string {
  if (actor.startsWith('user:')) return 'a teammate';
  if (actor.startsWith('telegram:')) return 'a teammate on Telegram';
  return { ai: 'the AI', system: 'OpsAgent', bridge: 'the Gmail bridge' }[actor] ?? actor;
}

export const violationLabel = lookup({
  UNSUPPORTED_NUMBER: "Number that isn't in the knowledge base",
  DISALLOWED_URL: "Link that isn't on the allowed list",
  COMMITMENT: "Promise the knowledge base doesn't back up",
  LANGUAGE_MISMATCH: 'Reply is in the wrong language',
  TOO_LONG: 'Reply is too long',
  EMPTY_CITATIONS: 'Answer cites no source',
  INVALID_CITATION: "Cites a source that wasn't retrieved",
  LEAKED_MARKER: 'Internal marker left in the text',
  PLACEHOLDER_LEFT: 'Unfilled placeholder left in the text',
});

/** Each gate check, worded for when it passes and when it holds the reply. */
export const GATE_CHECKS: Record<string, { pass: string; fail: string }> = {
  intent_allowed: { pass: 'Routine kind of question', fail: 'This kind of message always goes to a person' },
  no_risk_flags: { pass: 'No risk flags', fail: 'Risk flagged' },
  sentiment_ok: { pass: 'Customer is calm', fail: 'Customer sounds upset' },
  urgency_ok: { pass: 'Not urgent', fail: 'Marked urgent' },
  retrieval_strong: { pass: 'Strong match in the shop’s facts', fail: 'No strong match in the shop’s facts' },
  validator_passed: { pass: 'No unsupported numbers, promises or links', fail: 'Draft contains something unsupported' },
  grounded: { pass: 'Every claim is backed by a source', fail: 'Claims not confirmed against a source' },
  no_human_request: { pass: 'AI did not ask for help', fail: 'AI asked for a person' },
  thread_cap: { pass: 'Under the automatic reply limit', fail: 'Automatic reply limit reached' },
  primary_model: { pass: 'Written by the main AI model', fail: 'Written by the backup AI model' },
  customer_ok: { pass: 'Customer is not blocked', fail: 'Customer is blocked' },
};

type Check = GateDecision['checks'][number];

export const checkLabel = (c: Pick<Check, 'id' | 'passed'>) => GATE_CHECKS[c.id]?.[c.passed ? 'pass' : 'fail'] ?? cap(humanize(c.id));

/** Turns the raw check detail (enum values, codes) into words. Undefined when it adds nothing. */
export function checkDetail(c: Check): string | undefined {
  if (!c.detail) return undefined;
  const list = (f: (s: string) => string) => cap([...new Set(c.detail!.split(', '))].map((x) => f(x).replace(/^[A-Z](?=[a-z])/, (l) => l.toLowerCase())).join(', '));
  switch (c.id) {
    case 'intent_allowed':
      return intentLabel(c.detail);
    case 'no_risk_flags':
      return list(riskLabel);
    case 'validator_passed':
      return list(violationLabel);
    case 'retrieval_strong': {
      const m = /^top (\S+) vs min (\S+)$/.exec(c.detail);
      if (m) return m[1] === 'none' ? 'Nothing relevant found' : `Match ${m[1]}, needs ${m[2]}`;
      return { 'not applicable to intent': 'Not looked up for this kind of message' }[c.detail] ?? cap(c.detail);
    }
    case 'grounded':
      return c.detail === 'not run' ? 'Skipped, because another check had already failed or AI quota ran out' : cap(humanize(c.detail));
    case 'thread_cap':
      return `${c.detail.replace('/', ' of ')} used today`;
    case 'primary_model':
      return c.passed ? undefined : cap(c.detail);
    default:
      return cap(c.detail);
  }
}

// What a reviewer most needs to know first.
const PRIORITY = ['customer_ok', 'no_risk_flags', 'intent_allowed', 'validator_passed', 'retrieval_strong', 'no_human_request'];

/** One line for list rows: why this ticket is waiting for a person. */
export function holdReason(checks: Check[]): string | null {
  const failed = checks.filter((c) => !c.passed);
  if (!failed.length) return null;
  // A bare "sensitive" flag says little, so prefer any more specific reason.
  const specific = failed.filter((c) => !(c.id === 'no_risk_flags' && c.detail === 'other_sensitive'));
  const from = specific.length ? specific : failed;
  const top = PRIORITY.map((id) => from.find((c) => c.id === id)).find(Boolean) ?? from[0];
  if (top.id === 'no_risk_flags') return checkDetail(top) ?? checkLabel(top);
  if (top.id === 'intent_allowed' && top.detail) return `${intentLabel(top.detail)}: always goes to a person`;
  return checkLabel(top);
}
