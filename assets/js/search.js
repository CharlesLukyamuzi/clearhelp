// Bounded, deterministic article search. No network requests, generated answers or regular expressions from input.
import { articles, getTopic } from './articles.js';

export const MAX_QUERY_LENGTH = 200;
const STOP_WORDS = new Set(['a', 'an', 'the', 'is', 'my', 'i', 'to', 'of', 'for', 'how', 'do', 'does', 'can', 'and']);
const normalize = (text) => text.normalize('NFKC').toLocaleLowerCase('en').replace(/[^\p{L}\p{N}\s]/gu, ' ');

export function searchArticles(query = '', topic = 'all') {
  if (typeof query !== 'string') throw new TypeError('Search query must be text.');
  if (query.length > MAX_QUERY_LENGTH) throw new RangeError(`Use ${MAX_QUERY_LENGTH} characters or fewer.`);
  if (topic !== 'all' && !getTopic(topic)) throw new TypeError('Unknown topic.');
  const normalized = normalize(query).trim();
  const words = [...new Set(normalized.split(/\s+/u).filter(Boolean))];
  const terms = words.filter((word) => !STOP_WORDS.has(word));
  const selected = articles.filter((article) => topic === 'all' || article.topic === topic);
  if (!query.trim()) return selected;
  if (!terms.length) return [];
  return selected.map((article) => {
    const title = normalize(article.title);
    const keywords = normalize(article.keywords.join(' '));
    const summary = normalize(article.summary);
    const body = normalize([article.problem, ...article.causes, ...article.steps.flat(), article.outcome,
      article.escalate, ...article.include, article.precaution, article.tensorpass ?? ''].join(' '));
    const fields = [title, keywords, summary, body];
    if (!terms.every((term) => fields.some((field) => field.includes(term)))) return null;
    const score = terms.reduce((total, term) => total + (title.includes(term) ? 8 : 0)
      + (keywords.includes(term) ? 5 : 0) + (summary.includes(term) ? 3 : 0) + (body.includes(term) ? 1 : 0), 0);
    return { article, score };
  }).filter(Boolean).sort((a, b) => b.score - a.score).map(({ article }) => article);
}
