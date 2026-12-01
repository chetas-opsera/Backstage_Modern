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

import List from '@material-ui/core/List';
import ListItem from '@material-ui/core/ListItem';
import Popover from '@material-ui/core/Popover';

import { MouseEvent, useState, Fragment } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { Link } from '../../components/Link';
import { Header } from '../Header';
import { Page } from '../Page';
import { Breadcrumbs } from './Breadcrumbs';
import {
  RiArrowDownSLine as ExpandMoreIcon,
  RiArrowUpSLine as ExpandLessIcon,
} from '@remixicon/react';
import { Text, Flex } from '@backstage/ui';

export default {
  title: 'Layout/Breadcrumbs',
  component: Breadcrumbs,
  tags: ['!manifest'],
};

export const InHeader = () => (
  <MemoryRouter>
    <h2>Standard breadcrumbs</h2>
    <Text as="p" paragraph>
      Underlined pages are links. This should show a hierarchical relationship.
    </Text>

    <Page themeId="other">
      <Header title="Current Page" type="General Page" typeLink="/" />
    </Page>
  </MemoryRouter>
);

export const OutsideOfHeader = () => {
  const [anchorEl, setAnchorEl] = useState<HTMLAnchorElement | null>(null);
  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  const open = Boolean(anchorEl);
  return (
    <MemoryRouter>
      <Text as="p" paragraph>
        It might be the case that you want to keep your breadcrumbs outside of
        the header. In that case, they should be positioned above the title of
        the page.
      </Text>

      <h2>Standard breadcrumbs</h2>
      <Text as="p" paragraph>
        Underlined pages are links. This should show a hierarchical
        relationship.
      </Text>

      <Breadcrumbs color="primaryText" />

      <Breadcrumbs color="primaryText">
        <Link to="/">General Page</Link>
        <Link to="/">Second Page</Link>
        <Text as="p">Current page</Text>
      </Breadcrumbs>

      <h2>Hidden breadcrumbs</h2>
      <Text as="p" paragraph>
        Use this when you have more than three breadcrumbs. When user clicks on
        ellipses, expand the breadcrumbs out.
      </Text>

      <Breadcrumbs color="primaryText">
        <Link to="/">General Page</Link>
        <Link to="/">Second Page</Link>
        <Link to="/">Third Page</Link>
        <Link to="/">Fourth Page</Link>
        <Text as="p">Current page</Text>
      </Breadcrumbs>

      <h2>Layered breadcrumbs</h2>
      <Text as="p" paragraph>
        Use this when you want to show alternative breadcrumbs on the same
        hierarchical level.
      </Text>

      <Fragment>
        <Breadcrumbs color="primaryText">
          <Link to="/">General Page</Link>
          <Link to="/" onClick={handleClick}>
            <Flex align="center">
              <Text as="span">Second Page</Text>
              {open ? <ExpandLessIcon /> : <ExpandMoreIcon />}
            </Flex>
          </Link>
          <Text as="p">Current page</Text>
        </Breadcrumbs>
        <>
          {/* TODO(backstage-codemod): finish menu host migration manually (anchorOrigin, transformOrigin, anchorEl) */}
          <Popover
            open={open}
            onClose={handleClose}
            anchorEl={anchorEl}
            anchorOrigin={{
              vertical: 'bottom',
              horizontal: 'left',
            }}
            transformOrigin={{
              vertical: 'top',
              horizontal: 'left',
            }}
          >
            <List>
              <>
                {/* TODO(backstage-codemod): verify nonstandard list row manually */}
                <ListItem button style={{ textDecoration: 'underline' }}>
                  Parallel second page
                </ListItem>
              </>
              <>
                {/* TODO(backstage-codemod): verify nonstandard list row manually */}
                <ListItem button style={{ textDecoration: 'underline' }}>
                  Another parallel second page
                </ListItem>
              </>
              <>
                {/* TODO(backstage-codemod): verify nonstandard list row manually */}
                <ListItem button style={{ textDecoration: 'underline' }}>
                  Yet another, parallel second page
                </ListItem>
              </>
            </List>
          </Popover>
        </>
      </Fragment>
    </MemoryRouter>
  );
};
