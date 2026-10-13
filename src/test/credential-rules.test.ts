import { describe, expect, it } from 'vitest';
import { badgeEligible } from '@/lib/credential-rules';
describe('earned badge eligibility', () => {
 it('includes paid certification', () => expect(badgeEligible('paid')).toBe(true));
 it('excludes free certification', () => expect(badgeEligible('free')).toBe(false));
 it('excludes featured certification', () => expect(badgeEligible('featured')).toBe(false));
 it('does not award a badge without a known category', () => expect(badgeEligible(undefined)).toBe(false));
});