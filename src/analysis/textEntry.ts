import { MODIFIER_VALUES, type Face } from '../engine/cards';

const WORDS: Record<string, Face> = {
  freeze: 'action:freeze',
  fr: 'action:freeze',
  'flip three': 'action:flipThree',
  'flip 3': 'action:flipThree',
  flip3: 'action:flipThree',
  f3: 'action:flipThree',
  'second chance': 'action:secondChance',
  '2nd chance': 'action:secondChance',
  sc: 'action:secondChance',
};

/** "3, 7, 12, +4, x2, sc" → faces, plus anything that could not be read. */
export function parseCards(text: string): { faces: Face[]; unknown: string[] } {
  const faces: Face[] = [];
  const unknown: string[] = [];
  for (const raw of text.split(/[,;\n]+/)) {
    const token = raw.trim().toLowerCase().replace(/\s+/g, ' ').replace('×', 'x');
    if (!token) continue;
    if (WORDS[token]) {
      faces.push(WORDS[token]);
      continue;
    }
    // "3 7 12" works as well as "3, 7, 12".
    for (const part of token.split(' ')) {
      const modifier = MODIFIER_VALUES.find((m) => m === part);
      if (/^\d{1,2}$/.test(part) && Number(part) <= 12)
        faces.push(`number:${Number(part)}` as Face);
      else if (modifier) faces.push(`modifier:${modifier}`);
      else if (WORDS[part]) faces.push(WORDS[part]);
      else unknown.push(part);
    }
  }
  return { faces, unknown };
}
