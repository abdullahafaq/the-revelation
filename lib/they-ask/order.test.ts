import { describe, expect, it } from 'vitest';
import type { TheyAskQuestion } from '../content/schemas.ts';
import { orderTheyAskQuestions } from './order.ts';

function makeQuestion(id: string, verses: string[]): TheyAskQuestion {
  return {
    id,
    verses,
    topic: `Topic ${id}`,
    question: `Question ${id}?`,
    asker: 'People',
    context: 'Context.',
    source: 'Source',
    note: null,
  };
}

describe('orderTheyAskQuestions', () => {
  // Mini revelation order: surah 7 (rank 0), surah 17 (rank 1), surah 2 (rank 2), surah 4 (rank 3).
  const order = [7, 17, 2, 4];

  it('orders questions by the revelation order of their first verse surah', () => {
    const input = [
      makeQuestion('q-4', ['4:127']),
      makeQuestion('q-2', ['2:189']),
      makeQuestion('q-17', ['17:85']),
      makeQuestion('q-7', ['7:187', '79:42', '33:63']),
    ];
    expect(orderTheyAskQuestions(input, order).map((q) => q.id)).toEqual(['q-7', 'q-17', 'q-2', 'q-4']);
  });

  it('orders questions within the same surah by ayah number', () => {
    const input = [
      makeQuestion('a-222', ['2:222']),
      makeQuestion('a-186', ['2:186']),
      makeQuestion('a-215', ['2:215']),
      makeQuestion('a-189', ['2:189']),
    ];
    expect(orderTheyAskQuestions(input, order).map((q) => q.id)).toEqual([
      'a-186',
      'a-189',
      'a-215',
      'a-222',
    ]);
  });

  it('preserves input order when two questions share the same ayah', () => {
    const input = [
      makeQuestion('first-219', ['2:219']),
      makeQuestion('second-219', ['2:219']),
      makeQuestion('earlier-186', ['2:186']),
    ];
    expect(orderTheyAskQuestions(input, order).map((q) => q.id)).toEqual([
      'earlier-186',
      'first-219',
      'second-219',
    ]);
  });

  it('does not mutate the input array', () => {
    const input = [makeQuestion('b', ['2:200']), makeQuestion('a', ['7:187'])];
    const snapshot = input.map((q) => q.id);
    orderTheyAskQuestions(input, order);
    expect(input.map((q) => q.id)).toEqual(snapshot);
  });
});
