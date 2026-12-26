import { expect, test } from '@playwright/test';

// Fixture sources are not live employer feeds, so the reviewed fictional profile finds no Europe match.
test('opens Europe matches from the navigation and states an empty list honestly', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Europe matches', exact: true }).click();
  await expect(page).toHaveURL(/\/europe$/);
  await expect(page.getByRole('heading', { name: 'Europe matches', exact: true })).toBeVisible();
  await expect(page.getByText('0 roles pass your Europe filter', { exact: false })).toBeVisible();
  await page.getByText('How roles are selected').click();
  await expect(page.getByText(/Roles that refuse sponsorship/)).toBeVisible();
  const tabs = page.getByRole('navigation', { name: 'Review state' });
  await expect(tabs.getByRole('link', { name: 'To review 0' })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByText('No stored role passes the filter yet.', { exact: false })).toBeVisible();
  await tabs.getByRole('link', { name: 'Saved 0' }).click();
  await expect(page).toHaveURL(/show=saved/);
  await expect(page.getByText('No stored role passes the filter yet.', { exact: false })).toBeVisible();
  await page.goto('/europe?show=constructor');
  await expect(tabs.getByRole('link', { name: 'To review 0' })).toHaveAttribute('aria-current', 'page');
  await page.getByRole('link', { name: 'the shortlist trial', exact: true }).click();
  await expect(page).toHaveURL(/\/trial$/);
});
