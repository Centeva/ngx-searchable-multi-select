export class ContainerScrollWatcher {
  private scrollEls: HTMLElement[] = [];
  private onScroll: () => void = () => {};
  private readonly handleScroll = () => this.onScroll();

  start(fieldEl: HTMLElement, onScroll: () => void): void {
    this.stop();
    this.onScroll = onScroll;
    // The page itself is left to the overlay's scroll strategy, which blocks it or closes the panel.
    const body = fieldEl.ownerDocument.body;
    for (let el: HTMLElement | null = fieldEl; el && el !== body; el = parentOf(el)) {
      if (!isScrollable(el)) continue;
      el.addEventListener('scroll', this.handleScroll);
      this.scrollEls.push(el);
    }
  }

  stop(): void {
    this.scrollEls.forEach(el => el.removeEventListener('scroll', this.handleScroll));
    this.scrollEls = [];
  }
}

function isScrollable(el: HTMLElement): boolean {
  const { overflowX, overflowY } = getComputedStyle(el);
  return [overflowX, overflowY].some(overflow => overflow === 'auto' || overflow === 'scroll');
}

function parentOf(el: HTMLElement): HTMLElement | null {
  if (el.parentElement) return el.parentElement;
  const root = el.parentNode;
  return root instanceof ShadowRoot ? (root.host as HTMLElement) : null;
}
