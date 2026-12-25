// Debounced saving (foundation plan §5): a burst of changes (dragging, resizing) becomes one write
// after `delayMs` of quiet. Writes never overlap, and flush() writes anything pending at once.
export interface DebouncedSaver<T> {
  /** Remember the latest full state and (re)start the quiet timer. */
  schedule(data: T): void;
  /** Write pending data now and wait for every write to finish. Call on quit and sign-out. */
  flush(): Promise<void>;
  /** True while data is waiting to be written. */
  readonly hasPending: boolean;
}

export interface DebouncedSaverOptions<T> {
  readonly write: (data: T) => Promise<void>;
  /** Called when a write fails. The next schedule() writes the full state again. */
  readonly onError: (error: unknown) => void;
  readonly delayMs?: number;
}

export function createDebouncedSaver<T>(options: DebouncedSaverOptions<T>): DebouncedSaver<T> {
  const delayMs = options.delayMs ?? 500;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pending: { data: T } | null = null;
  let chain: Promise<void> = Promise.resolve();

  const writeNow = (): Promise<void> => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    if (pending === null) return chain;
    const { data } = pending;
    pending = null;
    // Queue behind any write in progress so two writes never touch the file at once.
    chain = chain.then(() =>
      options.write(data).catch((error: unknown) => {
        options.onError(error);
      }),
    );
    return chain;
  };

  return {
    schedule(data) {
      pending = { data };
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(() => void writeNow(), delayMs);
    },
    flush: writeNow,
    get hasPending() {
      return pending !== null;
    },
  };
}
