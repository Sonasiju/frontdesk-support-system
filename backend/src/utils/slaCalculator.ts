export const WORK_START_HOUR = 9;
export const WORK_START_MINUTE = 30; // 9:30 AM
export const WORK_END_HOUR = 18;
export const WORK_END_MINUTE = 30; // 6:30 PM
export const WORK_MINUTES_PER_DAY = 9 * 60; // 540 minutes (9 hours)
export const MAX_REOPEN_WORKING_MINUTES = 5 * WORK_MINUTES_PER_DAY; // 5 working days (2700 minutes)
export const AUTO_CLOSE_WORKING_MINUTES = 5 * WORK_MINUTES_PER_DAY; // 5 working days (2700 minutes)

export type Priority = 'URGENT' | 'MEDIUM' | 'LOW';

export function formatDateKey(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Checks if a date is a working day (Mon-Fri and not a holiday).
 */
export function isWorkingDay(d: Date, holidays: Set<string>): boolean {
  const dayOfWeek = d.getDay();
  if (dayOfWeek === 0 || dayOfWeek === 6) return false; // Sunday or Saturday
  return !holidays.has(formatDateKey(d));
}

/**
 * Returns minute offset from midnight for a given date.
 */
export function getMinutesOfDay(d: Date): number {
  return d.getHours() * 60 + d.getMinutes();
}

const START_DAY_MINUTES = WORK_START_HOUR * 60 + WORK_START_MINUTE; // 570 mins (9:30)
const END_DAY_MINUTES = WORK_END_HOUR * 60 + WORK_END_MINUTE; // 1110 mins (18:30)

/**
 * Normalizes a date: if it falls outside working hours (weekend, holiday, or before/after 9:30-18:30),
 * advances it to the start of the next valid working period (9:30 AM).
 */
export function getEffectiveWorkingStartTime(date: Date, holidays: Set<string>): Date {
  const current = new Date(date.getTime());
  // Clear seconds and milliseconds
  current.setSeconds(0, 0);

  while (true) {
    if (!isWorkingDay(current, holidays)) {
      // Advance to next day at 9:30 AM
      current.setDate(current.getDate() + 1);
      current.setHours(WORK_START_HOUR, WORK_START_MINUTE, 0, 0);
      continue;
    }

    const mins = getMinutesOfDay(current);

    if (mins < START_DAY_MINUTES) {
      // Before 9:30 AM on a working day -> set to 9:30 AM today
      current.setHours(WORK_START_HOUR, WORK_START_MINUTE, 0, 0);
      return current;
    }

    if (mins >= END_DAY_MINUTES) {
      // At or after 6:30 PM -> advance to next day at 9:30 AM
      current.setDate(current.getDate() + 1);
      current.setHours(WORK_START_HOUR, WORK_START_MINUTE, 0, 0);
      continue;
    }

    // Within working hours
    return current;
  }
}

/**
 * Adds working minutes to a starting date, traversing only working hours (9:30 - 18:30, Mon-Fri, non-holiday).
 */
export function addWorkingMinutes(startDate: Date, minutesToAdd: number, holidays: Set<string>): Date {
  if (minutesToAdd <= 0) {
    return new Date(startDate.getTime());
  }

  let current = getEffectiveWorkingStartTime(startDate, holidays);
  let remainingMinutes = minutesToAdd;

  while (remainingMinutes > 0) {
    const currentMins = getMinutesOfDay(current);
    const availableToday = END_DAY_MINUTES - currentMins;

    if (remainingMinutes <= availableToday) {
      current = new Date(current.getTime() + remainingMinutes * 60000);
      remainingMinutes = 0;
    } else {
      remainingMinutes -= availableToday;
      // Advance to 9:30 AM of next day
      current.setDate(current.getDate() + 1);
      current.setHours(WORK_START_HOUR, WORK_START_MINUTE, 0, 0);
      // Ensure the next day is a valid working day
      current = getEffectiveWorkingStartTime(current, holidays);
    }
  }

  return current;
}

/**
 * Returns the end of the applicable working day (6:30 PM).
 * If outside working hours, gets end of the NEXT working day.
 */
export function getEndOfApplicableWorkingDay(date: Date, holidays: Set<string>): Date {
  const effectiveStart = getEffectiveWorkingStartTime(date, holidays);
  const endOfDay = new Date(effectiveStart.getTime());
  endOfDay.setHours(WORK_END_HOUR, WORK_END_MINUTE, 0, 0);
  return endOfDay;
}

/**
 * Calculates working minutes between two dates.
 */
export function calculateWorkingMinutesBetween(start: Date, end: Date, holidays: Set<string>): number {
  if (end <= start) return 0;

  let current = getEffectiveWorkingStartTime(start, holidays);
  if (current >= end) return 0;

  let totalWorkingMinutes = 0;

  while (current < end) {
    if (!isWorkingDay(current, holidays)) {
      current.setDate(current.getDate() + 1);
      current.setHours(WORK_START_HOUR, WORK_START_MINUTE, 0, 0);
      continue;
    }

    const currentMins = getMinutesOfDay(current);
    if (currentMins >= END_DAY_MINUTES) {
      current.setDate(current.getDate() + 1);
      current.setHours(WORK_START_HOUR, WORK_START_MINUTE, 0, 0);
      continue;
    }

    const effectiveDayStart = Math.max(currentMins, START_DAY_MINUTES);
    
    // Check if end is on the same day
    const sameDay = current.getFullYear() === end.getFullYear() &&
                    current.getMonth() === end.getMonth() &&
                    current.getDate() === end.getDate();

    if (sameDay) {
      const endMins = Math.min(getMinutesOfDay(end), END_DAY_MINUTES);
      if (endMins > effectiveDayStart) {
        totalWorkingMinutes += (endMins - effectiveDayStart);
      }
      break;
    } else {
      totalWorkingMinutes += (END_DAY_MINUTES - effectiveDayStart);
      current.setDate(current.getDate() + 1);
      current.setHours(WORK_START_HOUR, WORK_START_MINUTE, 0, 0);
    }
  }

  return totalWorkingMinutes;
}

/**
 * Calculates initial SLA deadlines when a ticket is created.
 */
export function calculateInitialSLADeadlines(
  priority: Priority,
  createdAt: Date,
  holidays: Set<string>
): { slaFirstResponseDeadline: Date; slaResolutionDeadline: Date } {
  switch (priority) {
    case 'URGENT': {
      // First response within 2 working hours (120 mins)
      const slaFirstResponseDeadline = addWorkingMinutes(createdAt, 120, holidays);
      // Resolution within same working day (6:30 PM of applicable day)
      const slaResolutionDeadline = getEndOfApplicableWorkingDay(createdAt, holidays);
      return { slaFirstResponseDeadline, slaResolutionDeadline };
    }
    case 'MEDIUM': {
      // First response within half working day (4.5 working hours = 270 mins)
      const slaFirstResponseDeadline = addWorkingMinutes(createdAt, 270, holidays);
      // Resolution within 3 working days (3 * 9 = 27 working hours = 1620 mins)
      const slaResolutionDeadline = addWorkingMinutes(createdAt, 3 * WORK_MINUTES_PER_DAY, holidays);
      return { slaFirstResponseDeadline, slaResolutionDeadline };
    }
    case 'LOW': {
      // First response within 1 working day (9 working hours = 540 mins)
      const slaFirstResponseDeadline = addWorkingMinutes(createdAt, WORK_MINUTES_PER_DAY, holidays);
      // Resolution within 1 week / 5 working days (45 working hours = 2700 mins)
      const slaResolutionDeadline = addWorkingMinutes(createdAt, 5 * WORK_MINUTES_PER_DAY, holidays);
      return { slaFirstResponseDeadline, slaResolutionDeadline };
    }
  }
}

/**
 * Calculates updated SLA deadlines when priority changes to URGENT.
 * - If no first response exists: fresh 2 working hours from escalation time.
 * - Resolution: end of applicable working day.
 */
export function calculateEscalatedUrgentSLADeadlines(
  escalatedAt: Date,
  hasFirstResponse: boolean,
  currentFirstResponseDeadline: Date,
  holidays: Set<string>
): { slaFirstResponseDeadline: Date; slaResolutionDeadline: Date } {
  const slaFirstResponseDeadline = hasFirstResponse
    ? currentFirstResponseDeadline
    : addWorkingMinutes(escalatedAt, 120, holidays);

  const slaResolutionDeadline = getEndOfApplicableWorkingDay(escalatedAt, holidays);
  return { slaFirstResponseDeadline, slaResolutionDeadline };
}

/**
 * Preserves remaining working minutes when entering WAITING_FOR_CUSTOMER.
 */
export function freezeSLARemainingMinutes(
  ticket: {
    slaFirstResponseDeadline: Date;
    slaResolutionDeadline: Date;
    firstResponseAt: Date | null;
  },
  now: Date,
  holidays: Set<string>
): { remainingFirstResponseMinutes: number | null; remainingResolutionMinutes: number } {
  let remainingFirstResponseMinutes: number | null = null;
  if (!ticket.firstResponseAt) {
    if (ticket.slaFirstResponseDeadline > now) {
      remainingFirstResponseMinutes = calculateWorkingMinutesBetween(now, ticket.slaFirstResponseDeadline, holidays);
    } else {
      // Already overdue
      remainingFirstResponseMinutes = 0;
    }
  }

  let remainingResolutionMinutes = 0;
  if (ticket.slaResolutionDeadline > now) {
    remainingResolutionMinutes = calculateWorkingMinutesBetween(now, ticket.slaResolutionDeadline, holidays);
  }

  return { remainingFirstResponseMinutes, remainingResolutionMinutes };
}

/**
 * Resumes SLA deadlines when customer replies or ticket resumes from WAITING_FOR_CUSTOMER.
 * Forward-projects the frozen remaining minutes from the resumption time.
 */
export function resumeSLADeadlines(
  remainingFirstResponseMinutes: number | null,
  remainingResolutionMinutes: number,
  resumedAt: Date,
  holidays: Set<string>
): { slaFirstResponseDeadline: Date; slaResolutionDeadline: Date } {
  const slaFirstResponseDeadline = remainingFirstResponseMinutes !== null && remainingFirstResponseMinutes > 0
    ? addWorkingMinutes(resumedAt, remainingFirstResponseMinutes, holidays)
    : resumedAt;

  const slaResolutionDeadline = remainingResolutionMinutes > 0
    ? addWorkingMinutes(resumedAt, remainingResolutionMinutes, holidays)
    : resumedAt;

  return { slaFirstResponseDeadline, slaResolutionDeadline };
}

/**
 * Checks if a resolved ticket can be reopened (within 5 working days of resolvedAt).
 */
export function canReopenTicket(resolvedAt: Date, now: Date, holidays: Set<string>): boolean {
  const workingMinutesElapsed = calculateWorkingMinutesBetween(resolvedAt, now, holidays);
  return workingMinutesElapsed <= MAX_REOPEN_WORKING_MINUTES;
}

/**
 * Checks if a ticket waiting on a customer should be automatically closed (> 5 working days).
 */
export function shouldAutoCloseTicket(waitingStartedAt: Date, now: Date, holidays: Set<string>): boolean {
  const waitingWorkingMinutes = calculateWorkingMinutesBetween(waitingStartedAt, now, holidays);
  return waitingWorkingMinutes >= AUTO_CLOSE_WORKING_MINUTES;
}
