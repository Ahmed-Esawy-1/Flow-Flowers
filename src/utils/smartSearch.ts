// Custom Arabic & English fuzzy smart search (no external search libraries)

const ARABIC_DIACRITICS = /[\u064B-\u065F\u0670]/g;

export function normalizeArabicText(text: string): string {
  return text
    .toLowerCase()
    .replace(ARABIC_DIACRITICS, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/[ىي]/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) dp[j] = j;

  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[n];
}

export function smartSearchScore(query: string, searchableFields: string[]): number {
  const normQuery = normalizeArabicText(query);
  if (!normQuery) return 1;

  const fullText = normalizeArabicText(searchableFields.join(' '));
  if (!fullText) return 0;

  if (fullText.includes(normQuery)) {
    return 100;
  }

  const queryTokens = normQuery.split(' ').filter(Boolean);
  const targetTokens = fullText.split(' ').filter(Boolean);

  let totalScore = 0;
  let matchedTokens = 0;

  for (const qTok of queryTokens) {
    let bestTokScore = 0;

    for (const tTok of targetTokens) {
      if (tTok === qTok) {
        bestTokScore = 100;
        break;
      }
      if (tTok.includes(qTok) || qTok.includes(tTok)) {
        bestTokScore = Math.max(bestTokScore, 85);
        continue;
      }
      const maxEdits = qTok.length >= 5 ? 2 : qTok.length >= 3 ? 1 : 0;
      if (maxEdits > 0 && Math.abs(tTok.length - qTok.length) <= maxEdits) {
        const dist = levenshtein(qTok, tTok);
        if (dist <= maxEdits) {
          bestTokScore = Math.max(bestTokScore, 75 - dist * 15);
        }
      }
    }

    if (bestTokScore > 0) {
      matchedTokens += 1;
      totalScore += bestTokScore;
    }
  }

  if (matchedTokens === 0) return 0;
  // Require at least half of query tokens to match
  if (queryTokens.length > 1 && matchedTokens < Math.ceil(queryTokens.length / 2)) {
    return 0;
  }
  return totalScore / queryTokens.length;
}
