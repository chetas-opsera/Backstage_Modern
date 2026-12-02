/*
 * Copyright 2026 The Backstage Authors
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/**
 * Known pre-existing / MUI-era noise excluded until core-components finishes
 * MUI→BUI (see GitHub issue #25 on Backstage_Modern). Constraints from WO-033:
 * only migrated surfaces should fail the gate on new critical/serious findings.
 */
const PREEXISTING_RULE_IDS = [
  'color-contrast',
  'landmark-one-main',
  'region',
  'page-has-heading-one',
];

async function signInAsGuest(page: Page) {
  await page.goto('/');
  const enterButton = page.getByRole('button', { name: 'Enter' });
  await expect(enterButton).toBeVisible();
  await enterButton.click();
  await expect(
    page
      .getByRole('navigation', { name: 'sidebar nav' })
      .getByRole('link', { name: 'Catalog', exact: true }),
  ).toBeVisible();
}

async function auditPage(page: Page) {
  return new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .disableRules(PREEXISTING_RULE_IDS)
    .analyze();
}

function criticalOrSerious(
  violations: Awaited<ReturnType<typeof auditPage>>['violations'],
) {
  return violations.filter(
    v => v.impact === 'critical' || v.impact === 'serious',
  );
}

test.describe('WCAG 2.1 AA smoke (axe-core)', () => {
  test('home page has no new critical/serious violations', async ({ page }) => {
    await signInAsGuest(page);
    await page.goto('/home');
    await expect(page.getByRole('link', { name: 'Home' })).toBeVisible();

    const results = await auditPage(page);
    expect(criticalOrSerious(results.violations)).toEqual([]);
  });

  test('catalog page has no new critical/serious violations', async ({
    page,
  }) => {
    await signInAsGuest(page);
    await page.goto('/catalog');
    await expect(
      page.getByRole('heading', { name: /catalog/i }).first(),
    ).toBeVisible();

    const results = await auditPage(page);
    expect(criticalOrSerious(results.violations)).toEqual([]);
  });

  test('search page has no new critical/serious violations', async ({
    page,
  }) => {
    await signInAsGuest(page);
    await page.route(`**/api/search/query?term=*`, async route => {
      await route.fulfill({ json: { results: [] } });
    });
    await page.goto('/search');
    await expect(
      page.getByPlaceholder('Search in Backstage Example App'),
    ).toBeVisible();

    const results = await auditPage(page);
    expect(criticalOrSerious(results.violations)).toEqual([]);
  });
});
