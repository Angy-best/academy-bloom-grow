export const FREE_COURSE = { modules: 5, lessonsPerModule: 5, moduleQuestions: 5, finalQuestions: 30, passMark: 70 } as const;
export function isFreeCourse(fee: number, section: string) { return fee === 0 && section !== 'featured'; }
export function canRemoveLearningProgram(fee: number, section: string, hasSubmittedAttempt: boolean) { return isFreeCourse(fee, section) && !hasSubmittedAttempt; }
export const EXAM_ONLY_REQUIREMENTS = { totalQuestions: 50, passMark: 70 } as const;
export function freeCoursePassed(score: number) { return Number.isFinite(score) && score >= FREE_COURSE.passMark && score <= 100; }
export function canDeleteCourse(published: boolean) { return !published; }
export function isRecordedAssessment(kind: string) { return kind === 'final'; }
export function moduleQuizScore(results: {quiz_id: string; score: number|null}[], quizId: string) { return results.find(r => r.quiz_id === quizId)?.score ?? null; }
export function learningAction(fee: number, section: string) { return isFreeCourse(fee, section) ? 'Open Course' : 'Take assessment'; }
/** A consumed payment must not replace a submitted assessment with another checkout. */
export function courseScreen(locked:boolean, hasAssessment:boolean, hasSubmittedAttempt:boolean, hasActiveSession:boolean) {
 if(hasAssessment)return 'assessment';
 if(locked&&hasSubmittedAttempt&&!hasActiveSession)return 'result';
 return locked?'payment':'course';
}
export function learnerGroupCounts(users: {kinds: string[]}[]) { return {all: users.length, free: users.filter(u=>u.kinds.includes('free')).length, paid: users.filter(u=>u.kinds.includes('paid')).length, featured: users.filter(u=>u.kinds.includes('featured')).length}; }
export function certificateStyle(id: string) { return id.startsWith('SCA-') && !id.startsWith('SCA-FREE-') ? 'professional' : 'free'; }
export type Assessment = { session_id: string; title: string; kind: string; deadline: string | null; category?: 'free'|'paid'|'featured'; answers?:number[]; texts?:string[]; remaining_seconds?:number|null; questions: { id: string; prompt: string; options: string[]; qtype?: QuestionType }[] };
export type QuestionType = 'single'|'multiple'|'truefalse'|'text'|'open';
export function isAnswered(qtype: QuestionType|undefined, answer: number, text: string) { return qtype==='text'||qtype==='open' ? text.trim().length>0 : qtype==='multiple' ? answer>0 : answer>=0; }
export function toggleOption(mask: number, option: number) { const next=(mask>0?mask:0)^(1<<option); return next===0?-1:next; }