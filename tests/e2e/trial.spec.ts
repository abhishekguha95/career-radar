import { expect, test } from '@playwright/test';

test('reviews a fictional frozen trial and reveals both lists', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'The single fictional trial is judged once.');
  await page.goto('/trial');
  await expect(page.getByText('0 of 1 reviewed.', { exact:false })).toBeVisible();
  await expect(page.getByRole('heading', {name:'Comparison'})).toHaveCount(0);
  const facts = page.getByRole('region', {name:'Key facts'});
  await expect(facts).toContainText('United Kingdom');
  await expect(facts).toContainText('Sponsorship offered');
  await expect(facts).toContainText('We can sponsor visas.');
  await expect(facts).toContainText('PostgreSQL');
  await page.getByRole('button', {name:'Needs verification'}).click();
  await expect(page.getByRole('heading', {name:'Comparison'})).toBeVisible();
  await page.reload();
  await expect(page.getByRole('row', {name:/Profile shortlist/})).toContainText('1 of 1');
});
