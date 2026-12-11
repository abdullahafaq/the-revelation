import questionsData from '@/content/questions.json';
import { type QuestionsContent, questionsSchema } from './schemas.ts';

const parsed = questionsSchema.parse(questionsData);

export function getQuestions(): QuestionsContent {
  return parsed;
}
