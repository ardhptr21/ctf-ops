// The signature may come after a few other bytes, but within the first 1024.
const SIGNATURE = "%PDF-"
const SIGNATURE_RANGE = 1024

export class PdfError extends Error {
  constructor(readonly reason: "not_pdf" | "too_large") {
    super(reason)
  }
}

/**
 * Passes the file on while checking it. Throws a `PdfError` as soon as it turns
 * out to be too large or not a PDF, whatever its name or type claims.
 */
export async function* checkPdf(
  file: AsyncIterable<Uint8Array>,
  maxBytes: number
) {
  let size = 0
  let start: Buffer | null = Buffer.alloc(0)

  for await (const chunk of file) {
    size += chunk.byteLength
    if (size > maxBytes) throw new PdfError("too_large")

    if (!start) {
      yield chunk
      continue
    }
    start = Buffer.concat([start, chunk])
    if (start.byteLength < SIGNATURE_RANGE) continue
    assertPdf(start)
    yield start
    start = null
  }

  if (start) {
    assertPdf(start)
    yield start
  }
}

function assertPdf(start: Buffer) {
  if (!start.subarray(0, SIGNATURE_RANGE).includes(SIGNATURE)) {
    throw new PdfError("not_pdf")
  }
}
