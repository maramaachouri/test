
import { test, expect } from "@playwright/test";

test("E2E-008 - Ajout d'un commentaire sur un signalement", async ({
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

  // Préparer la géolocalisation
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
        body: JSON.stringify({ display_name: "Tunis, Tunisie" }),
      });
    }
  );

  // 1. Connexion
  await page.goto("/login");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe").fill(password);
  await page.getByRole("button", { name: "Se connecter" }).click();

  await expect(
    page.getByRole("button", { name: /déconnexion/i })
  ).toBeVisible();

  // 2. Créer un signalement de test
  await page.goto("/reports/new");

  const title = `[E2E-008] Commentaire ${Date.now()}`;
  const comment = `Commentaire automatisé ${Date.now()}`;

  await page.getByLabel("Titre du signalement *").fill(title);
  await page.getByLabel("Catégorie *").selectOption("routes");
  await page
    .getByLabel("Description *")
    .fill("Signalement créé pour tester l'ajout d'un commentaire.");

  await page
    .getByRole("button", { name: "Utiliser ma position actuelle" })
    .click();

  await expect(
    page.getByText(/Latitude : 36\.806500/)
  ).toBeVisible();

  await page.getByLabel("Adresse ou lieu *").fill("Tunis, Tunisie");

  await page.getByRole("button", {
    name: "Envoyer le signalement",
  }).click();

  await expect(page.getByRole("status")).toContainText(
    "enregistré avec succès"
  );

  // 3. Ouvrir les détails du signalement
  await page.goto("/reports");
  await page.locator("#report-search").fill(title);

  const reportLink = page
    .locator('a[href^="/reports/"]')
    .filter({ hasText: title });

  await expect(reportLink).toBeVisible();
  await reportLink.click();

  await expect(
    page.getByRole("heading", { name: title })
  ).toBeVisible();

  // 4. Publier un commentaire
  await page.getByLabel("Ajouter un commentaire").fill(comment);

  await page.getByRole("button", { name: "Publier" }).click();

  // 5. Vérifier la confirmation et l'affichage du commentaire
  await expect(
    page.getByRole("status")
  ).toContainText("Commentaire ajouté avec succès.");

  await expect(page.getByText(comment)).toBeVisible();
});
