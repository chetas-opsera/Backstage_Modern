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

import { EmptyStateImage } from './EmptyStateImage';
import { Grid, Text } from '@backstage/ui';
import styles from './EmptyState.module.css';

/** @public */
export type EmptyStateClassKey = 'root' | 'action' | 'imageContainer';

type Props = {
  title: string;
  description?: string | JSX.Element;
  missing: 'field' | 'info' | 'content' | 'data' | { customImage: JSX.Element };
  action?: JSX.Element;
};

/** @public */
export function EmptyState(props: Props) {
  const { title, description, missing, action } = props;
  return (
    <Grid.Root columns={{ xs: '12', md: '12' }} gap="4" className={styles.root}>
      <Grid.Item colSpan={{ xs: '12', md: '6' }}>
        <Grid.Root columns={{ xs: '12' }} gap="4">
          <Grid.Item colSpan={{ xs: '12' }}>
            <Text variant="title-x-small" as="h5">
              {title}
            </Text>
          </Grid.Item>
          <Grid.Item colSpan={{ xs: '12' }}>
            <Text variant="body-medium" as="p">
              {description}
            </Text>
          </Grid.Item>
          <Grid.Item colSpan={{ xs: '12' }} className={styles.action}>
            {action}
          </Grid.Item>
        </Grid.Root>
      </Grid.Item>
      <Grid.Item
        colSpan={{ xs: '12', md: '6' }}
        className={styles.imageContainer}
      >
        {typeof missing === 'string' ? (
          <EmptyStateImage missing={missing} />
        ) : (
          missing.customImage
        )}
      </Grid.Item>
    </Grid.Root>
  );
}
