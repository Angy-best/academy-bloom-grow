<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Academy architecture
- Keep public catalog and account pages outside the managed authenticated layout; private Academy views live under it so browsing never requires an account.
- Persist profiles, programs, enrollments and earned certificates in Cloud with owner-scoped access; verification uses an exact-ID database function instead of exposing certificate lists.
- Only optional phone data may be updated on profiles; account identity fields are immutable through Data API grants.
- Keep shared Academy controls in focused components and validate account and certificate inputs with shared schemas.
- Define Academy visual roles in global semantic CSS tokens and load fonts in the root head so all public and private views share one reference-based design system.

- Store catalog fees, ratings, grouping and eligibility on program rows; render the same focused catalog component publicly and under Available Certifications to avoid divergent offering details.
- The admin console uses a shared username/password held in server secrets with an encrypted session cookie; every admin server function checks that session before using the privileged client, because admins are not Academy learner accounts.
- Delete unpublished courses by tombstoning their catalog row through a service-only atomic function; this preserves enrollments, exam history and issued certificate verification.
- Score assessments and issue certificates in owner-authenticated atomic database functions with private answer snapshots; module quiz percentages live in owner-scoped learning progress, excluded from final examination records, and clients cannot provide scores, names or certificate identifiers.
- Prepare free curricula one saved stage per explicit admin request, with leased single-flight processing and atomic saves; no recurring schedules or status polling may spend credits unattended.
- Render certificate previews and PNG downloads from the same vector artwork and semantic tokens, choosing free or the focused professional certificate module by identifier family; personalized fields remain identical in the preview and download, and issued identifiers stay stable for verification.
- Bundle professional certificate fonts and convert exported lettering to vector paths using those fonts so PNG typography matches the preview without image font fallback; validate canonical and legacy issued identifier shapes before public verification lookups to separate format errors without extra Cloud calls.
- Paid and featured programs are exam-only; atomic scoring includes every question, with server-enforced result visibility, certificate release and retry eligibility; account deletion re-verifies the password server-side before privileged removal.
- Persist assessment answers and active-time budgets atomically, with serialized answer saves and active-session clock checkpoints; interruption recovery never starts a new attempt.
- Derive result release/retry from stored timestamps without scheduled work; Flutterwave hosted checkout is server-verified, settled idempotently by service-only code/signed webhooks, and each verified current-mode payment enrolls/reserves one attempt.
- Keep attempt history behind an owner-authenticated redacted database function so pending scores and certificates cannot leak through direct reads or verification.
- Remove enrollment and lesson/module progress atomically while preserving submitted final attempts and certificates, preventing removal/re-enrollment from bypassing retry windows.
- Exam clock recovery is computed server-side in the start/save functions from clock checkpoints (free: away time never counts; paid/featured: away time counts only beyond a grace window); clients never supply elapsed time.
- Admins edit unreleased paid/featured scores only through a service-only atomic function that also reconciles retry dates and pending certificates.
- Reserve the professional serial atomically on every non-free final attempt; both scoring paths derive certificate IDs from that reservation and exact verification retains prior issued IDs as aliases.
- Prepare credential PNG files before enabling device actions and invoke native sharing synchronously on a tap; this preserves mobile user activation and shares the actual artwork.
- Render paid expert and featured honour badges from shared personalized vector artwork, deriving badge kind from released attempt category and score; reuse that kind in previews and exports without extra Cloud reads.
- Normalize authored numeric/option prefixes only in shared display helpers before adding UI numbering; this prevents learner/admin duplicates without altering saved assessment answers.
- Keep exam-only summary values and My Learning removal eligibility in shared course rules so enrolled screens and enrollment details use consistent requirements.
- Grant learner/public roles only privileges their policies need (none on answer/session/lesson/job tables; profile update phone-only) so policy mistakes can't expose answers; admin sign-in is throttled via a service-only attempts table.
- Exam submission is finalized by the shared service-only finalize_academy_assessment function, called both by submit_academy_assessment and the per-minute sweep_expired_assessments pg_cron job that auto-submits lapsed paid/featured timers; keep both paths on that one function.
