export type PostingBlock = { kind: 'heading' | 'paragraph'; text: string } | { kind: 'list'; items: string[] };

const bullet = /^\s*[*•▪◦‣·–-](?:\s+(.*))?$/;
const letters = /\p{L}/u;
// Pay lines, hashtags and lone acronyms are not headings, so at least four letters and a leading letter are needed.
const isCapitals = (text: string) => /^\p{L}/u.test(text) && (text.match(/\p{L}/gu)?.length ?? 0) >= 4 && text === text.toUpperCase() && text !== text.toLowerCase();

// "WHAT YOU'LL DO AT MONGODB" reads as "What you'll do at MongoDB". Names and acronyms keep the form used elsewhere in the posting.
function calmCapitals(heading: string, known: Map<string, string>): string {
  const text = heading.replace(/[\p{L}\p{N}]+/gu, word => known.get(word.toLowerCase()) ?? word.toLowerCase());
  return text.replace(letters, first => first.toUpperCase());
}

function knownForms(lines: string[], names: string): Map<string, string> {
  const forms = new Map<string, string>();
  const plain = new Set<string>();
  for (const line of lines) {
    if (isCapitals(line)) continue;
    for (const [word] of line.matchAll(/[\p{L}\p{N}]+/gu)) {
      if (word === word.toLowerCase()) plain.add(word);
      else if (word.length > 1 && /\p{Lu}/u.test(word.slice(1))) forms.set(word.toLowerCase(), word);
    }
  }
  for (const word of plain) forms.delete(word);
  for (const [word] of `${names} I`.matchAll(/[\p{L}\p{N}]+/gu)) forms.set(word.toLowerCase(), word);
  return forms;
}

// Stored descriptions are plain text with uneven spacing. This only regroups the lines for reading; every word is kept.
export function postingBlocks(description: string, employer = ''): PostingBlock[] {
  const lines = description.replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ').split('\n').map(line => line.trimEnd());
  const known = knownForms(lines, employer);
  const blocks: PostingBlock[] = [];
  let gap = true;
  for (const [index, line] of lines.entries()) {
    const text = line.trim();
    if (!text) { gap = true; continue; }
    const last = blocks.at(-1);
    const mark = bullet.exec(line);
    if (mark) {
      const item = mark[1]?.trim() ?? '';
      if (last?.kind === 'list') last.items.push(item);
      else blocks.push({ kind: 'list', items: [item] });
      gap = false;
      continue;
    }
    // A bullet can stand alone with its text further down, or wrap onto indented lines.
    if (last?.kind === 'list') {
      const item = last.items.at(-1) ?? '';
      if (!item || (!gap && /^\s{2,}/.test(line))) {
        last.items[last.items.length - 1] = `${item} ${text}`.trim();
        gap = false;
        continue;
      }
    }
    const next = lines.slice(index + 1).find(value => value.trim());
    const short = text.length <= 80 && !/[.!;,]$/.test(text);
    if (gap && short && (isCapitals(text) || text.endsWith(':') || (next !== undefined && bullet.test(next)))) {
      blocks.push({ kind: 'heading', text: (isCapitals(text) ? calmCapitals(text, known) : text).replace(/:$/, '') });
      // Text may follow a heading without a blank line; it still starts its own paragraph.
      gap = true;
      continue;
    }
    if (!gap && last?.kind === 'paragraph') last.text += `\n${text}`;
    else blocks.push({ kind: 'paragraph', text });
    gap = false;
  }
  return blocks.flatMap((block): PostingBlock[] => {
    if (block.kind !== 'list') return [block];
    const items = block.items.filter(Boolean);
    return items.length ? [{ kind: 'list', items }] : [];
  });
}
