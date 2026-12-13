/**
 * Turn a tall box of an image a quarter turn, so vertical text can be measured
 * as a level line. Pure: no DOM or browser APIs.
 *
 * @module core/upright
 */

// Pixels kept round the box: the contrast reading looks 2 px past it.
const MARGIN = 2;

/**
 * @param {ImageData} imageData
 * @param {{x: number, y: number, w: number, h: number}} box
 * @returns {[{width: number, height: number, data: Uint8ClampedArray}, {x: number, y: number, w: number, h: number}]}
 *          the box and its margin turned clockwise, and where the box is in it
 */
export function uprightRegion(imageData, { x, y, w, h }) {
  const x1 = Math.max(0, x - MARGIN), y1 = Math.max(0, y - MARGIN);
  const x2 = Math.min(imageData.width, x + w + MARGIN), y2 = Math.min(imageData.height, y + h + MARGIN);
  const width = y2 - y1, height = x2 - x1;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let yy = y1; yy < y2; yy++) {
    for (let xx = x1; xx < x2; xx++) {
      const from = (yy * imageData.width + xx) * 4;
      data.set(imageData.data.subarray(from, from + 4), ((xx - x1) * width + (y2 - 1 - yy)) * 4);
    }
  }
  return [{ width, height, data }, { x: Math.max(0, y2 - y - h), y: x - x1, w: Math.min(h, y2 - y1), h: Math.min(w, x2 - x) }];
}
