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
    jest.clearAllMocks();
    store = {
      saveBroadcast: jest.fn(),
      saveNotification: jest.fn(),
      getExistingScopeBroadcast: jest.fn().mockResolvedValue(undefined),
      getExistingScopeNotification: jest.fn().mockResolvedValue(undefined),
      restoreExistingNotification: jest.fn().mockResolvedValue(undefined),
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
    await expect(
      service.send('plugin:test', {
        recipients: { type: 'broadcast' },
        payload: {} as { title: string },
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

  it('filterProcessors skips disabled user channel settings', async () => {
    settingsService.isNotificationsEnabled.mockResolvedValueOnce(false);
    const processor: NotificationProcessor = {
      getName: () => 'email',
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
      payload: { title: 't' },
    });
    expect(filtered).toHaveLength(0);
  });

  it('filterProcessors keeps processors when severity is within bounds', async () => {
    const processor: NotificationProcessor = {
      getName: () => 'email',
      getNotificationFilters: () => ({
        minSeverity: 'low',
        maxSeverity: 'high',
        includedTopics: ['alerts'],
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
      payload: { title: 't', severity: 'normal', topic: 'alerts' },
    });
    expect(filtered).toHaveLength(1);
  });

  it('filterProcessors applies maxSeverity and includedTopics', async () => {
    const processor: NotificationProcessor = {
      getName: () => 'email',
      getNotificationFilters: () => ({
        maxSeverity: 'low',
        includedTopics: ['alerts'],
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
      payload: { title: 't', severity: 'high', topic: 'alerts' },
    });
    expect(filtered).toHaveLength(0);
  });

  it('preProcess and postProcess swallow processor errors', async () => {
    const processor: NotificationProcessor = {
      getName: () => 'email',
      preProcess: jest.fn().mockRejectedValue(new Error('pre')),
      postProcess: jest.fn().mockRejectedValue(new Error('post')),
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
    const notification = {
      origin: 'plugin:test',
      user: 'user:default/a',
      id: '1',
      created: new Date(),
      payload: { title: 't' },
    };
    const processed = await withProcessor.preProcessNotification(notification, {
      recipients: { type: 'entity', entityRefs: ['user:default/a'] },
      payload: { title: 't' },
    });
    expect(processed).toEqual(notification);
    await withProcessor.postProcessNotification(notification, {
      recipients: { type: 'broadcast' },
      payload: { title: 't' },
    });
    expect(logger.error).toHaveBeenCalledTimes(2);
  });

  it('sendBroadcast keeps the new notification when restore returns nothing', async () => {
    store.getExistingScopeBroadcast.mockResolvedValueOnce({ id: 'existing' });
    store.restoreExistingNotification.mockResolvedValueOnce(undefined);
    const withSignals = new NotificationDeliveryService({
      store,
      config,
      logger,
      catalog,
      processors: [],
      recipientResolver,
      settingsService,
      signals: mockServices.signals.mock(),
    });
    await withSignals.sendBroadcast(
      {
        origin: 'plugin:test',
        created: new Date(),
        payload: { title: 'hello', scope: 'scope-1' },
      },
      {
        recipients: { type: 'broadcast' },
        payload: { title: 'hello', scope: 'scope-1' },
      },
      'plugin:test',
    );
    expect(store.saveBroadcast).not.toHaveBeenCalled();
  });

  it('sendBroadcast publishes signals and restores scoped notifications', async () => {
    const signals = mockServices.signals.mock();
    store.getExistingScopeBroadcast.mockResolvedValueOnce({ id: 'existing' });
    store.restoreExistingNotification.mockResolvedValueOnce({
      origin: 'plugin:test',
      user: null,
      id: 'existing',
      created: new Date(),
      payload: { title: 'restored' },
    });
    const withSignals = new NotificationDeliveryService({
      store,
      config,
      logger,
      catalog,
      processors: [],
      recipientResolver,
      settingsService,
      signals,
    });
    const result = await withSignals.sendBroadcast(
      {
        origin: 'plugin:test',
        created: new Date(),
        payload: { title: 'hello', scope: 'scope-1' },
      },
      {
        recipients: { type: 'broadcast' },
        payload: { title: 'hello', scope: 'scope-1' },
      },
      'plugin:test',
    );
    expect(store.restoreExistingNotification).toHaveBeenCalled();
    expect(signals.publish).toHaveBeenCalled();
    expect(result.payload.title).toBe('hello');
  });

  it('send skips disabled web notifications for users', async () => {
    settingsService.isNotificationsEnabled.mockResolvedValue(false);
    recipientResolver.resolveNotificationRecipients.mockResolvedValue({
      userEntityRefs: ['user:default/a'],
    });
    const notifications = await service.send('plugin:test', {
      recipients: { type: 'entity', entityRefs: ['group:default/team'] },
      payload: { title: 'hello' },
    });
    expect(notifications).toHaveLength(0);
    expect(store.saveNotification).not.toHaveBeenCalled();
  });

  it('send delivers entity notifications when enabled', async () => {
    const signals = mockServices.signals.mock();
    recipientResolver.resolveNotificationRecipients.mockResolvedValue({
      userEntityRefs: ['user:default/a'],
    });
    const withSignals = new NotificationDeliveryService({
      store,
      config,
      logger,
      catalog,
      processors: [],
      recipientResolver,
      settingsService,
      signals,
    });
    const notifications = await withSignals.send('plugin:test', {
      recipients: { type: 'entity', entityRefs: ['user:default/a'] },
      payload: { title: 'hello' },
    });
    expect(notifications).toHaveLength(1);
    expect(signals.publish).toHaveBeenCalled();
    expect(store.saveNotification).toHaveBeenCalled();
  });

  it('postProcess skips processors without postProcess hooks', async () => {
    const processor: NotificationProcessor = {
      getName: () => 'email',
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
    await withProcessor.postProcessNotification(
      {
        origin: 'plugin:test',
        user: 'user:default/a',
        id: '1',
        created: new Date(),
        payload: { title: 't' },
      },
      { recipients: { type: 'broadcast' }, payload: { title: 't' } },
    );
    expect(logger.error).not.toHaveBeenCalled();
  });

  it('send restores scoped user notifications when one already exists', async () => {
    store.getExistingScopeNotification.mockResolvedValueOnce({ id: 'old' });
    store.restoreExistingNotification.mockResolvedValueOnce({
      origin: 'plugin:test',
      user: 'user:default/a',
      id: 'old',
      created: new Date(),
      payload: { title: 'restored' },
    });
    recipientResolver.resolveNotificationRecipients.mockResolvedValue({
      userEntityRefs: ['user:default/a'],
    });
    const notifications = await service.send('plugin:test', {
      recipients: { type: 'entity', entityRefs: ['user:default/a'] },
      payload: { title: 'hello', scope: 'task-1' },
    });
    expect(notifications).toHaveLength(1);
    expect(store.restoreExistingNotification).toHaveBeenCalled();
    expect(store.saveNotification).not.toHaveBeenCalled();
  });

  it('send rejects invalid recipient types and resolver failures', async () => {
    await expect(
      service.send('plugin:test', {
        recipients: { type: 'users' as 'broadcast' },
        payload: { title: 'hello' },
      }),
    ).rejects.toThrow(InputError);
    recipientResolver.resolveNotificationRecipients.mockRejectedValue(
      new Error('nope'),
    );
    await expect(
      service.send('plugin:test', {
        recipients: { type: 'entity', entityRefs: ['user:default/a'] },
        payload: { title: 'hello' },
      }),
    ).rejects.toThrow(InputError);
  });

  it('processOptions applies processor transformations', async () => {
    const processor: NotificationProcessor = {
      getName: () => 'email',
      processOptions: jest.fn().mockImplementation(async opts => ({
        ...opts,
        payload: { ...opts.payload, title: 'transformed' },
      })),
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
        payload: { title: 'original' },
      },
      'plugin:test',
    );
    expect(result.payload.title).toBe('transformed');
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
