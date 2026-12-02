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

import missingAnnotation from './assets/missingAnnotation.svg';
import noInformation from './assets/noInformation.svg';
import createComponent from './assets/createComponent.svg';
import noBuild from './assets/noBuild.svg';
import styles from './EmptyStateImage.module.css';

type Props = {
  missing: 'field' | 'info' | 'content' | 'data';
};

/** @public */
export type EmptyStateImageClassKey = 'generalImg';

/** @public */
export const EmptyStateImage = ({ missing }: Props) => {
  switch (missing) {
    case 'field':
      return (
        <img
          className={styles.generalImg}
          src={missingAnnotation}
          alt="required fields are highlighted in the app-config"
        />
      );
    case 'info':
      return (
        <img
          className={styles.generalImg}
          src={noInformation}
          alt="no information"
        />
      );
    case 'content':
      return (
        <img
          className={styles.generalImg}
          src={createComponent}
          alt="create component"
        />
      );
    case 'data':
      return <img className={styles.generalImg} src={noBuild} alt="no build" />;
    default:
      return null;
  }
};
