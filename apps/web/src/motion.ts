/** The device asks for less motion. For what script moves; styles.css stops the CSS transitions. */
export const reducedMotion = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
