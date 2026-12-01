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

import { Request } from 'express';
import {
  HttpAuthService,
  UserInfoService,
} from '@backstage/backend-plugin-api';
import { Config, readDurationFromConfig } from '@backstage/config';
import { durationToMilliseconds } from '@backstage/types';
import { NotificationSettings } from '@backstage/plugin-notifications-common';

/** @internal */
export const WEB_NOTIFICATION_CHANNEL = 'Web';

/** @internal */
export async function getUser(
  req: Request<any, any, any, any, any>,
  httpAuth: HttpAuthService,
  userInfo: UserInfoService,
): Promise<string> {
  const credentials = await httpAuth.credentials(req, { allow: ['user'] });
  const info = await userInfo.getUserInfo(credentials);
  return info.userEntityRef;
}

/** @internal */
export function getFrontendBaseUrl(config: Config): string {
  return config.getString('app.baseUrl');
}

/** @internal */
export function getConcurrencyLimit(config: Config): number {
  return config.getOptionalNumber('notifications.concurrencyLimit') ?? 10;
}

/** @internal */
export function getThrottleInterval(config: Config): number {
  return config.has('notifications.throttleInterval')
    ? durationToMilliseconds(
        readDurationFromConfig(config, {
          key: 'notifications.throttleInterval',
        }),
      )
    : 50;
}

/** @internal */
export function getDefaultNotificationSettings(
  config: Config,
): NotificationSettings | undefined {
  return config.getOptional<NotificationSettings>(
    'notifications.defaultSettings',
  );
}
