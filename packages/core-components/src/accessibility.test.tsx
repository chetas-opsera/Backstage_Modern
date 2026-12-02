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

import { screen } from '@testing-library/react';
import { axe, toHaveNoViolations } from 'jest-axe';
import { renderInTestApp } from '@backstage/test-utils';
import { Link } from './components/Link';
import { WarningPanel } from './components/WarningPanel';

expect.extend(toHaveNoViolations);

/**
 * Focused axe-core coverage for BUI-touched core-components.
 * Full Storybook story scanning is covered by `@storybook/addon-a11y`
 * (already wired in `.storybook/main.ts` / `preview.tsx`) plus Chromatic.
 */
describe('core-components accessibility (axe-core)', () => {
  it('Link has no WCAG 2.1 AA violations', async () => {
    const { container } = await renderInTestApp(
      <Link to="/catalog">Catalog</Link>,
    );

    expect(await axe(container)).toHaveNoViolations();
    expect(screen.getByRole('link', { name: 'Catalog' })).toBeInTheDocument();
  });

  it('WarningPanel has no WCAG 2.1 AA violations', async () => {
    const { container } = await renderInTestApp(
      <WarningPanel title="Migration notice" severity="warning">
        Accessibility regression check fixture.
      </WarningPanel>,
    );

    expect(await axe(container)).toHaveNoViolations();
  });
});
