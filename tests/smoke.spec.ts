import { expect, test } from '@playwright/test';

test('renders unified interconnected 3D business ecosystem, districts, floating panels, India map & zero console errors', async ({ page }) => {
  const errors: string[] = [];
  const failedRequests: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('response', (res) => {
    if (res.status() >= 400) failedRequests.push(`${res.status()} ${res.url()}`);
  });

  await page.goto('/');
  await expect(page.getByTestId('ecosystem-stage')).toBeVisible({ timeout: 20000 });
  await expect(page.getByText(/Loading HDRI/i)).toBeHidden({ timeout: 25000 });
  await expect(page.getByTestId('panel-overview')).toBeVisible();
  await expect(page.getByTestId('header-kpi-ticker').getByText('10,18,933')).toBeVisible();
  await page.waitForTimeout(1600);
  await page.screenshot({ path: 'docs/screenshots/v9-02-ecosystem-split.png' });

  // Toggle Split button off -> enters 3D Full world view (Simulation Lab card hidden!)
  await page.getByTestId('layout-split').click();
  await expect(page.getByTestId('sim-hud')).toBeHidden();
  await expect(page.getByTestId('fps-badge')).toBeHidden();
  await expect(page.getByTestId('layout-focus-data')).toBeHidden();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/screenshots/v9-01-ecosystem-3dfull.png' });

  // Restore Split mode for district close-ups
  await page.getByTestId('layout-split').click();
  await page.getByTestId('tab-travel').click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/screenshots/v9-03-travel-airport-fixed.png' });

  await page.getByTestId('tab-risk').click();
  await expect(page.getByTestId('sim-hud')).toBeHidden();
  await page.waitForTimeout(1800);
  // Probe center of the Risk India exhibit and assert state badge renders on real click!
  let foundState = false;
  for (const [cx, cy] of [[280, 420], [320, 410], [260, 450], [300, 470], [350, 430]]) {
    await page.mouse.move(cx, cy);
    await page.waitForTimeout(120);
    await page.mouse.click(cx, cy);
    await page.waitForTimeout(200);
    if (await page.getByTestId('selected-state-badge').isVisible()) {
      foundState = true;
      break;
    }
  }
  expect(foundState, 'Clicking on 3D India states should display selected-state-badge').toBe(true);
  await page.screenshot({ path: 'docs/screenshots/v10-risk-state-clicked.png' });

  await page.getByTestId('tab-india').click();
  await expect(page.getByTestId('india-twin-stage')).toBeVisible({ timeout: 15000 });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'docs/screenshots/v9-05-india-digital-twin-upgraded.png' });

  expect(failedRequests, `HTTP >=400 requests:\n${failedRequests.join('\n')}`).toEqual([]);
  expect(errors, `Console/page errors:\n${errors.join('\n')}`).toEqual([]);
});
