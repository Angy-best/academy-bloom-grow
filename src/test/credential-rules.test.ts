import { describe, expect, it } from 'vitest';
import { badgeEligible, earnedBadge } from '@/lib/credential-rules';
describe('earned badge eligibility', () => {
 it('includes paid certification', () => expect(badgeEligible('paid')).toBe(true));
 it('excludes free certification', () => expect(badgeEligible('free')).toBe(false));
 it('excludes featured certification', () => expect(badgeEligible('featured')).toBe(false));
 it('does not award a badge without a known category', () => expect(badgeEligible(undefined)).toBe(false));
});
describe('featured honour badge eligibility', () => {
 it('awards honour at 91 percent', () => expect(earnedBadge('featured', 91)).toBe('honour'));
 it('awards honour at 100 percent', () => expect(earnedBadge('featured', 100)).toBe('honour'));
 it('awards honour at 90 percent', () => expect(earnedBadge('featured', 90)).toBe('honour'));
 it('does not award honour at 89 percent', () => expect(earnedBadge('featured', 89)).toBe(null));
 it('does not award honour for a 70 percent pass', () => expect(earnedBadge('featured', 70)).toBe(null));
 it('does not award an unreleased result', () => expect(earnedBadge('featured', null)).toBe(null));
 it('does not award honour for an invalid score', () => expect(earnedBadge('featured', 101)).toBe(null));
 it('keeps the paid expert badge', () => expect(earnedBadge('paid', 95)).toBe('expert'));
 it('never awards a free badge', () => expect(earnedBadge('free', 100)).toBe(null));
});