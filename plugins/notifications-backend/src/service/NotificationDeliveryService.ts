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

import { randomUUID as uuid } from 'node:crypto';
import { Config } from '@backstage/config';
import { CatalogService } from '@backstage/plugin-catalog-node';
import {
  NotificationProcessor,
  NotificationRecipientResolver,
  NotificationSendOptions,
} from '@backstage/plugin-notifications-node';
import { InputError } from '@backstage/errors';
import { LoggerService } from '@backstage/backend-plugin-api';
import { SignalsService } from '@backstage/plugin-signals-node';
import { NotificationsStore } from '../database';
import {
  NewNotificationSignal,
  Notification,
  notificationSeverities,
} from '@backstage/plugin-notifications-common';
import { parseEntityRef } from '@backstage/catalog-model';
import pThrottle from 'p-throttle';
import { NotificationSettingsService } from './NotificationSettingsService.ts';
import {
  WEB_NOTIFICATION_CHANNEL,
  getConcurrencyLimit,
  getFrontendBaseUrl,
  getThrottleInterval,
} from './utils.ts';

/** @internal */
export interface NotificationDeliveryServiceOptions {
  store: NotificationsStore;
  config: Config;
  logger: LoggerService;
  catalog: CatalogService;
  processors: NotificationProcessor[];
  signals?: SignalsService;
  recipientResolver: NotificationRecipientResolver;
  settingsService: NotificationSettingsService;
}

/** @internal */
export class NotificationDeliveryService {
  private readonly store: NotificationsStore;
  private readonly logger: LoggerService;
  private readonly processors: NotificationProcessor[];
  private readonly signals?: SignalsService;
  private readonly recipientResolver: NotificationRecipientResolver;
  private readonly settingsService: NotificationSettingsService;
  private readonly frontendBaseUrl: string;
  private readonly throttle: ReturnType<typeof pThrottle>;

  constructor(options: NotificationDeliveryServiceOptions) {
    this.store = options.store;
    this.logger = options.logger;
    this.processors = options.processors;
    this.signals = options.signals;
    this.recipientResolver = options.recipientResolver;
    this.settingsService = options.settingsService;
    this.frontendBaseUrl = getFrontendBaseUrl(options.config);
    this.throttle = pThrottle({
      limit: getConcurrencyLimit(options.config),
      interval: getThrottleInterval(options.config),
    });
  }

  async filterProcessors(
    notification:
      | Notification
      | ({ origin: string; user: null } & NotificationSendOptions),
  ) {
    const result: NotificationProcessor[] = [];
    const { payload, user, origin } = notification;

    for (const processor of this.processors) {
      if (user) {
        const enabled = await this.settingsService.isNotificationsEnabled({
          user,
          origin,
          channel: processor.getName(),
          topic: payload.topic ?? null,
        });
        if (!enabled) {
          continue;
        }
      }

      if (processor.getNotificationFilters) {
        const filters = processor.getNotificationFilters();
        if (filters.minSeverity) {
          if (
            notificationSeverities.indexOf(payload.severity ?? 'normal') >
            notificationSeverities.indexOf(filters.minSeverity)
          ) {
            continue;
          }
        }

        if (filters.maxSeverity) {
          if (
            notificationSeverities.indexOf(payload.severity ?? 'normal') <
            notificationSeverities.indexOf(filters.maxSeverity)
          ) {
            continue;
          }
        }

        if (filters.excludedTopics && payload.topic) {
          if (filters.excludedTopics.includes(payload.topic)) {
            continue;
          }
        }

        if (filters.includedTopics) {
          if (
            !payload.topic ||
            !filters.includedTopics.includes(payload.topic)
          ) {
            continue;
          }
        }
      }
      result.push(processor);
    }

    return result;
  }

  async processOptions(
    opts: NotificationSendOptions,
    origin: string,
  ): Promise<NotificationSendOptions> {
    const filtered = await this.filterProcessors({
      ...opts,
      origin,
      user: null,
    });
    let ret = opts;
    for (const processor of filtered) {
      try {
        ret = processor.processOptions
          ? await processor.processOptions(ret)
          : ret;
      } catch (e) {
        this.logger.error(
          `Error while processing notification options with ${processor.getName()}: ${e}`,
        );
      }
    }
    return ret;
  }

  async preProcessNotification(
    notification: Notification,
    opts: NotificationSendOptions,
  ) {
    const filtered = await this.filterProcessors(notification);
    let ret = notification;
    for (const processor of filtered) {
      try {
        ret = processor.preProcess
          ? await processor.preProcess(ret, opts)
          : ret;
      } catch (e) {
        this.logger.error(
          `Error while pre processing notification with ${processor.getName()}: ${e}`,
        );
      }
    }
    return ret;
  }

  async postProcessNotification(
    notification: Notification,
    opts: NotificationSendOptions,
  ) {
    const filtered = await this.filterProcessors(notification);
    for (const processor of filtered) {
      if (!processor.postProcess) {
        continue;
      }

      try {
        await processor.postProcess(notification, opts);
      } catch (e) {
        this.logger.error(
          `Error while post processing notification with ${processor.getName()}: ${e}`,
        );
      }
    }
  }

  validateLink(link: string) {
    const stripLeadingSlash = (s: string) => s.replace(/^\//, '');
    const ensureTrailingSlash = (s: string) => s.replace(/\/?$/, '/');
    const url = new URL(
      stripLeadingSlash(link),
      ensureTrailingSlash(this.frontendBaseUrl),
    );
    if (url.protocol !== 'https:' && url.protocol !== 'http:') {
      throw new Error('Only HTTP/HTTPS links are allowed');
    }
  }

  filterNonUserEntityRefs(refs: string[]): string[] {
    return refs.filter(ref => {
      try {
        const parsed = parseEntityRef(ref);
        return parsed.kind.toLowerCase() === 'user';
      } catch {
        return false;
      }
    });
  }

  async sendBroadcast(
    baseNotification: Omit<Notification, 'user' | 'id'>,
    opts: NotificationSendOptions,
    origin: string,
  ) {
    const { scope } = opts.payload;
    const broadcastNotification = {
      ...baseNotification,
      user: null,
      id: uuid(),
    };
    const notification = await this.preProcessNotification(
      broadcastNotification,
      opts,
    );
    let existingNotification;
    if (scope) {
      existingNotification = await this.store.getExistingScopeBroadcast({
        scope,
        origin,
      });
    }

    let ret = notification;
    if (existingNotification) {
      const restored = await this.store.restoreExistingNotification({
        id: existingNotification.id,
        notification: { ...notification, user: '' },
      });
      ret = restored ?? notification;
    } else {
      await this.store.saveBroadcast(notification);
    }

    if (this.signals) {
      await this.signals.publish<NewNotificationSignal>({
        recipients: { type: 'broadcast' },
        message: {
          action: 'new_notification',
          notification_id: ret.id,
        },
        channel: 'notifications',
      });
    }
    this.postProcessNotification(ret, opts);
    return notification;
  }

  private async sendUserNotification(
    baseNotification: Omit<Notification, 'user' | 'id'>,
    user: string,
    opts: NotificationSendOptions,
    origin: string,
    scope?: string,
  ): Promise<Notification | undefined> {
    const userNotification = {
      ...baseNotification,
      id: uuid(),
      user,
    };
    const notification = await this.preProcessNotification(
      userNotification,
      opts,
    );

    const enabled = await this.settingsService.isNotificationsEnabled({
      user,
      channel: WEB_NOTIFICATION_CHANNEL,
      origin: userNotification.origin,
      topic: userNotification.payload.topic ?? null,
    });

    let ret = notification;

    if (!enabled) {
      this.postProcessNotification(ret, opts);
      return undefined;
    }

    let existingNotification;
    if (scope) {
      existingNotification = await this.store.getExistingScopeNotification({
        user,
        scope,
        origin,
      });
    }

    if (existingNotification) {
      const restored = await this.store.restoreExistingNotification({
        id: existingNotification.id,
        notification,
      });
      ret = restored ?? notification;
    } else {
      await this.store.saveNotification(notification);
    }

    if (this.signals) {
      await this.signals.publish<NewNotificationSignal>({
        recipients: { type: 'user', entityRef: [user] },
        message: {
          action: 'new_notification',
          notification_id: ret.id,
        },
        channel: 'notifications',
      });
    }
    this.postProcessNotification(ret, opts);
    return ret;
  }

  private async sendUserNotifications(
    baseNotification: Omit<Notification, 'user' | 'id'>,
    users: string[],
    opts: NotificationSendOptions,
    origin: string,
  ): Promise<Notification[]> {
    const { scope } = opts.payload;
    const uniqueUsers = [...new Set(this.filterNonUserEntityRefs(users))];
    const throttled = this.throttle((user: string) =>
      this.sendUserNotification(baseNotification, user, opts, origin, scope),
    );
    const sent = await Promise.all(uniqueUsers.map(user => throttled(user)));
    return sent.filter(n => n !== undefined);
  }

  async send(
    origin: string,
    body: NotificationSendOptions,
  ): Promise<Notification[]> {
    const opts = await this.processOptions(body, origin);
    const { recipients, payload } = opts;
    const { title, link } = payload;
    const notifications: Notification[] = [];

    if (!recipients || !title) {
      const missing = [
        !title ? 'title' : null,
        !recipients ? 'recipients' : null,
      ].filter(Boolean);
      const err = `Invalid notification request received: missing ${missing.join(
        ', ',
      )}`;
      throw new InputError(err);
    }

    if (link) {
      try {
        this.validateLink(link);
      } catch (e) {
        throw new InputError('Invalid link provided', e);
      }
    }

    const baseNotification = {
      payload: {
        ...payload,
        severity: payload.severity ?? 'normal',
      },
      origin,
      created: new Date(),
    };

    if (recipients.type === 'broadcast') {
      const broadcast = await this.sendBroadcast(
        baseNotification,
        opts,
        origin,
      );
      notifications.push(broadcast);
    } else if (recipients.type === 'entity') {
      const entityRefs = [recipients.entityRef].flat();
      const excludedEntityRefs = recipients.excludeEntityRef
        ? [recipients.excludeEntityRef].flat()
        : undefined;
      try {
        const { userEntityRefs } =
          await this.recipientResolver.resolveNotificationRecipients({
            entityRefs,
            excludedEntityRefs,
          });
        const userNotifications = await this.sendUserNotifications(
          baseNotification,
          userEntityRefs,
          opts,
          origin,
        );
        notifications.push(...userNotifications);
      } catch (e) {
        throw new InputError('Failed to send user notifications', e);
      }
    } else {
      throw new InputError(
        `Invalid recipients type, please use either 'broadcast' or 'entity'`,
      );
    }

    return notifications;
  }
}
