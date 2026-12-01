
import { test, expect } from '@playwright/test';

test('COMP-004 - Affichage sur écran desktop 1920x1080', async ({ page }, testInfo) => {
  // Définir une résolution desktop
  await page.setViewportSize({
    width: 1920,
    height: 1080,
  });

  // Ouvrir la page d'accueil
  await page.goto('/');

  // Vérifier que la page est chargée
  await expect(page.locator('body')).toBeVisible();

  // Vérifier que la page contient du contenu
  const pageContent = await page.locator('body').innerText();
  expect(pageContent.trim().length).toBeGreaterThan(0);

  // Vérifier l'absence de débordement horizontal
  const dimensions = await page.evaluate(() => ({
    viewportWidth: document.documentElement.clientWidth,
    documentWidth: document.documentElement.scrollWidth,
  }));

  expect(
    dimensions.documentWidth,
    'La page ne doit pas dépasser horizontalement la largeur de l’écran'
  ).toBeLessThanOrEqual(dimensions.viewportWidth);

  // Capturer une preuve visuelle
  await page.screenshot({
    path: testInfo.outputPath('COMP-004-desktop.png'),
    fullPage: true,
  });
});
