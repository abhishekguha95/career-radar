import { expect, test } from '@playwright/test';

// Fixture sources are not live employer feeds, so the reviewed fictional profile finds no job abroad.
test('opens the review page from the navigation and states an empty list honestly', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Abroad', exact: true }).click();
  await expect(page).toHaveURL(/\/europe$/);
  await expect(page.getByRole('heading', { name: 'Jobs abroad', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'No matching jobs yet' })).toBeVisible();
  const lists = page.getByRole('navigation', { name: 'Your decisions' });
  await expect(lists.getByRole('link', { name: 'To review 0' })).toHaveAttribute('aria-current', 'page');
  await lists.getByRole('link', { name: 'Saved 0' }).click();
  await expect(page).toHaveURL(/show=saved/);
  await expect(page.getByRole('heading', { name: 'No matching jobs yet' })).toBeVisible();
  await page.goto('/europe?show=constructor');
  await expect(lists.getByRole('link', { name: 'To review 0' })).toHaveAttribute('aria-current', 'page');
  await page.getByText('How jobs are chosen').click();
  await expect(page.getByText(/Jobs that refuse sponsorship/)).toBeVisible();
  await page.getByRole('link', { name: 'See the test behind that' }).click();
  await expect(page).toHaveURL(/\/trial$/);
});

test('switches between India and abroad', async ({ page }) => {
  await page.goto('/europe');
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  await nav.getByRole('link', { name: 'India' }).click();
  await expect(page).toHaveURL(/\/india$/);
  await expect(page.getByRole('heading', { name: 'India jobs', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'No matching jobs yet' })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'India' })).toHaveAttribute('aria-current', 'page');
  // A visa answer means nothing for a job in India, so the list has no such filter.
  await expect(page.getByLabel('Place', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Visa', { exact: true })).toHaveCount(0);
  await page.getByRole('navigation', { name: 'Your decisions' }).getByRole('link', { name: 'Saved 0' }).click();
  await expect(page).toHaveURL(/\/india\?show=saved$/);
  await page.getByText('How jobs are chosen').click();
  await page.getByRole('link', { name: 'See every job in India' }).click();
  await expect(page).toHaveURL(/\/\?market=INDIA&listing=current$/);
  await expect(page.getByRole('heading', { name: 'Jobs in India', exact: true })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'All jobs' })).toHaveAttribute('aria-current', 'page');
  await page.getByRole('link', { name: 'Abroad', exact: true }).click();
  await expect(nav.getByRole('link', { name: 'Abroad' })).toHaveAttribute('aria-current', 'page');
});
