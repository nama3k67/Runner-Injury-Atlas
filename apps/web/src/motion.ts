/** The device asks for less motion. For what script moves; styles.css stops the CSS transitions. */
export const reducedMotion = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Makes a change with the CSS transitions inside `root` off, so that it is in place on return. */
export const atOnce = (root: HTMLElement, change: () => void) => {
  root.dataset.switching = '';
  change();
  void root.offsetHeight; // Applies the new styles now, before transitions are allowed again.
  delete root.dataset.switching;
};
