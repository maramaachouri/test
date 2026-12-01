
import { test, expect } from "@playwright/test";

test("E2E-005 - Création d'un signalement", async ({ page, context }) => {
  const email = process.env.E2E_USER_EMAIL;
  const password = process.env.E2E_USER_PASSWORD;

  if (!email || !password) {
    throw new Error("Les variables E2E_USER_EMAIL et E2E_USER_PASSWORD sont obligatoires.");
  }

  // Simuler la géolocalisation de Tunis
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({
    latitude: 36.8065,
    longitude: 10.1815,
  });

  // Éviter de dépendre du service externe Nominatim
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

  // Connexion
  await page.goto("/login");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe").fill(password);
  await page.getByRole("button", { name: "Se connecter" }).click();

  await expect(
    page.getByRole("button", { name: /déconnexion/i })
  ).toBeVisible();

  // Accéder au formulaire
  await page.goto("/reports/new");

  await expect(
    page.getByRole("heading", { name: "Signaler un problème" })
  ).toBeVisible();

  // Remplir les champs
  const title = `[E2E] Test création ${Date.now()}`;

  await page.getByLabel("Titre du signalement *").fill(title);

  await page.getByLabel("Catégorie *").selectOption("routes");

  await page
    .getByLabel("Description *")
    .fill("Test automatisé de création d'un signalement.");

  // Sélectionner une position GPS simulée
  await page
    .getByRole("button", { name: "Utiliser ma position actuelle" })
    .click();

  await expect(
    page.getByText(/Latitude : 36\.806500/)
  ).toBeVisible();

  // Renseigner l'adresse
  await page.getByLabel("Adresse ou lieu *").fill("Tunis, Tunisie");

  // Vérifier la réponse de création
  const responsePromise = page.waitForResponse(
    (response) =>
      response.url().includes("/api/reports") &&
      response.request().method() === "POST"
  );

  await page
    .getByRole("button", { name: "Envoyer le signalement" })
    .click();

  const response = await responsePromise;

  expect(response.status()).toBe(201);

  const createdReport = await response.json();
  expect(createdReport.title).toBe(title);

  // Vérifier le message de confirmation
  await expect(page.getByRole("status")).toContainText(
    "enregistré avec succès"
  );
});
