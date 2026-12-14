/**
 * The app logo for reports: the same shapes as public/favicon.svg (a test
 * guards that). The PDF draws the shapes; Markdown embeds them as an image.
 *
 * @module export/logo
 */

export const LOGO_SIZE = 32;

export const LOGO_RECTS = [
  { x: 0,  y: 0, w: 32, h: 32, r: 6, fill: '#061528' },
  { x: 4,  y: 7, w: 10, h: 18, r: 2, fill: '#D8A97D' },
  { x: 18, y: 7, w: 10, h: 18, r: 2, fill: '#FFFFFF' }
];

export const logoDataUrl = () => {
  const rects = LOGO_RECTS.map((r) =>
    `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="${r.r}" fill="${r.fill}"/>`).join('');
  return `data:image/svg+xml;base64,${btoa(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${LOGO_SIZE} ${LOGO_SIZE}">${rects}</svg>`)}`;
};
