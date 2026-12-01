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
import { InputError, NotFoundError } from '@backstage/errors';
import { NotificationsStore } from '../database';
import { NotificationQueryService } from './NotificationQueryService.ts';

describe('NotificationQueryService', () => {
  let store: jest.Mocked<NotificationsStore>;
  let signals: ReturnType<typeof mockServices.signals.mock>;
  let service: NotificationQueryService;

  beforeEach(() => {
    store = {
      getNotifications: jest.fn().mockResolvedValue([{ id: 'n1' }]),
      getNotificationsCount: jest.fn().mockResolvedValue(1),
      getTopics: jest.fn().mockResolvedValue([]),
      getStatus: jest.fn().mockResolvedValue({ unread: 2 }),
      markRead: jest.fn(),
      markUnread: jest.fn(),
      markSaved: jest.fn(),
      markUnsaved: jest.fn(),
    } as unknown as jest.Mocked<NotificationsStore>;
    signals = mockServices.signals.mock();
    service = new NotificationQueryService({ store, signals });
  });

  it('listNotifications returns count and rows', async () => {
    const result = await service.listNotifications({ user: 'user:default/a' });
    expect(result).toEqual({ totalCount: 1, notifications: [{ id: 'n1' }] });
  });

  it('getNotification throws when missing', async () => {
    store.getNotifications.mockResolvedValueOnce([]);
    await expect(
      service.getNotification('user:default/a', 'missing'),
    ).rejects.toThrow(NotFoundError);
  });

  it('getNotification returns single item', async () => {
    await expect(
      service.getNotification('user:default/a', 'n1'),
    ).resolves.toEqual({ id: 'n1' });
  });

  it('appendCommonOptions maps query params', () => {
    const opts: { user: string; read?: boolean; search?: string } = {
      user: 'user:default/a',
    };
    service.appendCommonOptions(
      {
        query: {
          read: 'true',
          saved: 'false',
          search: 'hello',
          createdAfter: '2020-01-01T00:00:00.000Z',
          minimumSeverity: 'high',
        },
      } as Parameters<NotificationQueryService['appendCommonOptions']>[0],
      opts,
    );
    expect(opts.read).toBe(true);
    expect(opts).toMatchObject({ search: 'hello' });
  });

  it('appendCommonOptions rejects invalid dates', () => {
    expect(() =>
      service.appendCommonOptions(
        { query: { createdAfter: 'not-a-date' } } as Parameters<
          NotificationQueryService['appendCommonOptions']
        >[0],
        { user: 'user:default/a' },
      ),
    ).toThrow(InputError);
  });

  it('appendCommonOptions maps read, saved, and severity query values', () => {
    const opts: { user: string; read?: boolean; saved?: boolean } = {
      user: 'user:default/a',
    };
    service.appendCommonOptions(
      {
        query: {
          read: 'false',
          saved: 'true',
          minimumSeverity: 'critical',
        },
      } as Parameters<NotificationQueryService['appendCommonOptions']>[0],
      opts,
    );
    expect(opts.read).toBe(false);
    expect(opts.saved).toBe(true);
    expect(opts).toMatchObject({ minimumSeverity: 'critical' });
  });

  it('appendCommonOptions clears saved when saved=false', () => {
    const opts: { user: string; saved?: boolean } = { user: 'user:default/a' };
    service.appendCommonOptions(
      { query: { saved: 'false' } } as Parameters<
        NotificationQueryService['appendCommonOptions']
      >[0],
      opts,
    );
    expect(opts.saved).toBe(false);
  });

  it('getTopics and getStatus delegate to the store', async () => {
    await expect(
      service.getTopics({ user: 'user:default/a' }),
    ).resolves.toEqual([]);
    await expect(service.getStatus('user:default/a')).resolves.toEqual({
      unread: 2,
    });
    expect(store.getTopics).toHaveBeenCalledWith({ user: 'user:default/a' });
    expect(store.getStatus).toHaveBeenCalledWith({ user: 'user:default/a' });
  });

  it('updateNotifications can mark unread and unsaved without signals', async () => {
    const withoutSignals = new NotificationQueryService({ store });
    await withoutSignals.updateNotifications(
      'user:default/a',
      ['n1'],
      false,
      false,
    );
    expect(store.markUnread).toHaveBeenCalled();
    expect(store.markUnsaved).toHaveBeenCalled();
    expect(signals.publish).not.toHaveBeenCalled();
  });

  it('updateNotifications publishes unread and saved signals', async () => {
    await service.updateNotifications('user:default/a', ['n1'], false, true);
    expect(store.markUnread).toHaveBeenCalled();
    expect(store.markSaved).toHaveBeenCalled();
    expect(signals.publish).toHaveBeenCalledWith(
      expect.objectContaining({
        message: expect.objectContaining({ action: 'notification_unread' }),
      }),
    );
  });

  it('updateNotifications publishes signals and marks state', async () => {
    const notifications = await service.updateNotifications(
      'user:default/a',
      ['n1'],
      true,
      true,
    );
    expect(store.markRead).toHaveBeenCalled();
    expect(store.markSaved).toHaveBeenCalled();
    expect(signals.publish).toHaveBeenCalledTimes(1);
    expect(notifications).toEqual([{ id: 'n1' }]);
  });
});
