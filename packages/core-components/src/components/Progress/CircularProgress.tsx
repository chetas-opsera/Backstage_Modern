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

export type CircularProgressProps = {
  size?: number | string;
  value?: number;
  variant?: 'determinate' | 'indeterminate';
  thickness?: number;
  'aria-label'?: string;
  className?: string;
  style?: CSSProperties;
};

const spinnerKeyframes = `@keyframes bui-circular-progress-spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}`;

export function CircularProgress(props: CircularProgressProps) {
  const {
    size = 40,
    variant = 'indeterminate',
    value = 0,
    thickness = 3.6,
    'aria-label': ariaLabel = 'Loading',
    className,
    style,
  } = props;
  const dimension = typeof size === 'number' ? `${size}px` : size;
  const stroke = `${thickness}px`;

  if (variant === 'determinate') {
    const radius = 50 - thickness;
    const circumference = 2 * Math.PI * radius;
    const offset =
      circumference - (Math.min(100, Math.max(0, value)) / 100) * circumference;

    return (
      <svg
        role="progressbar"
        aria-label={ariaLabel}
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={100}
        className={className}
        style={{ width: dimension, height: dimension, ...style }}
        viewBox="0 0 100 100"
      >
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke="var(--bui-color-border-subtle, rgba(0,0,0,0.12))"
          strokeWidth={thickness}
        />
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke="var(--bui-color-interactive-primary, #1f5493)"
          strokeWidth={thickness}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform="rotate(-90 50 50)"
        />
      </svg>
    );
  }

  return (
    <>
      <style>{spinnerKeyframes}</style>
      <div
        role="progressbar"
        aria-label={ariaLabel}
        className={className}
        style={{
          width: dimension,
          height: dimension,
          borderRadius: '50%',
          border: `${stroke} solid var(--bui-color-border-subtle, rgba(0,0,0,0.12))`,
          borderTopColor: 'var(--bui-color-interactive-primary, #1f5493)',
          animation: 'bui-circular-progress-spin 0.8s linear infinite',
          boxSizing: 'border-box',
          ...style,
        }}
      />
    </>
  );
}
