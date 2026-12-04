# BrightMind Academy

One web app for the academy's **admins, teachers and students**. Each person signs in on the same page and only sees the area their role allows.

| Role | What they can do |
| --- | --- |
| **Admin** | Everything a teacher can do, plus **Fees** and **User management** (create logins, reset passwords, turn access on or off). |
| **Teacher** | Dashboard, Calendar, Students, Attendance, Homework (post + review), Worksheets, Tests (marks), Reports. No fees, no user management. |
| **Student** | Their own Home, Homework (upload photos), Worksheets for their class and board, Attendance, Results, Reports, Account. Nothing about other students. |

---

## Pages

### Admin and teacher area

| Page | What you can do |
| --- | --- |
| **Dashboard** `/dashboard` | Today's classes, homework waiting for review, attendance still to mark. Admins also see fees. |
| **Calendar** `/calendar` | Day / Week / Month view. Tap a class to join Meet, change status, save the topic, **mark attendance**, **cancel it (counted or not)**, add a **compensation class**, share by WhatsApp or email. "Add class" adds an extra (ad-hoc) or compensation class. |
| **Students** `/students` | Add and edit students. Tap a name to open the **student page**. |
| **Student page** `/students/[id]` | Progress report (weekly or monthly) with charts, attendance history with quick P / L / A / E buttons, contact details, timetable, and the **student login** (create one in one click). |
| **Attendance** `/attendance` | Pick a day, mark each class Present, Late, Absent or Excused. "Mark the rest present" in one tap. Cancel a class, add a compensation or extra class. Lists past classes that still need marking. |
| **Homework** `/homework` | Post homework for **chosen students** (pick the grade, then tick students; "Select all" is one tap), with due date, instructions, optional file and score. See who handed in. |
| **Homework review** `/homework/[id]` | View each student's photos (zoom, rotate, next / previous), then **Approve**, **Redo** or **Not approved**, with a comment and score. "Review" moves to the next one automatically. |
| **Worksheets** `/worksheets` | Upload PDFs, images, Word, PowerPoint or Excel files for a grade and board. Everyone in that grade and board sees them, **except students you untick** (when uploading, or later with the "Who can see it" button). |
| **Tests** `/tests` | Create a test for **chosen students**, then type their marks on one screen (Enter moves to the next student). Average, highest, lowest and a score chart. |
| **Reports** `/reports` | Every student's attendance, homework and test average for the week or month. Open one to add remarks, **download the PDF**, **email it** to parents or **send a WhatsApp link**. |
| **Fees** `/fees` | (Admin only) Bills, payments and reminders, as before. |
| **Users** `/users` | (Admin only) Create student logins one by one or **for all students at once**, add teachers or admins, set a temporary password, email a reset link, disable, delete. Activity log of account changes. |
| **My account** `/account` | Change your password. |

### Student portal

| Page | What the student sees |
| --- | --- |
| **Home** `/student` | Greeting with the logo, next class with a **Join Meet** button, attendance and test average this month, homework to do, new worksheets, score chart. |
| **Homework** `/student/homework` | To do / Waiting for review / Approved. Open one to read the instructions, download the file, **take photos with the phone camera** (or pick from the gallery) and hand in. Teacher's feedback and score appear here. They can hand in again unless it is approved. |
| **Worksheets** `/student/worksheets` | Download worksheets for their grade and board. |
| **Attendance** `/student/attendance` | Month by month: attendance %, each class with Present / Late / Absent / Excused and the topic covered. |
| **Results** `/student/results` | Every test with marks and %, a score trend chart and subject averages. |
| **Reports** `/student/reports` | Their own weekly and monthly report, with PDF download and share. |
| **My account** `/student/account` | Change password. |

### Sign-in pages

| Page | Purpose |
| --- | --- |
| `/login` | One sign-in page for everyone. People land on their own area after signing in. |
| `/forgot-password` | Enter your email to receive a reset link. It never says whether an email exists. |
| `/auth/confirm` | Opened from the email. The user taps **Continue** (so email virus scanners cannot use up the link). |
| `/reset-password` | Choose a new password (only right after opening a reset link). |
| `/change-password` | Forced on the first sign-in with a temporary password. |

---

## Cancelled, extra and compensation classes

| Situation | What to do | Effect on attendance and reports |
| --- | --- | --- |
| **Teacher cancels** (you are unwell, holiday…) | Cancel the class and choose **Teacher cancelled · don't count it**. Add a reason if you like. | Left out completely. Attendance % is not affected. The report notes "1 class cancelled by the teacher (not counted)". |
| **Student misses it** (did not join, informed late…) | Cancel and choose **Student missed it · count as absent**. | Counts as an **absent** class in attendance and reports ("class missed"). |
| **Make up a cancelled class** | Tick "Schedule a compensation class now" when cancelling, or press **Compensate** / **Add compensation class** later, or **Add class > Compensation** and pick the cancelled class. | A normal class you mark attendance for. Labelled "Compensation" on the calendar, attendance and reports. |
| **One-off extra class** | **Add class > Extra (ad-hoc)**. | A normal class you mark attendance for. Labelled "Extra". |
| **Changed your mind** | Press **Change** on a cancelled class, or set its status back to Scheduled / Completed. | Un-cancelling removes the "absent" that cancelling added. |

Classes cancelled before this update count as "Teacher cancelled · not counted", which is how they behaved before.

---

## Weekly and monthly reports

| Part | Details |
| --- | --- |
| **Contents** | Overall band (Excellent / Good / Average / Needs attention), attendance %, homework done %, test average, score trend chart, subject averages, list of tests, homework, classes with topics and attendance, and the teacher's remarks. |
| **Overall score** | Tests 50% + attendance 30% + homework 20%. If one part has no data, the others are re-weighted. |
| **Periods** | Week = Monday to Sunday. Month = calendar month. Use the arrows to go back in time. |
| **PDF** | A4, with the logo in the header, page numbers and the date it was made. Same numbers as the screen. |
| **Email** | Sent from your SMTP address with the PDF attached and a short summary. |
| **WhatsApp** | Opens WhatsApp with a message and a **private link to the PDF that works for 7 days** for that one report only. On phones you can also share the PDF file itself. |

---

## Setup

### 1. Run the SQL (in order)
Supabase > **SQL Editor**:

| File | When |
| --- | --- |
| `supabase/migrations/0001_init.sql` | Already done if you used the first version |
| `supabase/migrations/0002_grades_emails_invites.sql` | Already done if you used update 2 |
| `supabase/migrations/0003_roles_student_portal.sql` | Run it after making sure your own login exists (see below) |
| `supabase/migrations/0004_cancellations_compensation_per_student.sql` | **New in update 4.** Cancel choices, compensation classes, per-student tests, hiding worksheets from chosen students |

> **Important:** every login that exists when `0003` first runs becomes an **admin**. Make sure only your own account exists (Authentication > Users) before you run it. Logins created later get their role from the Users page.

`0003` is safe to run again. It creates the roles, security rules, new tables and two **private** storage buckets (`materials` and `submissions`).

If you ever need to make someone an admin by hand, run:
```sql
update public.profiles set role = 'admin', student_id = null where email = 'you@example.com';
update auth.users set raw_app_meta_data = raw_app_meta_data || '{"role":"admin"}' where email = 'you@example.com';
```

### 2. Supabase Auth settings

| Setting | Value |
| --- | --- |
| Authentication > Sign In / Providers > **Allow new users to sign up** | **Off** (only the admin creates accounts) |
| Authentication > Providers > Email > **Minimum password length** | 8 |
| Authentication > URL Configuration > **Site URL** | Your app address, e.g. `https://brightmind.vercel.app` |
| Authentication > URL Configuration > **Redirect URLs** | Add `https://your-domain/auth/confirm` (and `http://localhost:3000/auth/confirm` for testing) |

Only needed if you do **not** set up SMTP (step 4): Authentication > Emails > **Reset Password** template, change the link to:
```
{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password
```
Supabase's built-in email is limited to a few emails per hour, so SMTP is recommended.

### 3. Environment variables
These are settings the app reads when it starts. They live in two places: a file called `.env.local` on your computer (for `npm run dev`) and the **Environment Variables** page in Vercel (for the live site). See **Environment variables: step by step** below for exactly where to click.

| Variable | Needed? | What it is |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | anon / publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | **Yes (new)** | service_role / secret key. Server only. Needed for logins, file downloads and report links |
| `NEXT_PUBLIC_SITE_URL` | **Yes (new)** | Your app's address. Used in reset emails and report links |
| `NEXT_PUBLIC_APP_TIMEZONE` | Yes | e.g. `Asia/Kolkata` |
| `DEFAULT_STUDENT_PASSWORD` | Optional | A default password suggested when creating logins. Users must change it at first sign-in |
| `REPORT_SHARE_SECRET` | Optional | Signs WhatsApp report links. Change it to cancel all links shared so far |
| `SMTP_*`, `EMAIL_FROM_NAME` | Recommended | Gmail App Password (see below). Used for invites, reset emails, welcome emails and reports |

#### Environment variables: step by step

**A. Get the two values**

| Value | Where to find it |
| --- | --- |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase > your project > **Project Settings** (gear icon) > **API Keys**. Copy the **service_role** key (in the "Legacy API keys" tab), or create and copy a **Secret key** (`sb_secret_...`). Click "Reveal" first. **Never share it, never put it in code, never prefix it with `NEXT_PUBLIC_`.** |
| `NEXT_PUBLIC_SITE_URL` | Your app's address. On your computer: `http://localhost:3000`. Live: your Vercel address from the Vercel project page, e.g. `https://brightmind.vercel.app` (no slash at the end). |

**B. On your computer (`.env.local`)**
1. In the project folder (next to `package.json`), find `.env.local`. If there is none, copy `.env.example` and rename the copy to `.env.local`.
2. Open it in a text editor (VS Code, Notepad) and set:
   ```bash
   SUPABASE_SERVICE_ROLE_KEY=paste-the-key-here
   NEXT_PUBLIC_SITE_URL=http://localhost:3000
   ```
   No quotes, no spaces around `=`.
3. Save, then stop `npm run dev` (Ctrl + C) and start it again. Changes are only read at start.
4. `.env.local` is already in `.gitignore`, so it is never uploaded to GitHub. Keep it that way.

**C. On Vercel (the live site)**
1. vercel.com > your project > **Settings** > **Environment Variables**.
2. Add `SUPABASE_SERVICE_ROLE_KEY` with the key. Choose the environments **Production** and **Preview**. Vercel keeps it secret.
3. Add `NEXT_PUBLIC_SITE_URL` with your live address, e.g. `https://brightmind.vercel.app`.
4. Click **Save**, then go to **Deployments**, open the menu (…) on the latest one and click **Redeploy**. New values only apply to a new deployment.

**D. Check it worked**
Sign in as admin and open **Users**. If you see a yellow box saying "Add SUPABASE_SERVICE_ROLE_KEY", the key is not loaded yet (restart / redeploy). Then try "Forgot password?" with your own email: the link in the email should start with your `NEXT_PUBLIC_SITE_URL`.

### 4. Email (recommended, 5 minutes)
1. Turn on **2-Step Verification** in your Google Account.
2. **Google Account > Security > App passwords**, create one called "BrightMind", copy the 16-letter password.
3. Fill `SMTP_USER`, `SMTP_PASS` (and the rest from `.env.example`).

### 5. Install and run
Needs Node.js 20.9 or newer.
```bash
npm install
npm run dev
```
Open http://localhost:3000 and sign in with your admin account.

### 6. Create student logins
1. Make sure each student has a **student email** on their profile (Students > Edit).
2. Go to **Users** and click **Logins for all students**, or open a student and click **Create login**.
3. Choose a different random password for each (safer) or one default password.
4. Share the details by **WhatsApp** or **email** from the next screen. Each student must set their own password the first time.

### 7. Deploy (Vercel)
1. Push to GitHub and import into Vercel.
2. Add all the environment variables from step 3. Set `NEXT_PUBLIC_SITE_URL` to your Vercel address.
3. Update the Supabase **Site URL** and **Redirect URLs** (step 2).

---

## Security

| Layer | What protects the data |
| --- | --- |
| **Database (main guard)** | Row-Level Security on every table. Roles are read from `profiles` on every query. Students can only read their own classes, results, submissions and remarks, homework given to them, worksheets for their grade + board that they are not excluded from, and a safe view of their own profile (no fees, no private notes). Fees are admin only. |
| **Writes by students** | Students cannot write to any table directly. Handing in homework goes through one database function that checks the homework is theirs, the files are in their own folder, and it is not already approved. They can never change a status, score or comment. |
| **Files** | Both buckets are private. Students can only upload into `submissions/<their id>/...`. Downloads use signed links that expire in 1 hour, created by the server only after the database has confirmed access. Photos are shrunk on the phone before upload. |
| **Pages and actions** | The proxy sends each role to its own area. Every page and every server action checks the role again on the server (`requireAdmin`, `requireStaff`, `requireStudent`) and validates input with Zod. |
| **Passwords** | Min 8 characters with a letter and a number. Temporary passwords must be changed at first sign-in. Changing a password needs the current one; setting one without it only works right after a reset link. |
| **Brute force** | Sign-in, forgot password and password change are rate limited per email and per IP (stored in the database), on top of Supabase's own limits. |
| **No account guessing** | Forgot password always gives the same answer. |
| **Disabling a user** | Blocks sign-in (ban) and immediately blocks data access (`is_active` is checked by the database). |
| **Admin safety** | You cannot disable, demote or delete yourself, and the last admin can never be removed. |
| **Report links** | HMAC-signed, expire after 7 days, open one report only. |
| **Headers** | Content Security Policy (only this site and your Supabase project), HSTS, no framing, no MIME sniffing. |
| **Audit log** | Logins created, passwords reset, accounts disabled or deleted, reports emailed or shared. Visible to admins in Users > Activity. |
| **Secrets** | The service role key is only used in `server-only` files and never sent to the browser. |

---

## Project structure (new parts)

```
supabase/migrations/0003_roles_student_portal.sql   Roles, security rules, new tables, storage
src/proxy.ts + src/lib/supabase/proxy.ts            Sends each role to its own area
src/lib/auth.ts                                     requireAdmin / requireStaff / requireStudent
src/lib/supabase/admin.ts                           Service-role client (server only)
src/lib/actions/                                    account, users, attendance, homework, worksheets, tests, reports
src/lib/data/academics.ts                           Teacher-side data
src/lib/data/portal.ts                              Student-side data
src/lib/reports/                                    Report builder, PDF, share links
src/app/(app)/...                                   Admin + teacher pages
src/app/(student)/student/...                       Student portal
src/app/api/reports/pdf/route.ts                    PDF download (signed-in)
src/app/share/report/route.ts                       PDF via WhatsApp link (signed, 7 days)
src/components/{attendance,homework,worksheets,tests,reports,users,student,charts,auth}/
public/brand/                                       Logo files (app icon, sidebar, PDF, emails)
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` / `npm start` | Production build and serve |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript check |
| `npm test` | Unit tests |

## Earlier features (unchanged)
Calendar with drag-to-reschedule, recurring weekly classes, two time zones, Google Meet links, calendar invites by email, fee bills, payments and WhatsApp fee reminders all work as before. See the notes in `CHANGED_FILES.md` for what changed in this update.
