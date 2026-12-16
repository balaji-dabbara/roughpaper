import { expect, test } from '@playwright/test';

async function canvasAlphaCount(canvas) {
  return canvas.evaluate((element) => {
    const data = element.getContext('2d').getImageData(
      0,
      0,
      element.width,
      element.height,
    ).data;
    let count = 0;
    for (let index = 3; index < data.length; index += 4) {
      if (data[index]) count += 1;
    }
    return count;
  });
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.locator('#canvas')).not.toHaveAttribute('aria-busy');
});

test('draw, undo, redo, and clear remain reversible', async ({ page }) => {
  const canvas = page.locator('#canvas');

  await canvas.click({ position: { x: 80, y: 80 } });
  await expect.poll(() => canvasAlphaCount(canvas)).toBeGreaterThan(0);

  await page.locator('#undo-btn').click();
  await expect.poll(() => canvasAlphaCount(canvas)).toBe(0);

  await page.locator('#redo-btn').click();
  await expect.poll(() => canvasAlphaCount(canvas)).toBeGreaterThan(0);

  await page.locator('#clear-btn').click();
  await expect.poll(() => canvasAlphaCount(canvas)).toBe(0);

  await page.locator('#undo-btn').click();
  await expect.poll(() => canvasAlphaCount(canvas)).toBeGreaterThan(0);
});

test('page drawings and active page survive reload', async ({ page }) => {
  const canvas = page.locator('#canvas');
  await canvas.click({ position: { x: 100, y: 100 } });

  await page.locator('#add-page-btn').click();
  await expect(page.locator('.page-card')).toHaveCount(2);
  await page.locator('#canvas').click({ position: { x: 120, y: 120 } });

  await page.locator('.page-card').first().click();
  await expect(page.locator('.page-card.active .page-card-label')).toHaveText('Page 1');
  await expect.poll(() => canvasAlphaCount(canvas)).toBeGreaterThan(0);

  await page.reload();
  await expect(page.locator('.page-card')).toHaveCount(2);
  await expect(page.locator('.page-card.active .page-card-label')).toHaveText('Page 1');
  await expect.poll(() => canvasAlphaCount(canvas)).toBeGreaterThan(0);
  await expect(page.locator('#undo-btn')).toBeDisabled();
});

test('theme selection is persisted', async ({ page }) => {
  await page.locator('#color-btn').click();
  await page.locator('.theme-opt[data-theme="midnight"]').click();
  await expect(page.locator('body')).toHaveAttribute('data-theme', 'midnight');

  await page.reload();
  await expect(page.locator('body')).toHaveAttribute('data-theme', 'midnight');
});

test('fixed paper fits on a mobile viewport and accepts scaled drawing input', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();

  const canvas = page.locator('#canvas');
  const area = await page.locator('#canvas-area').boundingBox();
  const paper = await canvas.boundingBox();

  expect(paper.x).toBeGreaterThanOrEqual(area.x);
  expect(paper.x + paper.width).toBeLessThanOrEqual(area.x + area.width);
  expect(paper.y).toBeGreaterThanOrEqual(area.y);

  await canvas.click({ position: { x: paper.width / 2, y: paper.height / 2 } });
  await expect.poll(() => canvasAlphaCount(canvas)).toBeGreaterThan(0);
});

test('PWA manifest exposes the release version', async ({ request }) => {
  const response = await request.get('/pwa/manifest.json');
  expect(response.ok()).toBeTruthy();

  const manifest = await response.json();
  expect(manifest.version).toBe('2.0.0');
  expect(manifest.start_url).toContain('v=2.0.0');
});
