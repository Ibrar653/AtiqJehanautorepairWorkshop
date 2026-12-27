import jsPDF from "jspdf";
import html2canvas from "html2canvas-pro";

/**
 * Ensures all <img> elements inside an element are fully loaded and decoded.
 */
async function waitForImagesToLoad(container: HTMLElement): Promise<void> {
  const images = Array.from(container.querySelectorAll("img"));
  if (images.length === 0) return;

  await Promise.all(
    images.map((img) => {
      if (img.complete && img.naturalWidth > 0) return Promise.resolve();
      return new Promise<void>((resolve) => {
        const onDone = () => {
          img.removeEventListener("load", onDone);
          img.removeEventListener("error", onDone);
          resolve();
        };
        img.addEventListener("load", onDone);
        img.addEventListener("error", onDone);
        // Fallback safety timeout for slow network / broken image
        setTimeout(onDone, 2000);
      });
    })
  );
}

interface AvoidBlock {
  top: number;
  bottom: number;
}

/**
 * Collects vertical bounding ranges (in canvas px) of rows/blocks that should not
 * be sliced in half across multi-page A4 PDF breaks.
 */
function collectAvoidBlocks(element: HTMLElement, scale: number): AvoidBlock[] {
  const rootRect = element.getBoundingClientRect();
  if (!rootRect.height) return [];

  const nodes = element.querySelectorAll<HTMLElement>(
    "[data-pdf-avoid='true'], .print-keep-together, .invoice-signatures, .job-card-signatures, tr"
  );

  const blocks: AvoidBlock[] = [];
  nodes.forEach((node) => {
    const r = node.getBoundingClientRect();
    if (r.height <= 0 || r.width <= 0) return;
    blocks.push({
      top: (r.top - rootRect.top) * scale,
      bottom: (r.bottom - rootRect.top) * scale,
    });
  });

  return blocks.sort((a, b) => a.top - b.top);
}

/**
 * Generates and downloads a real, downloadable A4 PDF file from an HTML element
 * using html2canvas and jsPDF.
 *
 * - Single-page documents (within rounding tolerance) NEVER emit a blank trailing page.
 * - Multi-page documents automatically snap breaks between rows/sections so text,
 *   billing summaries, and signatures are not sliced in half.
 */
export async function exportElementToPdf(
  element: HTMLElement,
  fileName: string
): Promise<void> {
  if (!element) {
    throw new Error("No DOM element provided for PDF generation.");
  }

  // 1. Wait for any logo, stamp, or signature images inside to load
  await waitForImagesToLoad(element);

  const scale = 2;

  // Measure element blocks before cloning for smart multi-page break placement
  const avoidBlocks = collectAvoidBlocks(element, scale);

  // 2. Capture element onto high-resolution canvas (scale: 2 = 192 DPI)
  const canvas = await html2canvas(element, {
    scale,
    useCORS: true,
    allowTaint: true,
    logging: false,
    backgroundColor: "#ffffff",
    windowWidth: 794,
    // The on-screen PDF template is deliberately positioned offscreen.
    // Move only the cloned copy into the capture viewport to avoid blank PDFs.
    onclone: (_clonedDocument: Document, clonedElement: HTMLElement) => {
      clonedElement.style.position = "absolute";
      clonedElement.style.left = "0";
      clonedElement.style.top = "0";
      clonedElement.style.visibility = "visible";
      clonedElement.style.zIndex = "1";
    },
  });

  if (!canvas || canvas.width === 0 || canvas.height === 0) {
    throw new Error("Failed to render document to canvas.");
  }

  // 3. Setup standard A4 PDF (210mm x 297mm)
  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });

  const pageWidthMm = 210;
  const pageHeightMm = 297;
  const pxPerMm = canvas.width / pageWidthMm;
  const totalHeightMm = canvas.height / pxPerMm;

  // Single-page fast path with 2mm rounding tolerance to avoid accidental blank 2nd page
  if (totalHeightMm <= pageHeightMm + 2) {
    const imgData = canvas.toDataURL("image/png");
    const renderHeightMm = Math.min(totalHeightMm, pageHeightMm);
    pdf.addImage(imgData, "PNG", 0, 0, pageWidthMm, renderHeightMm, undefined, "FAST");
    pdf.save(fileName);
    return;
  }

  // Multi-page break-aware slicing with clean top/bottom breathing margin on continuation pages
  const contTopMarginMm = 6;
  const bottomMarginMm = 6;
  const usableFirstPagePx = (pageHeightMm - bottomMarginMm) * pxPerMm;
  const usableContPagePx = (pageHeightMm - contTopMarginMm - bottomMarginMm) * pxPerMm;

  let yOffsetPx = 0;
  let pageIndex = 0;

  while (yOffsetPx < canvas.height - 2 * pxPerMm) {
    const maxSlicePx = pageIndex === 0 ? usableFirstPagePx : usableContPagePx;
    let sliceEndPx = Math.min(canvas.height, yOffsetPx + maxSlicePx);

    // If not at the end, snap sliceEndPx upward to avoid cutting any row or keep-together block
    if (sliceEndPx < canvas.height) {
      let bestBreak = sliceEndPx;
      // Pick the smallest top among blocks straddling sliceEndPx that still leaves substantial content
      for (const block of avoidBlocks) {
        const blockHeight = block.bottom - block.top;
        // Ignore oversized blocks taller than a full page so we never stall
        if (blockHeight >= maxSlicePx * 0.9) continue;
        if (block.top < bestBreak && block.bottom > bestBreak) {
          if (block.top - yOffsetPx > maxSlicePx * 0.25) {
            bestBreak = block.top - 2; // 2px breathing gap above next block
          }
        }
      }
      sliceEndPx = Math.max(yOffsetPx + 40, Math.floor(bestBreak));
    }

    const sliceHeightPx = Math.max(1, Math.round(sliceEndPx - yOffsetPx));

    const pageCanvas = document.createElement("canvas");
    pageCanvas.width = canvas.width;
    pageCanvas.height = sliceHeightPx;
    const ctx = pageCanvas.getContext("2d");
    if (!ctx) throw new Error("Failed to initialize PDF page canvas.");

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
    ctx.drawImage(
      canvas,
      0,
      Math.round(yOffsetPx),
      canvas.width,
      sliceHeightPx,
      0,
      0,
      canvas.width,
      sliceHeightPx
    );

    const sliceImg = pageCanvas.toDataURL("image/png");
    const sliceHeightMm = sliceHeightPx / pxPerMm;

    if (pageIndex > 0) pdf.addPage();
    const topMm = pageIndex === 0 ? 0 : contTopMarginMm;
    pdf.addImage(sliceImg, "PNG", 0, topMm, pageWidthMm, sliceHeightMm, undefined, "FAST");

    yOffsetPx = sliceEndPx;
    pageIndex++;
  }

  // 4. Trigger direct browser download
  pdf.save(fileName);
}
