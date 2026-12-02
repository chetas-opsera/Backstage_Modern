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
import { ReactNode, MouseEventHandler } from 'react';
import classnames from 'classnames';

import { Link } from '../Link';
import Box from '@material-ui/core/Box';
import { RiLinkLine as LinkIcon } from '@remixicon/react';
import { Text } from '@backstage/ui';

/**
 * @deprecated Use the replacement described in {@link IconLinkVertical} instead.
 * BUI components use their own props and styling contracts.
 */
export type IconLinkVerticalProps = {
  color?: 'primary' | 'secondary';
  disabled?: boolean;
  href?: string;
  icon?: ReactNode;
  label: string;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
  title?: string;
};

/**
 * @public
 * @deprecated Use the replacement described in {@link IconLinkVertical} instead.
 * BUI components use their own props and styling contracts.
 */
export type IconLinkVerticalClassKey =
  | 'link'
  | 'disabled'
  | 'primary'
  | 'secondary'
  | 'label';

// TODO(backstage-codemod): migrate dynamic JSS rule to CSS Modules manually
const useIconStyles = makeStyles(
  theme => ({
    link: {
      display: 'grid',
      justifyItems: 'center',
      gridGap: 4,
      textAlign: 'center',
    },
    disabled: {
      color: theme.palette.text.secondary,
      cursor: 'default',
    },
    primary: {
      color: theme.palette.primary.main,
    },
    secondary: {
      color: theme.palette.secondary.main,
    },
    label: {
      textTransform: 'uppercase',
      fontWeight: theme.typography.fontWeightBold,
      letterSpacing: 1.2,
    },
  }),
  { name: 'BackstageIconLinkVertical' },
);

/**
 * @public
 * @deprecated Compose `Link`, `Text`, and layout from `@backstage/ui` with
 * an icon instead. Pass the destination as `href` and use `isDisabled` for
 * disabled links.
 */
export function IconLinkVertical({
  color = 'primary',
  disabled = false,
  href = '#',
  icon = <LinkIcon />,
  label,
  onClick,
  title,
}: IconLinkVerticalProps) {
  const classes = useIconStyles();

  if (disabled) {
    return (
      <>
        {/* TODO(backstage-codemod): verify BUI layout mapping manually */}
        <Box
          title={title}
          className={classnames(classes.link, classes.disabled)}
        >
          {icon}
          <Text variant="body-x-small" as="span" className={classes.label}>
            {label}
          </Text>
        </Box>
      </>
    );
  }

  return (
    <Link
      title={title}
      className={classnames(classes.link, classes[color])}
      to={href}
      onClick={onClick}
    >
      {icon}
      <Text variant="body-x-small" as="span" className={classes.label}>
        {label}
      </Text>
    </Link>
  );
}
