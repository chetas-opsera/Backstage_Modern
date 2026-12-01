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

import { mockServices } from '@backstage/backend-test-utils';
import { NotificationProcessor } from '@backstage/plugin-notifications-node';
import { NotificationsStore } from '../database';
import { NotificationSettingsService } from './NotificationSettingsService.ts';
import { WEB_NOTIFICATION_CHANNEL } from './utils.ts';

describe('NotificationSettingsService', () => {
  const config = mockServices.rootConfig({
    data: {
      notifications: {
        defaultSettings: {
          channels: [
            {
              id: 'Web',
              enabled: true,
              origins: [
                {
                  id: 'plugin:test',
                  enabled: false,
                  topics: [{ id: 't1', enabled: true }],
                },
              ],
            },
            { id: 'email', enabled: false },
          ],
        },
      },
    },
  });

  let store: jest.Mocked<NotificationsStore>;
  let service: NotificationSettingsService;

  beforeEach(() => {
    store = {
      getUserNotificationOrigins: jest
        .fn()
        .mockResolvedValue({ origins: ['plugin:test'] }),
      getUserNotificationTopics: jest.fn().mockResolvedValue({
        topics: [{ origin: 'plugin:test', topic: 't1' }],
      }),
      getNotificationSettings: jest.fn().mockResolvedValue({
        channels: [{ id: 'Web', enabled: true, origins: [] }],
      }),
    } as unknown as jest.Mocked<NotificationsStore>;
    service = new NotificationSettingsService({ store, config });
  });

  it('getNotificationChannels includes Web and processors', () => {
    const processors = [{ getName: () => 'email' }] as NotificationProcessor[];
    expect(service.getNotificationChannels(processors)).toEqual([
      WEB_NOTIFICATION_CHANNEL,
      'email',
    ]);
  });

  it('getNotificationSettings merges store, defaults, and processors', async () => {
    const settings = await service.getNotificationSettings(
      'user:default/a',
      [],
    );
    expect(store.getUserNotificationOrigins).toHaveBeenCalled();
    expect(settings.channels.map(c => c.id)).toContain('Web');
    expect(settings.channels.map(c => c.id)).toContain('email');
  });

  it('getChannelSettings applies origin and topic defaults', () => {
    const settings = {
      channels: [{ id: 'Web', enabled: true, origins: [] }],
    };
    const channel = service.getChannelSettings(
      'Web',
      settings,
      ['plugin:test'],
      [{ origin: 'plugin:test', topic: 't1' }],
    );
    expect(channel.origins?.[0].enabled).toBe(false);
    expect(channel.origins?.[0].topics?.[0].enabled).toBe(true);
  });

  it('isNotificationsEnabled respects user and default settings', async () => {
    store.getNotificationSettings.mockResolvedValue({
      channels: [
        {
          id: 'Web',
          enabled: true,
          origins: [{ id: 'plugin:test', enabled: false, topics: [] }],
        },
      ],
    });
    const enabled = await service.isNotificationsEnabled({
      user: 'user:default/a',
      channel: 'Web',
      origin: 'plugin:test',
      topic: null,
    });
    expect(enabled).toBe(false);
  });

  it('getOriginSettings and getTopicSettings compose settings', () => {
    const topic = service.getTopicSettings(
      { topic: 't1' },
      undefined,
      { id: 'o', enabled: true, topics: [{ id: 't1', enabled: false }] },
      true,
    );
    expect(topic.enabled).toBe(false);

    const origin = service.getOriginSettings(
      'plugin:test',
      undefined,
      {
        id: 'Web',
        enabled: true,
        origins: [{ id: 'plugin:test', enabled: false, topics: [] }],
      },
      [{ origin: 'plugin:test', topic: 't1' }],
      true,
      true,
    );
    expect(origin.enabled).toBe(false);
    expect(origin.topics).toHaveLength(1);
  });
});
