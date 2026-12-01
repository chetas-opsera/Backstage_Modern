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

import { Config } from '@backstage/config';
import { NotificationsStore } from '../database';
import {
  ChannelSetting,
  isNotificationsEnabledFor,
  NotificationSettings,
  OriginSetting,
} from '@backstage/plugin-notifications-common';
import { NotificationProcessor } from '@backstage/plugin-notifications-node';
import {
  WEB_NOTIFICATION_CHANNEL,
  getDefaultNotificationSettings,
} from './utils.ts';

/** @internal */
export interface NotificationSettingsServiceOptions {
  store: NotificationsStore;
  config: Config;
}

/** @internal */
export class NotificationSettingsService {
  private readonly store: NotificationsStore;
  private readonly defaultNotificationSettings:
    | NotificationSettings
    | undefined;

  constructor(options: NotificationSettingsServiceOptions) {
    this.store = options.store;
    this.defaultNotificationSettings = getDefaultNotificationSettings(
      options.config,
    );
  }

  getNotificationChannels(processors: NotificationProcessor[] = []): string[] {
    return [WEB_NOTIFICATION_CHANNEL, ...processors.map(p => p.getName())];
  }

  getTopicSettings(
    topic: { topic: string },
    existingOrigin: OriginSetting | undefined,
    defaultOriginSettings: OriginSetting | undefined,
    channelDefaultEnabled: boolean,
  ) {
    const existingTopic = existingOrigin?.topics?.find(
      t => t.id.toLowerCase() === topic.topic.toLowerCase(),
    );
    const defaultTopicSettings = defaultOriginSettings?.topics?.find(
      t => t.id.toLowerCase() === topic.topic.toLowerCase(),
    );

    return {
      id: topic.topic,
      enabled: existingTopic
        ? existingTopic.enabled
        : defaultTopicSettings?.enabled ?? channelDefaultEnabled,
    };
  }

  getOriginSettings(
    originId: string,
    existingChannel: ChannelSetting | undefined,
    defaultChannelSettings: ChannelSetting | undefined,
    topics: { origin: string; topic: string }[],
    channelDefaultEnabled: boolean,
    channelHasExplicitEnabled: boolean,
  ) {
    const existingOrigin = existingChannel?.origins?.find(
      o => o.id.toLowerCase() === originId.toLowerCase(),
    );

    const defaultOriginSettings = defaultChannelSettings?.origins?.find(
      c => c.id.toLowerCase() === originId.toLowerCase(),
    );

    const defaultEnabled = existingOrigin
      ? existingOrigin.enabled
      : defaultOriginSettings?.enabled ?? channelDefaultEnabled;

    return {
      id: originId,
      enabled: defaultEnabled,
      topics: topics
        .filter(t => t.origin === originId)
        .map(t =>
          this.getTopicSettings(
            t,
            existingOrigin,
            defaultOriginSettings,
            channelHasExplicitEnabled ? channelDefaultEnabled : defaultEnabled,
          ),
        ),
    };
  }

  getChannelSettings(
    channelId: string,
    settings: NotificationSettings,
    origins: string[],
    topics: { origin: string; topic: string }[],
  ) {
    const existingChannel = settings.channels.find(
      c => c.id.toLowerCase() === channelId.toLowerCase(),
    );
    const defaultChannelSettings =
      this.defaultNotificationSettings?.channels?.find(
        c => c.id.toLowerCase() === channelId.toLowerCase(),
      );

    const channelEnabled =
      existingChannel?.enabled ?? defaultChannelSettings?.enabled;

    const defaultEnabledForOrigins = channelEnabled ?? true;

    const channelHasExplicitEnabled =
      existingChannel?.enabled !== undefined ||
      defaultChannelSettings?.enabled !== undefined;

    return {
      id: channelId,
      enabled: channelEnabled,
      origins: origins.map(originId =>
        this.getOriginSettings(
          originId,
          existingChannel,
          defaultChannelSettings,
          topics,
          defaultEnabledForOrigins,
          channelHasExplicitEnabled,
        ),
      ),
    };
  }

  async getNotificationSettings(
    user: string,
    processors: NotificationProcessor[] = [],
  ): Promise<NotificationSettings> {
    const { origins } = await this.store.getUserNotificationOrigins({ user });
    const { topics } = await this.store.getUserNotificationTopics({ user });
    const settings = await this.store.getNotificationSettings({ user });
    const channels = this.getNotificationChannels(processors);

    for (const channel of this.defaultNotificationSettings?.channels ?? []) {
      if (!channels.includes(channel.id)) {
        channels.push(channel.id);
      }

      for (const origin of channel.origins ?? []) {
        if (!origins.includes(origin.id)) {
          origins.push(origin.id);
        }

        for (const topic of origin.topics ?? []) {
          if (
            !topics.some(t => t.origin === origin.id && t.topic === topic.id)
          ) {
            topics.push({ origin: origin.id, topic: topic.id });
          }
        }
      }
    }

    return {
      channels: channels.map(channelId =>
        this.getChannelSettings(channelId, settings, origins, topics),
      ),
    };
  }

  async isNotificationsEnabled(opts: {
    user: string;
    channel: string;
    origin: string;
    topic: string | null;
  }) {
    const userSettings = await this.store.getNotificationSettings({
      user: opts.user,
    });

    const settings: NotificationSettings = {
      channels: [
        {
          id: opts.channel,
          enabled: this.defaultNotificationSettings?.channels?.find(
            c => c.id.toLowerCase() === opts.channel.toLowerCase(),
          )?.enabled,
          origins: [],
        },
      ],
    };

    const userChannel = userSettings.channels.find(
      c => c.id.toLowerCase() === opts.channel.toLowerCase(),
    );
    if (userChannel) {
      settings.channels[0] = {
        ...settings.channels[0],
        enabled: userChannel.enabled ?? settings.channels[0].enabled,
        origins: userChannel.origins ?? [],
      };
    }

    const defaultChannelSettings =
      this.defaultNotificationSettings?.channels?.find(
        c => c.id.toLowerCase() === opts.channel.toLowerCase(),
      );
    if (
      defaultChannelSettings?.origins &&
      settings.channels[0].enabled !== false
    ) {
      for (const defaultOrigin of defaultChannelSettings.origins) {
        if (
          !settings.channels[0].origins.some(
            o => o.id.toLowerCase() === defaultOrigin.id.toLowerCase(),
          )
        ) {
          settings.channels[0].origins.push(defaultOrigin);
        }
      }
    }

    return isNotificationsEnabledFor(
      settings,
      opts.channel,
      opts.origin,
      opts.topic,
    );
  }
}
