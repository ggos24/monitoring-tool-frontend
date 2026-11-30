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
  title: () => HTMLElement | null;
  /** The blocks, read from the page again on every check: while the data
   *  loads, blocks are still being added (one per query). */
  blocks: () => HTMLElement[];
};

const WAIT_STEP = 200; // ms between checks
const WAIT_LIMIT = 60_000; // ms before giving up on the data
const SETTLE = 1_200; // ms for counters and bars to finish animating

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** A block is still loading while it shows a placeholder or stale figures. */
function stillLoading(blocks: HTMLElement[]): boolean {
  return blocks.some((b) => b.querySelector('[data-slot="skeleton"], [data-refreshing]') !== null);
}

/**
 * Waits until the report shows its final figures: no placeholders in any
 * block, then a moment for the number and bar animations to end, with the
 * same blocks still on the page. A picture taken earlier would put grey
 * placeholders or half-counted numbers into the PDF. Returns the blocks.
 * Throws when the data does not arrive in a minute.
 */
export async function waitUntilLoaded(read: () => HTMLElement[]): Promise<HTMLElement[]> {
  const started = Date.now();
  let waited = false;
  for (;;) {
    while (read().length === 0 || stillLoading(read())) {
      if (Date.now() - started > WAIT_LIMIT) throw new Error("The report data did not finish loading");
      waited = true;
      await pause(WAIT_STEP);
    }
    // Data that just arrived animates in; a report already at rest needs a frame.
    const before = read();
    await pause(waited ? SETTLE : 50);
    const after = read();
    if (!stillLoading(after) && after.length === before.length && after.every((el, i) => el === before[i])) {
      return after;
    }
    waited = true;
  }
}

export async function buildReportPdf(part: PdfPart) {
  const blocks = await waitUntilLoaded(part.blocks);
  const reportTitle = part.title();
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
  for (const [i, block] of blocks.entries()) {
    const title = i === 0 ? reportTitle : null;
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
