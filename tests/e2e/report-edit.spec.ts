
import { test, expect } from "@playwright/test";

test("E2E-010 - Modification d'un signalement", async ({
  page,
  context,
}) => {
  const email = process.env.E2E_USER_EMAIL;
  const password = process.env.E2E_USER_PASSWORD;

  if (!email || !password) {
    throw new Error(
      "Les variables E2E_USER_EMAIL et E2E_USER_PASSWORD sont obligatoires."
    );
  }

  // Préparer la géolocalisation.
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({
    latitude: 36.8065,
    longitude: 10.1815,
  });

  await page.route(
    "https://nominatim.openstreetmap.org/reverse**",
    async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          display_name: "Tunis, Tunisie",
        }),
      });
    }
  );

  // Connexion.
  await page.goto("/login");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe").fill(password);
  await page.getByRole("button", { name: "Se connecter" }).click();

  await expect(
    page.getByRole("button", { name: /déconnexion/i })
  ).toBeVisible();

  // Créer un signalement de test.
  await page.goto("/reports/new");

  const originalTitle = `[E2E-010] Signalement ${Date.now()}`;
  const originalDescription =
    "Signalement créé pour tester la modification des informations.";

  await page.getByLabel("Titre du signalement *").fill(originalTitle);
  await page.getByLabel("Catégorie *").selectOption("routes");
  await page.getByLabel("Description *").fill(originalDescription);

  await page
    .getByRole("button", { name: "Utiliser ma position actuelle" })
    .click();

  await expect(
    page.getByText(/Latitude : 36\.806500/)
  ).toBeVisible();

  await page.getByLabel("Adresse ou lieu *").fill("Tunis, Tunisie");

  await page
    .getByRole("button", { name: "Envoyer le signalement" })
    .click();

  await expect(page.getByRole("status")).toContainText(
    "enregistré avec succès"
  );

  // Ouvrir le signalement créé.
  await page.goto("/reports");
  await page.locator("#report-search").fill(originalTitle);

  const reportLink = page
    .locator('a[href^="/reports/"]')
    .filter({ hasText: originalTitle });

  await expect(reportLink).toBeVisible();
  await reportLink.click();

  await expect(
    page.getByRole("heading", { name: originalTitle })
  ).toBeVisible();

  // Ouvrir le formulaire de modification.
  await page
    .getByRole("button", { name: "Modifier le signalement" })
    .click();

  const updatedTitle = `${originalTitle} - Modifié`;
  const updatedDescription =
    "Description mise à jour pendant le test E2E-010.";

// Modifier le titre et la description.
const editForm = page
  .locator("form")
  .filter({
    has: page.getByRole("button", { name: "Enregistrer" }),
  });

await editForm
  .getByLabel("Titre", { exact: true })
  .fill(updatedTitle);

await editForm.locator("textarea").fill(updatedDescription);
  // Enregistrer.
  await page.getByRole("button", { name: "Enregistrer" }).click();

  // Vérifier la confirmation et les nouvelles informations.
  await expect(page.getByRole("status")).toContainText(
    "Signalement modifié."
  );

  await expect(
    page.getByRole("heading", { name: updatedTitle })
  ).toBeVisible();

  await expect(
    page.getByText(updatedDescription, { exact: true })
  ).toBeVisible();
});
