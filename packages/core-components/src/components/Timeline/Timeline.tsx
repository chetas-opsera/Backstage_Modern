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

import { PropsWithChildren, ReactNode } from 'react';
import { Box, Flex, Text } from '@backstage/ui';

export type TimelineProps = PropsWithChildren<{ className?: string }>;

export type TimelineItemProps = PropsWithChildren<{
  oppositeContent?: ReactNode;
  className?: string;
}>;

export function Timeline(props: TimelineProps) {
  const { children, className } = props;
  return (
    <Flex
      as="ul"
      direction="column"
      className={className}
      style={{ listStyle: 'none', margin: 0, padding: 0, gap: 16 }}
    >
      {children}
    </Flex>
  );
}

export function TimelineItem(props: TimelineItemProps) {
  const { children, oppositeContent, className } = props;
  return (
    <Box as="li" className={className}>
      <Flex direction="row" gap="3">
        {oppositeContent && (
          <Box style={{ minWidth: '6rem' }}>
            <Text as="span" variant="body-small">
              {oppositeContent}
            </Text>
          </Box>
        )}
        <Box
          aria-hidden
          style={{
            width: 12,
            height: 12,
            marginTop: 4,
            borderRadius: '50%',
            backgroundColor: 'var(--bui-color-interactive-primary, #1f5493)',
          }}
        />
        <Box style={{ flex: 1 }}>{children}</Box>
      </Flex>
    </Box>
  );
}
