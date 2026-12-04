# Update 4: cancellations, compensation classes, per-student homework and tests, worksheet exclusions

## Steps to upgrade
| Step | What to do |
| --- | --- |
| 1 | Replace your project folder with this one (keep your own `.env.local`). |
| 2 | Supabase > SQL Editor > run `supabase/migrations/0004_cancellations_compensation_per_student.sql` (after 0003). Safe to run again. |
| 3 | Restart `npm run dev` / redeploy on Vercel. No new packages or settings. |

## What changed
| Area | Change |
| --- | --- |
| Cancel a class | Choose **Teacher cancelled · not counted** or **Student missed · counts as absent**, with an optional reason. From the calendar drawer, the Attendance page and (view only) the student page. |
| Compensation / extra classes | "Add class" offers **Extra (ad-hoc)** or **Compensation** (linked to a cancelled class). One tap from a cancelled class. |
| Reports | Teacher-cancelled classes are left out; "student missed" ones count as absent; compensation and extra classes are labelled. Same in the PDF and the student portal. |
| Homework | Always given to chosen students (grade filter + tick boxes + Select all). Older "whole class" homework keeps working. |
| Tests | Given to chosen students; the marks sheet only lists them. Older tests keep working. |
| Worksheets | Still shared with a grade + board, but you can untick students when uploading, or later with "Who can see it". The database enforces it. |

## New files
| File | Purpose |
| --- | --- |
| `supabase/migrations/0004_cancellations_compensation_per_student.sql` | New columns and the worksheet access rule |
| `src/components/calendar/cancel-class-dialog.tsx` | The cancel choice dialog |
| `src/components/shared/student-picker.tsx` | Tick boxes with Select all / search |
| `src/components/worksheets/worksheet-access-dialog.tsx` | "Who can see it" for a worksheet |

## Changed files
| File | Change |
| --- | --- |
| `supabase/migrations/0003_roles_student_portal.sql` | Uses the same worksheet rule as 0004, so re-running 0003 never removes exclusions |
| `src/lib/actions/sessions.ts` | `cancelSession`, compensation candidates, compensation link on new classes, un-cancel clean-up |
| `src/lib/actions/tests.ts`, `src/lib/actions/worksheets.ts` | Save chosen students / excluded students |
| `src/components/calendar/{add-extra-class-dialog,session-drawer,class-calendar}.tsx` | Extra vs compensation, cancel dialog, labels |
| `src/components/attendance/attendance-board.tsx`, `src/app/(app)/attendance/page.tsx` | Cancel, Compensate, Add class |
| `src/components/homework/homework-form-dialog.tsx` | Student picker |
| `src/components/tests/*`, `src/app/(app)/tests/*` | Student picker for tests |
| `src/components/worksheets/*`, `src/app/(app)/worksheets/page.tsx` | Exclusions on upload and "Who can see it" |
| `src/lib/reports/{build,pdf}.tsx`, `src/components/reports/report-view.tsx`, `src/lib/data/academics.ts` | Report rules for cancelled / compensation classes |
| `src/lib/data/portal.ts`, `src/app/(student)/student/attendance/page.tsx` | Student sees "cancelled by teacher · not counted" or "class missed" |
| `src/app/(app)/students/[id]/page.tsx`, `src/components/dashboard/today-schedule.tsx` | Labels |
| `src/lib/{types,validation}.ts` | New fields and form rules |
| `README.md` | New sections, plus a step-by-step guide for environment variables |

---

# Update 3: student portal, roles, homework, worksheets, tests, reports

## Steps to upgrade (about 15 minutes)

| Step | What to do |
| --- | --- |
| 1 | Replace your project folder with this one (keep your own `.env.local`). |
| 2 | `npm install` (adds `@react-pdf/renderer` for PDF reports). |
| 3 | Supabase > SQL Editor > run `supabase/migrations/0003_roles_student_portal.sql`. **Your current login becomes the admin.** |
| 4 | Add `SUPABASE_SERVICE_ROLE_KEY` and `NEXT_PUBLIC_SITE_URL` to `.env.local` and Vercel (see `.env.example`). |
| 5 | Supabase > Authentication > URL Configuration: add `https://your-domain/auth/confirm` to Redirect URLs. |
| 6 | Restart `npm run dev`, sign in, open **Users** and create student logins. |

Full details are in the README.

## New features

| Area | What is new |
| --- | --- |
| Roles | Admin, Teacher, Student. One sign-in page; each role only reaches its own pages and data. |
| Student portal | Home, Homework, Worksheets, Attendance, Results, Reports, Account (`/student/...`). |
| Passwords | Temporary password must be changed at first sign-in. Forgot password by email. Change password from My account. |
| User management | Create logins (one or all students), teachers and admins; temporary passwords; reset links; disable; delete; activity log. |
| Attendance | Present / Late / Absent / Excused per class, from the Attendance page, the calendar drawer or the student page. |
| Homework | Teacher posts homework; students upload photos; teacher approves, asks to redo or rejects, with comments and score. Attempt history kept. |
| Worksheets | Upload files per grade + board; students of that class download them. |
| Tests | Create tests, enter marks for the class, see averages and a score chart. |
| Reports | Weekly and monthly reports with charts, teacher remarks, PDF download, email to parents and 7-day WhatsApp links. |
| Brand | Your logo is used for the app icon, sidebar, sign-in pages, student home, PDF reports and emails. Colours match the logo. |
| Security | Role-based Row-Level Security on every table, private storage, rate limits, CSP and HSTS headers, audit log. |

## New files

| Folder | Files |
| --- | --- |
| `supabase/migrations/` | `0003_roles_student_portal.sql` |
| `public/brand/` | Logo images (64, 128, 192, 512 px and app icon) |
| `src/app/` | `icon.png`, `apple-icon.png`, `forgot-password/`, `reset-password/`, `change-password/`, `auth/confirm/`, `account-disabled/`, `api/reports/pdf/`, `share/report/` |
| `src/app/(app)/` | `attendance/`, `homework/`, `homework/[id]/`, `worksheets/`, `tests/`, `tests/[id]/`, `reports/`, `reports/[studentId]/`, `students/[id]/`, `users/`, `account/` |
| `src/app/(student)/` | `layout.tsx`, `error.tsx`, `student/` (home, homework, homework/[id], worksheets, attendance, results, reports, account) |
| `src/components/` | `attendance/`, `auth/`, `charts/`, `homework/`, `reports/`, `student/`, `tests/`, `users/`, `worksheets/`, `dashboard/review-queue-widget.tsx`, `shared/confirm-dialog.tsx`, `shared/page-skeleton.tsx` |
| `src/lib/` | `auth.ts`, `audit.ts`, `periods.ts`, `rate-limit.ts`, `site-url.ts`, `storage.ts`, `default-password.ts`, `brand/logo-data.ts`, `client/upload.ts`, `supabase/admin.ts`, `email/templates.ts`, `data/academics.ts`, `data/portal.ts`, `reports/` (build, load, pdf, share-token), `actions/` (account, users, attendance, homework, worksheets, tests, reports) |
| `tests/` | `portal-helpers.test.ts` |

## Changed files

| File | Change |
| --- | --- |
| `.env.example`, `README.md` | New settings and full guide |
| `package.json`, `package-lock.json` | `@react-pdf/renderer` |
| `next.config.ts` | Content Security Policy, HSTS, PDF package setting |
| `src/proxy.ts` (via `src/lib/supabase/proxy.ts`) | Sends each role to its own area; public reset and share pages |
| `src/app/(app)/layout.tsx` | Staff only; role-aware navigation |
| `src/app/(app)/dashboard/page.tsx` | Homework to review, attendance to mark; fees only for admins |
| `src/app/(app)/fees/page.tsx` | Admin only |
| `src/app/(app)/students/page.tsx`, `src/components/students/students-view.tsx` | Names open the student page; fee columns only for admins |
| `src/app/login/*` | Shared sign-in for all roles, forgot-password link, rate limit, role redirect |
| `src/app/auth/signout/route.ts` | Signs out only this device |
| `src/app/layout.tsx`, `src/app/manifest.ts`, `src/app/globals.css` | Logo icons, brand colours from the logo |
| `src/components/calendar/session-drawer.tsx` | Attendance buttons |
| `src/components/layout/*` | Menus for admin, teacher and student; phone "More" menu |
| `src/components/shared/logo.tsx` | Uses your logo image |
| `src/components/shared/badges.tsx` | Attendance, homework and role badges |
| `src/components/ui/sheet.tsx` | Bottom sheet option |
| `src/lib/actions/{students,sessions,fees}.ts` | Role checks on every action (fees: admin only); deleting a student also removes their login |
| `src/lib/data/queries.ts` | Staff check |
| `src/lib/email/mailer.ts` | Attachments and inline logo |
| `src/lib/{types,constants,validation,format}.ts` | New types, labels, form rules and helpers |

## Removed files

| File | Why |
| --- | --- |
| `src/app/icon.svg` | Replaced by your logo (`icon.png`, `apple-icon.png`) |
