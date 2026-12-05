/**
 * Desktop document actions (print / PDF) - replaces the mobile
 * react-native-print + react-native-html-to-pdf + share logic.
 * The heavy lifting runs in the Electron main process (electron/main.cjs).
 */
const bridge = () => (typeof window !== 'undefined' ? window.garageflow : null);

const assertOk = (res, fallback = 'Document action failed') => {
  if (res && res.ok === false && !res.canceled) {
    throw new Error(res.error || fallback);
  }
  return res;
};

export const printDocumentHtml = async (html) => {
  const api = bridge();
  if (api?.printHtml) {
    // Main process prints, or opens a PDF if the system print dialog fails.
    return assertOk(await api.printHtml(html), 'Print failed');
  }

  // Browser fallback (dev in a normal browser)
  const frame = document.createElement('iframe');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(frame);
  frame.srcdoc = html;
  await new Promise((resolve) => {
    frame.onload = resolve;
  });
  frame.contentWindow.focus();
  frame.contentWindow.print();
  setTimeout(() => frame.remove(), 2000);
  return { ok: true };
};

/** Save as PDF: shows a "Save as" dialog. Returns { ok, path?, canceled? } */
export const downloadDocumentPdf = async (html, fileName = 'GarageFlow_Document') => {
  const api = bridge();
  if (!api?.savePdf) {
    await printDocumentHtml(html); // browser: user picks "Save as PDF" in print dialog
    return { ok: true };
  }
  return assertOk(await api.savePdf(html, fileName), 'Unable to save PDF');
};

/** Opens the PDF in the system PDF viewer. */
export const openDocumentPdf = async (html, fileName = 'GarageFlow_Document') => {
  const api = bridge();
  if (!api?.openPdf) return printDocumentHtml(html);
  return assertOk(await api.openPdf(html, fileName), 'Unable to open PDF');
};
