/**
 * Dashboards → Save as PDF: the PDF is the screen.
 *
 * Each block of the report is drawn as a picture of itself, exactly as the
 * reader sees it (dark design, same layout, same charts), and becomes one
 * page as tall as the block. Browser printing is not used: in print the
 * responsive layout collapses to the phone layout whatever the page size
 * (Chrome evaluates width media queries against a narrow print viewport),
 * so a printed report never looked like the product.
 *
 * Trade-off: pages are images — text in the PDF cannot be selected.
 * The two libraries are loaded on the first click only.
 */
const PAD = 24; // px of page background around a block
const SCALE = 2; // picture pixels per CSS pixel: sharp when zoomed or projected

export type PdfPart = {
  /** Drawn at the top of the first page (the report title). */
  title?: HTMLElement | null;
  blocks: HTMLElement[];
};

export async function buildReportPdf(part: PdfPart) {
  const [{ toJpeg }, { jsPDF }] = await Promise.all([import("html-to-image"), import("jspdf")]);
  const background = getComputedStyle(document.body).backgroundColor;
  const shoot = (el: HTMLElement) =>
    toJpeg(el, {
      pixelRatio: SCALE,
      quality: 0.92,
      backgroundColor: background,
      // The clone must not carry the page's own outer margins.
      style: { margin: "0" },
    });

  let pdf: InstanceType<typeof jsPDF> | null = null;
  for (const [i, block] of part.blocks.entries()) {
    const title = i === 0 ? part.title ?? null : null;
    const width = block.offsetWidth + 2 * PAD;
    const titleHeight = title ? title.offsetHeight + PAD : 0;
    const height = block.offsetHeight + titleHeight + 2 * PAD;
    const orientation = width >= height ? "landscape" : "portrait";
    if (pdf === null) {
      pdf = new jsPDF({ unit: "px", format: [width, height], orientation, hotfixes: ["px_scaling"], compress: true });
    } else {
      pdf.addPage([width, height], orientation);
    }
    pdf.setFillColor(background);
    pdf.rect(0, 0, width, height, "F");
    if (title) {
      pdf.addImage(await shoot(title), "JPEG", PAD, PAD, title.offsetWidth, title.offsetHeight);
    }
    pdf.addImage(await shoot(block), "JPEG", PAD, PAD + titleHeight, block.offsetWidth, block.offsetHeight);
  }
  return pdf;
}
