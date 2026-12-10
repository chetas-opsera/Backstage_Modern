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

import { mockServices } from '@backstage/backend-test-utils';
import { ConfigReader } from '@backstage/config';
import {
  launchWorkers,
  scheduleStaleTaskJanitor,
  shutdownWorkers,
} from './taskRuntime';

function makeWorker() {
  return {
    start: jest.fn(),
    stop: jest.fn().mockResolvedValue(undefined),
  } as any;
}

describe('launchWorkers', () => {
  it('calls start on each worker', () => {
    const w1 = makeWorker();
    const w2 = makeWorker();
    launchWorkers([w1, w2]);
    expect(w1.start).toHaveBeenCalledTimes(1);
    expect(w2.start).toHaveBeenCalledTimes(1);
  });

  it('is a no-op for an empty array', () => {
    expect(() => launchWorkers([])).not.toThrow();
  });
});

describe('shutdownWorkers', () => {
  it('calls stop on all workers via Promise.allSettled', async () => {
    const w1 = makeWorker();
    const w2 = makeWorker();
    await shutdownWorkers([w1, w2]);
    expect(w1.stop).toHaveBeenCalledTimes(1);
    expect(w2.stop).toHaveBeenCalledTimes(1);
  });

  it('continues stopping remaining workers even if one fails', async () => {
    const w1 = makeWorker();
    w1.stop.mockRejectedValue(new Error('stop failed'));
    const w2 = makeWorker();
    // Should not throw
    await expect(shutdownWorkers([w1, w2])).resolves.toBeUndefined();
    expect(w2.stop).toHaveBeenCalledTimes(1);
  });

  it('is a no-op for an empty array', async () => {
    await expect(shutdownWorkers([])).resolves.toBeUndefined();
  });
});

describe('scheduleStaleTaskJanitor', () => {
  it('schedules the janitor task when listStaleTasks is defined', async () => {
    const scheduler = mockServices.scheduler.mock();
    const logger = mockServices.logger.mock();
    const config = new ConfigReader({});
    const databaseTaskStore = {
      listStaleTasks: jest.fn().mockResolvedValue({ tasks: [] }),
      shutdownTask: jest.fn().mockResolvedValue(undefined),
    } as any;

    await scheduleStaleTaskJanitor({
      databaseTaskStore,
      scheduler,
      config,
      logger,
    });

    expect(scheduler.scheduleTask).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'close_stale_tasks' }),
    );
  });

  it('is a no-op when listStaleTasks is not defined', async () => {
    const scheduler = mockServices.scheduler.mock();
    const logger = mockServices.logger.mock();
    const config = new ConfigReader({});
    const databaseTaskStore = {} as any;

    await scheduleStaleTaskJanitor({
      databaseTaskStore,
      scheduler,
      config,
      logger,
    });

    expect(scheduler.scheduleTask).not.toHaveBeenCalled();
  });

  it('runs the janitor function and closes stale tasks', async () => {
    let scheduledFn: (() => Promise<void>) | undefined;
    const scheduler = mockServices.scheduler.mock({
      scheduleTask: jest.fn(async opts => {
        scheduledFn = opts.fn;
      }),
    });
    const logger = mockServices.logger.mock();
    const config = new ConfigReader({});
    const staleTask = { taskId: 'stale-1' };
    const databaseTaskStore = {
      listStaleTasks: jest.fn().mockResolvedValue({ tasks: [staleTask] }),
      shutdownTask: jest.fn().mockResolvedValue(undefined),
    } as any;

    await scheduleStaleTaskJanitor({
      databaseTaskStore,
      scheduler,
      config,
      logger,
    });

    await scheduledFn!();

    expect(databaseTaskStore.listStaleTasks).toHaveBeenCalledWith(
      expect.objectContaining({ timeoutS: expect.any(Number) }),
    );
    expect(databaseTaskStore.shutdownTask).toHaveBeenCalledWith(staleTask);
  });

  it('uses config overrides for timeout durations', async () => {
    let scheduledFn: (() => Promise<void>) | undefined;
    const scheduler = mockServices.scheduler.mock({
      scheduleTask: jest.fn(async opts => {
        scheduledFn = opts.fn;
      }),
    });
    const logger = mockServices.logger.mock();
    const config = new ConfigReader({
      scaffolder: {
        taskTimeout: { hours: 1 },
        taskTimeoutJanitorFrequency: { minutes: 10 },
      },
    });
    const databaseTaskStore = {
      listStaleTasks: jest.fn().mockResolvedValue({ tasks: [] }),
      shutdownTask: jest.fn(),
    } as any;

    await scheduleStaleTaskJanitor({
      databaseTaskStore,
      scheduler,
      config,
      logger,
    });

    await scheduledFn!();

    expect(databaseTaskStore.listStaleTasks).toHaveBeenCalledWith(
      expect.objectContaining({ timeoutS: 3600 }),
    );
  });
});
