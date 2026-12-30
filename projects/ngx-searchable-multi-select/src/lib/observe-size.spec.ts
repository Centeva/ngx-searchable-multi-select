import { afterEach, describe, expect, it, vi } from 'vitest';
import { observeSize } from './observe-size';

describe('observeSize', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('does nothing and returns a no-op cleanup without ResizeObserver', () => {
    vi.stubGlobal('ResizeObserver', undefined);
    const stop = observeSize(document.createElement('div'), vi.fn());
    expect(() => stop()).not.toThrow();
  });

  it('reports resizes of the element and disconnects on cleanup', () => {
    let callback!: ResizeObserverCallback;
    const observe = vi.fn();
    const disconnect = vi.fn();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: ResizeObserverCallback) {
          callback = cb;
        }
        observe = observe;
        disconnect = disconnect;
      },
    );
    const el = document.createElement('div');
    const onResize = vi.fn();

    const stop = observeSize(el, onResize);
    const entry = { contentRect: { width: 120 } } as ResizeObserverEntry;
    callback([entry], {} as ResizeObserver);
    stop();

    expect(observe).toHaveBeenCalledWith(el);
    expect(onResize).toHaveBeenCalledWith(entry);
    expect(disconnect).toHaveBeenCalled();
  });

  it('ignores callbacks with no entries', () => {
    let callback!: ResizeObserverCallback;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: ResizeObserverCallback) {
          callback = cb;
        }
        observe() {}
        disconnect() {}
      },
    );
    const onResize = vi.fn();
    observeSize(document.createElement('div'), onResize);
    callback([], {} as ResizeObserver);
    expect(onResize).not.toHaveBeenCalled();
  });
});
