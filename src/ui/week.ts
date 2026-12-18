/** Words for the weekly tally, shared by the popup and the share card. */
import { formatHours } from '@/core/duration';
import { describeWork } from '@/core/hours';
import { hoursText, trendLine, type WeekSummary } from '@/core/stats';

export interface WeekText {
  hours: string;
  /** "≈ 5.3 work weeks", when the total is at least a workday. */
  equivalent: string | null;
  prices: string;
  trend: string | null;
  /** The priciest look, in work time only ("2.1 work weeks"): safe to share, no price or pay. */
  topWork: string | null;
  /** The priciest look with its price and site, for the popup only. */
  topDetail: string | null;
}

export function weekText(week: WeekSummary, hoursPerWeek: number): WeekText {
  const long = describeWork(week.hours, hoursPerWeek).long ?? null;
  const top = week.top;
  const topLabel = top
    ? (describeWork(top.hours, hoursPerWeek).long?.replace('≈ ', '') ?? formatHours(top.hours))
    : null;
  return {
    hours: hoursText(week.hours),
    equivalent: long,
    prices: `${week.count.toLocaleString('en-US')} ${week.count === 1 ? 'price' : 'prices'}`,
    trend: trendLine(week),
    topWork: topLabel,
    topDetail: top && topLabel ? `Priciest look: ${top.price} on ${top.site} (${topLabel}).` : null,
  };
}
