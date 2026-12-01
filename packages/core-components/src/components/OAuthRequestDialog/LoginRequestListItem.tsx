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
import ListItem from '@material-ui/core/ListItem';
import ListItemAvatar from '@material-ui/core/ListItemAvatar';
import ListItemText from '@material-ui/core/ListItemText';
import { createElement, isValidElement, useState } from 'react';
import { toError } from '@backstage/errors';
import {
  configApiRef,
  IconComponent,
  PendingOAuthRequest,
  useApi,
} from '@backstage/core-plugin-api';
import { coreComponentsTranslationRef } from '../../translation';
import { useTranslationRef } from '@backstage/core-plugin-api/alpha';
import { Text, Button, Flex } from '@backstage/ui';

export type LoginRequestListItemClassKey = 'root';

const useItemStyles = makeStyles(
  theme => ({
    root: {
      paddingLeft: theme.spacing(2),
    },
    button: {
      marginLeft: theme.spacing(2),
    },
  }),
  { name: 'BackstageLoginRequestListItem' },
);

type RowProps = {
  request: PendingOAuthRequest;
  busy: boolean;
  setBusy: (busy: boolean) => void;
};

const LoginRequestListItem = ({ request, busy, setBusy }: RowProps) => {
  const classes = useItemStyles();
  const [error, setError] = useState<string>();
  const { t } = useTranslationRef(coreComponentsTranslationRef);
  const configApi = useApi(configApiRef);

  const handleContinue = async () => {
    setBusy(true);
    try {
      await request.trigger();
    } catch (e) {
      setError(toError(e).message);
    } finally {
      setBusy(false);
    }
  };

  const providerIcon = request.provider.icon;
  const message =
    request.provider.message ??
    t('oauthRequestDialog.message', {
      appTitle: configApi.getString('app.title'),
      provider: request.provider.title,
    });

  const iconElement =
    providerIcon === null || isValidElement(providerIcon)
      ? providerIcon
      : createElement(providerIcon as IconComponent, { fontSize: 'large' });

  return (
    <>
      {/* TODO(backstage-codemod): verify nonstandard list row manually */}
      <ListItem disabled={busy} classes={{ root: classes.root }}>
        <ListItemAvatar>{iconElement ?? <></>}</ListItemAvatar>
        <Flex align="center" flex={1}>
          <Box flex={1}>
            <ListItemText
              primary={request.provider.title}
              secondary={
                <>
                  {message && (
                    <Text
                      variant="body-medium"
                      color="secondary"
                      as="span"
                      display="block"
                    >
                      {message}
                    </Text>
                  )}
                  {error && (
                    <Text color="danger" as="span" display="block">
                      {error}
                    </Text>
                  )}
                </>
              }
            />
          </Box>
          <Button
            variant="primary"
            size="medium"
            onPress={handleContinue}
            className={classes.button}
          >
            {t('oauthRequestDialog.login')}
          </Button>
        </Flex>
      </ListItem>
    </>
  );
};

export default LoginRequestListItem;
