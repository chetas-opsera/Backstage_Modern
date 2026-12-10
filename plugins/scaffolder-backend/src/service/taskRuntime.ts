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

import { LoggerService, SchedulerService } from '@backstage/backend-plugin-api';
import { Config, readDurationFromConfig } from '@backstage/config';
import { HumanDuration } from '@backstage/types';
import { Duration } from 'luxon';
import { DatabaseTaskStore, TaskWorker } from '../scaffolder';

function readDuration(
  config: Config,
  key: string,
  defaultValue: HumanDuration,
): HumanDuration {
  if (config.has(key)) {
    return readDurationFromConfig(config, { key });
  }
  return defaultValue;
}

/**
 * Starts all workers in the provided array.
 */
export function launchWorkers(workers: TaskWorker[]): void {
  workers.forEach(worker => worker.start());
}

/**
 * Stops all workers using Promise.allSettled so that a failure in one worker
 * does not prevent the remaining workers from receiving their stop signal.
 */
export async function shutdownWorkers(workers: TaskWorker[]): Promise<void> {
  await Promise.allSettled(workers.map(worker => worker.stop()));
}

/**
 * Schedules the stale-task janitor if the scheduler and listStaleTasks
 * implementation are available. When either is absent the call is a no-op
 * and startup continues normally.
 */
export async function scheduleStaleTaskJanitor(options: {
  databaseTaskStore: DatabaseTaskStore;
  scheduler: SchedulerService;
  config: Config;
  logger: LoggerService;
}): Promise<void> {
  const { databaseTaskStore, scheduler, config, logger } = options;
  if (!databaseTaskStore.listStaleTasks) {
    return;
  }

  await scheduler.scheduleTask({
    id: 'close_stale_tasks',
    frequency: readDuration(config, 'scaffolder.taskTimeoutJanitorFrequency', {
      minutes: 5,
    }),
    timeout: { minutes: 15 },
    fn: async () => {
      const { tasks } = await databaseTaskStore.listStaleTasks!({
        timeoutS: Duration.fromObject(
          readDuration(config, 'scaffolder.taskTimeout', { hours: 24 }),
        ).as('seconds'),
      });

      for (const task of tasks) {
        await databaseTaskStore.shutdownTask(task);
        logger.info(`Successfully closed stale task ${task.taskId}`);
      }
    },
  });
}
