
import { test, expect } from '@playwright/test';

test('E2E-002 - Navigation vers la page de connexion', async ({ page }) => {


  await page.goto('/');


  await page.getByRole('link', { name: 'Connexion' }).click();


  await expect(page).toHaveURL('http://localhost:3000/login');

 
  await expect(
    page.getByRole('button', { name: 'Se connecter' })
  ).toBeVisible();

});
