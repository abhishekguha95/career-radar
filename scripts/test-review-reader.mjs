// Run after npm run build. Uses only fictional, in-memory matches and a separate Next production server.
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { chromium, expect } from '@playwright/test';

const now = '2026-12-26T00:00:00.000Z';
const matches = Array.from({ length: 25 }, (_, index) => {
  const uk = index === 0;
  const location = uk ? 'London' : 'Stockholm';
  return {
    postingId: randomUUID(), snapshotId: randomUUID(), title: index === 2 ? 'Senior Site Reliability Engineer 3 (Database Focus), Storage Platform Team' : `Platform Engineer ${index + 1}`,
    employer: index === 1 ? 'Quill Fictional Labs' : 'Orbit Fictional Systems', location, canonicalUrl: null, review: null,
    description: 'Long fictional posting for testing scrolling.\n'.repeat(300),
    facts: {
      countries: [uk ? 'GB' : 'SE'], locations: [location], workplace: 'HYBRID', postedAt: null, firstSeenAt: now,
      sponsorship: { result: 'UNKNOWN', evidence: [] }, skills: ['PostgreSQL'], growth: [], pay: [], language: [],
    },
    employerLicence: uk ? {
      status: 'LISTED', mapping: 'PROPOSED', registerDate: '2026-12-21', lastListedOn: null,
      organisations: [{ name: 'Orbit Fictional UK Ltd', town: location, ratings: ['A'], routes: ['Skilled Worker'] }],
    } : null,
    visaOutlook: { kind: uk ? 'LICENSED' : 'UNKNOWN', proposedMapping: uk },
  };
});

// India jobs: a city under its old and new name, a remote job with no city, and a job abroad that accepts people in India.
const permission = 'This role is open to remote applicants residing in India.';
const india = [
  ['Orbit Fictional Systems', 'Backend Engineer 1', 'Bangalore, India', ['Bengaluru, Karnataka, India'], 'UNKNOWN', true, []],
  ['Quill Fictional Labs', 'Backend Engineer 2', 'India', [], 'REMOTE', true, []],
  ['Fennel Fictional Works', 'Backend Engineer 3', 'Stockholm, Sweden', [], 'UNKNOWN', false, [permission]],
  ['Orbit Fictional Systems', 'Backend Engineer 1', 'Pune', [], 'UNKNOWN', true, []],
].map(([employer, title, location, locations, workplace, inIndia, openToIndia]) => ({
  postingId: randomUUID(), snapshotId: randomUUID(), title, employer, location, canonicalUrl: null, review: null, description: 'Fictional posting.',
  facts: { ...matches[1].facts, countries: [inIndia ? 'IN' : 'SE'], locations, workplace }, inIndia, openToIndia,
}));

let conflict = false;
const api = createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/matches/europe') {
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ profile: 'READY', collectedAt: now, destinationSize: 2, duplicateCopies: 0, matches }));
  }
  if (req.method === 'GET' && req.url === '/matches/india') {
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ profile: 'READY', collectedAt: now, matches: india }));
  }
  const [, route, area, id, snapshot, decision] = req.url.split('/');
  const match = { europe: matches, india }[area]?.find(item => item.postingId === id && item.snapshotId === snapshot);
  if (req.method !== 'PUT' || route !== 'matches' || !match ||
      !['SAVE', 'VERIFY', 'DISMISS', 'CLEAR'].includes(decision)) return res.writeHead(400).end();
  if (conflict) return res.writeHead(409).end();
  match.review = decision === 'CLEAR' ? null : { decision, decidedAt: now, origin: 'VIEW' };
  res.writeHead(204).end();
});
api.listen(0, '127.0.0.1');
await once(api, 'listening');
const origin = 'http://127.0.0.1:3290';
const web = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', '3290'], {
  cwd: 'apps/web', stdio: 'inherit',
  env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1', CAREER_RADAR_API_ORIGIN: `http://127.0.0.1:${api.address().port}` },
});
let browser;
try {
  // Require the random ID for this run before sending any decisions.
  const url = origin + '/europe';
  await expect.poll(async () => {
    if (web.exitCode !== null) throw new Error('Could not start the desktop test server on port 3290.');
    return fetch(url, { signal: AbortSignal.timeout(3000), redirect: 'error' })
      .then(response => response.text()).then(html => html.includes(matches[0].postingId)).catch(() => false);
  }, { timeout: 20000 }).toBe(true);
  browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.setDefaultTimeout(6000);
  const button = name => page.getByRole('button', { name, exact: true });
  const rows = page.locator('.job');
  const reader = page.locator('.reader');
  const title = reader.getByRole('heading', { level: 2 });
  const country = page.getByLabel('Country', { exact: true });
  await page.goto(url);
  await expect(rows).toHaveCount(25);
  await expect(reader).toContainText('company match isn’t confirmed yet');
  await reader.getByText('Where these facts come from').click();
  await expect(reader.getByText('Orbit Fictional UK Ltd', { exact: false })).toBeVisible();
  // Grouped by company, so Quill's job follows every Orbit job although it is newer than most of them.
  await expect(page.getByLabel('Group by company')).toBeChecked();
  await expect(rows.last()).toContainText(matches[1].title);
  // A company with several jobs is named once, above them. A company with one job is named beside it.
  const headings = page.locator('.company-row');
  await expect(headings).toHaveText(['OOrbit Fictional Systems24 jobs']);
  await expect(rows.first()).not.toContainText('Orbit');
  await expect(rows.last()).toContainText('Quill Fictional Labs');
  await expect(page.getByRole('columnheader')).toHaveText(['Company/ Job', 'Place', 'Visa', 'Posted']);
  // Every row must line up with the first one, column by column.
  expect(await page.locator('.matches-table tbody tr:has(.job)').evaluateAll(items => new Set(items.map(item =>
    [...item.cells].map(cell => Math.round(cell.getBoundingClientRect().left)).join())).size)).toBe(1);
  // Moving up, the open row stops below the company heading instead of behind it.
  await rows.nth(20).click();
  for (let at = 19; at >= 8; at--) {
    await page.keyboard.press('ArrowUp');
    await expect(rows.nth(at)).toBeFocused();
  }
  const edges = locator => locator.evaluate(item => { const { top, bottom } = item.getBoundingClientRect(); return { top: Math.round(top), bottom: Math.round(bottom) }; });
  expect((await edges(page.locator('tr:has([aria-current=true])'))).top).toBeGreaterThanOrEqual((await edges(headings)).bottom);
  // The heading leaves with its last job, so it never sits above another company's job.
  await page.locator('.table-scroll').evaluate(box => { box.style.paddingBottom = '1000px'; box.scrollTop = box.scrollHeight; });
  expect((await edges(headings)).bottom).toBeLessThanOrEqual((await edges(page.locator('tbody[data-company]'))).bottom);
  await page.goto(url);
  await rows.first().focus();
  await page.keyboard.press('ArrowDown');
  await expect(rows.nth(1)).toBeFocused();
  await expect(title).toHaveText(matches[2].title);
  await page.reload();
  await expect(title).toHaveText(matches[2].title);
  await expect(country).toContainText('Sweden (24)');
  await country.selectOption({ label: 'United Kingdom (1)' });
  await expect(rows).toHaveCount(1);
  await page.getByLabel('Visa', { exact: true }).selectOption('silent');
  await expect(rows).toHaveCount(0);
  await expect(country).toContainText('Sweden (24)');
  await button('Show all countries').click();
  await expect(rows).toHaveCount(25);
  await reader.locator('.reader-scroll').evaluate(panel => { panel.scrollTop = panel.scrollHeight; });
  await expect(button('Save')).toBeInViewport({ ratio: 1 });
  await expect(title).toBeInViewport({ ratio: 1 });

  conflict = true;
  await button('Save').click();
  await expect(page.locator('.receipt')).toContainText('posting changed');
  await expect(title).toHaveText(matches[0].title);
  conflict = false;
  const receipt = page.locator('.receipt');
  const buttonTop = async () => Math.round((await button('Save').boundingBox()).y);
  await page.reload();
  const top = await buttonTop();
  await button('Save').click();
  await expect(rows).toHaveCount(24);
  await expect(title).toHaveText(matches[2].title);
  // The next job is open, so the confirmation names the job it is about and leaves the buttons where they were.
  await expect(receipt).toHaveText('Saved Platform Engineer 1 at Orbit Fictional SystemsUndo');
  expect(await buttonTop()).toBe(top);
  // Orbit keeps its place, although Quill now has the newest job left.
  await expect(rows.first()).toContainText(matches[2].title);
  conflict = true;
  await button('Undo').click();
  await expect(receipt).toContainText('Platform Engineer 1 at Orbit Fictional Systems: This posting changed');
  conflict = false;
  await button('Undo').click();
  await expect(rows).toHaveCount(25);
  await expect(title).toHaveText(matches[0].title);
  await expect(receipt).toHaveText('Moved Platform Engineer 1 at Orbit Fictional Systems back to review');

  // Undo goes away as soon as another job, list or filter is chosen, or on Back, and only then.
  const leave = {
    'an arrow key': async () => { await expect(rows.nth(1)).toBeFocused(); await page.keyboard.press('ArrowDown'); },
    'a click on another job': () => rows.nth(3).click(),
    'another list': () => page.getByRole('link', { name: /^Dismissed/ }).click(),
    'a filter': () => country.selectOption('SE'),
    'Back': async () => { await page.goBack(); },
  };
  for (const [way, act] of Object.entries(leave)) {
    await page.goto(url);
    await rows.nth(1).click();
    await expect(title).toHaveText(matches[2].title);
    await button('Dismiss').click();
    await expect(receipt, way).toContainText(`Dismissed ${matches[2].title} at Orbit Fictional Systems`);
    // A long title wraps beside Undo without squeezing it.
    const undo = await button('Undo').boundingBox();
    expect(undo.width, way).toBeGreaterThan(30);
    expect(undo.height, way).toBeLessThan(45);
    await act();
    await expect(receipt, way).toHaveCount(0);
    matches[2].review = null;
  }
  await page.goto(url);
  await country.selectOption({ label: 'United Kingdom (1)' });
  await button('Verify later').click();
  await expect(rows).toHaveCount(0);
  await button('Undo').click();
  await expect(title).toHaveText(matches[0].title);
  await button('Undo').waitFor({ state: 'detached' });

  // A pasted link with unknown values shows every job instead of an empty list.
  await page.goto(`${url}?country=ZZ&visa=constructor&show=all&sort=constructor`);
  await expect(rows).toHaveCount(25);
  await expect(rows.first()).toContainText(matches[0].title);
  await page.getByLabel('Group by company').click();
  await expect(rows.nth(1)).toContainText(matches[1].title);
  await expect(headings).toHaveCount(0);
  await expect(page.getByRole('columnheader')).toHaveText(['Job', 'Company', 'Place', 'Visa', 'Posted']);
  await page.getByRole('link', { name: 'Saved 0' }).click();
  await expect(page).toHaveURL(/show=saved.*group=off/);
  await page.getByRole('link', { name: 'To review 25' }).click();
  await expect(page.getByLabel('Group by company')).not.toBeChecked();
  await button('Visa').click();
  await expect(page.getByRole('columnheader', { name: 'Visa' })).toHaveAttribute('aria-sort', 'ascending');
  await expect(rows.first()).toContainText(matches[0].title);
  await button('Visa').click();
  await expect(rows.last()).toContainText(matches[0].title);
  await button('Posted').click();
  await expect(page).not.toHaveURL(/sort=-posted/);
  await button('Posted').click();
  await expect(rows.first()).toContainText(matches.at(-1).title);
  await page.goto(url);
  await page.setViewportSize({ width: 390, height: 844 });
  await rows.nth(2).click();
  await expect(title).toHaveText(matches[3].title);
  await expect(title).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  expect(await page.locator('main :is(nav a, button, select, summary, .toggle):visible').evaluateAll(items =>
    items.filter(item => item.getBoundingClientRect().height < 43.5).map(item => item.textContent))).toEqual([]);

  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(origin + '/india');
  const place = page.getByLabel('Place', { exact: true });
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('India jobs');
  await expect(page.getByRole('columnheader')).toHaveText(['Company/ Job', 'Place', 'Posted']);
  // Two openings share a title and both stay, together under their company.
  await expect(rows).toHaveCount(4);
  await expect(headings).toHaveText(['OOrbit Fictional Systems2 jobs']);
  const cells = page.locator('.matches-table tbody td:nth-child(2)');
  await expect(cells).toHaveText(['Bangalore, India', 'Pune', 'IndiaRemote', 'Stockholm, SwedenOpen to India']);
  await expect(place.locator('option')).toHaveText(['All places (4)', 'Remote (2)', 'Bengaluru (1)', 'Other places in India (1)', 'Pune (1)']);
  await expect(reader).not.toContainText(/visa/i);
  await place.selectOption('Remote');
  await expect(rows).toHaveCount(2);
  await expect(page).toHaveURL(/place=Remote/);
  await rows.nth(1).click();
  await expect(reader).toContainText('Remote from India');
  await expect(reader).toContainText(permission);
  await button('Save').click();
  await expect(rows).toHaveCount(1);
  await page.getByRole('link', { name: 'Saved 1' }).click();
  await expect(page).toHaveURL(/\/india\?show=saved&place=Remote$/);
  await expect(title).toHaveText('Backend Engineer 3');
  await button('Move back to review').click();
  await expect(rows).toHaveCount(0);
  await button('Show all places').click();
  await expect(page.getByRole('heading', { name: 'Nothing in Saved yet' })).toBeVisible();
  // A visa filter or sort carried over from Jobs abroad cannot hide or reorder India jobs.
  await page.goto(origin + '/india?visa=yes&sort=visa&country=SE');
  await expect(rows).toHaveCount(4);
  await expect(rows.first()).toContainText('Backend Engineer 1');
  console.log('Review pages passed.');
} finally {
  await browser?.close();
  web.kill();
  api.close();
}
