import type { AssessmentCategory } from './assessment-rules';

export function badgeEligible(category: AssessmentCategory | undefined) {
 return category === 'paid';
}