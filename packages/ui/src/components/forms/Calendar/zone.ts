import { isValidTimeZone, wallParts, zonedToInstant } from '../TimeRangePicker/timeRange'
import { createDate, startOfDay, toSingle } from './dateMath'

/** The first usable zone name; undefined means the device zone. */
export function pickerZone(...zones: (string | undefined)[]): string | undefined {
  return zones.find(isValidTimeZone)
}

const isWholeDay = (d: Date) => d.getTime() === startOfDay(d).getTime() || (d.getHours() === 23 && d.getMinutes() === 59 && d.getSeconds() === 59)

/**
 * Calendar day of a value in a zone. A value at device-local midnight or at the end of the device day (23:59:59 or
 * later) is a calendar day already; one with another time of day is an instant, whose day depends on the zone.
 */
export function dayInZone(value: unknown, zone: string | undefined): Date | null {
  const day = toSingle(value)
  if (!day || !zone || isWholeDay(value as Date)) return day
  const p = wallParts((value as Date).getTime(), zone)
  return createDate(p.year, p.month - 1, p.day)
}

/** Today's calendar day in a zone, and the milliseconds left until the next one. */
export function todayInZone(zone: string | undefined, now = Date.now()): { day: Date; left: number } {
  if (!zone) {
    const d = new Date(now)
    return { day: startOfDay(d), left: createDate(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime() - now }
  }
  const p = wallParts(now, zone)
  return { day: createDate(p.year, p.month - 1, p.day), left: zonedToInstant(p.year, p.month, p.day + 1, 0, 0, zone) - now }
}
