
import type { MenuItem } from "../types/menu";

export type MenuAvailabilityInfo = {
  status: "available" | "coming-soon" | "out-of-stock";
  message: string;
  nextAvailableText?: string;
};

function istWallTime(now: Date): Date {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);

  const values: Record<string, string> = {};
  parts.forEach((part) => {
    values[part.type] = part.value;
  });

  return new Date(Date.UTC(
    Number(values.year),
    Number(values.month) - 1,
    Number(values.day),
    Number(values.hour),
    Number(values.minute)
  ));
}

function parseDate(value?: string): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return date;
}

function parseTime(value?: string): number | null {
  if (!value || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) {
    return null;
  }

  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 86400000);
}

function isWithinTime(
  current: number,
  start: number,
  end: number
): boolean {
  if (start < end) {
    return current >= start && current < end;
  }

  if (start > end) {
    return current >= start || current < end;
  }

  return false;
}

function formatNext(date: Date, now: Date): string {
  const difference = Math.round(
    (Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate()
    ) -
      Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate()
      )) / 86400000
  );

  const time = new Intl.DateTimeFormat("en-IN", {
    timeZone: "UTC",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);

  if (difference === 0) return `Today at ${time}`;
  if (difference === 1) return `Tomorrow at ${time}`;

  const day = new Intl.DateTimeFormat("en-IN", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
  }).format(date);

  return `${day} at ${time}`;
}

export function getMenuAvailability(
  item: MenuItem,
  now: Date = new Date()
): MenuAvailabilityInfo {
  if (!item.available) {
    return {
      status: "out-of-stock",
      message: "Out of stock",
    };
  }

  const current = istWallTime(now);
  const currentMinutes =
    current.getUTCHours() * 60 + current.getUTCMinutes();

  let dateStart: Date | null = null;
  let dateEndExclusive: Date | null = null;

  if (item.dateScheduleEnabled) {
    const start = parseDate(item.startDate);
    const end = parseDate(item.endDate);

    if (!start || !end || start > end) {
      return {
        status: "out-of-stock",
        message: "Out of stock",
      };
    }

    dateStart = start;
    dateEndExclusive = addDays(end, 1);

    if (current >= dateEndExclusive) {
      return {
        status: "out-of-stock",
        message: "Out of stock",
      };
    }
  }

  let startMinutes: number | null = null;
  let endMinutes: number | null = null;

  if (item.timeScheduleEnabled) {
    startMinutes = parseTime(item.startTime);
    endMinutes = parseTime(item.endTime);

    if (
      startMinutes === null ||
      endMinutes === null ||
      startMinutes === endMinutes
    ) {
      return {
        status: "out-of-stock",
        message: "Out of stock",
      };
    }
  }

  const dateIsActive =
    !dateStart ||
    (current >= dateStart && current < dateEndExclusive!);

  const timeIsActive =
    startMinutes === null ||
    isWithinTime(currentMinutes, startMinutes, endMinutes!);

  if (dateIsActive && timeIsActive) {
    return {
      status: "available",
      message: "Available now",
    };
  }

  let next: Date;

  if (dateStart && current < dateStart) {
    next = new Date(dateStart);

    if (startMinutes !== null) {
      next.setUTCHours(
        Math.floor(startMinutes / 60),
        startMinutes % 60
      );
    }
  } else if (startMinutes !== null) {
    next = new Date(current);

    const nextStartIsToday =
      currentMinutes < startMinutes;

    if (!nextStartIsToday) {
      next = addDays(next, 1);
    }

    next.setUTCHours(
      Math.floor(startMinutes / 60),
      startMinutes % 60,
      0,
      0
    );
  } else if (dateStart) {
    next = new Date(dateStart);
  } else {
    return {
      status: "out-of-stock",
      message: "Out of stock",
    };
  }

  if (dateEndExclusive && next >= dateEndExclusive) {
    return {
      status: "out-of-stock",
      message: "Out of stock",
    };
  }

  return {
    status: "coming-soon",
    message: "Coming soon",
    nextAvailableText: formatNext(next, current),
  };
}
