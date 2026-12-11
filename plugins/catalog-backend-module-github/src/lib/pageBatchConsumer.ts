/*
 * Copyright 2026 The Backstage Authors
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

/**
 * Context passed to the writeBatch callback on each invocation.
 *
 * @internal
 */
export type WriteBatchContext = {
  /**
   * The AbortSignal that was passed to consumePagesInBatches, if any.
   * In-flight asynchronous writers can observe cancellation through this
   * signal.
   */
  signal: AbortSignal | undefined;
  /**
   * Zero-based index of this batch across the entire consumption run.
   */
  batchIndex: number;
  /**
   * Zero-based index of the source page from which this batch was sliced.
   */
  pageIndex: number;
};

/**
 * Summary returned by consumePagesInBatches when traversal completes normally
 * or is stopped by an abort.
 *
 * @internal
 */
export type ConsumptionSummary = {
  /** Number of source pages that were read from the iterator. */
  pagesRead: number;
  /** Number of batches that were passed to the writer. */
  batchesWritten: number;
  /** Total number of items written across all batches. */
  itemsWritten: number;
};

/**
 * Consumes an async iterable of pages by splitting each page into ordered
 * batches of at most batchSize items and awaiting each writeBatch call before
 * advancing to the next batch or requesting the next source page.
 *
 * The consumer retains at most one source page plus one outgoing batch at a
 * time and never prefetches the next page while a writer is pending, providing
 * deterministic backpressure for slow or failing consumers.
 *
 * AbortSignal is checked before each source advance and each writeBatch call,
 * and is forwarded to the writer so that in-flight async operations can
 * cooperate with cancellation. When the signal is already aborted before the
 * first source read, neither source nor writer is called and the returned
 * summary reflects zero activity.
 *
 * @param source - AsyncIterable that yields one page (array of items) per tick.
 * @param batchSize - Maximum number of items per batch; must be a positive
 *   integer.
 * @param writeBatch - Async callback invoked for each batch. Rejection stops
 *   traversal and propagates to the caller.
 * @param signal - Optional AbortSignal. Cancellation stops traversal before
 *   the next source advance or writer call.
 * @returns A summary of pages read, batches written, and items written.
 *
 * @internal
 */
export async function consumePagesInBatches<T>(
  source: AsyncIterable<T[]>,
  batchSize: number,
  writeBatch: (batch: T[], context: WriteBatchContext) => Promise<void>,
  signal?: AbortSignal,
): Promise<ConsumptionSummary> {
  if (!Number.isInteger(batchSize) || batchSize <= 0) {
    throw new RangeError(
      `batchSize must be a positive integer, got ${batchSize}`,
    );
  }

  let pagesRead = 0;
  let batchesWritten = 0;
  let itemsWritten = 0;

  const iter = source[Symbol.asyncIterator]();
  try {
    while (true) {
      // Check abort before requesting the next source page.
      if (signal?.aborted) {
        break;
      }

      const result = await iter.next();
      if (result.done) {
        break;
      }

      pagesRead++;
      const page = result.value;

      // Split the current page into ordered batches. Empty pages produce no
      // batches and no writeBatch calls, but traversal continues normally.
      for (let offset = 0; offset < page.length; offset += batchSize) {
        // Check abort before each writer call. If the signal was aborted while
        // the previous writer was pending, stop here without issuing another
        // write even if the writer resolved without error.
        if (signal?.aborted) {
          return { pagesRead, batchesWritten, itemsWritten };
        }

        const batch = page.slice(offset, offset + batchSize);

        await writeBatch(batch, {
          signal,
          batchIndex: batchesWritten,
          pageIndex: pagesRead - 1,
        });

        batchesWritten++;
        itemsWritten += batch.length;
      }
    }
  } finally {
    // Invoke the iterator's return path so that any underlying async resource
    // (e.g. an open network connection) is released even on early exit.
    await iter.return?.();
  }

  return { pagesRead, batchesWritten, itemsWritten };
}
