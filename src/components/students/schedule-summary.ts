import { APP_TIMEZONE, DAYS, tzShortLabel } from "@/lib/constants";
import { slotInStudentTz } from "@/lib/dates";
import { formatClockTime } from "@/lib/format";
import type { Schedule } from "@/lib/types";

const mondayFirst = (a: number, b: number) => ((a + 6) % 7) - ((b + 6) % 7);

function group(items: { day: number; time: string }[]) {
  const groups = new Map<string, number[]>();
  for (const { day, time } of items) groups.set(time, [...(groups.get(time) ?? []), day]);
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([time, days]) => `${[...days].sort(mondayFirst).map((d) => DAYS[d]!.short).join(", ")} · ${formatClockTime(time)}`);
}

/**
 * [{Mon 17:00}, {Thu 17:00}] -> { ours: ["Mon, Thu · 5:00 PM"], theirs: ["Mon, Thu · 3:30 PM"], theirLabel: "Dubai" }
 * `theirs` is only filled when the student is in another time zone.
 */
export function summarizeSchedules(schedules: Schedule[], studentTz?: string | null) {
  const active = schedules.filter((x) => x.is_active);
  const ours = group(active.map((s) => ({ day: s.day_of_week, time: s.start_time.slice(0, 5) })));
  if (!studentTz || studentTz === APP_TIMEZONE) return { ours, theirs: [] as string[], ourLabel: tzShortLabel(APP_TIMEZONE), theirLabel: "" };
  const converted = active
    .map((s) => slotInStudentTz(s.day_of_week, s.start_time, studentTz))
    .filter((x): x is NonNullable<typeof x> => Boolean(x))
    .map((x) => ({ day: x.dayOfWeek, time: x.time }));
  return { ours, theirs: group(converted), ourLabel: tzShortLabel(APP_TIMEZONE), theirLabel: tzShortLabel(studentTz) };
}
