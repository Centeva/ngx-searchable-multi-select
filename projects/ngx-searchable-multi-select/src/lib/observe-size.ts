export function observeSize(el: Element, onResize: (entry: ResizeObserverEntry) => void): () => void {
  if (typeof ResizeObserver === 'undefined') return () => {};
  const observer = new ResizeObserver(entries => {
    if (entries[0]) onResize(entries[0]);
  });
  observer.observe(el);
  return () => observer.disconnect();
}
