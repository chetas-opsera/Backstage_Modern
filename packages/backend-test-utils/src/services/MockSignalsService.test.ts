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

import { MockSignalsService } from './MockSignalsService';

describe('MockSignalsService', () => {
  it('records published signals', async () => {
    const service = new MockSignalsService();
    await service.publish({
      channel: 'notifications',
      recipients: { type: 'broadcast' },
      message: { action: 'new_notification' },
    });
    expect(service.published).toHaveLength(1);
    expect(service.published[0].message).toEqual({
      action: 'new_notification',
    });
  });
});
