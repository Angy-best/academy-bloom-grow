import type { AssessmentCategory } from './assessment-rules';

export function badgeEligible(category: AssessmentCategory | undefined) {
 return category === 'paid';
}

export type BadgeKind = 'expert' | 'honour';
export function earnedBadge(category: AssessmentCategory | undefined, score?: number | null): BadgeKind | null {
 if (category === 'paid') return 'expert';
 return category === 'featured' && score != null && score >= 90 && score <= 100 ? 'honour' : null;
}