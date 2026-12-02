import { expect, test, type Page } from '@playwright/test';
import { installFakes } from './fake-ble';

// Issue: je Fahrer ein optionaler Ordner, in den die .fit-Datei beim Beenden automatisch geschrieben wird.
// Ohne SR-Zuordnung (noch keine Anforderung angelegt), daher ohne [SR-…/AK-…]-Referenz.
// Der Ordner ist hier der Browser-eigene Dateispeicher (OPFS), weil sich der echte Ordnerdialog nicht automatisieren lässt.

async function start(page: Page) {
  await installFakes(page);
  await page.addInitScript(() => {
    (window as unknown as { showDirectoryPicker: () => Promise<unknown> }).showDirectoryPicker = async () =>
      (await navigator.storage.getDirectory()).getDirectoryHandle('pedalo-test', { create: true });
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Pedalo' })).toBeVisible();
}

async function newProfile(page: Page, name: string) {
  await page.getByRole('button', { name: 'Neues Profil' }).click();
  await page.getByLabel('Name', { exact: true }).fill(name);
  await page.getByLabel('FTP (Watt)', { exact: true }).fill('200');
  await page.getByRole('button', { name: 'Speichern' }).click();
}

const filesInFolder = (page: Page) =>
  page.evaluate(async () => {
    const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle('pedalo-test', { create: true });
    const names: string[] = [];
    for await (const [n] of (dir as unknown as { entries(): AsyncIterable<[string, unknown]> }).entries()) names.push(n);
    return names;
  });

async function rideAndFinish(page: Page) {
  await page.getByRole('button', { name: 'Bike koppeln' }).click();
  await expect(page.locator('strong[data-status]').first()).toHaveText('verbunden');
  await page.getByRole('button', { name: 'Freies Training starten' }).click();
  await page.getByRole('button', { name: 'Jetzt starten' }).click();
  await page.getByRole('button', { name: 'Beenden' }).click();
}

test('Fahrer mit Ordner: die .fit-Datei liegt nach dem Beenden im Ordner', async ({ page }) => {
  await start(page);
  await newProfile(page, 'Stefan');
  await expect(page.locator('#fit-ordner')).toContainText('Kein Ordner hinterlegt');
  await page.getByRole('button', { name: 'Ordner wählen' }).click();
  await expect(page.locator('#fit-ordner')).toContainText('pedalo-test');
  await rideAndFinish(page);
  await expect(page.getByText('automatisch im Ordner „pedalo-test“ gespeichert')).toBeVisible();
  const names = await filesInFolder(page);
  expect(names).toHaveLength(1);
  expect(names[0]).toMatch(/^pedalo-\d{8}-\d{4}.*\.fit$/);
});

test('Ordner entfernen: danach wieder nur der Download-Knopf', async ({ page }) => {
  await start(page);
  await newProfile(page, 'Stefan');
  await page.getByRole('button', { name: 'Ordner wählen' }).click();
  await page.getByRole('button', { name: 'Ordner entfernen' }).click();
  await expect(page.locator('#fit-ordner')).toContainText('Kein Ordner hinterlegt');
  await rideAndFinish(page);
  await expect(page.getByRole('button', { name: '.fit-Datei speichern' })).toBeVisible();
  expect(await filesInFolder(page)).toHaveLength(0);
});
