Self-hosted pdf.js for /tools/nutcracker (page previews).
Nothing here is loaded until someone adds a PDF to Nutcracker, and nothing is fetched from a third party.

pdf.min.mjs          pdf.js 6.5.438 main library (ES module)
pdf.worker.min.mjs   pdf.js 6.5.438 web worker
wasm/                JBIG2 and JPEG 2000 image decoders and the colour-management module, with their licences
standard_fonts/      fonts used when a PDF does not embed the standard ones (Liberation, Foxit)
LICENSE-pdfjs.txt    Apache-2.0

All files are unmodified copies from the npm package pdfjs-dist@6.5.438 (build/, wasm/, standard_fonts/).
Not included: the predefined CJK character maps (cmaps/), so PDFs that rely on them without embedding fonts may show blank text in previews. The downloaded PDF is never affected, because previews are only a picture.
To update, install a newer pdfjs-dist, copy the same files here, and re-test Nutcracker with a few PDFs.
The corvidae.tools code that loads them is GPL-3.0-or-later and is in src/pages/tools/nutcracker.astro.
