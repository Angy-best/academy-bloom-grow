export type DashboardView = 'my' | 'available' | 'certificates' | 'profile';

/**
 * Which Academy section a learner lands on.
 * A learner who has not enrolled in or started anything sees Available Certifications;
 * anyone with at least one enrollment sees My Learning. An explicit request always wins.
 */
export function defaultDashboardView(
  enrollmentCount: number,
  requested?: DashboardView | undefined,
): DashboardView {
  if (requested) return requested;
  return enrollmentCount > 0 ? 'my' : 'available';
}
