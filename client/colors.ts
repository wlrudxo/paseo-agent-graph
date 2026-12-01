// Paseo v0.16.2 packages/app/src/styles/theme.ts statusDotRunning.
// The plugin theme adapter omits statusDotRunning and theme mode.
export function runningColor(surface: string): string {
  const hex = surface.replace('#', '');
  const channels = [0, 2, 4].map(offset => parseInt(hex.slice(offset, offset + 2), 16) / 255);
  const luminance = channels[0] * .2126 + channels[1] * .7152 + channels[2] * .0722;
  return luminance > .5 ? '#268ae0' : '#5caaf6';
}

export const questionRed = '#C92339';
