
import { test, expect } from "@playwright/test";

test("E2E-006 - Affichage et recherche d'un signalement", async ({
  page,
  context,
}) => {
  const email = process.env.E2E_USER_EMAIL;
  const password = process.env.E2E_USER_PASSWORD;

  if (!email || !password) {
    throw new Error("Les variables E2E_USER_EMAIL et E2E_USER_PASSWORD sont obligatoires.");
  }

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

  // Connexion
  await page.goto("/login");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe").fill(password);
  await page.getByRole("button", { name: "Se connecter" }).click();

  await expect(
    page.getByRole("button", { name: /déconnexion/i })
  ).toBeVisible();

  // Création d'un signalement de test
  await page.goto("/reports/new");

  const title = `[E2E-006] Signalement ${Date.now()}`;

  await page.getByLabel("Titre du signalement *").fill(title);
  await page.getByLabel("Catégorie *").selectOption("routes");
  await page
    .getByLabel("Description *")
    .fill("Vérification de l'affichage dans la liste des signalements.");
  await page
    .getByRole("button", { name: "Utiliser ma position actuelle" })
    .click();

  await expect(page.getByText(/Latitude : 36\.806500/)).toBeVisible();

  await page.getByLabel("Adresse ou lieu *").fill("Tunis, Tunisie");

  await page.getByRole("button", { name: "Envoyer le signalement" }).click();

  await expect(page.getByRole("status")).toContainText(
    "enregistré avec succès"
  );

  // Accès à la liste
  await page.goto("/reports");

  await expect(
    page.getByRole("heading", { name: "Tous les signalements" })
  ).toBeVisible();

  // Recherche du signalement créé
  await page.locator("#report-search").fill(title);

  await expect(page.getByText(title)).toBeVisible();
});
