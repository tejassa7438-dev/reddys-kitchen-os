import type { MenuItem } from "../types/menu";

function getISTDateParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const values: Record<string, string> = {};

  for (const part of parts) {
    values[part.type] = part.value;
  }

  return {
    date: `${values.year}-${values.month}-${values.day}`,
    minutes: Number(values.hour) * 60 + Number(values.minute),
  };
}

export function isMenuItemAvailable(
  item: MenuItem,
  now: Date = new Date()
): boolean {
  // Manual availability remains the master switch.
  if (!item.available) {
    return false;
  }

  const ist = getISTDateParts(now);

  // DATE SCHEDULE
  if (item.dateScheduleEnabled) {
    if (!item.startDate || !item.endDate) {
      return false;
    }

    if (
      ist.date < item.startDate ||
      ist.date > item.endDate
    ) {
      return false;
    }
  }

  // TIME SCHEDULE
  if (item.timeScheduleEnabled) {
    if (!item.startTime || !item.endTime) {
      return false;
    }

    const [startHour, startMinute] =
      item.startTime.split(":").map(Number);

    const [endHour, endMinute] =
      item.endTime.split(":").map(Number);

    if (
      !Number.isFinite(startHour) ||
      !Number.isFinite(startMinute) ||
      !Number.isFinite(endHour) ||
      !Number.isFinite(endMinute)
    ) {
      return false;
    }

    const start =
      startHour * 60 + startMinute;

    const end =
      endHour * 60 + endMinute;

    // Equal start and end times are treated as invalid.
    if (start === end) {
      return false;
    }

    // Normal schedule, e.g. 09:00 to 17:00.
    if (start < end) {
      if (
        ist.minutes < start ||
        ist.minutes >= end
      ) {
        return false;
      }
    } else {
      // Overnight schedule, e.g. 20:00 to 02:00.
      if (
        ist.minutes < start &&
        ist.minutes >= end
      ) {
        return false;
      }
    }
  }

  return true;
}
