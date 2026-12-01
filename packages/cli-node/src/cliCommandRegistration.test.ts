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

import type {
  CliCommandEntry,
  CliCommandRegistration,
  CliPackageCommandEntry,
  CommandNodeMarker,
} from './cliCommandRegistration';

describe('cliCommandRegistration types', () => {
  it('accepts opaque CLI command markers', () => {
    const commandEntry: CliCommandEntry = { $$type: '@backstage/CliCommand' };
    const packageEntry: CliPackageCommandEntry = {
      $$type: '@backstage/CliPackageCommand',
    };
    const registration: CliCommandRegistration = commandEntry;
    const treeNode: CommandNodeMarker = {
      $$type: '@backstage/CommandTreeNode',
    };

    expect(commandEntry.$$type).toBe('@backstage/CliCommand');
    expect(packageEntry.$$type).toBe('@backstage/CliPackageCommand');
    expect(registration).toBeDefined();
    expect(treeNode.$$type).toBe('@backstage/CommandTreeNode');
  });
});
