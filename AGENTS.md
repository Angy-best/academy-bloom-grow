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
- Public catalog and account pages stay outside the managed authenticated layout; private Academy views live under it so browsing never requires an account.
- Persist profiles, programs, enrollments and certificates in Cloud with owner-scoped access; verification uses an exact-ID database function, not certificate lists. Only phone is editable on profiles; identity fields are immutable through Data API grants.
- Keep shared Academy controls in focused components, validate account/certificate inputs with shared schemas, and define visual roles in global semantic CSS tokens with fonts loaded in the root head.
- Store catalog fees, ratings, grouping and eligibility on program rows; render the same catalog component publicly and under Available Certifications.
- The admin console uses a shared username/password in server secrets with an encrypted session cookie; every admin server function checks that session before using the privileged client (admins are not learner accounts), and sign-in is throttled via a service-only attempts table.
- Delete unpublished courses by tombstoning the catalog row through a service-only atomic function, preserving enrollments, exam history and certificate verification.
- Score assessments and issue certificates in owner-authenticated atomic database functions with private answer snapshots; clients cannot supply scores, names or certificate identifiers. Module quiz percentages live in owner-scoped progress, excluded from final records.
- Use the private snapshot scoring helper for matching auto/manual papers and expose score_exact with legacy-score fallback in all assessment reads; this preserves decimal precision without rewriting existing certificate records.
- Apply the shared roundScore helper at all score presentation boundaries, including admin inputs; preserve exact stored scores and eligibility checks to avoid altering marking or issued credentials.
- Render certificate previews/PNG downloads from the same vector artwork and semantic tokens, choosing free or professional module by identifier family; bundle certificate fonts and convert exported lettering to vector paths so PNG matches preview; issued identifiers stay stable, with legacy shapes validated before verification lookups.
- Paid and featured programs are exam-only; atomic scoring includes every question with server-enforced result visibility, certificate release and retry eligibility. Account deletion re-verifies the password server-side.
- Course screen selection prioritizes an in-memory submission and stored final result over a consumed-payment lock, so post-submission refreshes cannot replace results with checkout; payment authorization remains server-enforced.
- Persist assessment answers and active-time budgets atomically with serialized saves and clock checkpoints; clock recovery is computed server-side (free: away time never counts; paid/featured: beyond a grace window); interruption recovery never starts a new attempt.
- Derive result release/retry from stored timestamps; Flutterwave hosted checkout is server-verified and settled idempotently by service-only code/signed webhooks; each verified current-mode payment enrolls/reserves one attempt.
- Keep attempt history behind an owner-authenticated redacted database function; remove enrollment and lesson/module progress atomically while preserving submitted final attempts and certificates, so removal/re-enrollment cannot bypass retry windows.
- Admins edit unreleased paid/featured scores only through a service-only atomic function that reconciles retry dates and pending certificates.
- Reserve the professional serial atomically on every non-free final attempt; both scoring paths derive certificate IDs from it and verification retains prior issued IDs as aliases.
- Prepare credential PNG files before enabling device actions and invoke native sharing synchronously on a tap to preserve mobile user activation.
- Render paid expert and featured honour badges from shared personalized vector artwork, deriving badge kind from released attempt category and score; reuse that kind in previews and exports.
- Normalize authored numeric/option prefixes only in shared display helpers before adding UI numbering; keep exam-only summary values and My Learning removal eligibility in shared course rules.
- Grant learner/public roles only privileges their policies need (none on answer/session/lesson/job tables; profile update phone-only) so policy mistakes can't expose answers.

- Lapsed paid/featured exams are auto-submitted on demand by service-only submit_expired_assessments_for when the learner opens My Academy or a course; no cron, to conserve Cloud credits.