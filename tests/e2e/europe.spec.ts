import { expect, test } from '@playwright/test';

// Fixture sources are not live employer feeds, so the reviewed fictional profile finds no job abroad.
test('opens the review page from the navigation and states an empty list honestly', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Jobs abroad', exact: true }).click();
  await expect(page).toHaveURL(/\/europe$/);
  await expect(page.getByRole('heading', { name: 'Abroad', exact: true })).toBeVisible();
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
  await page.getByRole('navigation', { name: 'Where' }).getByRole('link', { name: 'India' }).click();
  await expect(page).toHaveURL(/\/\?market=INDIA&listing=current$/);
  await expect(page.getByRole('link', { name: 'Career Radar home' })).toBeVisible();
  await page.getByRole('link', { name: 'Jobs abroad', exact: true }).click();
  await expect(page.getByRole('navigation', { name: 'Where' }).getByRole('link', { name: 'Abroad' })).toHaveAttribute('aria-current', 'page');
});
