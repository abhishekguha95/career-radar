import { sourceConfigSchema } from '@career-radar/contracts';
import type { EmploymentType, NormalizedRecord, Provenance, SourceConfig, Workplace } from '@career-radar/contracts';
import { z } from 'zod';
import { SourceError } from './adapter.js';
import type { PostingAdapter, SourcePage } from './adapter.js';
import { jobBoard } from './company.js';
import { BoundedJsonClient } from './http.js';
import type { JsonHttpOptions } from './http.js';
import { redactContacts } from './jobtech.js';
import { placesNamed } from './market.js';
import { htmlToText, sourceWebUrlSchema } from './text.js';

// Hacker News "Who is hiring?" threads, read through the site's public search API (D040 step 2).
// One top-level comment is one hiring post. It may name several roles, or none.
export const HACKERNEWS_MAPPING_VERSION = 'hackernews-v1';
// Two threads, so posts added after the last weekly run of a month are still read.
const THREADS = 2;
const MAX_COMMENTS = 1000;
const API = 'https://hn.algolia.com/api/v1/search_by_date';

const id = z.string().regex(/^\d{1,20}$/);
const storiesSchema = z.object({ hits: z.array(z.object({ objectID: id, title: z.string().max(500).nullish() })).max(50) });
const commentsSchema = z.object({
  nbHits: z.number().int().nonnegative(),
  hits: z.array(z.object({ objectID: id, parent_id: z.number().int().nullish(), comment_text: z.string().nullish(), created_at: z.string().max(40).nullish() })).max(MAX_COMMENTS),
});
const itemSchema = z.object({ id, thread: id, text: z.string().min(1).max(100_000), created_at: z.iso.datetime({ offset: true }).nullable() });

// "Company | Role | Place | ..." is the thread's convention. A few posts use spaced dashes instead.
function headerParts(text: string): string[] {
  const line = text.split('\n').find((value) => value.trim())?.trim() ?? '';
  const split = (pattern: RegExp) => line.split(pattern).map((part) => part.trim()).filter(Boolean);
  const piped = split(/\|/);
  if (piped.length > 1) return piped;
  const dashed = split(/\s(?:-{1,2}|[–—])\s/);
  return dashed.length > 2 ? dashed : [];
}

// Threads also hold replies to nobody, people looking for work and closed notices. Those are not openings.
export function isHiringPost(text: string): boolean {
  const parts = headerParts(text);
  return parts.length > 1 && !/^(?:seeking\b|location\s*:|remote\s*:|closed\b|update\b|contact\s*:)/i.test(parts[0]!);
}

// Links are shown shortened in the page, so the full address is read from the markup.
const plainText = (html: string) => htmlToText(html.replace(/<a\s[^>]*?href="([^"]*)"[^>]*>.*?<\/a>/gs, '$1'));

function links(text: string): string[] {
  const found = [...text.matchAll(/https?:\/\/[^\s|<>"]+/g)].map((match) => match[0].replace(/[).,;:!?\]]+$/, ''));
  return [...new Set(found)].filter((url) => sourceWebUrlSchema.safeParse(url).success).slice(0, 20);
}

const roleWords = /\b(?:engineers?|engineering|developers?|sre|swe|devops|architects?|programmers?|coder|sysadmin|scientists?|designers?|managers?|lead|head of|cto|founder|co-founder|technical staff|roles?|positions?|interns?|analysts?|sales|marketing|support|specialist)\b/i;
export const UNNAMED_ROLES = 'Roles not named in the header';

function workplace(header: string): Workplace {
  if (/\bhybrid\b/i.test(header)) return 'HYBRID';
  const remote = /\bremote\b/i.test(header);
  const onSite = /\bon-?site\b|\bin[- ]person\b|\bin[- ]office\b/i.test(header);
  return remote === onSite ? 'UNKNOWN' : remote ? 'REMOTE' : 'ON_SITE';
}

function employmentType(header: string): EmploymentType {
  const found = ([['FULL_TIME', /\bfull[- ]?time\b/i], ['PART_TIME', /\bpart[- ]?time\b/i], ['CONTRACT', /\b(?:contract(?:or)?|freelance)\b/i]] as const).filter(([, pattern]) => pattern.test(header));
  return found.length === 1 ? found[0]![0] : 'UNKNOWN';
}

function hackerNewsSource(source: SourceConfig): SourceConfig {
  const config = sourceConfigSchema.parse(source);
  if (config.provider !== 'HACKERNEWS') throw new SourceError('SOURCE_MISMATCH', 'Hacker News requires a Hacker News source');
  return config;
}

export function normalizeHackerNews(raw: unknown, source: SourceConfig, provenance: Provenance): NormalizedRecord {
  hackerNewsSource(source);
  const parsed = itemSchema.safeParse(raw);
  const text = parsed.success ? redactContacts(plainText(parsed.data.text)) : '';
  const parts = headerParts(text);
  const employer = (parts[0] ?? '').replace(/https?:\/\/\S+|\([^)]*\)?|[*[\]]/g, ' ').replace(/\s+/g, ' ').replace(/[\s:,–-]+$/, '').trim().slice(0, 200);
  if (!parsed.success || !employer || !isHiringPost(text)) throw new SourceError('MALFORMED_RECORD', 'Posting does not satisfy the Hacker News mapping contract');
  const item = parsed.data;
  const rest = parts.slice(1);
  const isLink = (part: string) => /^(?:https?:\/\/\S+|[\w-]+(?:\.[\w-]+)+(?:\/\S*)?)$/.test(part);
  const roles = rest.filter((part) => !isLink(part) && part.length <= 160 && roleWords.test(part));
  // A role such as "Platform Engineer, London" can hold a place too, so every part after the name is read.
  const places = [...new Set(rest.filter((part) => !isLink(part)).flatMap(placesNamed))].slice(0, 50);
  const header = rest.join(' | ');
  const found = links(text);
  return {
    job: {
      externalId: item.id, employer, title: roles.join(' | ').slice(0, 500) || UNNAMED_ROLES, description: text,
      location: places.join('; ') || null, allLocations: places, country: null,
      workplace: workplace(header), workplaceRaw: null, employmentType: employmentType(header), employmentTypeRaw: null,
      canonicalUrl: `https://news.ycombinator.com/item?id=${item.id}`, applyUrl: found.find((url) => jobBoard(url)) ?? null,
      postedAt: item.created_at ? new Date(item.created_at).toISOString() : null, sourceUpdatedAt: null,
    },
    // The author's user name is never requested or stored.
    raw: { id: item.id, thread: item.thread, header: parts, links: found, sites: rest.filter((part) => isLink(part) && !part.includes('://')).slice(0, 5) },
    provenance,
  };
}

export class HackerNewsAdapter implements PostingAdapter {
  private readonly client: BoundedJsonClient;
  private readonly now: () => Date;
  private threads: string[] = [];
  // Top-level comments that are not hiring posts, reported so that a parsing failure is visible.
  skipped = 0;

  constructor(options: JsonHttpOptions = {}) {
    this.client = new BoundedJsonClient('Hacker News', { userAgent: 'job-ad-reader/0.1', ...options });
    this.now = options.now ?? (() => new Date());
  }

  normalize = normalizeHackerNews;

  async fetchPage(source: SourceConfig, page: number): Promise<SourcePage> {
    if (hackerNewsSource(source).site !== 'who-is-hiring') throw new SourceError('SOURCE_NOT_FOUND', 'Hacker News source is not an approved thread');
    if (!Number.isSafeInteger(page) || page < 0 || page >= THREADS) throw new SourceError('PAGE_LIMIT', 'Page outside supported bounds');
    if (page === 0) { this.skipped = 0; this.threads = await this.findThreads(); }
    const thread = this.threads[page];
    if (!thread) throw new SourceError('PAGE_LIMIT', 'Threads are read in order from the first page');
    const url = new URL(API);
    url.search = new URLSearchParams({ tags: `comment,story_${thread}`, hitsPerPage: String(MAX_COMMENTS),
      attributesToRetrieve: 'objectID,parent_id,comment_text,created_at', attributesToHighlight: '' }).toString();
    const parsed = commentsSchema.safeParse(await this.client.get(url));
    if (!parsed.success) throw new SourceError('MALFORMED_PAYLOAD', 'Hacker News response does not satisfy the comment contract');
    const { hits, nbHits } = parsed.data;
    if (hits.length < nbHits) throw new SourceError('INCOMPLETE_ENUMERATION', 'Hacker News lists more comments than one request can return');
    const top = hits.filter((hit) => String(hit.parent_id) === thread && hit.comment_text);
    const posts = top.filter((hit) => isHiringPost(plainText(hit.comment_text!)));
    this.skipped += top.length - posts.length;
    // Every live thread has hundreds of posts. None at all from many comments means the format is no longer understood.
    if (!posts.length && top.length >= 20) throw new SourceError('MALFORMED_PAYLOAD', 'No hiring post was recognized in the thread');
    return {
      items: posts.map((hit) => ({ id: hit.objectID, thread, text: hit.comment_text!, created_at: hit.created_at ?? null })),
      hasMore: page + 1 < this.threads.length,
      provenance: { requestUrl: url.toString(), observedAt: this.now().toISOString(), mappingVersion: HACKERNEWS_MAPPING_VERSION, mode: 'LIVE', page },
    };
  }

  private async findThreads(): Promise<string[]> {
    const url = new URL(API);
    url.search = new URLSearchParams({ tags: 'story,author_whoishiring', hitsPerPage: '10', attributesToRetrieve: 'objectID,title', attributesToHighlight: '' }).toString();
    const parsed = storiesSchema.safeParse(await this.client.get(url));
    if (!parsed.success) throw new SourceError('MALFORMED_PAYLOAD', 'Hacker News response does not satisfy the story contract');
    const threads = parsed.data.hits.filter((hit) => /^Ask HN: Who is hiring\?/i.test(hit.title ?? '')).map((hit) => hit.objectID).slice(0, THREADS);
    if (threads.length < THREADS) throw new SourceError('INCOMPLETE_ENUMERATION', 'Hacker News hiring threads were not found');
    return threads;
  }
}
