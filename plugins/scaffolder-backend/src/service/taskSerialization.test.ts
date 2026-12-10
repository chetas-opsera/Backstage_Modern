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

import { SerializedTask } from '@backstage/plugin-scaffolder-node';
import { serializeTask } from './taskSerialization';

describe('serializeTask', () => {
  const baseTask: SerializedTask = {
    id: 'task-123',
    spec: {
      apiVersion: 'scaffolder.backstage.io/v1beta3',
      steps: [],
      output: {},
      parameters: {},
    } as any,
    status: 'processing',
    createdAt: '2026-01-01T00:00:00.000Z',
    lastHeartbeatAt: '2026-01-01T00:01:00.000Z',
    createdBy: 'user:default/test-user',
    secrets: { backstageToken: 'secret-token', __initiatorCredentials: '{}' },
  } as any;

  it('includes all public fields', () => {
    const result = serializeTask(baseTask);
    expect(result.id).toBe('task-123');
    expect(result.spec).toBe(baseTask.spec);
    expect(result.status).toBe('processing');
    expect(result.createdAt).toBe('2026-01-01T00:00:00.000Z');
    expect(result.lastHeartbeatAt).toBe('2026-01-01T00:01:00.000Z');
    expect(result.createdBy).toBe('user:default/test-user');
  });

  it('excludes secrets and internal state fields', () => {
    const result = serializeTask(baseTask) as any;
    expect(result.secrets).toBeUndefined();
    expect(result.__initiatorCredentials).toBeUndefined();
    expect(JSON.stringify(result)).not.toContain('secret-token');
  });

  it('handles undefined optional fields gracefully', () => {
    const taskWithoutOptionals: SerializedTask = {
      id: 'task-456',
      spec: { steps: [], output: {}, parameters: {} } as any,
      status: 'open',
      createdAt: '2026-01-01T00:00:00.000Z',
    } as any;

    const result = serializeTask(taskWithoutOptionals);
    expect(result.id).toBe('task-456');
    expect(result.lastHeartbeatAt).toBeUndefined();
    expect(result.createdBy).toBeUndefined();
  });
});
