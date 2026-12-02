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
import { makeStyles } from '@material-ui/core/styles';

import { useContext, useState } from 'react';
import { resolvePath, useLocation, useResolvedPath } from 'react-router-dom';
import Tooltip from '@material-ui/core/Tooltip';
import { Link } from '../../components/Link';
import { IconComponent } from '@backstage/core-plugin-api';
import classnames from 'classnames';

import { SidebarItemWithSubmenuContext } from './config';
import { isLocationMatch } from './utils';
import Box from '@material-ui/core/Box';
import {
  RiArrowDownSLine as ArrowDropDownIcon,
  RiArrowUpSLine as ArrowDropUpIcon,
} from '@remixicon/react';
import { Text, Button } from '@backstage/ui';

/** @public */
export type SidebarSubmenuItemClassKey =
  | 'item'
  | 'itemContainer'
  | 'selected'
  | 'label'
  | 'subtitle'
  | 'dropdownArrow'
  | 'dropdown'
  | 'dropdownItem'
  | 'textContent';

// TODO(backstage-codemod): migrate dynamic JSS rule to CSS Modules manually
const useStyles = makeStyles(
  theme => ({
    item: {
      height: 48,
      width: '100%',
      '&:hover': {
        background:
          theme.palette.navigation.navItem?.hoverBackground || '#6f6f6f',
        color: theme.palette.navigation.selectedColor,
      },
      display: 'flex',
      alignItems: 'center',
      color: theme.palette.navigation.color,
      padding: theme.spacing(2.5),
      cursor: 'pointer',
      position: 'relative',
      background: 'none',
      border: 'none',
    },
    itemContainer: {
      width: '100%',
    },
    selected: {
      background: '#6f6f6f',
      color: theme.palette.common.white,
    },
    label: {
      margin: theme.spacing(1.75),
      marginLeft: theme.spacing(1),
      fontSize: theme.typography.body2.fontSize,
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      'text-overflow': 'ellipsis',
      lineHeight: 1.5,
    },
    subtitle: {
      fontSize: 10,
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      'text-overflow': 'ellipsis',
    },
    dropdownArrow: {
      position: 'absolute',
      right: 21,
    },
    dropdown: {
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'end',
    },
    dropdownItem: {
      width: '100%',
      padding: '10px 0 10px 0',
      '&:hover': {
        background:
          theme.palette.navigation.navItem?.hoverBackground || '#6f6f6f',
        color: theme.palette.navigation.selectedColor,
      },
    },
    dropdownButton: {
      textTransform: 'none',
      justifyContent: 'flex-start',
    },
    textContent: {
      color: theme.palette.navigation.color,
      paddingLeft: theme.spacing(4),
      paddingRight: theme.spacing(1),
      fontSize: theme.typography.body2.fontSize,
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      'text-overflow': 'ellipsis',
    },
  }),
  { name: 'BackstageSidebarSubmenuItem' },
);

/**
 * Clickable item displayed when submenu item is clicked.
 * title: Text content of item
 * to: Path to navigate to when item is clicked
 *
 * @public
 */
export type SidebarSubmenuItemDropdownItem = {
  title: string;
  to: string;
};
/**
 * Holds submenu item content.
 *
 * @remarks
 * title: Text content of submenu item
 * subtitle: A subtitle displayed under the main title
 * to: Path to navigate to when item is clicked
 * icon: Icon displayed on the left of text content
 * dropdownItems: Optional array of dropdown items displayed when submenu item is clicked.
 *
 * @public
 */
export type SidebarSubmenuItemProps = {
  title: string;
  subtitle?: string;
  to?: string;
  icon?: IconComponent;
  dropdownItems?: SidebarSubmenuItemDropdownItem[];
  exact?: boolean;
  initialShowDropdown?: boolean;
};

/**
 * Item used inside a submenu within the sidebar.
 *
 * @public
 */
export const SidebarSubmenuItem = (props: SidebarSubmenuItemProps) => {
  const { title, subtitle, to, icon: Icon, dropdownItems, exact } = props;
  const classes = useStyles();
  const { setIsHoveredOn } = useContext(SidebarItemWithSubmenuContext);
  const closeSubmenu = () => {
    setIsHoveredOn(false);
  };
  const toLocation = useResolvedPath(to ?? '');
  const currentLocation = useLocation();
  let isActive = isLocationMatch(currentLocation, toLocation, exact);

  const [showDropDown, setShowDropDown] = useState(
    props.initialShowDropdown ?? false,
  );
  const handleClickDropdown = () => {
    setShowDropDown(!showDropDown);
  };
  if (dropdownItems !== undefined) {
    dropdownItems.some(item => {
      const resolvedPath = resolvePath(item.to);
      isActive = isLocationMatch(currentLocation, resolvedPath, exact);
      return isActive;
    });
    return (
      <>
        {/* TODO(backstage-codemod): verify BUI layout mapping manually */}
        <Box className={classes.itemContainer}>
          <>
            {/* TODO(backstage-codemod): finish tooltip migration manually */}
            <Tooltip title={title} enterDelay={500} enterNextDelay={500}>
              <Button
                variant="tertiary"
                size="medium"
                onPress={handleClickDropdown}
                role="button"
                onTouchStart={e => e.stopPropagation()}
                className={classnames(
                  classes.item,
                  classes.dropdownButton,
                  isActive ? classes.selected : undefined,
                )}
              >
                {Icon && <Icon fontSize="small" />}
                <Text
                  variant="title-x-small"
                  as="span"
                  className={classes.label}
                >
                  {title}
                  <br />
                  {subtitle && (
                    <Typography
                      variant="caption"
                      component="span"
                      className={classes.subtitle}
                    >
                      {subtitle}
                    </Typography>
                  )}
                </Text>
                {showDropDown ? (
                  <ArrowDropUpIcon className={classes.dropdownArrow} />
                ) : (
                  <ArrowDropDownIcon className={classes.dropdownArrow} />
                )}
              </Button>
            </Tooltip>
          </>
          {dropdownItems && showDropDown && (
            <Box className={classes.dropdown}>
              {dropdownItems.map((object, key) => (
                <>
                  {/* TODO(backstage-codemod): finish tooltip migration manually */}
                  <Tooltip
                    key={key}
                    title={object.title}
                    enterDelay={500}
                    enterNextDelay={500}
                  >
                    <Link
                      to={object.to}
                      underline="none"
                      className={classes.dropdownItem}
                      onClick={closeSubmenu}
                      onTouchStart={e => e.stopPropagation()}
                    >
                      <Text as="span" className={classes.textContent}>
                        {object.title}
                      </Text>
                    </Link>
                  </Tooltip>
                </>
              ))}
            </Box>
          )}
        </Box>
      </>
    );
  }

  return (
    <>
      {/* TODO(backstage-codemod): verify BUI layout mapping manually */}
      <Box className={classes.itemContainer}>
        <>
          {/* TODO(backstage-codemod): finish tooltip migration manually */}
          <Tooltip title={title} enterDelay={500} enterNextDelay={500}>
            <Link
              to={to!}
              underline="none"
              className={classnames(
                classes.item,
                isActive ? classes.selected : undefined,
              )}
              onClick={closeSubmenu}
              onTouchStart={e => e.stopPropagation()}
            >
              {Icon && <Icon fontSize="small" />}
              <Text variant="title-x-small" as="span" className={classes.label}>
                {title}
                <br />
                {subtitle && (
                  <Typography
                    variant="caption"
                    component="span"
                    className={classes.subtitle}
                  >
                    {subtitle}
                  </Typography>
                )}
              </Text>
            </Link>
          </Tooltip>
        </>
      </Box>
    </>
  );
};
