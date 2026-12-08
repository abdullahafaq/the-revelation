import data from '@/content/today.json';
import { type TodayContent, todaySchema } from './schemas.ts';

const today = todaySchema.parse(data);

export function getToday(): TodayContent {
  return today;
}
