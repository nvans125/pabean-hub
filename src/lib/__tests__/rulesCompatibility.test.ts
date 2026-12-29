import { describe, expect, it } from 'vitest';
import rules from '../../../firestore.rules?raw';
import { createSeedState } from '../../data/seedData';

function extractFieldList(rulesText: string, fnName: string, helperName: string): string[] {
  const fnMatch = rulesText.match(new RegExp(`function ${fnName}\\([\\s\\S]*?\\n    \\}`));
  if (!fnMatch) throw new Error(`Function ${fnName} not found`);
  const listMatch = fnMatch[0].match(new RegExp(`${helperName}\\([^,]+,\\s*\\[([\\s\\S]*?)\\]\\)`));
  if (!listMatch) throw new Error(`${helperName} not found in ${fnName}`);
  return [...listMatch[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
}

describe('firestore.rules compatibility', () => {
  const seed = createSeedState();

  it('keeps seed shipments compatible with isValidProject schema', () => {
    const required = extractFieldList(rules, 'isValidProject', 'hasRequiredFields');
    const allowed = extractFieldList(rules, 'isValidProject', 'hasOnlyAllowedFields');
    const isoDate = /^\d{4}-\d{2}-\d{2}$/;
    const optIsoDate = /^$|^\d{4}-\d{2}-\d{2}$/;

    expect(seed.shipments.length).toBeGreaterThan(0);
    for (const s of seed.shipments) {
      const docData: Record<string, unknown> = { ...s, ownerId: 'test-uid-123' };
      for (const req of required) {
        expect(docData[req], `missing ${req} on ${s.id}`).toBeDefined();
      }
      for (const key of Object.keys(docData)) {
        expect(allowed, `unexpected key ${key} on ${s.id}`).toContain(key);
      }
      expect(isoDate.test(String(docData.createdAt))).toBe(true);
      expect(optIsoDate.test(String(docData.updatedAt ?? ''))).toBe(true);
      expect(optIsoDate.test(String(docData.closedAt ?? ''))).toBe(true);
      expect(optIsoDate.test(String(docData.targetClosingDate ?? ''))).toBe(true);
      expect(Array.isArray(docData.checklist)).toBe(true);
      expect((docData.checklist as unknown[]).length).toBeLessThanOrEqual(100);
      expect(Number.isInteger(docData.packages)).toBe(true);
      expect(Number.isInteger(docData.freeTimeDays)).toBe(true);
    }
  });

  it('keeps workspace settings compatible with isValidWorkspaceSetting without company/quotation', () => {
    const required = extractFieldList(rules, 'isValidWorkspaceSetting', 'hasRequiredFields');
    const allowed = extractFieldList(rules, 'isValidWorkspaceSetting', 'hasOnlyAllowedFields');
    const payload: Record<string, unknown> = { ownerId: 'test-uid-123', ndpbmRates: seed.ndpbmRates };
    for (const req of required) {
      expect(payload[req]).toBeDefined();
    }
    for (const key of Object.keys(payload)) {
      expect(allowed).toContain(key);
    }
    expect(seed).not.toHaveProperty('partners');
    expect(seed).not.toHaveProperty('company');
    expect(seed).not.toHaveProperty('quotation');
  });

  it('separates list and get rules so ownerId queries work cleanly', () => {
    expect(rules).toContain('function isListOwner()');
    expect(rules).toContain('allow list: if isListOwner();');
    expect(rules).toContain('allow get: if isDocOwner();');
  });
});
