
import { test, expect } from "@playwright/test";

test("E2E-009 - Soutenir et retirer son soutien à un signalement", async ({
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

  // Préparer la géolocalisation pour créer un signalement de test.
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

  // Créer un signalement dédié au test.
  await page.goto("/reports/new");

  const title = `[E2E-009] Soutien ${Date.now()}`;

  await page.getByLabel("Titre du signalement *").fill(title);
  await page.getByLabel("Catégorie *").selectOption("routes");
  await page
    .getByLabel("Description *")
    .fill("Signalement créé pour tester le soutien communautaire.");

  await page
    .getByRole("button", { name: "Utiliser ma position actuelle" })
    .click();

  await expect(page.getByText(/Latitude : 36\.806500/)).toBeVisible();

  await page.getByLabel("Adresse ou lieu *").fill("Tunis, Tunisie");

  await page
    .getByRole("button", { name: "Envoyer le signalement" })
    .click();

  await expect(page.getByRole("status")).toContainText(
    "enregistré avec succès"
  );

  // Ouvrir le signalement créé.
  await page.goto("/reports");
  await page.locator("#report-search").fill(title);

  const reportLink = page
    .locator('a[href^="/reports/"]')
    .filter({ hasText: title });

  await expect(reportLink).toBeVisible();
  await reportLink.click();

  await expect(page.getByRole("heading", { name: title })).toBeVisible();

  // Vérifier le compteur initial.
  const supportCount = page.getByText(/Nombre de soutiens\s*:/);
  await expect(supportCount).toBeVisible();

  const initialText = await supportCount.textContent();
  const initialCount = Number(initialText?.match(/\d+/)?.[0]);

  expect(Number.isFinite(initialCount)).toBeTruthy();

  // Ajouter son soutien.
  await page.getByRole("button", { name: "Soutenir" }).click();

  await expect(
    page.getByRole("status")
  ).toContainText("Votre soutien a bien été enregistré.");

  await expect(
    page.getByRole("button", { name: "Retirer mon soutien" })
  ).toBeVisible();

  await expect(supportCount).toContainText(
    String(initialCount + 1)
  );

  // Retirer son soutien.
  await page
    .getByRole("button", { name: "Retirer mon soutien" })
    .click();

  await expect(
    page.getByRole("status")
  ).toContainText("Votre soutien a été retiré.");

  await expect(
    page.getByRole("button", { name: "Soutenir" })
  ).toBeVisible();

  await expect(supportCount).toContainText(
    String(initialCount)
  );
});
