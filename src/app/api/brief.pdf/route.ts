import { readFile } from "fs/promises";
import path from "path";
import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from "pdf-lib";
import QRCode from "qrcode";
import { brief, touchDraft } from "@/lib/drafts";
import { origin, sessionMember } from "@/lib/http";

const INK = rgb(0.08, 0.13, 0.16);
const MUTED = rgb(0.36, 0.43, 0.46);
const GREEN = rgb(0.24, 0.88, 0.54);

/** Wraps text to a width; returns the y below the last line. */
function para(page: PDFPage, text: string, x: number, y: number, w: number, font: PDFFont, size: number, color = INK, gap = 1.45) {
  const words = text.split(/\s+/);
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) > w && line) {
      page.drawText(line, { x, y, size, font, color });
      y -= size * gap;
      line = word;
    } else line = next;
  }
  if (line) page.drawText(line, { x, y, size, font, color });
  return y - size * gap;
}

/** The room brief as a PDF (the PDF route). Downloading it creates or updates the member's private draft. */
export async function GET(req: Request) {
  const m = await sessionMember({ paid: true });
  if ("res" in m) return m.res;
  const room = await touchDraft(m.user, "pdf");
  const o = origin(req);
  const b = brief(o, m.user, room);

  const doc = await PDFDocument.create();
  doc.setTitle(`Vibe Tribe room brief: ${m.user.name}`);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const A4: [number, number] = [595, 842];

  // page 1: the steps
  const p1 = doc.addPage(A4);
  p1.drawRectangle({ x: 0, y: 842 - 8, width: 595, height: 8, color: GREEN });
  p1.drawText("VIBE TRIBE", { x: 50, y: 780, size: 11, font: bold, color: MUTED });
  p1.drawText("Your room brief", { x: 50, y: 750, size: 28, font: bold, color: INK });
  let y = para(p1, `For ${m.user.name}. Your private draft "${room.slug}" was created when you downloaded this PDF; only you and the admins can see it until it is approved.`, 50, 715, 495, font, 11, MUTED);
  y -= 10;
  const steps = [
    ["1. Answer the questions", "Page 3 lists them. Fill them in on your dashboard, or let your agent send them over MCP or the API."],
    ["2. Make your building", "Start from the template on page 2 at its original size (also at " + b.template.png + "). Keep its footprint, camera and light. Put your logo big on the roof and make the building show what your product does."],
    ["3. Export a transparent PNG", "512 to 4096 px a side, at most 8 MB, background removed, nothing touching the edges."],
    ["4. Upload and preview", "Upload the PNG on your dashboard, check the preview on desktop and phone, then submit for review."],
    ["5. Approval", "An admin places your room on an open plot next to the Tribe Center, or sends it back with a note."],
  ];
  for (const [t, d] of steps) {
    p1.drawText(t, { x: 50, y, size: 13, font: bold, color: INK });
    y = para(p1, d, 50, y - 18, 495, font, 10.5, INK) - 8;
  }
  const qr = await QRCode.toBuffer(`${o}/dashboard`, { type: "png", margin: 1, width: 300, color: { dark: "#14212a", light: "#ffffff" } });
  const qrImg = await doc.embedPng(qr);
  p1.drawImage(qrImg, { x: 50, y: 60, width: 110, height: 110 });
  p1.drawText("Your dashboard", { x: 175, y: 140, size: 12, font: bold, color: INK });
  p1.drawText(`${o}/dashboard`, { x: 175, y: 122, size: 10, font, color: MUTED });
  p1.drawText("Agents: connect over MCP at " + b.routes.mcp, { x: 175, y: 96, size: 9.5, font, color: MUTED });

  // page 2: the template at its original pixel size, plus the art rules
  const tpl = await doc.embedPng(await readFile(path.join(process.cwd(), "assets", "template.png")));
  const W = Math.max(595, tpl.width + 100), H = tpl.height + 330;
  const p2 = doc.addPage([W, H]);
  p2.drawText("Template (original size)", { x: 50, y: H - 60, size: 22, font: bold, color: INK });
  p2.drawText(`${tpl.width} x ${tpl.height} px. ${b.template.camera}; ${b.template.light}.`, { x: 50, y: H - 84, size: 11, font, color: MUTED });
  p2.drawImage(tpl, { x: 50, y: 250, width: tpl.width, height: tpl.height });
  let ry = 210;
  p2.drawText("Art rules", { x: 50, y: ry, size: 14, font: bold, color: INK });
  ry -= 22;
  for (const r of b.rules) ry = para(p2, "- " + r, 50, ry, W - 100, font, 11, INK, 1.4);

  // page 3: the questionnaire
  const p3 = doc.addPage(A4);
  p3.drawText("Questions for your profile", { x: 50, y: 770, size: 22, font: bold, color: INK });
  y = 735;
  for (const q of b.questions) {
    y = para(p3, q.q, 50, y, 495, bold, 11, INK);
    p3.drawLine({ start: { x: 50, y: y + 2 }, end: { x: 545, y: y + 2 }, thickness: 0.6, color: MUTED });
    y -= 26;
  }
  para(p3, "Prompt for an image model: " + b.prompt, 50, Math.max(60, y - 4), 495, font, 9, MUTED, 1.35);

  const bytes = await doc.save();
  return new Response(new Uint8Array(bytes), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="vibe-tribe-brief-${room.slug}.pdf"`,
      "cache-control": "no-store",
    },
  });
}
