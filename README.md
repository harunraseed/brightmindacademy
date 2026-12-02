# BrightMind Academy

A private web app for a solo tutor teaching Grades 10, 11 and 12 online over Google Meet.
Manage your timetable, students and fees from a phone, tablet or laptop.

| Page | What you can do |
| --- | --- |
| **Dashboard** `/dashboard` | See active students, today's classes, fees collected and pending. Join today's Meet calls in one tap. Mark fees paid in one click. |
| **Calendar** `/calendar` | Day, Week and Month views colour-coded by grade. Tap a class to launch Meet, create a new Meet link, change status, save the topic covered, and share the class by WhatsApp or email invite. Drag to reschedule. Add one-off extra classes. |
| **Students** `/students` | Filter by grade (1st to 12th), search. One form sets up profile, parent and student emails, Meet link, fees, weekly class times (shown in your time AND the student's time) and calendar invites. Shows conducted / planned classes this month. |
| **Fees** `/fees` | Pick a month, create bills (with a preview you can edit), record payments (UPI, Bank, Cash), change status and send a polite WhatsApp reminder. |

Grade colours: **10th = Blue**, **11th = Emerald**, **12th = Purple** (other grades have their own colours).

---

## Tech stack

| Part | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, Server Components, Server Actions) + TypeScript |
| Styling | Tailwind CSS v4 + shadcn/ui style components (Radix UI) |
| Calendar | FullCalendar 6 (Day / Week / Month, drag and drop, Luxon time zones) |
| Database + Auth | Supabase (PostgreSQL, Row-Level Security, Email/Password auth, Realtime) |
| Forms | React Hook Form + Zod (same rules checked again on the server) |
| Toasts | Sonner |

---

## Setup (about 10 minutes)

### 1. Create the Supabase project
1. Go to [supabase.com](https://supabase.com) and create a new project.
2. Open **SQL Editor**, paste the whole of `supabase/migrations/0001_init.sql` and click **Run**.
   This creates the 4 tables, indexes, RLS policies, helper functions and turns on Realtime for classes.
3. Then run `supabase/migrations/0002_grades_emails_invites.sql` the same way (grades 1st to 12th, email fields, invites).
4. Optional: run `supabase/seed.sql` to load 4 demo students so you can explore. Delete them later from the Students page.

### 2. Lock down sign-ups and create your login
1. **Authentication > Sign In / Providers**: turn **off** "Allow new users to sign up". Keep Email enabled.
2. **Authentication > Users > Add user > Create new user**: enter your email and a strong password, and tick **Auto Confirm User**.

This account is the only one that can sign in. All tables only allow access when `auth.role() = 'authenticated'`, and the anonymous role has no table access at all.

### 3. Environment variables
Copy `.env.example` to `.env.local` and fill it in from **Project Settings > API**:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-or-publishable-key
NEXT_PUBLIC_APP_TIMEZONE=Asia/Kolkata
```

`NEXT_PUBLIC_APP_TIMEZONE` is **your** timezone. Weekly class times are entered and shown in this zone.

### 3b. Email invites (optional, 5 minutes)
Calendar invites are sent from your own Gmail:

1. Turn on **2-Step Verification** in your Google Account.
2. Go to **Google Account > Security > App passwords**, create one called "BrightMind" and copy the 16-letter password.
3. Add to `.env.local` (and to Vercel):

```bash
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=yourname@gmail.com
SMTP_PASS=your16letterapppassword
EMAIL_FROM_NAME=BrightMind Academy
```

Without these, everything else works; "Open in email app" and WhatsApp sharing still work.

### 4. Run it
Needs Node.js 20.9 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000 and sign in.

### 5. Deploy (Vercel)
1. Push the folder to a GitHub repo and import it in [Vercel](https://vercel.com).
2. Add the same 3 environment variables in Vercel project settings.
3. In Supabase **Authentication > URL Configuration**, set **Site URL** to your Vercel URL.

Tip: on your phone, open the site and use **Add to Home Screen**. It opens like an app.

---

## How it works

| Topic | Behaviour |
| --- | --- |
| **Time zones** | Class times are stored as exact moments (UTC) and shown in your timezone. Each student also has their own timezone, and the class drawer shows the class time in the student's local time when it differs (handy for students in Dubai, UK, US). |
| **Recurring classes** | Saving a student creates their classes until the end of the month (at least 4 weeks ahead). Use **Refill 4 weeks** on the calendar any time to top up. It never creates duplicates. |
| **Two time zones** | You enter class times in your time (IST). Pick the student's time zone and each class shows the student's time next to yours. You can also type the student's time and your time is worked out for you (even when it falls on a different day). |
| **Planned vs conducted** | Planned = classes this month that are not cancelled. Conducted = classes marked Completed. Shown on the Students page and the Fee Tracker. |
| **Meet links** | One Meet link per student is reused for every class. Google keeps a Meet link active as long as it is used at least once every 365 days. From any class on the calendar you can also **Create new Meet** (opens meet.google.com/new; paste the link back) and choose to use it for just that class or all upcoming classes. |
| **Calendar invites** | In the student form choose: Don't send / Send to parent / Send to student / Both. One recurring invite is sent per subject and time, with the Meet link and both time zones. It is re-sent only when the timetable, Meet link or emails change. Removed slots and deleted students get a cancellation. |
| **Share one class** | In the class drawer: WhatsApp the parent or student, or email an invite to parent / student / any other address. For a moved or cancelled class this updates that one class in the family's calendar. |
| **Editing a schedule** | Future classes that are still "Scheduled" are rebuilt from the new timetable. Completed, cancelled and rescheduled classes are kept as history. |
| **Pausing a student** | Set status to Paused or Completed. Their upcoming scheduled classes are removed. History and fees stay. |
| **Drag to reschedule** | Moves the class and marks it "Rescheduled". Completed and cancelled classes are locked. On touch screens, long-press a class to pick it up. |
| **Live updates** | The calendar refreshes by itself when classes change on another device (Supabase Realtime). |
| **Create bills** | A bill is what one student owes for a month. The dialog lists every active student without a bill, with the suggested amount: monthly fee, or per-class fee × planned (or conducted, your choice) classes. Untick students or edit any amount, then create. Nothing is sent to parents. Existing bills are never changed. Optionally marks unpaid bills from earlier months as Overdue. For future months, planned classes are counted from the weekly timetable. |
| **Recording payments** | Enter the total paid so far. Status is worked out for you (Paid / Partial / Pending / Overdue), or pick one yourself. |
| **WhatsApp reminders** | Opens `https://wa.me/<parent_phone>?text=...` with a polite, pre-filled message. 10-digit numbers get +91 added. For other countries, save the number with its country code (for example `+971 50 123 4567`). |

---

## Project structure

```
brightmind-academy/
├── supabase/
│   ├── migrations/0001_init.sql   # Tables, indexes, RLS, functions, realtime
│   ├── migrations/0002_grades_emails_invites.sql  # Grades 1-12, emails, invites
│   └── seed.sql                   # Optional demo data
├── src/
│   ├── proxy.ts                   # Auth guard: redirects signed-out users to /login
│   ├── app/
│   │   ├── layout.tsx             # Fonts, metadata, toaster
│   │   ├── login/                 # Branded login page + sign-in action
│   │   ├── auth/signout/route.ts  # Sign out
│   │   └── (app)/                 # Signed-in area with sidebar / bottom nav
│   │       ├── dashboard/         # page.tsx + loading.tsx
│   │       ├── calendar/
│   │       ├── students/
│   │       └── fees/
│   ├── components/
│   │   ├── ui/                    # Button, Dialog, Sheet, Select, Tabs ... (shadcn/ui style)
│   │   ├── layout/                # Sidebar (desktop), icon rail (tablet), bottom nav (phone)
│   │   ├── shared/                # Badges, empty-state illustrations, KPI card, Meet + WhatsApp buttons
│   │   ├── dashboard/             # Today's schedule, pending fees widget
│   │   ├── calendar/              # FullCalendar view, class drawer, extra class dialog
│   │   ├── students/              # Table/cards, unified Add/Edit modal
│   │   └── fees/                  # Fee tracker, record payment dialog
│   └── lib/
│       ├── supabase/              # Browser client, server client, proxy helper
│       ├── actions/               # Server Actions (all writes go through here)
│       ├── data/queries.ts        # Server-side reads for each page
│       ├── email/                 # SMTP mailer, .ics builder, invite logic
│       ├── validation.ts          # Zod schemas shared by forms and server
│       ├── dates.ts / format.ts   # Timezone, currency, WhatsApp helpers
│       └── constants.ts / types.ts
└── tests/                         # Unit tests (helpers, .ics invites)
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` / `npm start` | Production build and serve |
| `npm run lint` | ESLint (Next.js rules) |
| `npm run typecheck` | TypeScript check |
| `npm test` | Unit tests for helpers |

## Responsive layout

| Screen | Navigation | Lists |
| --- | --- | --- |
| Phone (< 768 px) | Top bar + bottom tab bar | Cards, forms open as bottom sheets, calendar starts in Day view |
| Tablet (768 to 1023 px) | Slim icon sidebar | 2-column cards, Week view |
| Laptop / desktop | Full sidebar | Tables, Week view |

## Security checklist

- Every route except `/login` needs a signed-in session (checked in `src/proxy.ts` and again in the app layout).
- RLS is on for all 4 tables. Only authenticated users can read or write; the `anon` role has no table privileges.
- Public sign-ups are off; you create the single instructor account by hand.
- All database functions are `SECURITY INVOKER`, so RLS applies inside them too.
- Every write goes through a Server Action that validates input with Zod.
- The login redirect only allows internal paths (no open redirects).
- Security headers are set in `next.config.ts` (no framing, no MIME sniffing).
