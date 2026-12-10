/*
 * Copyright 2022 The Backstage Authors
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
