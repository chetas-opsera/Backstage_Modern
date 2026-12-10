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

import {
  BackstageCredentials,
  PermissionsService,
} from '@backstage/backend-plugin-api';
import { CompoundEntityRef, Entity } from '@backstage/catalog-model';
import { InputError } from '@backstage/errors';
import { CatalogService } from '@backstage/plugin-catalog-node';
import { TemplateEntityV1beta3 } from '@backstage/plugin-scaffolder-common';
import {
  templateParameterReadPermission,
  templateStepReadPermission,
} from '@backstage/plugin-scaffolder-common/alpha';
import { findTemplate } from './helpers';

function isSupportedTemplate(entity: TemplateEntityV1beta3): boolean {
  return entity.apiVersion === 'scaffolder.backstage.io/v1beta3';
}

/**
 * Creates an authorizeTemplate function that fetches a template, validates its
 * API version, and applies parameter/step visibility filtering based on the
 * caller's permissions. The mutation-based filtering preserves the original
 * behavior of removing unauthorized parameters and steps in place.
 */
export function createAuthorizeTemplate(deps: {
  catalog: CatalogService;
  permissions: PermissionsService | undefined;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  isTemplateAuthorized: (decision: any, resource: any) => boolean;
}): (
  entityRef: CompoundEntityRef,
  credentials: BackstageCredentials,
) => Promise<TemplateEntityV1beta3> {
  const { catalog, permissions, isTemplateAuthorized } = deps;

  return async function authorizeTemplate(
    entityRef: CompoundEntityRef,
    credentials: BackstageCredentials,
  ): Promise<TemplateEntityV1beta3> {
    const template = await findTemplate({ catalog, entityRef, credentials });

    if (!isSupportedTemplate(template)) {
      throw new InputError(
        `Unsupported apiVersion field in schema entity, ${
          (template as Entity).apiVersion
        }`,
      );
    }

    if (!permissions) {
      return template;
    }

    const [parameterDecision, stepDecision] =
      await permissions.authorizeConditional(
        [
          { permission: templateParameterReadPermission },
          { permission: templateStepReadPermission },
        ],
        { credentials },
      );

    // Authorize parameters
    if (Array.isArray(template.spec.parameters)) {
      template.spec.parameters = template.spec.parameters.filter(step =>
        isTemplateAuthorized(parameterDecision, step),
      );
    } else if (
      template.spec.parameters &&
      !isTemplateAuthorized(parameterDecision, template.spec.parameters)
    ) {
      template.spec.parameters = undefined;
    }

    // Authorize steps
    template.spec.steps = template.spec.steps.filter(step =>
      isTemplateAuthorized(stepDecision, step),
    );

    return template;
  };
}
