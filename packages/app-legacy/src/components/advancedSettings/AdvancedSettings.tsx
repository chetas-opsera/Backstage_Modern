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

import { InfoCard } from '@backstage/core-components';
import useLocalStorage from 'react-use/esm/useLocalStorage';
import { Flex, Grid, Switch, Text } from '@backstage/ui';

export function AdvancedSettings() {
  const [value, setValue] = useLocalStorage<'on' | 'off'>(
    'advanced-option',
    'off',
  );

  return (
    <Grid.Root columns={{ xs: '12' }} gap="6">
      <Grid.Item colSpan={{ xs: '12', md: '6' }}>
        <InfoCard title="Advanced settings" variant="gridItem">
          <Flex justify="space-between" align="center" gap="4">
            <div>
              <Text variant="title-small" as="p">
                Advanced user option
              </Text>
              <Text variant="body-medium" color="secondary" as="p">
                An extra settings tab to further customize the experience
              </Text>
            </div>
            <Switch
              name="advanced"
              isSelected={value === 'on'}
              onChange={isSelected => setValue(isSelected ? 'on' : 'off')}
            />
          </Flex>
        </InfoCard>
      </Grid.Item>
    </Grid.Root>
  );
}
