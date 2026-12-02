/*
 * Copyright 2022 The Backstage Authors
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
import { CatalogIcon, DocsIcon } from '@backstage/core-components';
import { useApi, useRouteRef } from '@backstage/core-plugin-api';
import {
  CATALOG_FILTER_EXISTS,
  catalogApiRef,
} from '@backstage/plugin-catalog-react';
import { searchPlugin, SearchType } from '@backstage/plugin-search';
import {
  SearchBar,
  SearchFilter,
  SearchResult,
  SearchResultPager,
  useSearch,
} from '@backstage/plugin-search-react';
import { TechDocsSearchResultListItem } from '@backstage/plugin-techdocs';
import { CatalogSearchResultListItem } from '@backstage/plugin-catalog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import { useCallback, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  RiArrowRightLine as ArrowForwardIcon,
  RiCloseLine as CloseIcon,
} from '@remixicon/react';
import { Button, ButtonIcon, Flex, Grid } from '@backstage/ui';
import styles from './SearchModal.module.css';

const rootRouteRef = searchPlugin.routes.root;

export const SearchModal = ({ toggleModal }: { toggleModal: () => void }) => {
  const navigate = useNavigate();
  const catalogApi = useApi(catalogApiRef);

  const { types } = useSearch();
  const searchRootRoute = useRouteRef(rootRouteRef)();
  const searchBarRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    searchBarRef?.current?.focus();
  });

  const handleSearchBarSubmit = useCallback(() => {
    toggleModal();
    const query = searchBarRef.current?.value ?? '';
    navigate(`${searchRootRoute}?query=${query}`);
  }, [navigate, toggleModal, searchRootRoute]);

  return (
    <>
      <DialogTitle>
        <Flex className={styles.dialogTitle} align="center" gap="2">
          <SearchBar
            className={styles.input}
            inputProps={{ ref: searchBarRef }}
            onSubmit={handleSearchBarSubmit}
          />
          <ButtonIcon
            icon={<CloseIcon />}
            variant="tertiary"
            size="medium"
            aria-label="close"
            onPress={toggleModal}
          />
        </Flex>
      </DialogTitle>
      <DialogContent>
        <Grid.Root columns={{ xs: '12' }} gap="4">
          <Grid.Item colSpan={{ xs: '12' }}>
            <SearchType.Tabs
              defaultValue="software-catalog"
              types={[
                { value: 'software-catalog', name: 'Software Catalog' },
                { value: 'techdocs', name: 'Documentation' },
                { value: 'tools', name: 'Tools' },
              ]}
            />
          </Grid.Item>
          <Grid.Item colSpan={{ xs: '12' }}>
            <Flex wrap="wrap" gap="4" align="center">
              {types.includes('techdocs') && (
                <SearchFilter.Select
                  className={styles.filter}
                  label="Entity"
                  name="name"
                  values={async () => {
                    const { items } = await catalogApi.getEntities({
                      fields: ['metadata.name', 'metadata.title'],
                      filter: {
                        'metadata.annotations.backstage.io/techdocs-ref':
                          CATALOG_FILTER_EXISTS,
                      },
                    });
                    const names = items.map(entity => ({
                      value: entity.metadata.name,
                      label: entity.metadata.title ?? entity.metadata.name,
                    }));
                    names.sort((a, b) => a.label.localeCompare(b.label));
                    return names;
                  }}
                />
              )}
              <SearchFilter.Select
                className={styles.filter}
                label="Kind"
                name="kind"
                values={['Component', 'Template']}
              />
              <SearchFilter.Select
                className={styles.filter}
                label="Lifecycle"
                name="lifecycle"
                values={['experimental', 'production']}
              />
              <Flex style={{ marginLeft: 'auto' }} justify="flex-end">
                <Button
                  variant="primary"
                  iconEnd={<ArrowForwardIcon />}
                  onPress={handleSearchBarSubmit}
                >
                  View Full Results
                </Button>
              </Flex>
            </Flex>
          </Grid.Item>
          <Grid.Item colSpan={{ xs: '12' }}>
            <SearchResult>
              <CatalogSearchResultListItem icon={<CatalogIcon />} />
              <TechDocsSearchResultListItem icon={<DocsIcon />} />
            </SearchResult>
          </Grid.Item>
        </Grid.Root>
      </DialogContent>
      <DialogActions className={styles.dialogActionsContainer}>
        <Grid.Root columns={{ xs: '12' }} gap="4">
          <Grid.Item colSpan={{ xs: '12' }}>
            <SearchResultPager />
          </Grid.Item>
        </Grid.Root>
      </DialogActions>
    </>
  );
};
