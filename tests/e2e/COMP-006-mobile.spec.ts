
import { test, expect } from '@playwright/test';

test('COMP-006 - Adaptation de l application sur smartphone', async ({ page }, testInfo) => {
  await page.setViewportSize({
    width: 390,
    height: 844,
  });

  await page.goto('/');

  await expect(page.locator('body')).toBeVisible();

  const dimensions = await page.evaluate(() => ({
    viewportWidth: document.documentElement.clientWidth,
    documentWidth: document.documentElement.scrollWidth,
  }));

  expect(
    dimensions.documentWidth,
    'La page ne doit pas présenter de débordement horizontal sur smartphone'
  ).toBeLessThanOrEqual(dimensions.viewportWidth);

  await page.screenshot({
    path: testInfo.outputPath('COMP-006-mobile.png'),
    fullPage: true,
  });
});
