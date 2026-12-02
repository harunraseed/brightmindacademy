# Update 2: changed and new files

Copy each file to the same path in your project (replace the old file).

## 1. Install the email library
```bash
npm install nodemailer
npm install -D @types/nodemailer
```

## 2. Run the new SQL
Supabase > SQL Editor > run `supabase/migrations/0002_grades_emails_invites.sql` (safe to run again).

## 3. (Optional) Email settings
Add the SMTP lines from `.env.example` to `.env.local`. See README "3b. Email invites".

## 4. Restart `npm run dev`

## New files
| File | What it does |
| --- | --- |
| supabase/migrations/0002_grades_emails_invites.sql | Grades 1st-12th, student/parent email, invite choice, classes generated to month end |
| src/lib/email/mailer.ts | Sends email through Gmail (or any SMTP) |
| src/lib/email/ics.ts | Builds calendar invite (.ics) files |
| src/lib/email/invites.ts | Weekly series invites, single-class invites, cancellations |
| src/components/calendar/meet-link-panel.tsx | Create new Meet / change link for a class |
| src/components/calendar/share-class-panel.tsx | Share a class by WhatsApp or email |
| src/components/fees/create-bills-dialog.tsx | The new clear "Create bills" screen |
| tests/ics.test.ts | Tests for the invite format |

## Changed files
| File | Change |
| --- | --- |
| .env.example | SMTP settings for email |
| README.md | Docs for all new features |
| package.json | nodemailer added |
| src/app/globals.css | Calendar colours for all grades |
| src/app/(app)/calendar/page.tsx | Passes "email set up?" to the calendar |
| src/app/(app)/fees/page.tsx | Passes class counts and students to the bills dialog |
| src/app/(app)/students/page.tsx | Passes "email set up?" to the form |
| src/components/calendar/class-calendar.tsx | Grade dropdown filter, all grade colours |
| src/components/calendar/session-drawer.tsx | Meet panel + share panel, parent/student emails |
| src/components/dashboard/pending-fees-widget.tsx | New wording (bills) |
| src/components/dashboard/today-schedule.tsx | Works with all grades |
| src/components/fees/fees-view.tsx | "Create bills" button + class counts per row |
| src/components/shared/badges.tsx | Works with all grades |
| src/components/shared/student-avatar.tsx | Works with all grades |
| src/components/students/schedule-summary.ts | Shows your time and the student's time |
| src/components/students/student-form-dialog.tsx | Grade dropdown, emails, two time zones, invite choice |
| src/components/students/students-view.tsx | Grade dropdown filter, conducted/planned classes |
| src/lib/actions/fees.ts | createFeeBills |
| src/lib/actions/sessions.ts | Per-class Meet link, email a class invite |
| src/lib/actions/students.ts | Sends/updates/cancels invites on save and delete |
| src/lib/constants.ts | Grades 1st-12th with colours, time zone labels |
| src/lib/data/queries.ts | Planned/conducted counts, bills data |
| src/lib/dates.ts | Time zone conversion for weekly slots |
| src/lib/format.ts | Class share message |
| src/lib/types.ts | New fields and types |
| src/lib/validation.ts | Emails, invite rules, bills |
