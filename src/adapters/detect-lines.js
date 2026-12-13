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
 * @param {{run: (url: string) => Promise<object[]>}} detection      the library's Detection
 * @param {{run: (boxes: object[]) => Promise<object[]>}} recognition  the library's Recognition
 * @param {string} url
 * @returns {Promise<{text: string, mean: number, box: number[][]}[]>}  one entry per detected box
 */
export async function detectLines(detection, recognition, url) {
  const lines = [];
  for (const lineImage of await detection.run(url)) {
    lines.push(...await recognition.run([lineImage]));
  }
  return readingOrder(lines);
}
