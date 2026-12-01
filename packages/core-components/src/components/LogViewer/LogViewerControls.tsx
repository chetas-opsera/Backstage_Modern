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

import { KeyboardEvent } from 'react';
import { useTranslationRef } from '@backstage/core-plugin-api/alpha';
import IconButton from '@material-ui/core/IconButton';
import TextField from '@material-ui/core/TextField';

import { coreComponentsTranslationRef } from '../../translation';
import { LogViewerSearch } from './useLogViewerSearch';
import {
  RiArrowLeftSLine as ChevronLeftIcon,
  RiArrowRightSLine as ChevronRightIcon,
  RiDownloadLine as GetApp,
  RiFileCopyLine as FileCopyIcon,
  RiFilterLine as FilterListIcon,
} from '@remixicon/react';
import { Text, ButtonIcon, Tooltip, TooltipTrigger } from '@backstage/ui';

export interface LogViewerControlsProps extends LogViewerSearch {
  onDownloadLog?: () => void;
  onCopyLog?: () => void;
}

export function LogViewerControls(props: LogViewerControlsProps) {
  const { t } = useTranslationRef(coreComponentsTranslationRef);
  const { resultCount, resultIndexStep, toggleShouldFilter } = props;
  const resultIndex = props.resultIndex ?? 0;

  const handleKeyPress = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      if (event.metaKey || event.ctrlKey || event.altKey) {
        toggleShouldFilter();
      } else {
        resultIndexStep(event.shiftKey);
      }
    }
  };

  return (
    <>
      {resultCount !== undefined && (
        <>
          <>
            {/* TODO(backstage-codemod): verify ButtonIcon accessibility manually */}
            <IconButton size="small" onClick={() => resultIndexStep(true)}>
              <ChevronLeftIcon />
            </IconButton>
          </>
          <Text as="p">
            {Math.min(resultIndex + 1, resultCount)}/{resultCount}
          </Text>
          <>
            {/* TODO(backstage-codemod): verify ButtonIcon accessibility manually */}
            <IconButton size="small" onClick={() => resultIndexStep()}>
              <ChevronRightIcon />
            </IconButton>
          </>
        </>
      )}
      <>
        {/* TODO(backstage-codemod): finish TextField migration manually (variant) */}
        <TextField
          size="small"
          variant="standard"
          placeholder={t('logViewer.searchField.placeholder')}
          value={props.searchInput}
          onKeyPress={handleKeyPress}
          onChange={e => props.setSearchInput(e.target.value)}
        />
      </>
      <>
        {/* TODO(backstage-codemod): verify ButtonIcon accessibility manually */}
        <IconButton size="small" onClick={toggleShouldFilter}>
          {props.shouldFilter ? (
            <FilterListIcon color="primary" />
          ) : (
            <FilterListIcon color="disabled" />
          )}
        </IconButton>
      </>
      {Boolean(props?.onCopyLog) ? (
        <TooltipTrigger>
          <ButtonIcon
            icon={<FileCopyIcon />}
            variant="tertiary"
            size="small"
            aria-label={t('logViewer.copyBtn.tooltip')}
            onPress={props.onCopyLog}
          />
          <Tooltip>logViewer.copyBtn.tooltip</Tooltip>
        </TooltipTrigger>
      ) : null}
      {Boolean(props?.onDownloadLog) ? (
        <TooltipTrigger>
          <ButtonIcon
            icon={<GetApp />}
            variant="tertiary"
            size="small"
            aria-label={t('logViewer.downloadBtn.tooltip')}
            onPress={props.onDownloadLog}
          />
          <Tooltip>logViewer.downloadBtn.tooltip</Tooltip>
        </TooltipTrigger>
      ) : null}
    </>
  );
}
