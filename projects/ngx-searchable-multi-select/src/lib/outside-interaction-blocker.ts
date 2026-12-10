export type OutsideInteractionBlockerOptions = {
  isInside: (target: Node) => boolean;
  allowsScroll: (target: Node) => boolean;
  onOutsideClick: () => void;
};

export type ZoneLike = {
  runOutsideAngular: <T>(fn: () => T) => T;
  run: <T>(fn: () => T) => T;
};

const SCROLL_EVENTS = ['wheel', 'touchmove'] as const;
const PRESS_EVENTS = ['pointerdown', 'mousedown', 'click'] as const;
const LISTENER_OPTIONS: AddEventListenerOptions = { capture: true, passive: false };

// Does what a transparent backdrop would, without covering the field, so its search text stays clickable.
export class OutsideInteractionBlocker {
  private options: OutsideInteractionBlockerOptions | null = null;
  private pressStartedInside = false;
  private readonly blockScroll = (event: Event) => {
    if ((event as WheelEvent).ctrlKey || ((event as TouchEvent).touches?.length ?? 0) > 1) return;
    const target = realTarget(event);
    if (!target || !this.options?.allowsScroll(target)) event.preventDefault();
  };
  private readonly blockPress = (event: Event) => {
    if ((event as MouseEvent).button !== 0) return;
    const inside = this.isInside(event);
    if (event.type === 'click') {
      // Like the CDK's outside-click check: a press that began inside and was released outside is not an outside click.
      const startedInside = this.pressStartedInside;
      this.pressStartedInside = false;
      if (inside || startedInside) return;
    } else {
      this.pressStartedInside = inside;
      if (inside) return;
    }
    event.stopPropagation();
    // Cancelling pointerdown would suppress the mousedown, whose default is what moves focus and starts text selection.
    if (event.type !== 'pointerdown') event.preventDefault();
    if (event.type === 'click') this.notifyOutsideClick();
  };

  constructor(
    private readonly document: Document,
    private readonly zone: ZoneLike = { runOutsideAngular: fn => fn(), run: fn => fn() },
  ) {}

  get active(): boolean {
    return !!this.options;
  }

  start(options: OutsideInteractionBlockerOptions): void {
    const wasStarted = !!this.options;
    this.options = options;
    if (wasStarted) return;
    this.pressStartedInside = false;
    this.zone.runOutsideAngular(() => {
      const add = nativeListenerMethod(this.document, 'addEventListener');
      SCROLL_EVENTS.forEach(type => add.call(this.document, type, this.blockScroll, LISTENER_OPTIONS));
      PRESS_EVENTS.forEach(type => add.call(this.document, type, this.blockPress, LISTENER_OPTIONS));
    });
  }

  stop(): void {
    if (!this.options) return;
    this.options = null;
    const remove = nativeListenerMethod(this.document, 'removeEventListener');
    SCROLL_EVENTS.forEach(type => remove.call(this.document, type, this.blockScroll, LISTENER_OPTIONS));
    PRESS_EVENTS.forEach(type => remove.call(this.document, type, this.blockPress, LISTENER_OPTIONS));
  }

  private notifyOutsideClick(): void {
    const onOutsideClick = this.options?.onOutsideClick;
    if (onOutsideClick) this.zone.run(onOutsideClick);
  }

  private isInside(event: Event): boolean {
    const target = realTarget(event);
    return !!target && !!this.options?.isInside(target);
  }
}

// composedPath()[0] is the real target inside an open shadow root; event.target is retargeted to the host by now.
function realTarget(event: Event): Node | null {
  const target = event.composedPath()[0] ?? event.target;
  return target instanceof Node ? target : null;
}

// zone.js funnels every listener for one (target, type, capture) through a single native listener created with the
// first registration's options; the CDK registers a passive capture mousedown first, which would leave ours unable to cancel.
function nativeListenerMethod<K extends 'addEventListener' | 'removeEventListener'>(
  target: EventTarget,
  name: K,
): EventTarget[K] {
  const unpatched = (target as unknown as Record<string, EventTarget[K] | undefined>)[`__zone_symbol__${name}`];
  return unpatched ?? target[name];
}
