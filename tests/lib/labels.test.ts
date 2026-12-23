import { describe, expect, it } from 'vitest';
import { OrgSettings } from '@/lib/contracts';
import { checkDetail, GATE_CHECKS, holdReason } from '@/lib/labels';
import { evaluateGate, type GateInput } from '@/server/pipeline/gate';

const gate = (over: Partial<GateInput> = {}) =>
  evaluateGate({
    intent: 'product_question', riskFlags: [], sentiment: 'neutral', urgency: 'low', topSimilarity: 0.9, orderVerified: false,
    validator: { passed: true, violations: [] }, groundedness: { verdict: 'supported', unsupportedClaims: [] }, needsHumanBecause: null,
    autoRepliesInThread24h: 0, draftTier: 'primary', customerBlocked: false, settings: OrgSettings.parse({}), isDemo: false, ...over,
  }).checks;

describe('gate wording', () => {
  it('covers exactly the checks the gate runs', () => {
    expect(gate().map((c) => c.id).sort()).toEqual(Object.keys(GATE_CHECKS).sort());
  });

  it('gives no reason when every check passes', () => {
    expect(holdReason(gate())).toBeNull();
  });

  it('leads with the specific risk, and skips a vague one when there is a better reason', () => {
    expect(holdReason(gate({ intent: 'complaint_return', riskFlags: ['refund_request', 'damaged_item'] }))).toBe('Refund request, damaged item');
    expect(holdReason(gate({ intent: 'custom_bulk_order', riskFlags: ['other_sensitive'] }))).toBe('Custom or bulk order: always goes to a person');
    expect(holdReason(gate({ riskFlags: ['other_sensitive'] }))).toBe('Sensitive topic');
  });

  it('turns match scores into words', () => {
    const c = gate({ topSimilarity: 0.4 }).find((x) => x.id === 'retrieval_strong')!;
    expect(checkDetail(c)).toBe('Match 0.400, needs 0.75');
  });
});
