/*
 * Copyright 2021 The Backstage Authors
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

import { makeStyles, createStyles, Theme } from '@material-ui/core/styles';

import { RiCloseLine as CloseIcon } from '@remixicon/react';
import {
  Text,
  Button,
  ButtonIcon,
  Dialog,
  DialogBody,
  DialogFooter,
  DialogHeader,
} from '@backstage/ui';

const meta = {
  title: 'Layout/Dialog',
  component: Dialog,
  tags: ['!manifest'],
};

export default meta;

// TODO(backstage-codemod): migrate dynamic JSS rule to CSS Modules manually
const styles = makeStyles((theme: Theme) =>
  createStyles({
    closeButton: {
      position: 'absolute',
      right: theme.spacing(1),
      top: theme.spacing(1),
      color: theme.palette.grey[500],
    },
  }),
);

export const Default = {
  args: {
    open: true,
  },
  render: ({ open }: { open: boolean }) => {
    const classes = styles();

    return (
      <Dialog
        isOpen={open}
        aria-labelledby="dialog-title"
        aria-describedby="dialog-description"
      >
        <DialogHeader>
          Dialog Box Title
          <ButtonIcon
            icon={<CloseIcon />}
            variant="tertiary"
            size="medium"
            aria-label="close"
            className={classes.closeButton}
          />
        </DialogHeader>
        <DialogBody>
          <Text as="p">
            This component is used whenever confirmation of some sort is needed,
            such as:
          </Text>
          <ul>
            <li>
              <Text as="p">
                Consent to sensitive matters like GDPR, access, etc;
              </Text>
            </li>
            <li>
              <Text as="p">
                Save, submit, cancel after a form is completed;
              </Text>
            </li>
            <li>
              <Text as="p">Alert message;</Text>
            </li>
            <li>
              <Text as="p">Buttons are optional.</Text>
            </li>
          </ul>
          <Text as="p">
            The color for the secondary button is the same as the primary.
          </Text>
        </DialogBody>
        <DialogFooter>
          <Button variant="tertiary" size="medium">
            Secondary action
          </Button>
          <Button variant="tertiary" size="medium">
            Primary action
          </Button>
        </DialogFooter>
      </Dialog>
    );
  },
};
