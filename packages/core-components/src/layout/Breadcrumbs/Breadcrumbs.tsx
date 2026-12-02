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

import MaterialBreadcrumbs from '@material-ui/core/Breadcrumbs';
import Box from '@material-ui/core/Box';
import Typography from '@material-ui/core/Typography';
import List from '@material-ui/core/List';
import ListItem from '@material-ui/core/ListItem';
import Popover from '@material-ui/core/Popover';
import { withStyles } from '@material-ui/core/styles';
import {
  MouseEvent,
  useState,
  Children,
  ComponentProps,
  Fragment,
} from 'react';

type Props = ComponentProps<typeof MaterialBreadcrumbs>;

/** @public */
export type BreadcrumbsClickableTextClassKey = 'root';

// TODO(backstage-codemod): migrate withStyles to CSS Modules manually
const ClickableText = withStyles(
  {
    root: {
      textDecoration: 'underline',
      cursor: 'pointer',
    },
  },
  { name: 'BackstageBreadcrumbsClickableText' },
)(Typography);

/** @public */
export type BreadcrumbsStyledBoxClassKey = 'root';

// TODO(backstage-codemod): migrate withStyles to CSS Modules manually
const StyledBox = withStyles(
  {
    root: {
      textDecoration: 'underline',
      color: 'inherit',
    },
  },
  { name: 'BackstageBreadcrumbsStyledBox' },
)(Box);

/** @public */
export type BreadcrumbsCurrentPageClassKey = 'root';

// TODO(backstage-codemod): migrate withStyles to CSS Modules manually
const BreadcrumbsCurrentPage = withStyles(
  {
    root: {
      fontStyle: 'italic',
    },
  },
  { name: 'BreadcrumbsCurrentPage' },
)(Box);

/**
 * Breadcrumbs component to show navigation hierarchical structure
 *
 * @public
 *
 */
export function Breadcrumbs(props: Props) {
  const { children, ...restProps } = props;
  const [anchorEl, setAnchorEl] = useState<HTMLButtonElement | null>(null);

  const childrenArray = Children.toArray(children);

  const [firstPage, secondPage, ...expandablePages] = childrenArray;
  const currentPage = expandablePages.length
    ? expandablePages.pop()
    : childrenArray[childrenArray.length - 1];
  const hasHiddenBreadcrumbs = childrenArray.length > 3;

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  const open = Boolean(anchorEl);
  return (
    <Fragment>
      <MaterialBreadcrumbs aria-label="breadcrumb" {...restProps}>
        {childrenArray.length > 1 && <StyledBox clone>{firstPage}</StyledBox>}
        {childrenArray.length > 2 && <StyledBox clone>{secondPage}</StyledBox>}
        {hasHiddenBreadcrumbs && (
          <ClickableText onClick={handleClick}>...</ClickableText>
        )}
        <BreadcrumbsCurrentPage>{currentPage}</BreadcrumbsCurrentPage>
      </MaterialBreadcrumbs>
      <>
        {/* TODO(backstage-codemod): finish menu host migration manually (anchorOrigin, transformOrigin, anchorEl) */}
        <Popover
          open={open}
          anchorEl={anchorEl}
          onClose={handleClose}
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
            {expandablePages.map((pageLink, index) => (
              <>
                {/* TODO(backstage-codemod): verify nonstandard list row manually */}
                <ListItem key={index} button>
                  <StyledBox clone>{pageLink}</StyledBox>
                </ListItem>
              </>
            ))}
          </List>
        </Popover>
      </>
    </Fragment>
  );
}
