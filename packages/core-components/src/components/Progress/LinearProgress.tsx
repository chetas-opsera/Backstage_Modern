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

import { CSSProperties } from 'react';

export type LinearProgressProps = {
  variant?: 'determinate' | 'indeterminate' | 'buffer' | 'query';
  value?: number;
  color?: 'primary' | 'secondary' | 'inherit';
  'aria-label'?: string;
  'data-testid'?: string;
  className?: string;
  style?: CSSProperties;
};

const barKeyframes = `@keyframes bui-linear-progress-indeterminate {
  0% { left: -40%; width: 40%; }
  50% { left: 20%; width: 60%; }
  100% { left: 100%; width: 40%; }
}`;

const colorVar = (color: LinearProgressProps['color']) => {
  if (color === 'secondary') {
    return 'var(--bui-color-interactive-secondary, #e91e63)';
  }
  return 'var(--bui-color-interactive-primary, #1f5493)';
};

export function LinearProgress(props: LinearProgressProps) {
  const {
    variant = 'indeterminate',
    value = 0,
    color = 'primary',
    'aria-label': ariaLabel = 'Loading',
    'data-testid': dataTestId,
    className,
    style,
  } = props;
  const fillColor = colorVar(color);

  if (variant === 'determinate') {
    const clamped = Math.min(100, Math.max(0, value));
    return (
      <div
        role="progressbar"
        aria-label={ariaLabel}
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        data-testid={dataTestId}
        className={className}
        style={{
          position: 'relative',
          height: '4px',
          width: '100%',
          overflow: 'hidden',
          backgroundColor: 'var(--bui-color-border-subtle, rgba(0,0,0,0.12))',
          ...style,
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${clamped}%`,
            backgroundColor: fillColor,
            transition: 'width 0.2s ease',
          }}
        />
      </div>
    );
  }

  return (
    <>
      <style>{barKeyframes}</style>
      <div
        role="progressbar"
        aria-label={ariaLabel}
        data-testid={dataTestId}
        className={className}
        style={{
          position: 'relative',
          height: '4px',
          width: '100%',
          overflow: 'hidden',
          backgroundColor: 'var(--bui-color-border-subtle, rgba(0,0,0,0.12))',
          ...style,
        }}
      >
        <div
          style={{
            position: 'absolute',
            height: '100%',
            backgroundColor: fillColor,
            animation:
              'bui-linear-progress-indeterminate 1.2s ease-in-out infinite',
          }}
        />
      </div>
    </>
  );
}
