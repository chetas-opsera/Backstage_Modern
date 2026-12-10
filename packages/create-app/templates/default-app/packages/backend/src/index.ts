/*
 * Hi!
 *
 * Note that this is an EXAMPLE Backstage backend. Please check the README.
 *
 * Happy hacking!
 */

import { createBackend } from '@backstage/backend-defaults';
import { applyDevelopmentComposition } from './security/developmentComposition';
import { applyProductionComposition } from './security/productionComposition';

const BACKSTAGE_ENV = process.env.BACKSTAGE_ENV;

if (!BACKSTAGE_ENV) {
  process.stderr.write(
    'Missing explicit backend environment mode; set BACKSTAGE_ENV to development or production\n',
  );
  process.exit(1);
}

if (BACKSTAGE_ENV !== 'development' && BACKSTAGE_ENV !== 'production') {
  process.stderr.write(
    `Unknown backend environment mode "${BACKSTAGE_ENV}"; set BACKSTAGE_ENV to development or production\n`,
  );
  process.exit(1);
}

const backend = createBackend();

if (BACKSTAGE_ENV === 'development') {
  applyDevelopmentComposition(backend);
} else {
  applyProductionComposition(backend);
}

backend.start();
