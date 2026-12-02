/*
 * Copyright 2020 The Backstage Authors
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

import { IconComponent } from '@backstage/core-plugin-api';
import {
  RiAlertLine,
  RiArticleLine,
  RiBookOpenLine,
  RiBuilding2Line,
  RiChat1Line,
  RiCpuLine,
  RiDashboardLine,
  RiDatabase2Line,
  RiExternalLinkLine,
  RiFileTextLine,
  RiFolderAddLine,
  RiGithubLine,
  RiGridLine,
  RiGroupLine,
  RiImageBrokenLine,
  RiMailLine,
  RiMapPinLine,
  RiPlayListAddLine,
  RiPuzzleLine,
  RiQuestionLine,
  RiSearchLine,
  RiStarFill,
  RiStarLine,
  RiUserLine,
} from '@remixicon/react';

export const icons = {
  brokenImage: RiImageBrokenLine as IconComponent,
  // To be confirmed: see https://github.com/backstage/backstage/issues/4970
  catalog: RiBookOpenLine as IconComponent,
  scaffolder: RiFolderAddLine as IconComponent,
  techdocs: RiArticleLine as IconComponent,
  search: RiSearchLine as IconComponent,
  chat: RiChat1Line as IconComponent,
  dashboard: RiDashboardLine as IconComponent,
  docs: RiFileTextLine as IconComponent,
  email: RiMailLine as IconComponent,
  github: RiGithubLine as IconComponent,
  group: RiGroupLine as IconComponent,
  help: RiQuestionLine as IconComponent,
  'kind:api': RiPuzzleLine as IconComponent,
  'kind:component': RiCpuLine as IconComponent,
  'kind:domain': RiBuilding2Line as IconComponent,
  'kind:group': RiGroupLine as IconComponent,
  'kind:location': RiMapPinLine as IconComponent,
  'kind:system': RiGridLine as IconComponent,
  'kind:user': RiUserLine as IconComponent,
  'kind:resource': RiDatabase2Line as IconComponent,
  'kind:template': RiPlayListAddLine as IconComponent,
  user: RiUserLine as IconComponent,
  warning: RiAlertLine as IconComponent,
  star: RiStarFill as IconComponent,
  unstarred: RiStarLine as IconComponent,
  externalLink: RiExternalLinkLine as IconComponent,
};
