import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { CHOCOFY_LOGO_BASE64, STREETFIT_LOGO_BASE64 } from "./logo-data";

export type InvoiceData = {
  /** Which business issues the invoice (decides the logo) */
  brand: "CHOCOFY" | "STREETFIT";
  invoiceNo: string;
  investmentCode: string;
  buyerName: string;
  date: string;
  saleType: "CASH" | "CREDIT" | "PARTIAL_CREDIT";
  paid: number;
  lines: { name: string; quantity: number; unitPrice: number }[];
};

/** Decode into a standalone Uint8Array (pdf-lib reads the underlying ArrayBuffer, so a pooled Node Buffer can break it). */
function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

const money = (n: number) =>
  "LKR " + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const int = (n: number) => n.toLocaleString("en-US");

export async function buildInvoicePdf(d: InvoiceData): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const logo = await pdf.embedJpg(base64ToBytes(d.brand === "CHOCOFY" ? CHOCOFY_LOGO_BASE64 : STREETFIT_LOGO_BASE64));
  const logoH = 56;
  const logoW = (logo.width / logo.height) * logoH;

  const W = 595.28, H = 841.89, M = 48;
  const grey = rgb(0.4, 0.4, 0.4);
  const rightText = (p: PDFPage, t: string, x: number, y: number, f: PDFFont, size: number) =>
    p.drawText(t, { x: x - f.widthOfTextAtSize(t, size), y, size, font: f });

  let page = pdf.addPage([W, H]);
  page.drawImage(logo, { x: M, y: H - M - logoH, width: logoW, height: logoH });
  page.drawText("INVOICE", { x: W - M - bold.widthOfTextAtSize("INVOICE", 24), y: H - M - 28, size: 24, font: bold });

  let y = H - M - 105;
  const meta = (label: string, value: string) => {
    page.drawText(label, { x: M, y, size: 10, font, color: grey });
    page.drawText(value, { x: M + 90, y, size: 11, font: bold });
    y -= 18;
  };
  meta("Invoice no:", d.invoiceNo);
  meta("Date:", d.date);
  meta("Billed to:", d.buyerName);
  meta("Sale type:", d.saleType === "CASH" ? "Cash" : d.saleType === "CREDIT" ? "Credit" : "Partial credit");
  y -= 14;

  const cols = { item: M, qty: 330, price: 440, total: W - M };
  const header = () => {
    page.drawRectangle({ x: M - 6, y: y - 6, width: W - 2 * M + 12, height: 22, color: rgb(0.97, 0.93, 0.85) });
    page.drawText("Item", { x: cols.item, y, size: 10, font: bold });
    rightText(page, "Qty", cols.qty, y, bold, 10);
    rightText(page, "Unit price", cols.price, y, bold, 10);
    rightText(page, "Amount", cols.total, y, bold, 10);
    y -= 26;
  };
  header();

  let grand = 0;
  for (const l of d.lines) {
    if (y < 120) {
      page = pdf.addPage([W, H]);
      y = H - M;
      header();
    }
    const amount = l.quantity * l.unitPrice;
    grand += amount;
    page.drawText(l.name, { x: cols.item, y, size: 11, font });
    rightText(page, int(l.quantity), cols.qty, y, font, 11);
    rightText(page, money(l.unitPrice), cols.price, y, font, 11);
    rightText(page, money(amount), cols.total, y, font, 11);
    y -= 8;
    page.drawLine({ start: { x: M - 6, y }, end: { x: W - M + 6, y }, thickness: 0.5, color: rgb(0.85, 0.85, 0.85) });
    y -= 16;
  }

  y -= 6;
  page.drawText("Total", { x: cols.price - 60, y, size: 13, font: bold });
  rightText(page, money(grand), cols.total, y, bold, 13);

  const balance = Math.max(0, grand - d.paid);
  y -= 22;
  page.drawText("Amount paid", { x: cols.price - 60, y, size: 11, font });
  rightText(page, money(d.paid), cols.total, y, font, 11);
  y -= 18;
  if (balance > 0.005) {
    page.drawText("Balance due", { x: cols.price - 60, y, size: 12, font: bold, color: rgb(0.7, 0.1, 0.1) });
    rightText(page, money(balance), cols.total, y, bold, 12);
  } else {
    page.drawText("PAID IN FULL", { x: cols.price - 60, y, size: 12, font: bold, color: rgb(0.1, 0.5, 0.2) });
  }

  page.drawText("Thank you for your business!", { x: M, y: M, size: 10, font, color: grey });
  return pdf.save();
}
