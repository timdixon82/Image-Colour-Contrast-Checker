/**
 * The OCR library's detection and recognition, run without its line join.
 *
 * Recognition.run() joins every box it is given that shares a horizontal
 * midline, however far apart and whatever lies between, so text on a photo and
 * text on the page beside it came out as one box with one colour pair. Handed
 * one box per call, it has nothing to join. The model sees the same crops in
 * the same way, so the text read does not change.
 *
 * @module adapters/detect-lines
 */

/** Centre height and height of a 4-point box [top-left, top-right, bottom-right, bottom-left]. */
const midline = ({ box }) => (box[0][1] + box[2][1]) / 2;
const height = ({ box }) => box[2][1] - box[0][1];

/**
 * Top to bottom, then left to right within a row. Order only: nothing is joined.
 * It decides which example words a colour pair lists first.
 */
export function readingOrder(lines) {
  const rows = [];
  for (const line of [...lines].sort((a, b) => midline(a) - midline(b))) {
    const row = rows.at(-1);
    if (row && midline(line) - midline(row[0]) < height(row[0]) / 2) row.push(line);
    else rows.push([line]);
  }
  return rows.flatMap((row) => row.sort((a, b) => a.box[0][0] - b.box[0][0]));
}

/**
 * The library stretches the image up to a multiple of 32 pixels each way before
 * detection and returns boxes in that stretched space. A small box then lands
 * beside its text, so every box is scaled back.
 */
const stretch = (size) => Math.max(Math.ceil(size / 32), 1) * 32 / size;

// The library turns a crop this much taller than wide a quarter turn anticlockwise
// before reading it, so text that runs bottom to top reaches the model upside down.
const TALL = 1.5;
const isTall = ([topLeft, topRight, , bottomLeft]) =>
  Math.hypot(bottomLeft[0] - topLeft[0], bottomLeft[1] - topLeft[1])
  >= TALL * Math.hypot(topRight[0] - topLeft[0], topRight[1] - topLeft[1]);

/** The same RGBA picture turned a half turn: its pixels in reverse order. */
function halfTurn({ data, width, height }) {
  const turned = new Uint8ClampedArray(data.length);
  for (let i = 0; i < data.length; i += 4) turned.set(data.subarray(i, i + 4), data.length - 4 - i);
  return { data: turned, width, height };
}

/** Read one box. A tall one is read both ways up, and the surer reading is kept. */
async function readBox(recognition, lineImage) {
  const read = await recognition.run([lineImage]);
  const { image, box } = lineImage;
  if (!image || !isTall(box)) return read;
  const turned = await recognition.run([{ box, image: new image.constructor(halfTurn(image)) }]);
  return (turned[0]?.mean ?? 0) > (read[0]?.mean ?? 0) ? turned : read;
}

/**
 * @param {{run: (url: string) => Promise<object[]>}} detection      the library's Detection
 * @param {{run: (boxes: object[]) => Promise<object[]>}} recognition  the library's Recognition
 * @param {string} url
 * @param {{width: number, height: number}} size  of the image at `url`
 * @returns {Promise<{text: string, mean: number, box: number[][]}[]>}  one entry per detected
 *          box, in the image's own pixels
 */
export async function detectLines(detection, recognition, url, { width, height }) {
  const lines = [];
  for (const lineImage of await detection.run(url)) {
    // The library returns nothing for a box it read with low confidence. The box
    // is kept, with no text, so that it cannot vanish from the verdict.
    const read = await readBox(recognition, lineImage);
    lines.push(...(read.length ? read : [{ text: '', mean: 0, box: lineImage.box }]));
  }
  const sx = stretch(width), sy = stretch(height);
  return readingOrder(lines).map((line) => ({ ...line, box: line.box.map(([x, y]) => [Math.round(x / sx), Math.round(y / sy)]) }));
}
