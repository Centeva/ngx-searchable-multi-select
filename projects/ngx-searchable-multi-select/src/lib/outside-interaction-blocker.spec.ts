import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { OutsideInteractionBlocker } from './outside-interaction-blocker';

describe('OutsideInteractionBlocker', () => {
  let inside: HTMLDivElement;
  let insideChild: HTMLSpanElement;
  let pane: HTMLDivElement;
  let outsideParent: HTMLDivElement;
  let outside: HTMLButtonElement;
  let blocker: OutsideInteractionBlocker;
  let onOutsideClick: Mock<() => void>;
  let start: () => void;

  const fire = (el: Element, event: Event) => {
    el.dispatchEvent(event);
    return event;
  };
  const wheel = (el: Element, init: WheelEventInit = {}) =>
    fire(el, new WheelEvent('wheel', { bubbles: true, cancelable: true, ...init }));
  // The blocker reads only the touch count, so a plain Event stands in for a TouchEvent.
  const touchmove = (el: Element, touches?: number) => {
    const event = new Event('touchmove', { bubbles: true, cancelable: true });
    if (touches !== undefined) Object.defineProperty(event, 'touches', { value: { length: touches } });
    return fire(el, event);
  };
  const pointerdown = (el: Element, button = 0) =>
    fire(el, new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button }));
  const mousedown = (el: Element, button = 0) =>
    fire(el, new MouseEvent('mousedown', { bubbles: true, cancelable: true, button }));
  const click = (el: Element) => fire(el, new MouseEvent('click', { bubbles: true, cancelable: true }));
  const seenByParent = (type: string, dispatch: (el: Element) => Event) => {
    const seen = vi.fn();
    outsideParent.addEventListener(type, seen);
    dispatch(outside);
    outsideParent.removeEventListener(type, seen);
    return seen.mock.calls.length > 0;
  };

  beforeEach(() => {
    inside = document.createElement('div');
    insideChild = document.createElement('span');
    pane = document.createElement('div');
    inside.append(insideChild, pane);
    outsideParent = document.createElement('div');
    outside = document.createElement('button');
    outsideParent.appendChild(outside);
    document.body.append(inside, outsideParent);
    blocker = new OutsideInteractionBlocker(document);
    onOutsideClick = vi.fn();
    start = () =>
      blocker.start({
        isInside: target => inside.contains(target),
        allowsScroll: target => pane.contains(target),
        onOutsideClick,
      });
  });

  afterEach(() => {
    blocker.stop();
    inside.remove();
    outsideParent.remove();
  });

  it('does nothing before it is started', () => {
    expect(wheel(outside).defaultPrevented).toBe(false);
    expect(seenByParent('click', click)).toBe(true);
    expect(onOutsideClick).not.toHaveBeenCalled();
  });

  it('prevents wheel and touchmove outside', () => {
    start();
    expect(wheel(outside).defaultPrevented).toBe(true);
    expect(touchmove(outside).defaultPrevented).toBe(true);
    expect(wheel(document.body).defaultPrevented).toBe(true);
  });

  it('leaves wheel and touchmove alone where scrolling is allowed', () => {
    start();
    expect(wheel(pane).defaultPrevented).toBe(false);
    expect(touchmove(pane).defaultPrevented).toBe(false);
  });

  it('prevents wheel and touchmove inside where scrolling is not allowed, so the container behind does not scroll', () => {
    start();
    expect(wheel(insideChild).defaultPrevented).toBe(true);
    expect(touchmove(insideChild).defaultPrevented).toBe(true);
  });

  it('leaves Ctrl + wheel alone so browser zoom still works', () => {
    start();
    expect(wheel(outside, { ctrlKey: true }).defaultPrevented).toBe(false);
  });

  it('leaves a two-finger touchmove alone so pinch-zoom still works', () => {
    start();
    expect(touchmove(outside, 2).defaultPrevented).toBe(false);
    expect(touchmove(outside, 1).defaultPrevented).toBe(true);
  });

  it('lets a click through without closing when its press started inside', () => {
    start();
    pointerdown(insideChild);
    mousedown(insideChild);
    expect(seenByParent('click', click)).toBe(true);
    expect(onOutsideClick).not.toHaveBeenCalled();
  });

  it('goes back to swallowing outside clicks after a press that started inside', () => {
    start();
    pointerdown(insideChild);
    mousedown(insideChild);
    click(outside);
    pointerdown(outside);
    mousedown(outside);
    expect(click(outside).defaultPrevented).toBe(true);
    expect(onOutsideClick).toHaveBeenCalledTimes(1);
  });

  it('leaves right and middle presses outside alone', () => {
    start();
    for (const button of [1, 2]) {
      expect(seenByParent('pointerdown', el => pointerdown(el, button))).toBe(true);
      expect(seenByParent('mousedown', el => mousedown(el, button))).toBe(true);
      expect(mousedown(outside, button).defaultPrevented).toBe(false);
    }
    expect(onOutsideClick).not.toHaveBeenCalled();
  });

  it('registers its listeners outside the Angular zone and calls onOutsideClick back inside it', () => {
    const calls: string[] = [];
    const add = vi.spyOn(document, 'addEventListener');
    const zone = {
      runOutsideAngular: <T>(fn: () => T): T => {
        calls.push('outside:start');
        const result = fn();
        calls.push(`outside:end:${add.mock.calls.length}`);
        return result;
      },
      run: <T>(fn: () => T): T => {
        calls.push('run');
        return fn();
      },
    };
    blocker = new OutsideInteractionBlocker(document, zone);
    blocker.start({
      isInside: () => false,
      allowsScroll: () => false,
      onOutsideClick: () => calls.push('onOutsideClick'),
    });
    expect(calls).toEqual(['outside:start', 'outside:end:5']);
    click(outside);
    expect(calls.slice(2)).toEqual(['run', 'onOutsideClick']);
    add.mockRestore();
  });

  it('goes around zone.js patching with non-passive listeners, so the CDK cannot make them passive first', () => {
    const zoneAdd = vi.fn();
    const zoneRemove = vi.fn();
    const zoneDocument = document as Document & Record<string, unknown>;
    zoneDocument['__zone_symbol__addEventListener'] = zoneAdd;
    zoneDocument['__zone_symbol__removeEventListener'] = zoneRemove;
    const add = vi.spyOn(document, 'addEventListener');
    const remove = vi.spyOn(document, 'removeEventListener');
    try {
      start();
      blocker.stop();
      const registered = ['wheel', 'touchmove', 'pointerdown', 'mousedown', 'click'].map(type => [
        type,
        expect.any(Function),
        { capture: true, passive: false },
      ]);
      expect(zoneAdd.mock.calls).toEqual(registered);
      expect(zoneRemove.mock.calls).toEqual(registered);
      expect(add).not.toHaveBeenCalled();
      expect(remove).not.toHaveBeenCalled();
    } finally {
      delete zoneDocument['__zone_symbol__addEventListener'];
      delete zoneDocument['__zone_symbol__removeEventListener'];
      add.mockRestore();
      remove.mockRestore();
    }
  });

  it('stops pointerdown, mousedown and click outside before they reach the target', () => {
    start();
    expect(seenByParent('pointerdown', pointerdown)).toBe(false);
    expect(seenByParent('mousedown', mousedown)).toBe(false);
    expect(seenByParent('click', click)).toBe(false);
  });

  it('prevents the default of mousedown and click outside', () => {
    start();
    expect(mousedown(outside).defaultPrevented).toBe(true);
    expect(click(outside).defaultPrevented).toBe(true);
  });

  // Cancelling pointerdown suppresses the mousedown that follows, and only mousedown's default reliably stops focus and text selection.
  it('does not cancel pointerdown outside, so the mousedown that follows still gets cancelled', () => {
    start();
    expect(pointerdown(outside).defaultPrevented).toBe(false);
  });

  it('calls onOutsideClick once per outside click, not on pointerdown or mousedown', () => {
    start();
    pointerdown(outside);
    mousedown(outside);
    expect(onOutsideClick).not.toHaveBeenCalled();
    click(outside);
    expect(onOutsideClick).toHaveBeenCalledTimes(1);
    click(outside);
    expect(onOutsideClick).toHaveBeenCalledTimes(2);
  });

  it('leaves pointer events inside alone', () => {
    start();
    const seen = vi.fn();
    inside.addEventListener('pointerdown', seen);
    inside.addEventListener('mousedown', seen);
    inside.addEventListener('click', seen);
    expect(pointerdown(insideChild).defaultPrevented).toBe(false);
    expect(mousedown(insideChild).defaultPrevented).toBe(false);
    expect(click(insideChild).defaultPrevented).toBe(false);
    expect(seen).toHaveBeenCalledTimes(3);
    expect(onOutsideClick).not.toHaveBeenCalled();
  });

  it('lets the rest of the gesture through once onOutsideClick stops it', () => {
    blocker.start({ isInside: () => false, allowsScroll: () => false, onOutsideClick: () => blocker.stop() });
    expect(seenByParent('click', click)).toBe(false);
    expect(seenByParent('click', click)).toBe(true);
  });

  it('removes every listener on stop', () => {
    start();
    blocker.stop();
    expect(wheel(outside).defaultPrevented).toBe(false);
    expect(touchmove(outside).defaultPrevented).toBe(false);
    expect(seenByParent('pointerdown', pointerdown)).toBe(true);
    expect(seenByParent('mousedown', mousedown)).toBe(true);
    expect(seenByParent('click', click)).toBe(true);
    expect(onOutsideClick).not.toHaveBeenCalled();
  });

  it('does not double up listeners when started twice', () => {
    start();
    start();
    click(outside);
    expect(onOutsideClick).toHaveBeenCalledTimes(1);
    blocker.stop();
    expect(wheel(outside).defaultPrevented).toBe(false);
    expect(seenByParent('click', click)).toBe(true);
  });

  it('uses the latest options when started again', () => {
    start();
    const later = vi.fn();
    blocker.start({ isInside: () => false, allowsScroll: () => false, onOutsideClick: later });
    click(insideChild);
    expect(onOutsideClick).not.toHaveBeenCalled();
    expect(later).toHaveBeenCalledTimes(1);
  });

  it('judges events from inside an open shadow root by their real target, not the host', () => {
    const host = document.createElement('div');
    const shadowChild = document.createElement('button');
    host.attachShadow({ mode: 'open' }).appendChild(shadowChild);
    document.body.appendChild(host);
    blocker.start({
      isInside: target => target === shadowChild,
      allowsScroll: target => target === shadowChild,
      onOutsideClick,
    });
    expect(click(shadowChild).defaultPrevented).toBe(false);
    expect(wheel(shadowChild).defaultPrevented).toBe(false);
    expect(onOutsideClick).not.toHaveBeenCalled();
    host.remove();
  });
});
