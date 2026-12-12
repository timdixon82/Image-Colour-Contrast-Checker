/**
 * Best guess at a screenshot's scale: how many image pixels make one screen
 * (CSS) pixel. A guess that is too high only makes verdicts stricter; one that
 * is too low can pass small text as large. So the guess is the HIGHER of what
 * the file's pixel density says and what its shape and size suggest.
 *
 *   Density (PNG only): 108 dpi or more means 2x, 180 dpi or more means 3x.
 *   Tall like a phone (height at least 1.7 times width): 640 px wide or more
 *     means 2x, 1000 px or more means 3x.
 *   Longer than 1920 px on either side: 2x.
 *   Otherwise 1x.
 *   No density, longer side 2400 px or more, and shaped like paper: 3x. Paper
 *   shaped means long side divided by short side is within 1% of ISO A (1.414)
 *   or US Letter (1.294), either way round. A print page saved at 300 dpi
 *   without its density needs this.
 *
 * The 1% keeps 4:3 screens (1.333) out. It does not keep out the few tablets
 * with an ISO A shape, such as 3000 by 2120; they get the stricter 3x.
 *
 * Current macOS screenshots carry their density (144 dpi on a Retina screen)
 * in the PNG eXIf chunk and have no pHYs chunk; other tools use pHYs.
 *
 * shortcut: a small crop from a high density screen with no density in the file
 * is guessed as 1x, and JPEG density is not read. The reader can change it.
 *
 * @module core/screenshot-scale
 */

/** Dots per inch from a PNG's pHYs or eXIf chunk, or 0 when there is none. */
export function pngDpi(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 8 || view.getUint32(0) !== 0x89504E47) return 0;
  let dpi = 0;
  try {
    for (let at = 8; at + 8 <= bytes.length;) {
      const length = view.getUint32(at);
      const type = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
      const data = at + 8;
      if (type === 'IDAT' || data + length > bytes.length) break;
      // pHYs unit 1 is pixels per metre; unit 0 is only an aspect ratio.
      if (type === 'pHYs' && view.getUint8(data + 8) === 1) dpi = Math.max(dpi, view.getUint32(data) * 0.0254);
      if (type === 'eXIf') dpi = Math.max(dpi, exifDpi(new DataView(view.buffer, view.byteOffset + data, length)));
      at = data + length + 4;
    }
  } catch (err) {
    // A damaged or cut-off file: keep whatever was read before the damage.
    if (!(err instanceof RangeError)) throw err;
  }
  return dpi;
}

/** XResolution from a TIFF-format EXIF block, in dots per inch, or 0. */
function exifDpi(tiff) {
  const little = tiff.getUint16(0) === 0x4949;
  const ifd = tiff.getUint32(4, little);
  let resolution = 0;
  let unit = 2; // The EXIF default: inches.
  const count = tiff.getUint16(ifd, little);
  for (let i = 0; i < count; i++) {
    const entry = ifd + 2 + i * 12;
    const tag = tiff.getUint16(entry, little);
    if (tag === 0x011A) {
      const at = tiff.getUint32(entry + 8, little);
      resolution = tiff.getUint32(at, little) / (tiff.getUint32(at + 4, little) || 1);
    }
    if (tag === 0x0128) unit = tiff.getUint16(entry + 8, little);
  }
  if (unit === 3) return resolution * 2.54; // per centimetre
  return unit === 2 ? resolution : 0;
}

/** The scale the file itself states: 1 when it states none, or a low one. */
export function statedScale(header) {
  const dpi = pngDpi(header);
  return dpi >= 180 ? 3 : dpi >= 108 ? 2 : 1;
}

/**
 * Whether the scale in use may be described as read from the file: the file
 * states 2x or 3x, shape and size did not raise it, and nobody has changed it.
 */
export const isFromFile = ({ statedScale: stated, guessedScale, screenshotScale }) =>
  stated > 1 && stated === guessedScale && stated === screenshotScale;

/**
 * @param {Uint8Array} header  the first bytes of the image file
 * @param {number} width       original image width in pixels
 * @param {number} height      original image height in pixels
 * @returns {1|2|3}
 */
export function guessScreenshotScale(header, width, height) {
  const dpi = pngDpi(header);
  const byDensity = statedScale(header);

  let bySize = 1;
  const phone = height >= width * 1.7;
  if (phone && width >= 1000) bySize = 3;
  else if ((phone && width >= 640) || Math.max(width, height) > 1920) bySize = 2;

  const long = Math.max(width, height);
  const ratio = long / Math.min(width, height);
  const paper = [Math.SQRT2, 11 / 8.5].some((r) => Math.abs(ratio / r - 1) <= 0.01);
  if (!dpi && long >= 2400 && paper) bySize = 3;

  return Math.max(byDensity, bySize);
}
