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

import { consumePagesInBatches } from './pageBatchConsumer';

/** Creates an AsyncIterable from a fixed array of pages for testing. */
async function* makeSource<T>(pages: T[][]): AsyncGenerator<T[]> {
  for (const page of pages) {
    yield page;
  }
}

/** Creates an AsyncIterable that records each next() call in a log array. */
function makeTrackedSource<T>(
  pages: T[][],
  log: string[],
): AsyncIterable<T[]> {
  let index = 0;
  return {
    [Symbol.asyncIterator]() {
      return {
        async next() {
          if (index >= pages.length) {
            return { value: undefined as any, done: true as const };
          }
          log.push(`next:${index}`);
          const value = pages[index++];
          return { value, done: false as const };
        },
        async return() {
          return { value: undefined as any, done: true as const };
        },
      };
    },
  };
}

describe('consumePagesInBatches', () => {
  describe('invalid batchSize', () => {
    it('rejects batchSize of zero with RangeError before reading source', async () => {
      const log: string[] = [];
      await expect(
        consumePagesInBatches(makeTrackedSource([[1, 2]], log), 0, async () => {
          log.push('write');
        }),
      ).rejects.toThrow(RangeError);
      expect(log).toHaveLength(0);
    });

    it('rejects negative batchSize with RangeError before reading source', async () => {
      const log: string[] = [];
      await expect(
        consumePagesInBatches(
          makeTrackedSource([[1, 2]], log),
          -1,
          async () => {
            log.push('write');
          },
        ),
      ).rejects.toThrow(RangeError);
      expect(log).toHaveLength(0);
    });

    it('rejects fractional batchSize with RangeError before reading source', async () => {
      const log: string[] = [];
      await expect(
        consumePagesInBatches(
          makeTrackedSource([[1, 2]], log),
          0.5,
          async () => {
            log.push('write');
          },
        ),
      ).rejects.toThrow(RangeError);
      expect(log).toHaveLength(0);
    });

    it('error message includes the invalid value', async () => {
      await expect(
        consumePagesInBatches(makeSource([]), -3, async () => {}),
      ).rejects.toThrow(/-3/);
    });
  });

  describe('ordering and batching', () => {
    it('produces ordered non-overlapping batches no larger than batchSize', async () => {
      const pages = [[1, 2, 3, 4, 5]];
      const batches: number[][] = [];

      const summary = await consumePagesInBatches(
        makeSource(pages),
        2,
        async batch => {
          batches.push([...batch]);
        },
      );

      expect(batches).toEqual([[1, 2], [3, 4], [5]]);
      expect(summary).toEqual({ pagesRead: 1, batchesWritten: 3, itemsWritten: 5 });
    });

    it('handles multiple pages each split into multiple batches', async () => {
      const pages = [
        [10, 20, 30],
        [40, 50, 60, 70],
      ];
      const batches: number[][] = [];

      const summary = await consumePagesInBatches(
        makeSource(pages),
        2,
        async batch => {
          batches.push([...batch]);
        },
      );

      expect(batches).toEqual([[10, 20], [30], [40, 50], [60, 70]]);
      expect(summary).toEqual({
        pagesRead: 2,
        batchesWritten: 4,
        itemsWritten: 7,
      });
    });

    it('handles batchSize larger than a page', async () => {
      const pages = [[1, 2, 3]];
      const batches: number[][] = [];

      const summary = await consumePagesInBatches(
        makeSource(pages),
        10,
        async batch => {
          batches.push([...batch]);
        },
      );

      expect(batches).toEqual([[1, 2, 3]]);
      expect(summary).toEqual({ pagesRead: 1, batchesWritten: 1, itemsWritten: 3 });
    });

    it('handles batchSize exactly equal to page length', async () => {
      const pages = [[1, 2, 3]];
      const batches: number[][] = [];

      const summary = await consumePagesInBatches(
        makeSource(pages),
        3,
        async batch => {
          batches.push([...batch]);
        },
      );

      expect(batches).toEqual([[1, 2, 3]]);
      expect(summary).toEqual({ pagesRead: 1, batchesWritten: 1, itemsWritten: 3 });
    });

    it('returns zero summary when source is empty', async () => {
      const summary = await consumePagesInBatches(
        makeSource([]),
        2,
        async () => {},
      );
      expect(summary).toEqual({ pagesRead: 0, batchesWritten: 0, itemsWritten: 0 });
    });
  });

  describe('empty pages', () => {
    it('does not invoke writeBatch for an empty page', async () => {
      const writeCalls: number[] = [];
      const pages: number[][] = [[], [1, 2]];

      const summary = await consumePagesInBatches(
        makeSource(pages),
        2,
        async batch => {
          writeCalls.push(batch[0]);
        },
      );

      expect(writeCalls).toEqual([1]);
      expect(summary).toEqual({ pagesRead: 2, batchesWritten: 1, itemsWritten: 2 });
    });

    it('continues to subsequent pages after an empty page', async () => {
      const batches: number[][] = [];
      const pages: number[][] = [[1], [], [2]];

      await consumePagesInBatches(makeSource(pages), 10, async batch => {
        batches.push([...batch]);
      });

      expect(batches).toEqual([[1], [2]]);
    });
  });

  describe('no read-ahead (delayed writer)', () => {
    it('does not request next page until all batches from current page are acknowledged', async () => {
      const sequence: string[] = [];

      // Two pages of 4 items; batchSize=2 → 2 writes per page
      const pages = [
        [1, 2, 3, 4],
        [5, 6, 7, 8],
      ];

      const source: AsyncIterable<number[]> = {
        [Symbol.asyncIterator]() {
          let index = 0;
          return {
            async next() {
              if (index >= pages.length) {
                return { value: undefined as any, done: true as const };
              }
              sequence.push(`next:${index}`);
              const value = pages[index++];
              return { value, done: false as const };
            },
            async return() {
              return { value: undefined as any, done: true as const };
            },
          };
        },
      };

      await consumePagesInBatches(source, 2, async (batch, ctx) => {
        sequence.push(`write-start:${ctx.batchIndex}`);
        // Simulate async work with a promise that resolves on the next tick
        await new Promise<void>(resolve => setImmediate(resolve));
        sequence.push(`write-end:${ctx.batchIndex}`);
      });

      // Page 0 request must come before any write-start:0
      expect(sequence.indexOf('next:0')).toBeLessThan(
        sequence.indexOf('write-start:0'),
      );
      // All writes for page 0 (batches 0 and 1) must finish before page 1 is requested
      const page1RequestIndex = sequence.indexOf('next:1');
      expect(sequence.indexOf('write-end:0')).toBeLessThan(page1RequestIndex);
      expect(sequence.indexOf('write-end:1')).toBeLessThan(page1RequestIndex);
      // Page 1 writes come after page 1 request
      expect(page1RequestIndex).toBeLessThan(
        sequence.indexOf('write-start:2'),
      );
    });
  });

  describe('abort semantics', () => {
    it('performs zero source reads and zero writes when signal is already aborted', async () => {
      const log: string[] = [];
      const controller = new AbortController();
      controller.abort();

      const summary = await consumePagesInBatches(
        makeTrackedSource([[1, 2]], log),
        1,
        async () => {
          log.push('write');
        },
        controller.signal,
      );

      expect(log).toHaveLength(0);
      expect(summary).toEqual({ pagesRead: 0, batchesWritten: 0, itemsWritten: 0 });
    });

    it('stops before next source page when aborted after first acknowledgement', async () => {
      const controller = new AbortController();
      const writtenBatches: number[][] = [];
      let nextCallCount = 0;

      const source: AsyncIterable<number[]> = {
        [Symbol.asyncIterator]() {
          const pages = [[1, 2], [3, 4]];
          let index = 0;
          return {
            async next() {
              if (index >= pages.length) {
                return { value: undefined as any, done: true as const };
              }
              nextCallCount++;
              const value = pages[index++];
              return { value, done: false as const };
            },
            async return() {
              return { value: undefined as any, done: true as const };
            },
          };
        },
      };

      await consumePagesInBatches(
        source,
        2,
        async batch => {
          writtenBatches.push([...batch]);
          // Abort after the first batch is acknowledged
          controller.abort();
        },
        controller.signal,
      );

      // Only the first batch was written and only the first page was requested
      expect(writtenBatches).toEqual([[1, 2]]);
      expect(nextCallCount).toBe(1);
    });

    it('passes AbortSignal to writeBatch so in-flight operations can observe cancellation', async () => {
      const controller = new AbortController();
      let receivedSignal: AbortSignal | undefined;

      await consumePagesInBatches(
        makeSource([[1, 2]]),
        2,
        async (_, ctx) => {
          receivedSignal = ctx.signal;
        },
        controller.signal,
      );

      expect(receivedSignal).toBe(controller.signal);
    });

    it('performs no subsequent handoff when signal aborted during write', async () => {
      const controller = new AbortController();
      const writtenBatches: number[][] = [];
      let nextCallCount = 0;

      const source: AsyncIterable<number[]> = {
        [Symbol.asyncIterator]() {
          const pages = [[1, 2, 3, 4]];
          let index = 0;
          return {
            async next() {
              if (index >= pages.length) {
                return { value: undefined as any, done: true as const };
              }
              nextCallCount++;
              const value = pages[index++];
              return { value, done: false as const };
            },
            async return() {
              return { value: undefined as any, done: true as const };
            },
          };
        },
      };

      await consumePagesInBatches(
        source,
        2,
        async (batch, ctx) => {
          writtenBatches.push([...batch]);
          // Abort during the first write; second batch must not be written
          ctx.signal?.dispatchEvent(new Event('abort'));
          controller.abort();
        },
        controller.signal,
      );

      // The write that triggered the abort resolved; no further writes
      expect(writtenBatches).toHaveLength(1);
      expect(writtenBatches[0]).toEqual([1, 2]);
      // No second source page was requested (single page source)
      expect(nextCallCount).toBe(1);
    });
  });

  describe('error propagation', () => {
    it('rejects when writer rejects on the second batch, with no third batch or next page', async () => {
      const writeError = new Error('write-fail');
      let batchCallCount = 0;
      let nextCallCount = 0;

      const source: AsyncIterable<number[]> = {
        [Symbol.asyncIterator]() {
          const pages = [[1, 2, 3, 4], [5, 6]];
          let index = 0;
          return {
            async next() {
              if (index >= pages.length) {
                return { value: undefined as any, done: true as const };
              }
              nextCallCount++;
              const value = pages[index++];
              return { value, done: false as const };
            },
            async return() {
              return { value: undefined as any, done: true as const };
            },
          };
        },
      };

      await expect(
        consumePagesInBatches(source, 2, async (_batch, ctx) => {
          batchCallCount++;
          if (ctx.batchIndex === 1) {
            throw writeError;
          }
        }),
      ).rejects.toBe(writeError);

      // Exactly two batches attempted (batch 0 succeeded, batch 1 threw)
      expect(batchCallCount).toBe(2);
      // Only the first source page was requested (the error stops advancement)
      expect(nextCallCount).toBe(1);
    });

    it('propagates source error without calling writer again', async () => {
      const sourceError = new Error('source-fail');
      let writeCallCount = 0;

      const failingSource: AsyncIterable<number[]> = {
        [Symbol.asyncIterator]() {
          return {
            async next() {
              throw sourceError;
            },
            async return() {
              return { value: undefined as any, done: true as const };
            },
          };
        },
      };

      await expect(
        consumePagesInBatches(failingSource, 2, async () => {
          writeCallCount++;
        }),
      ).rejects.toBe(sourceError);

      expect(writeCallCount).toBe(0);
    });

    it('propagates writer error identity without wrapping', async () => {
      class CustomError extends Error {}
      const originalError = new CustomError('custom');

      await expect(
        consumePagesInBatches(makeSource([[1]]), 1, async () => {
          throw originalError;
        }),
      ).rejects.toBeInstanceOf(CustomError);
    });
  });

  describe('context fields', () => {
    it('provides correct batchIndex and pageIndex in context', async () => {
      const contexts: Array<{ batchIndex: number; pageIndex: number }> = [];
      const pages = [[1, 2, 3], [4, 5]];

      await consumePagesInBatches(makeSource(pages), 2, async (_, ctx) => {
        contexts.push({ batchIndex: ctx.batchIndex, pageIndex: ctx.pageIndex });
      });

      expect(contexts).toEqual([
        { batchIndex: 0, pageIndex: 0 },
        { batchIndex: 1, pageIndex: 0 },
        { batchIndex: 2, pageIndex: 1 },
      ]);
    });

    it('passes undefined signal when no signal is provided', async () => {
      let receivedSignal: AbortSignal | undefined = new AbortController().signal;

      await consumePagesInBatches(makeSource([[1]]), 1, async (_, ctx) => {
        receivedSignal = ctx.signal;
      });

      expect(receivedSignal).toBeUndefined();
    });
  });
});
