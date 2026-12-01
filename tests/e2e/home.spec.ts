
import { test, expect } from '@playwright/test';

test('E2E-001 - Affichage de la page d’accueil', async ({ page }) => {
  await page.goto('/');

  await expect(page).toHaveURL(/localhost:3000/);
  await expect(page.locator('body')).toBeVisible();
});
