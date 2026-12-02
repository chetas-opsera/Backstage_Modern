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
import { makeStyles } from '@material-ui/core/styles';

import { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Link } from '../../components/Link';
import { useSupportConfig } from '../../hooks';
import { MicDrop } from './MicDrop';
import { StackDetails } from './StackDetails';
import { coreComponentsTranslationRef } from '../../translation';
import { useTranslationRef } from '@backstage/core-plugin-api/alpha';
import { Text, Grid } from '@backstage/ui';

interface IErrorPageProps {
  status?: string;
  statusMessage: string;
  additionalInfo?: ReactNode;
  supportUrl?: string;
  stack?: string;
}

/** @public */
export type ErrorPageClassKey = 'container' | 'title' | 'subtitle';

// TODO(backstage-codemod): migrate dynamic JSS rule to CSS Modules manually
const useStyles = makeStyles(
  theme => ({
    container: {
      padding: theme.spacing(8),
      [theme.breakpoints.down('xs')]: {
        padding: theme.spacing(2),
      },
    },
    title: {
      paddingBottom: theme.spacing(5),
      [theme.breakpoints.down('xs')]: {
        paddingBottom: theme.spacing(4),
        fontSize: theme.typography.h3.fontSize,
      },
    },
    subtitle: {
      color: theme.palette.textSubtle,
    },
  }),
  { name: 'BackstageErrorPage' },
);

/**
 * Error page with status and description
 *
 * @public
 *
 */
export function ErrorPage(props: IErrorPageProps) {
  const {
    status = '',
    statusMessage,
    additionalInfo,
    supportUrl,
    stack,
  } = props;
  const classes = useStyles();
  const navigate = useNavigate();
  const support = useSupportConfig();
  const { t } = useTranslationRef(coreComponentsTranslationRef);

  return (
    <Grid.Root columns={{ sm: '12' }} className={classes.container}>
      <Grid.Item colSpan={{ xs: '12', sm: '8', md: '4' }}>
        <Text
          variant="body-medium"
          as="p"
          data-testid="error"
          className={classes.subtitle}
        >
          {t('errorPage.subtitle', { status, statusMessage })}
        </Text>
        <Text variant="body-medium" as="p" className={classes.subtitle}>
          {additionalInfo}
        </Text>
        <Text variant="title-medium" as="h2" className={classes.title}>
          {t('errorPage.title')}
        </Text>
        <Text variant="title-small" as="h6" className={classes.title}>
          <Link to="#" data-testid="go-back-link" onClick={() => navigate(-1)}>
            {t('errorPage.goBack')}
          </Link>
          ... or please{' '}
          <Link to={supportUrl || support.url}>contact support</Link> if you
          think this is a bug.
        </Text>
        {stack && <StackDetails stack={stack} />}
      </Grid.Item>
      <MicDrop />
    </Grid.Root>
  );
}
