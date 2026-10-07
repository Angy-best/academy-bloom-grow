import { describe, expect, it } from 'vitest';
import { FREE_COURSE, freeCoursePassed, isFreeCourse, canDeleteCourse } from '@/lib/free-course-rules';
describe('free course requirements', () => {
 it('has five modules', () => expect(FREE_COURSE.modules).toBe(5));
 it('has five lessons per module and 25 total', () => { expect(FREE_COURSE.lessonsPerModule).toBe(5); expect(FREE_COURSE.modules * FREE_COURSE.lessonsPerModule).toBe(25); });
 it('has five module quiz questions', () => expect(FREE_COURSE.moduleQuestions).toBe(5));
 it('has 50 final examination questions', () => expect(FREE_COURSE.finalQuestions).toBe(50));
 it('issues a certificate at 70%', () => expect(freeCoursePassed(70)).toBe(true));
 it('does not issue a certificate below 70%', () => expect(freeCoursePassed(69)).toBe(false));
 it('does not apply free rules to paid courses', () => expect(isFreeCourse(250000, 'certification')).toBe(false));
 it('does not apply free rules to featured courses', () => expect(isFreeCourse(0, 'featured')).toBe(false));
 it('allows unpublished-course deletion', () => expect(canDeleteCourse(false)).toBe(true));
 it('rejects published-course deletion', () => expect(canDeleteCourse(true)).toBe(false));
});