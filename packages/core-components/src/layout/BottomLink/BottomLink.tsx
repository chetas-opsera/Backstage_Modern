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

import Divider from '@material-ui/core/Divider';

import { MouseEvent } from 'react';
import { Link } from '../../components/Link';
import { RiArrowRightLine as ArrowIcon } from '@remixicon/react';
import { Text, Flex } from '@backstage/ui';

/**
 * @public
 * @deprecated Use the replacement described in {@link BottomLink} instead.
 * BUI components use their own props and styling contracts.
 */
export type BottomLinkClassKey = 'root' | 'boxTitle' | 'arrow';

// TODO(backstage-codemod): migrate dynamic JSS rule to CSS Modules manually
const useStyles = makeStyles(
  theme => ({
    root: {
      maxWidth: 'fit-content',
      padding: theme.spacing(2, 2, 2, 2.5),
    },
    boxTitle: {
      margin: 0,
      color: theme.palette.textSubtle,
    },
    arrow: {
      color: theme.palette.textSubtle,
    },
  }),
  { name: 'BackstageBottomLink' },
);

/**
 * @public
 * @deprecated Use the replacement described in {@link BottomLink} instead.
 * BUI components use their own props and styling contracts.
 */
export type BottomLinkProps = {
  link: string;
  title: string;
  onClick?: (event: MouseEvent<HTMLAnchorElement>) => void;
};

/**
 * Footer with link used in  {@link InfoCard } and {@link TabbedCard}
 *
 * @public
 *
 * @deprecated Compose `CardFooter` and `Link` from `@backstage/ui` instead.
 * Pass the destination as `href` and add any desired arrow icon and layout.
 */
export function BottomLink(props: BottomLinkProps) {
  const { link, title, onClick } = props;
  const classes = useStyles();

  return (
    <>
      {/* TODO(backstage-codemod): verify BUI layout mapping manually */}
      <Box>
        <Divider />
        <Link to={link} onClick={onClick} underline="none">
          <Box display="flex" alignItems="center" className={classes.root}>
            <Box className={classes.boxTitle} fontWeight="fontWeightBold" m={1}>
              <Text as="p">
                <strong>{title}</strong>
              </Text>
            </Box>
            <ArrowIcon className={classes.arrow} />
          </Box>
        </Link>
      </Box>
    </>
  );
}
