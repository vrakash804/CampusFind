import { CampusItem, SmartMatchSuggestion } from '../types/campus';

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'near', 'from', 'left', 'found', 'lost',
  'campus', 'item', 'near', 'floor', 'room', 'hall', 'desk', 'after', 'around',
]);

function tokenize(text: string): Set<string> {
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length >= 3 && !STOP_WORDS.has(word));
  return new Set(tokens);
}

function dateDistanceDays(a: string, b: string): number {
  const timeA = Date.parse(a);
  const timeB = Date.parse(b);
  if (Number.isNaN(timeA) || Number.isNaN(timeB)) return 99;
  return Math.abs(Math.round((timeA - timeB) / (1000 * 60 * 60 * 24)));
}

/**
 * Computes smart match suggestions between Lost and Found items using ONLY
 * public catalog fields (never private ownership details).
 */
export function computeSmartMatches(items: CampusItem[]): SmartMatchSuggestion[] {
  const activeStatuses = new Set(['active', 'matched', 'pending_claim']);
  const lostItems = items.filter((item) => item.type === 'lost' && activeStatuses.has(item.status));
  const foundItems = items.filter((item) => item.type === 'found' && activeStatuses.has(item.status));

  const suggestions: SmartMatchSuggestion[] = [];

  for (const lost of lostItems) {
    for (const found of foundItems) {
      let score = 0;
      const reasons: string[] = [];

      if (lost.category === found.category) {
        score += 35;
        reasons.push(`Same category (${lost.category})`);
      }

      if (lost.building.toLowerCase() === found.building.toLowerCase()) {
        score += 25;
        reasons.push(`Same building (${found.building})`);
      }

      const daysApart = dateDistanceDays(lost.dateOccurred, found.dateOccurred);
      if (daysApart <= 1) {
        score += 15;
        reasons.push('Reported within 24 hours');
      } else if (daysApart <= 3) {
        score += 8;
        reasons.push('Reported within 3 days');
      }

      const lostTokens = tokenize(`${lost.title} ${lost.description} ${lost.location}`);
      const foundTokens = tokenize(`${found.title} ${found.description} ${found.location}`);

      const sharedKeywords: string[] = [];
      for (const token of lostTokens) {
        if (foundTokens.has(token)) {
          sharedKeywords.push(token);
        }
      }

      if (sharedKeywords.length > 0) {
        const keywordPoints = Math.min(25, sharedKeywords.length * 8);
        score += keywordPoints;
        reasons.push(`Matching attributes: ${sharedKeywords.slice(0, 3).join(', ')}`);
      }

      if (score >= 48) {
        suggestions.push({
          lostItem: lost,
          foundItem: found,
          score: Math.min(99, score),
          reasons,
        });
      }
    }
  }

  return suggestions.sort((a, b) => b.score - a.score);
}
