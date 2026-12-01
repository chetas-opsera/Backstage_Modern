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

import { mockCredentials, mockServices } from '@backstage/backend-test-utils';
import {
  getConcurrencyLimit,
  getDefaultNotificationSettings,
  getFrontendBaseUrl,
  getThrottleInterval,
  getUser,
  WEB_NOTIFICATION_CHANNEL,
} from './utils.ts';

describe('notification service utils', () => {
  it('exports WEB_NOTIFICATION_CHANNEL', () => {
    expect(WEB_NOTIFICATION_CHANNEL).toBe('Web');
  });

  it('reads config helpers', () => {
    const config = mockServices.rootConfig({
      data: {
        app: { baseUrl: 'https://example.com' },
        notifications: {
          concurrencyLimit: 5,
          throttleInterval: '100ms',
          defaultSettings: { channels: [{ id: 'Web' }] },
        },
      },
    });
    expect(getFrontendBaseUrl(config)).toBe('https://example.com');
    expect(getConcurrencyLimit(config)).toBe(5);
    expect(getThrottleInterval(config)).toBe(100);
    expect(getDefaultNotificationSettings(config)?.channels[0].id).toBe('Web');
  });

  it('uses defaults when optional config is missing', () => {
    const config = mockServices.rootConfig({
      data: { app: { baseUrl: 'http://localhost' } },
    });
    expect(getConcurrencyLimit(config)).toBe(10);
    expect(getThrottleInterval(config)).toBe(50);
    expect(getDefaultNotificationSettings(config)).toBeUndefined();
  });

  it('getUser resolves user entity ref', async () => {
    const httpAuth = mockServices.httpAuth();
    const userInfo = mockServices.userInfo();
    const credentials = mockCredentials.user();
    httpAuth.credentials = jest.fn().mockResolvedValue(credentials);
    userInfo.getUserInfo = jest.fn().mockResolvedValue({
      userEntityRef: 'user:default/tester',
    });
    const req = {} as Parameters<typeof getUser>[0];
    await expect(getUser(req, httpAuth, userInfo)).resolves.toBe(
      'user:default/tester',
    );
  });
});
