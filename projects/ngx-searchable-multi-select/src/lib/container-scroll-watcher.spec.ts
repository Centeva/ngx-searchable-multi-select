import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { ContainerScrollWatcher } from './container-scroll-watcher';

describe('ContainerScrollWatcher', () => {
  let outer: HTMLDivElement;
  let inner: HTMLDivElement;
  let plain: HTMLDivElement;
  let field: HTMLDivElement;
  let watcher: ContainerScrollWatcher;
  let onScroll: Mock<() => void>;

  beforeEach(() => {
    outer = document.createElement('div');
    outer.style.overflowY = 'auto';
    inner = document.createElement('div');
    inner.style.overflowX = 'scroll';
    plain = document.createElement('div');
    field = document.createElement('div');
    outer.appendChild(inner);
    inner.appendChild(plain);
    plain.appendChild(field);
    document.body.appendChild(outer);
    watcher = new ContainerScrollWatcher();
    onScroll = vi.fn();
  });

  afterEach(() => {
    watcher.stop();
    outer.remove();
  });

  it('calls onScroll when any scrolling ancestor scrolls', () => {
    watcher.start(field, onScroll);
    inner.dispatchEvent(new Event('scroll'));
    outer.dispatchEvent(new Event('scroll'));
    expect(onScroll).toHaveBeenCalledTimes(2);
  });

  it('does not listen on ancestors that do not scroll', () => {
    const addSpy = vi.spyOn(plain, 'addEventListener');
    watcher.start(field, onScroll);
    expect(addSpy).not.toHaveBeenCalled();
  });

  describe('when body counts as scrollable', () => {
    // Browsers compute overflow-y: auto for overflow-x: hidden; jsdom doesn't, so it is set by hand.
    beforeEach(() => Object.assign(document.body.style, { overflowX: 'hidden', overflowY: 'auto' }));
    afterEach(() => Object.assign(document.body.style, { overflowX: '', overflowY: '' }));

    it('leaves body to the overlay scroll strategy', () => {
      watcher.start(field, onScroll);
      document.body.dispatchEvent(new Event('scroll'));
      expect(onScroll).not.toHaveBeenCalled();
      outer.dispatchEvent(new Event('scroll'));
      expect(onScroll).toHaveBeenCalledTimes(1);
    });
  });

  it('removes every listener on stop', () => {
    watcher.start(field, onScroll);
    watcher.stop();
    inner.dispatchEvent(new Event('scroll'));
    outer.dispatchEvent(new Event('scroll'));
    expect(onScroll).not.toHaveBeenCalled();
  });

  it('does not double up listeners when started twice', () => {
    watcher.start(field, onScroll);
    watcher.start(field, onScroll);
    inner.dispatchEvent(new Event('scroll'));
    expect(onScroll).toHaveBeenCalledTimes(1);
  });

  it('uses the latest callback when started again', () => {
    const later = vi.fn();
    watcher.start(field, onScroll);
    watcher.start(field, later);
    inner.dispatchEvent(new Event('scroll'));
    expect(onScroll).not.toHaveBeenCalled();
    expect(later).toHaveBeenCalledTimes(1);
  });

  it('moves its listeners when started on a field in a different container', () => {
    const other = document.createElement('div');
    other.style.overflowY = 'auto';
    const otherField = document.createElement('div');
    other.appendChild(otherField);
    document.body.appendChild(other);
    watcher.start(field, onScroll);
    watcher.start(otherField, onScroll);
    inner.dispatchEvent(new Event('scroll'));
    expect(onScroll).not.toHaveBeenCalled();
    other.dispatchEvent(new Event('scroll'));
    expect(onScroll).toHaveBeenCalledTimes(1);
    other.remove();
  });

  it('keeps walking past a shadow root to the host’s scrolling ancestors', () => {
    const host = document.createElement('div');
    plain.appendChild(host);
    const shadowField = document.createElement('div');
    host.attachShadow({ mode: 'open' }).appendChild(shadowField);
    watcher.start(shadowField, onScroll);
    inner.dispatchEvent(new Event('scroll'));
    outer.dispatchEvent(new Event('scroll'));
    expect(onScroll).toHaveBeenCalledTimes(2);
  });
});
