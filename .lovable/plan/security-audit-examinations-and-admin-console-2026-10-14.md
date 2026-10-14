# Security audit: examinations and admin console

## Actual architecture (verified)
- App: TanStack Start (React) running on edge workers; all sensitive logic runs in server functions.
- Backend: Lovable Cloud (Postgres database, Auth, private file storage `course-materials`).
- Learner auth: Cloud Auth email/password; server functions verify the signed token on every call.
- Admin auth: separate shared username/password stored as server secrets; on success an encrypted, httpOnly, secure session cookie (8 h) is issued. No learner account can become admin.
- Payments: not connected (no provider code present), so nothing to preserve there beyond the existing payment table checks.

## Findings

### 1–2. Where answers live and where marking happens
- Correct answers are stored only in `quiz_questions.correct_index` (and a private snapshot inside `assessment_sessions.questions` when an exam starts).
- Starting an exam runs a database function that strips `correct_index` before returning questions. Scoring runs entirely inside the database submit function; the browser only sends chosen option numbers.
- The learner course loader selects quiz titles/limits only, never questions or answers.
- Results return only a percentage (no corrections). Frontend bundle contains no answer data.
- Verdict: answers are never sent to the candidate browser. **Secure.**

### 3–5. Admin panel authorization
- All 20 admin server functions call `requireAdmin()` server-side, which rejects requests without a valid encrypted admin cookie before touching the privileged client. Direct calls to the endpoints without the cookie fail. **Secure.**
- Privileged database functions (edit score, store curriculum, claim job, delete course) are executable only by the service role. Live test as an anonymous caller: denied / not found. **Secure.**
- Weakness: admin login has only an 800 ms delay, no lockout, so the shared password could be brute-forced slowly.

### 4. Direct database access (live-tested with the public key)
- `quiz_questions`, `quizzes`, `assessment_sessions`, `quiz_attempts`, `certificates`, `profiles`, `curriculum_jobs`, `academy_job_config` all returned zero rows to an outsider.
- Weakness (defence in depth): these tables still carry broad table grants; protection relies solely on row security having no policies. One mistaken future policy would expose answers.

### 6. Secrets
- Only the publishable (public by design) key is in frontend code. Service key, admin password, session secret and AI key are read only inside server handlers. **Secure.**

### 7. Result manipulation
- Clients cannot send scores, names or certificate IDs; the server computes score, pass/fail, timing and certificate issue. Timer recovery is computed server-side. **Secure.**
- **Real vulnerability found:** learners can edit their own first name, last name and email directly in the database (column grants were never restricted, contrary to the intended design). Because certificates copy the profile name at issue time, a learner could put someone else's name on a certificate they earn.
- Minor: free-course module quizzes can be retaken unlimited times and return a score each time, allowing trial-and-error answer discovery. These scores are not recorded and do not affect certificates; final exams are not affected (2-attempt cap for free, payment/wait windows for paid/featured).

## Proposed fixes
1. Restrict learner profile updates to the phone column only (revoke table-wide update, grant update on `phone`). Name and email stay read-only as already shown in Profile.
2. Revoke all direct table privileges from public/learner roles on answer and admin tables (`quiz_questions`, `quizzes`, `assessment_sessions`, `course_modules`, `course_lessons`, `curriculum_jobs`, `academy_job_config`) and unused write privileges elsewhere, keeping only what existing policies need (reads of own rows, enrollment insert, phone update, published catalog read).
3. Add admin login throttling: after 5 failed attempts within 15 minutes, block further attempts for 15 minutes, stored in a private database table (no recurring jobs, negligible Cloud cost).
4. Leave module-quiz behaviour unchanged (percentage only, as you requested) and note it as accepted risk.

## Verification after changes
- Re-run outsider and signed-in-learner direct database requests against answer tables (expect permission denied).
- Attempt to change name/email as a learner (expect denied); phone update still works.
- Call admin endpoints without cookie (expect Unauthorized); confirm 6th wrong login is blocked.
- Run existing tests and confirm exam start/save/submit still work for a learner.

## Will remain unverified
- Live payment flows (no provider connected).
- Brute-force resistance beyond the lockout rule; strength of the admin password itself.
