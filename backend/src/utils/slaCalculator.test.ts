import { describe, it, expect } from 'vitest';
import {
  isWorkingDay,
  getEffectiveWorkingStartTime,
  addWorkingMinutes,
  getEndOfApplicableWorkingDay,
  calculateWorkingMinutesBetween,
  calculateInitialSLADeadlines,
  calculateEscalatedUrgentSLADeadlines,
  canReopenTicket,
  shouldAutoCloseTicket,
  WORK_MINUTES_PER_DAY
} from './slaCalculator';

describe('SLA Calculator Working Hours Engine', () => {
  const sampleHolidays = new Set<string>(['2026-11-25']); // e.g. festival holiday on Wednesday

  it('correctly identifies working days, weekends, and holidays', () => {
    // 2026-11-23 is Monday
    expect(isWorkingDay(new Date('2026-11-23T10:00:00'), sampleHolidays)).toBe(true);
    // 2026-11-28 is Saturday
    expect(isWorkingDay(new Date('2026-11-28T10:00:00'), sampleHolidays)).toBe(false);
    // 2026-11-29 is Sunday
    expect(isWorkingDay(new Date('2026-11-29T10:00:00'), sampleHolidays)).toBe(false);
    // 2026-11-25 is configured Holiday
    expect(isWorkingDay(new Date('2026-11-25T10:00:00'), sampleHolidays)).toBe(false);
  });

  it('normalizes out-of-hours creation time to next working period', () => {
    // Friday at 19:00 (after 18:30) -> Should advance to Monday 9:30 AM
    // 2026-11-20 is Friday
    const friNight = new Date('2026-11-20T19:00:00');
    const effective = getEffectiveWorkingStartTime(friNight, sampleHolidays);
    expect(effective.getDay()).toBe(1); // Monday
    expect(effective.getHours()).toBe(9);
    expect(effective.getMinutes()).toBe(30);

    // Before 9:30 AM on Tuesday -> advances to Tuesday 9:30 AM
    const tueEarly = new Date('2026-11-24T08:00:00');
    const effectiveTue = getEffectiveWorkingStartTime(tueEarly, sampleHolidays);
    expect(effectiveTue.getDate()).toBe(24);
    expect(effectiveTue.getHours()).toBe(9);
    expect(effectiveTue.getMinutes()).toBe(30);
  });

  it('satisfies meeting note: ticket arriving at 6:00 PM Friday has 30 mins Friday, remainder on Monday', () => {
    // 2026-11-20 is Friday. At 18:00 (6:00 PM), there is 30 mins remaining until 18:30.
    const friEvening = new Date('2026-11-20T18:00:00');
    // If we add 2 working hours (120 mins), 30 mins used Friday, 90 mins used Monday -> 11:00 AM Monday
    const deadline = addWorkingMinutes(friEvening, 120, sampleHolidays);
    expect(deadline.getDay()).toBe(1); // Monday (2026-11-23)
    expect(deadline.getHours()).toBe(11);
    expect(deadline.getMinutes()).toBe(0);
  });

  it('skips festival holidays during calculation', () => {
    // Tuesday 2026-11-24 at 17:30 (1 hour remaining on Tuesday)
    // 2026-11-25 is a holiday!
    // Adding 2 working hours (120 mins) uses 60 mins Tue, skips Wed holiday, uses 60 mins Thu -> Thu 10:30 AM
    const tueEvening = new Date('2026-11-24T17:30:00');
    const deadline = addWorkingMinutes(tueEvening, 120, sampleHolidays);
    expect(deadline.getDate()).toBe(26); // Thursday 26th
    expect(deadline.getHours()).toBe(10);
    expect(deadline.getMinutes()).toBe(30);
  });

  it('calculates initial SLA deadlines for URGENT, MEDIUM, and LOW', () => {
    // Monday at 10:00 AM
    const mondayMorning = new Date('2026-11-23T10:00:00');

    // URGENT: 2 working hours for response, end of same day for resolution (18:30)
    const urgent = calculateInitialSLADeadlines('URGENT', mondayMorning, sampleHolidays);
    expect(urgent.slaFirstResponseDeadline.getHours()).toBe(12);
    expect(urgent.slaFirstResponseDeadline.getMinutes()).toBe(0);
    expect(urgent.slaResolutionDeadline.getHours()).toBe(18);
    expect(urgent.slaResolutionDeadline.getMinutes()).toBe(30);

    // MEDIUM: 4.5 working hours response (14:30), 3 working days resolution
    const medium = calculateInitialSLADeadlines('MEDIUM', mondayMorning, sampleHolidays);
    expect(medium.slaFirstResponseDeadline.getHours()).toBe(14);
    expect(medium.slaFirstResponseDeadline.getMinutes()).toBe(30);

    // LOW: 1 working day response (Tue 10:00 AM), 5 working days resolution
    const low = calculateInitialSLADeadlines('LOW', mondayMorning, sampleHolidays);
    expect(low.slaFirstResponseDeadline.getDate()).toBe(24);
    expect(low.slaFirstResponseDeadline.getHours()).toBe(10);
  });

  it('handles escalation to URGENT: fresh 2 working hours if no response sent', () => {
    const escalationTime = new Date('2026-11-23T14:00:00');
    const prevDeadline = new Date('2026-11-24T10:00:00');
    const result = calculateEscalatedUrgentSLADeadlines(escalationTime, false, prevDeadline, sampleHolidays);
    
    // Fresh 2 hours from 14:00 -> 16:00
    expect(result.slaFirstResponseDeadline.getHours()).toBe(16);
    expect(result.slaFirstResponseDeadline.getMinutes()).toBe(0);
    // End of same day -> 18:30
    expect(result.slaResolutionDeadline.getHours()).toBe(18);
    expect(result.slaResolutionDeadline.getMinutes()).toBe(30);
  });

  it('enforces 5-working-day reopen threshold', () => {
    const resolvedAt = new Date('2026-11-23T10:00:00'); // Monday 10:00 AM
    // Exactly 4 working days later
    const fourDaysLater = addWorkingMinutes(resolvedAt, 4 * WORK_MINUTES_PER_DAY, sampleHolidays);
    expect(canReopenTicket(resolvedAt, fourDaysLater, sampleHolidays)).toBe(true);

    // 6 working days later
    const sixDaysLater = addWorkingMinutes(resolvedAt, 6 * WORK_MINUTES_PER_DAY, sampleHolidays);
    expect(canReopenTicket(resolvedAt, sixDaysLater, sampleHolidays)).toBe(false);
  });

  it('enforces auto-close threshold for inactive customers (> 5 working days)', () => {
    const waitingStartedAt = new Date('2026-11-23T10:00:00');
    const under5Days = addWorkingMinutes(waitingStartedAt, 4 * WORK_MINUTES_PER_DAY, sampleHolidays);
    expect(shouldAutoCloseTicket(waitingStartedAt, under5Days, sampleHolidays)).toBe(false);

    const over5Days = addWorkingMinutes(waitingStartedAt, 5.5 * WORK_MINUTES_PER_DAY, sampleHolidays);
    expect(shouldAutoCloseTicket(waitingStartedAt, over5Days, sampleHolidays)).toBe(true);
  });
});
