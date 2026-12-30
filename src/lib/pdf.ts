// The signature may come after a few other bytes, but within the first 1024.
const SIGNATURE = "%PDF-"
export const PDF_SIGNATURE_RANGE = 1024

export class PdfError extends Error {
  constructor(readonly reason: "not_pdf" | "too_large") {
    super(reason)
  }
}

export function assertPdfHeader(start: Buffer) {
  if (!start.subarray(0, PDF_SIGNATURE_RANGE).includes(SIGNATURE)) {
    throw new PdfError("not_pdf")
  }
}
