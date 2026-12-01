
import { test, expect } from '@playwright/test';

// E2E-003 : Connexion avec des identifiants valides
test('E2E-003 - Connexion avec identifiants valides', async ({ page }) => {
  // Récupérer les identifiants depuis les variables d'environnement
  const email = process.env.E2E_USER_EMAIL;
  const password = process.env.E2E_USER_PASSWORD;

  // Vérifier que les identifiants de test sont configurés
  if (!email || !password) {
    throw new Error('Configure E2E_USER_EMAIL et E2E_USER_PASSWORD avant le test.');
  }

  // Accéder à la page de connexion
  await page.goto('/login');

  // Remplir le formulaire
  await page.getByLabel('Adresse e-mail').fill(email);
  await page.getByLabel('Mot de passe').fill(password);

  // Soumettre le formulaire
  await page.getByRole('button', { name: 'Se connecter' }).click();

  // Vérifier que la connexion a réussi
  await expect(
    page.getByRole('button', { name: 'Déconnexion' })
  ).toBeVisible();
});


// E2E-004 : Connexion avec des identifiants invalides
test('E2E-004 - Connexion avec identifiants invalides', async ({ page }) => {
  // Accéder à la page de connexion
  await page.goto('/login');

  // Saisir des identifiants volontairement incorrects
  await page.getByLabel('Adresse e-mail').fill('e2e.inexistant@example.com');
  await page.getByLabel('Mot de passe').fill('MotDePasseIncorrect123!');

  // Soumettre le formulaire
  await page.getByRole('button', { name: 'Se connecter' }).click();

  // Vérifier que le message d'erreur apparaît
  await expect(page.getByRole('alert')).toBeVisible();

  // Vérifier que l'utilisateur reste sur la page de connexion
  await expect(page).toHaveURL(/\/login/);
});
