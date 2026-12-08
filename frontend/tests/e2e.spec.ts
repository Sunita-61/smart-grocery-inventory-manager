import { expect, test } from '@playwright/test';

test.describe('PantryFlow E2E User Workflows', () => {
  test('landing page loads and navigates to login', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('Zero food waste.')).toBeVisible();
    await page.getByRole('link', { name: 'Sign In / Demo Account' }).click();
    await expect(page).toHaveURL(/\/login/);
  });

  test('demo user logs in, views dashboard, manages inventory, grocery list, alerts, and households', async ({
    page,
  }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: 'Use Demo' }).click();
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByText('Active Stock Lots')).toBeVisible();
    await expect(page.getByText('Smart Restocking Suggestions')).toBeVisible();

    // Navigate to Inventory & add an item
    await page.getByRole('link', { name: 'Pantry & Inventory' }).click();
    await expect(page).toHaveURL(/\/inventory/);
    await page.getByRole('button', { name: 'Add Inventory' }).click();
    const uniqueItem = `E2E Almond Milk ${Date.now()}`;
    await page.getByPlaceholder('e.g. Greek Yogurt').fill(uniqueItem);
    await page.getByRole('button', { name: 'Save Batch' }).click();
    await expect(page.getByText(uniqueItem)).toBeVisible();

    // Navigate to Grocery Lists, create list, add entry, and mark purchased
    await page.getByRole('link', { name: 'Grocery Lists' }).click();
    await expect(page).toHaveURL(/\/grocery-lists/);
    const listTitle = `E2E Run ${Date.now()}`;
    await page.getByPlaceholder('e.g. Weekend Market Run').fill(listTitle);
    await page.getByRole('button', { name: 'Create' }).click();
    await expect(page.getByRole('heading', { name: listTitle })).toBeVisible();

    const groceryItem = `E2E Coffee Filters ${Date.now()}`;
    await page.getByPlaceholder('Add item (e.g. Whole Milk)').fill(groceryItem);
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(page.getByText(groceryItem)).toBeVisible();
    await page
      .getByRole('button', { name: new RegExp(`^${groceryItem}`) })
      .click();
    await expect(page.getByText('In Pantry')).toBeVisible();

    // Alerts & Restock
    await page.getByRole('link', { name: 'Alerts & Restock' }).click();
    await expect(page).toHaveURL(/\/alerts/);
    await expect(page.getByText('Restocking Suggestions')).toBeVisible();

    // Households
    await page.getByRole('link', { name: 'Households' }).click();
    await expect(page).toHaveURL(/\/households/);
    await expect(
      page.getByRole('heading', { name: 'Sunrise Café & Pantry' }),
    ).toBeVisible();
  });
});
