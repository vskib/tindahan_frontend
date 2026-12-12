/** A tapped product swings from its hook, so the cashier sees which one was added. */
export const sway = (tile) => {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  tile.animate?.([{ rotate: '0deg' }, { rotate: '-2.5deg' }, { rotate: '1.5deg' }, { rotate: '0deg' }], { duration: 320, easing: 'ease-out' });
};
