export const FREE_COURSE = { modules: 5, lessonsPerModule: 5, moduleQuestions: 5, finalQuestions: 50, passMark: 70 } as const;
export function isFreeCourse(fee: number, section: string) { return fee === 0 && section !== 'featured'; }
export function freeCoursePassed(score: number) { return Number.isFinite(score) && score >= FREE_COURSE.passMark && score <= 100; }
export function canDeleteCourse(published: boolean) { return !published; }
export function isRecordedAssessment(kind: string) { return kind === 'final'; }
export type Assessment = { session_id: string; title: string; kind: string; deadline: string | null; questions: { id: string; prompt: string; options: string[] }[] };