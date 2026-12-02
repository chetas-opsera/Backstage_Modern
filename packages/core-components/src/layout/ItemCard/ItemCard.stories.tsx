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

import CardMedia from '@material-ui/core/CardMedia';
import { MemoryRouter } from 'react-router-dom';
import { LinkButton } from '../../components/LinkButton/LinkButton';
import { ItemCardGrid } from './ItemCardGrid';
import { ItemCardHeader } from './ItemCardHeader';
import { Text, Card, CardBody, CardFooter } from '@backstage/ui';

export default {
  title: 'Layout/Item Cards',
  tags: ['!manifest'],
};

const text =
  'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.';

// TODO(backstage-codemod): migrate dynamic JSS rule to CSS Modules manually
const useStyles = makeStyles({
  grid: {
    gridTemplateColumns: 'repeat(auto-fill, 12em)',
  },
  header: {
    color: 'black',
    backgroundImage: 'linear-gradient(to bottom right, red, yellow)',
  },
});

export const Default = () => (
  <MemoryRouter>
    <Text as="p" paragraph>
      The most basic setup is to place a bunch of cards into a large grid,
      leaving styling to the defaults. Try to resize the window to see how they
      rearrange themselves to fit the viewport.
    </Text>
    <ItemCardGrid>
      {[...Array(10).keys()].map(index => (
        <Card key={index}>
          <>
            {/* TODO(backstage-codemod): CardMedia has no BUI equivalent — migrate manually */}
            <CardMedia>
              <ItemCardHeader title={`Card #${index}`} subtitle="Subtitle" />
            </CardMedia>
          </>
          <CardBody>
            {text
              .split(' ')
              .slice(0, 5 + Math.floor(Math.random() * 30))
              .join(' ')}
          </CardBody>
          <CardFooter>
            <LinkButton color="primary" to="/catalog">
              Go There!
            </LinkButton>
          </CardFooter>
        </Card>
      ))}
    </ItemCardGrid>
  </MemoryRouter>
);

export const Styling = () => {
  const classes = useStyles();
  return (
    <MemoryRouter>
      <Text as="p" paragraph>
        Both the grid and the header can be styled, using the{' '}
        <Typography variant="caption">classes</Typography> property. This lets
        you for example tweak the column sizes and the background of the header.
      </Text>
      <ItemCardGrid classes={{ root: classes.grid }}>
        {[...Array(10).keys()].map(index => (
          <Card key={index}>
            <>
              {/* TODO(backstage-codemod): CardMedia has no BUI equivalent — migrate manually */}
              <CardMedia>
                <ItemCardHeader
                  title={`Card #${index}`}
                  subtitle="Subtitle"
                  classes={{ root: classes.header }}
                />
              </CardMedia>
            </>
            <CardBody>
              {text
                .split(' ')
                .slice(0, 5 + Math.floor(Math.random() * 30))
                .join(' ')}
            </CardBody>
            <CardFooter>
              <LinkButton color="primary" to="/catalog">
                Go There!
              </LinkButton>
            </CardFooter>
          </Card>
        ))}
      </ItemCardGrid>
    </MemoryRouter>
  );
};
