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
import { catalogServiceMock } from '@backstage/plugin-catalog-node/testUtils';
import { InputError } from '@backstage/errors';
import {
  NotificationProcessor,
  NotificationRecipientResolver,
} from '@backstage/plugin-notifications-node';
import { NotificationsStore } from '../database';
import { NotificationDeliveryService } from './NotificationDeliveryService.ts';
import { NotificationSettingsService } from './NotificationSettingsService.ts';

describe('NotificationDeliveryService', () => {
  const config = mockServices.rootConfig({
    data: { app: { baseUrl: 'http://localhost' } },
  });
  const logger = mockServices.logger.mock();
  const catalog = catalogServiceMock({ entities: [] });

  let store: jest.Mocked<NotificationsStore>;
  let settingsService: jest.Mocked<NotificationSettingsService>;
  let recipientResolver: jest.Mocked<NotificationRecipientResolver>;
  let service: NotificationDeliveryService;

  beforeEach(() => {
    store = {
      saveBroadcast: jest.fn(),
      saveNotification: jest.fn(),
      getExistingScopeBroadcast: jest.fn(),
      getExistingScopeNotification: jest.fn(),
    } as unknown as jest.Mocked<NotificationsStore>;
    settingsService = {
      isNotificationsEnabled: jest.fn().mockResolvedValue(true),
    } as unknown as jest.Mocked<NotificationSettingsService>;
    recipientResolver = {
      resolveNotificationRecipients: jest.fn(),
    } as unknown as jest.Mocked<NotificationRecipientResolver>;
    service = new NotificationDeliveryService({
      store,
      config,
      logger,
      catalog,
      processors: [],
      recipientResolver,
      settingsService,
    });
  });

  it('validateLink accepts http paths', () => {
    expect(() => service.validateLink('/catalog')).not.toThrow();
  });

  it('validateLink rejects unsafe protocols', () => {
    expect(() => service.validateLink('file:///etc/passwd')).toThrow();
  });

  it('filterNonUserEntityRefs keeps only users', () => {
    expect(
      service.filterNonUserEntityRefs([
        'user:default/a',
        'group:default/team',
        'bad-ref',
      ]),
    ).toEqual(['user:default/a']);
  });

  it('send rejects missing title or recipients', async () => {
    await expect(
      service.send('plugin:test', {
        recipients: undefined as any,
        payload: { title: 'hello' },
      }),
    ).rejects.toThrow(InputError);
  });

  it('send rejects invalid links', async () => {
    await expect(
      service.send('plugin:test', {
        recipients: { type: 'broadcast' },
        payload: { title: 'hello', link: 'file:///tmp/x' },
      }),
    ).rejects.toThrow(InputError);
  });

  it('send delivers broadcast notifications', async () => {
    const notifications = await service.send('plugin:test', {
      recipients: { type: 'broadcast' },
      payload: { title: 'hello' },
    });
    expect(store.saveBroadcast).toHaveBeenCalled();
    expect(notifications).toHaveLength(1);
  });

  it('filterProcessors applies severity and topic filters', async () => {
    const processor: NotificationProcessor = {
      getName: () => 'email',
      getNotificationFilters: () => ({
        minSeverity: 'high',
        excludedTopics: ['secret'],
      }),
    };
    const withProcessor = new NotificationDeliveryService({
      store,
      config,
      logger,
      catalog,
      processors: [processor],
      recipientResolver,
      settingsService,
    });
    const filtered = await withProcessor.filterProcessors({
      origin: 'plugin:test',
      user: 'user:default/a',
      id: '1',
      created: new Date(),
      payload: { title: 't', severity: 'normal', topic: 'secret' },
    });
    expect(filtered).toHaveLength(0);
  });

  it('processOptions swallows processor errors', async () => {
    const processor: NotificationProcessor = {
      getName: () => 'email',
      processOptions: jest.fn().mockRejectedValue(new Error('boom')),
    };
    const withProcessor = new NotificationDeliveryService({
      store,
      config,
      logger,
      catalog,
      processors: [processor],
      recipientResolver,
      settingsService,
    });
    const result = await withProcessor.processOptions(
      {
        recipients: { type: 'broadcast' },
        payload: { title: 't' },
      },
      'plugin:test',
    );
    expect(result.payload.title).toBe('t');
    expect(logger.error).toHaveBeenCalled();
  });
});
