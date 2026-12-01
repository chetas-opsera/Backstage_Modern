/*
 * Copyright 2020 The Backstage Authors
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
import { Box, Text } from '@backstage/ui';
import { PropsWithChildren } from 'react';

import {
  VerticalStep,
  VerticalStepContent,
  VerticalStepLabel,
} from '../Stepper';
import { SimpleStepperFooter } from './SimpleStepperFooter';
import { StepProps } from './types';

export type SimpleStepperStepClassKey = 'end';

export function SimpleStepperStep(props: PropsWithChildren<StepProps>) {
  const { title, children, end, actions, ...muiProps } = props;

  return end ? (
    <Box style={{ padding: 'var(--bui-spacing-6, 24px)' }}>
      <Text variant="title-small" as="h6">
        {title}
      </Text>
      {children}
      <SimpleStepperFooter actions={{ ...(actions || {}), showNext: false }} />
    </Box>
  ) : (
    <VerticalStep {...muiProps}>
      <VerticalStepLabel>
        <Text variant="title-small" as="h6">
          {title}
        </Text>
      </VerticalStepLabel>
      <VerticalStepContent>
        {children}
        <SimpleStepperFooter actions={actions} />
      </VerticalStepContent>
    </VerticalStep>
  );
}
