import { expect, test } from '@playwright/test';

test('browses stored jobs with clear sample labels and captures the dashboard', async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?dataset=demo');
  await expect(page.getByRole('heading', { name: 'All jobs', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: '6 jobs', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'View Senior Backend Engineer - Platform at Northstar Fictional Systems', exact: true })).toBeVisible();
  await expect(page.getByLabel('Totals for demo data')).toContainText('Samples and provider demos');
  await page.screenshot({ path: `test-results/career-radar-${testInfo.project.name}.png`, fullPage: true, caret: 'initial' });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  expect(overflow).toBe(false);
  expect(errors).toEqual([]);
});

test('searches titles, clears filters, and paginates a stable fixture set', async ({ page }) => {
  await page.goto('/?dataset=demo');
  await page.getByRole('textbox', { name: 'Job title', exact: true }).fill('Distributed');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page.getByRole('heading', { name: '1 job', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'View Distributed Systems Engineer at Northstar Fictional Systems', exact: true })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Dataset', exact: true })).toHaveValue('demo');
  await page.getByRole('link', { name: 'Clear filters', exact: true }).click();
  await expect(page.getByRole('heading', { name: '6 jobs', exact: true })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Dataset', exact: true })).toHaveValue('demo');
  await page.getByRole('link', { name: 'Reset to employer jobs' }).click();
  await expect(page.getByRole('combobox', { name: 'Dataset', exact: true })).toHaveValue('real');
  await page.getByRole('combobox', { name: 'Dataset', exact: true }).selectOption('demo');
  await expect(page.getByRole('heading', { name: '6 jobs', exact: true })).toBeVisible();
  await page.goto('/?dataset=demo&limit=4');
  await expect(page.getByLabel('Pagination')).toContainText('Page 1 of 2');
  await page.getByRole('link', { name: 'Next page', exact: true }).click();
  await expect(page.getByLabel('Pagination')).toContainText('Page 2 of 2');
  await expect(page.getByRole('button', { name: 'Next page', exact: true })).toBeDisabled();
});

test('opens explicit evidence, preserved history and safe original links', async ({ page }) => {
  await page.goto('/?dataset=demo');
  await page.getByRole('link', { name: 'View Senior Backend Engineer - Platform at Northstar Fictional Systems', exact: true }).click();
  await expect(page.getByLabel('Job details').getByRole('heading', { name: 'Senior Backend Engineer - Platform', exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Evidence', exact: true }).click();
  await expect(page.getByRole('tab', { name: 'Evidence', exact: true })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tabpanel')).toContainText('This role may be performed remotely from India.');
  await expect(page.getByRole('tabpanel')).toContainText('Work authorization, sponsorship');
  await page.getByRole('tab', { name: 'History 2', exact: true }).click();
  await expect(page.getByRole('tabpanel')).toContainText('Version 2');
  await expect(page.getByRole('tabpanel')).toContainText('Version 1');
  await expect(page.getByRole('link', { name: 'View original posting', exact: true })).toHaveAttribute('href', 'https://jobs.example.com/northstar/backend-001');
  await expect(page.getByRole('link', { name: 'View original posting', exact: true })).toHaveAttribute('rel', 'noopener noreferrer');
});

test('browses a Greenhouse source with unknown attributes and preserved evidence', async ({ page }) => {
  await page.goto('/sources');
  const link = page.getByRole('link', { name: 'Browse jobs at Orbit Fictional Systems', exact: true });
  await expect(page.getByRole('row').filter({ has: link })).toContainText('Sample data, Greenhouse');
  await link.click();
  await expect(page.getByRole('heading', { name: '3 jobs', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: /at Northstar Fictional Systems/ })).toHaveCount(0);
  await page.getByRole('link', { name: 'View Senior Platform Engineer at Orbit Fictional Systems', exact: true }).click();
  const detail = page.getByLabel('Job details');
  await expect(detail.getByRole('heading', { name: 'Senior Platform Engineer', exact: true })).toBeVisible();
  await expect(detail).toContainText('Relocation assistance may be available.');
  await page.getByRole('tab', { name: 'Evidence', exact: true }).click();
  await expect(page.getByRole('tabpanel')).toContainText('GREENHOUSE');
  await expect(page.getByRole('tabpanel')).toContainText('greenhouse-v1');
  await expect(page.getByRole('tabpanel')).toContainText('Needs verification');
  await expect(page.getByRole('link', { name: 'View original posting', exact: true })).toHaveAttribute('href', 'https://jobs.example.com/orbit/102');
});

test('shows empty results, invalid filters and unrun source state honestly', async ({ page }) => {
  await page.goto('/?dataset=demo&title=NoSuchRoleAnywhere');
  await expect(page.getByRole('heading', { name: 'No jobs match these filters', exact: true })).toBeVisible();
  await page.goto('/?page=0');
  await expect(page.getByRole('heading', { name: 'These filters couldn’t be read', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Reset filters', exact: true }).click();
  await page.getByRole('link', { name: 'Sources', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Sources', exact: true })).toBeVisible();
  await expect(page.getByLabel('Configured sources')).toContainText('Incomplete');
  await expect(page.getByLabel('Configured sources')).toContainText('Waiting Fictional Source');
  await expect(page.getByLabel('Configured sources')).toContainText('Not run yet');
});

test('finds, groups and sorts sources, and keeps the choice in the address', async ({ page }) => {
  await page.goto('/sources');
  const rows = page.getByRole('table', { name: 'Configured sources' }).locator('tbody tr');
  await expect(rows).toHaveCount(3);
  await expect(rows.first()).toContainText('Northstar Fictional Systems');
  await page.getByRole('button', { name: 'Need attention 1' }).click();
  await expect(rows).toHaveCount(1);
  await page.getByRole('button', { name: 'All 3' }).click();
  await page.getByLabel('Find a company').fill('waiting');
  await expect(rows).toHaveCount(1);
  await expect(page).toHaveURL(/company=waiting/);
  await page.reload();
  await expect(rows).toHaveCount(1);
  await page.getByLabel('Find a company').fill('zzz');
  await expect(page.getByRole('heading', { name: 'No company matches' })).toBeVisible();
  await page.getByRole('button', { name: 'Show all sources' }).click();
  await expect(rows).toHaveCount(3);
  if ((page.viewportSize()?.width ?? 0) < 960) return; // Column headings are hidden on a narrow window.
  await page.getByRole('button', { name: 'Company', exact: true }).click();
  await expect(page.getByRole('columnheader', { name: 'Company' })).toHaveAttribute('aria-sort', 'ascending');
  await page.getByRole('button', { name: 'Company', exact: true }).click();
  await expect(rows.first()).toContainText('Waiting Fictional Source');
  await page.getByRole('button', { name: 'Jobs', exact: true }).click();
  await expect(rows.last()).toContainText('Waiting Fictional Source');
  await expect(page).toHaveURL(/sort=-jobs/);
});

test('opens on real employer data and keeps demonstrations out of it and its totals', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('combobox', { name: 'Dataset', exact: true })).toHaveValue('real');
  await expect(page.getByRole('heading', { name: '0 jobs', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'No jobs collected yet', exact: true })).toBeVisible();
  await expect(page.getByText('switch to demo data', { exact: false })).toBeVisible();
  await expect(page.getByRole('link', { name: /Fictional Systems/ })).toHaveCount(0);
  const totals = page.getByLabel('Totals for real employer jobs');
  await expect(totals).toContainText('Employer feeds only');
  await expect(totals.locator('strong').first()).toHaveText('0');
  await page.getByRole('combobox', { name: 'Dataset', exact: true }).selectOption('all');
  await expect(page.getByRole('heading', { name: '6 jobs', exact: true })).toBeVisible();
  await expect(page).toHaveURL(/dataset=all/);
});

test('filters by sponsorship statement and shows it separately from the India-remote signal', async ({ page }) => {
  await page.goto('/?dataset=demo');
  await page.getByRole('combobox', { name: 'Sponsorship', exact: true }).selectOption('OFFERED');
  await expect(page).toHaveURL(/sponsorship=OFFERED/);
  await expect(page.getByRole('heading', { name: '0 jobs', exact: true })).toBeVisible();
  await page.getByRole('combobox', { name: 'Sponsorship', exact: true }).selectOption('UNKNOWN');
  await expect(page.getByRole('heading', { name: '6 jobs', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'View Senior Backend Engineer - Platform at Northstar Fictional Systems', exact: true }).click();
  await expect(page.getByLabel('Job details').getByRole('heading', { name: 'Senior Backend Engineer - Platform', exact: true })).toBeVisible();
  await expect(page).toHaveURL(/job=/);
  await page.getByRole('tab', { name: 'Evidence', exact: true }).click();
  await expect(page.getByRole('tab', { name: 'Evidence', exact: true })).toHaveAttribute('aria-selected', 'true');
  const panel = page.getByRole('tabpanel');
  await expect(panel).toContainText('India-remote geography signal');
  await expect(panel).toContainText('Europe sponsorship statement');
  await expect(panel).toContainText('Sponsorship not stated');
  await expect(panel).toContainText('europe-sponsorship-v2');
});

test('filters by location market and explains the matched locations', async ({ page }) => {
  await page.goto('/?dataset=demo');
  await page.getByRole('combobox', { name: 'Market', exact: true }).selectOption('INDIA');
  await expect(page).toHaveURL(/market=INDIA/);
  await expect(page.getByRole('heading', { name: '3 jobs', exact: true })).toBeVisible();
  await page.getByRole('combobox', { name: 'Market', exact: true }).selectOption('EUROPE');
  await expect(page.getByRole('heading', { name: '1 job', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'View Senior Platform Engineer at Orbit Fictional Systems', exact: true }).click();
  await expect(page.getByLabel('Job details').getByRole('heading', { name: 'Senior Platform Engineer', exact: true })).toBeVisible();
  await expect(page).toHaveURL(/job=/);
  await page.getByRole('tab', { name: 'Evidence', exact: true }).click();
  await expect(page.getByRole('tab', { name: 'Evidence', exact: true })).toHaveAttribute('aria-selected', 'true');
  const panel = page.getByRole('tabpanel');
  await expect(panel).toContainText('Location market');
  await expect(panel).toContainText('“Stockholm”');
  await expect(panel).toContainText('UK & Europe (SE)');
  await expect(panel).toContainText('location-market-v2');
  await page.getByRole('combobox', { name: 'Market', exact: true }).selectOption('UNKNOWN');
  await expect(page.getByRole('heading', { name: '1 job', exact: true })).toBeVisible();
});

test('shows only informative signals on cards and links the guide to sample data', async ({ page }) => {
  await page.goto('/?dataset=demo');
  const row = (name: string) => page.getByRole('row').filter({ has: page.getByRole('link', { name, exact: true }) });
  const supported = row('View Senior Backend Engineer - Platform at Northstar Fictional Systems');
  await expect(supported).toContainText('India remote supported');
  const unstated = row('View Senior Platform Engineer at Orbit Fictional Systems');
  await expect(unstated).toContainText('UK & Europe');
  await expect(unstated).not.toContainText('Needs verification');
  await expect(unstated).not.toContainText('Sponsorship not stated');
  await page.goto('/guide');
  await page.getByRole('link', { name: 'Browse sample postings', exact: true }).click();
  await expect(page).toHaveURL(/dataset=demo/);
  await expect(page.getByRole('heading', { name: '6 jobs', exact: true })).toBeVisible();
});

test('can keep postings with unspecified workplace when filtering for remote roles', async ({ page }) => {
  await page.goto('/?dataset=demo');
  await page.getByRole('combobox', { name: 'Workplace', exact: true }).selectOption('REMOTE');
  await expect(page.getByRole('heading', { name: '3 jobs', exact: true })).toBeVisible();
  await page.getByRole('combobox', { name: 'Workplace', exact: true }).selectOption('REMOTE,UNKNOWN');
  await expect(page).toHaveURL(/workplace=REMOTE%2CUNKNOWN/);
  await expect(page.getByRole('heading', { name: '6 jobs', exact: true })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Workplace', exact: true })).toHaveValue('REMOTE,UNKNOWN');
});

test('marks postings absent from the latest complete collection without hiding them', async ({ page }) => {
  await page.goto('/?dataset=demo');
  await expect(page.getByRole('heading', { name: '6 jobs', exact: true })).toBeVisible();
  const absent = page.getByRole('link', { name: 'View Distributed Systems Engineer at Northstar Fictional Systems', exact: true });
  const row = page.getByRole('row').filter({ has: absent });
  await expect(row).toContainText('Not seen in latest collection');
  await expect(row).toContainText('First seen');
  await page.getByRole('combobox', { name: 'Listing', exact: true }).selectOption('not-seen');
  await expect(page).toHaveURL(/listing=not-seen/);
  await expect(page.getByRole('heading', { name: '1 job', exact: true })).toBeVisible();
  await absent.click();
  await expect(page.getByLabel('Job details').getByRole('heading', { name: 'Distributed Systems Engineer', exact: true })).toBeVisible();
  await expect(page.getByLabel('Job details')).toContainText('this is not proof of closure');
  await page.getByRole('combobox', { name: 'Listing', exact: true }).selectOption('current');
  await expect(page.getByRole('heading', { name: '5 jobs', exact: true })).toBeVisible();
});

test('returns to the selected result on narrow screens and resets scrolling between tabs', async ({ page, isMobile }) => {
  await page.goto('/?dataset=demo&limit=6');
  const job = page.getByRole('link', { name: /View Senior Backend Engineer - Platform/ });
  await job.click();
  const detail = page.getByLabel('Job details');
  await expect(detail).toBeInViewport();
  const back = detail.getByRole('link', { name: 'Back to results' });
  if (isMobile) {
    await back.click();
    await expect(job).toBeInViewport();
    await expect(job).toHaveAttribute('aria-current', 'true');
    await expect(page).toHaveURL(/dataset=demo/);
  } else {
    await expect(back).toBeHidden();
    await page.getByRole('tab', { name: 'Evidence' }).click();
    await page.getByRole('tabpanel').evaluate(panel => { panel.scrollTop = panel.scrollHeight; });
    await page.getByRole('tab', { name: 'History 2' }).click();
    await expect(page.getByRole('tabpanel')).toHaveJSProperty('scrollTop', 0);
  }
});

test('removes incompatible sources and recovers stale source links', async ({ page }) => {
  await page.goto('/sources');
  await page.getByRole('link', { name: 'Browse jobs at Orbit Fictional Systems' }).click();
  await expect(page.getByRole('heading', { name: '3 jobs' })).toBeVisible();
  const url = new URL(page.url());
  await page.getByLabel('Dataset').selectOption('all');
  await expect(page).toHaveURL(/dataset=all/);
  await expect(page.getByRole('link', { name: 'Remove source filter' })).toBeVisible();
  await page.getByLabel('Dataset').selectOption('real');
  await expect(page).toHaveURL(/dataset=real/);
  expect(new URL(page.url()).searchParams.has('source')).toBe(false);
  url.searchParams.set('dataset', 'real');
  url.searchParams.set('title', 'Platform');
  await page.goto(url.toString());
  await expect(page.getByRole('main').getByRole('alert')).toContainText('source isn’t available');
  await page.getByRole('link', { name: 'Remove source filter' }).click();
  await expect(page).not.toHaveURL(/[?&]source=/);
  await expect(page).toHaveURL(/title=Platform/);
});

test('recovers a stale page and clears an empty search within its dataset', async ({ page }) => {
  await page.goto('/?dataset=demo&limit=4&page=3');
  await expect(page.getByLabel('Pagination')).toHaveCount(0);
  await page.getByRole('link', { name: 'Go to page 2' }).click();
  await expect(page.getByLabel('Pagination')).toContainText('Page 2 of 2');
  await page.goto('/?dataset=demo&limit=4&title=NoSuchRoleFictional000');
  await page.getByRole('link', { name: 'Show all demo data' }).click();
  await expect(page.getByLabel('Pagination')).toContainText('Page 1 of 2');
  await expect(page.getByLabel('Dataset')).toHaveValue('demo');
});
