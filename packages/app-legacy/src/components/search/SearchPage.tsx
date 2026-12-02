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

import {
  CatalogIcon,
  Content,
  DocsIcon,
  Header,
  Page,
  useSidebarPinState,
} from '@backstage/core-components';
import { configApiRef, useApi } from '@backstage/core-plugin-api';
import { CatalogSearchResultListItem } from '@backstage/plugin-catalog';
import {
  CATALOG_FILTER_EXISTS,
  catalogApiRef,
} from '@backstage/plugin-catalog-react';
import { SearchType } from '@backstage/plugin-search';
import {
  SearchBar,
  SearchFilter,
  SearchPagination,
  SearchResult,
  SearchResultPager,
  useSearch,
} from '@backstage/plugin-search-react';
import { TechDocsSearchResultListItem } from '@backstage/plugin-techdocs';
import { Grid } from '@backstage/ui';
import styles from './SearchPage.module.css';

const SearchPage = () => {
  const { isMobile } = useSidebarPinState();
  const { types } = useSearch();
  const catalogApi = useApi(catalogApiRef);
  const configApi = useApi(configApiRef);

  return (
    <Page themeId="home">
      {!isMobile && <Header title="Search" />}
      <Content>
        <Grid.Root columns={{ xs: '12' }} gap="4">
          <Grid.Item colSpan={{ xs: '12' }}>
            <SearchBar debounceTime={100} />
          </Grid.Item>
          {!isMobile && (
            <Grid.Item colSpan={{ xs: '12', md: '3' }}>
              <SearchType.Accordion
                name="Result type"
                defaultValue={configApi.getOptionalString('search.defaultType')}
                showCounts
                types={[
                  {
                    value: 'software-catalog',
                    name: 'Software Catalog',
                    icon: <CatalogIcon />,
                  },
                  {
                    value: 'techdocs',
                    name: 'Documentation',
                    icon: <DocsIcon />,
                  },
                ]}
              />
              <div className={styles.filters}>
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
              </div>
            </Grid.Item>
          )}
          <Grid.Item colSpan={{ xs: '12', md: '9' }}>
            <SearchPagination />
            <SearchResult>
              <CatalogSearchResultListItem icon={<CatalogIcon />} />
              <TechDocsSearchResultListItem icon={<DocsIcon />} />
            </SearchResult>
            <SearchResultPager />
          </Grid.Item>
        </Grid.Root>
      </Content>
    </Page>
  );
};

export const searchPage = <SearchPage />;
