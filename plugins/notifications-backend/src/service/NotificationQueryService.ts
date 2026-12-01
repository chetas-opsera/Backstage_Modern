/*
 * Copyright 2025 The Backstage Authors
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

import { InputError, NotFoundError } from '@backstage/errors';
import {
  NotificationGetOptions,
  NotificationsStore,
  TopicGetOptions,
  normalizeSeverity,
} from '../database';
import { SignalsService } from '@backstage/plugin-signals-node';
import {
  Notification,
  NotificationReadSignal,
} from '@backstage/plugin-notifications-common';
import { internal as openapi } from '@backstage/backend-openapi-utils';
import { EndpointMap } from '../schema/openapi';

/** @internal */
export interface NotificationQueryServiceOptions {
  store: NotificationsStore;
  signals?: SignalsService;
}

/** @internal */
export class NotificationQueryService {
  private readonly store: NotificationsStore;
  private readonly signals?: SignalsService;

  constructor(options: NotificationQueryServiceOptions) {
    this.store = options.store;
    this.signals = options.signals;
  }

  appendCommonOptions(
    req: {
      query: openapi.StaticQueryParamsSchema<EndpointMap, '/topics', 'get'>;
    },
    opts: NotificationGetOptions | TopicGetOptions,
  ) {
    if (req.query.search) {
      opts.search = req.query.search;
    }
    if (req.query.read === 'true') {
      opts.read = true;
    } else if (req.query.read === 'false') {
      opts.read = false;
    }

    if (req.query.saved === 'true') {
      opts.saved = true;
    } else if (req.query.saved === 'false') {
      opts.saved = false;
    }
    if (req.query.createdAfter) {
      const sinceEpoch = Date.parse(req.query.createdAfter);
      if (isNaN(sinceEpoch)) {
        throw new InputError('Unexpected date format');
      }
      opts.createdAfter = new Date(sinceEpoch);
    }
    if (req.query.minimumSeverity) {
      opts.minimumSeverity = normalizeSeverity(req.query.minimumSeverity);
    }
  }

  async listNotifications(opts: NotificationGetOptions) {
    const [notifications, totalCount] = await Promise.all([
      this.store.getNotifications(opts),
      this.store.getNotificationsCount(opts),
    ]);
    return { totalCount, notifications };
  }

  async getNotification(user: string, id: string): Promise<Notification> {
    const opts: NotificationGetOptions = {
      user,
      limit: 1,
      ids: [id],
    };
    const notifications = await this.store.getNotifications(opts);
    if (notifications.length !== 1) {
      throw new NotFoundError('Not found');
    }
    return notifications[0];
  }

  async getTopics(opts: TopicGetOptions) {
    return this.store.getTopics(opts);
  }

  async getStatus(user: string) {
    return this.store.getStatus({ user });
  }

  async updateNotifications(
    user: string,
    ids: string[],
    read?: boolean,
    saved?: boolean,
  ): Promise<Notification[]> {
    if (read === true) {
      await this.store.markRead({ user, ids });

      if (this.signals) {
        await this.signals.publish<NotificationReadSignal>({
          recipients: { type: 'user', entityRef: [user] },
          message: { action: 'notification_read', notification_ids: ids },
          channel: 'notifications',
        });
      }
    } else if (read === false) {
      await this.store.markUnread({ user, ids });

      if (this.signals) {
        await this.signals.publish<NotificationReadSignal>({
          recipients: { type: 'user', entityRef: [user] },
          message: { action: 'notification_unread', notification_ids: ids },
          channel: 'notifications',
        });
      }
    }

    if (saved === true) {
      await this.store.markSaved({ user, ids });
    } else if (saved === false) {
      await this.store.markUnsaved({ user, ids });
    }

    return this.store.getNotifications({ ids, user });
  }
}
