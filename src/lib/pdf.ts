import "server-only";
import { PDFDocument, rgb, StandardFonts, type PDFFont } from "pdf-lib";
import { AppError } from "./errors";
import { BLOCK_TYPES } from "./music/song";
import type { Project } from "./projects";

/** Folha de letra em A4. Usa fontes padrão do PDF, que cobrem os idiomas latinos ocidentais. */
export async function songPdf(p: Project): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const [body, bold, italic] = await Promise.all([doc.embedFont(StandardFonts.Helvetica), doc.embedFont(StandardFonts.HelveticaBold), doc.embedFont(StandardFonts.HelveticaOblique)]);
  doc.setTitle(p.title);
  doc.setCreator("SONORA");
  const all = [p.title, p.proposal.identidade, ...p.artists.map((a) => a.name), ...p.blocks.map((b) => b.texto)].join("\n");
  try {
    body.encodeText(all.replace(/\s/g, " "));
  } catch {
    throw new AppError("O PDF só aceita alfabetos latinos ocidentais. Para esta letra, exporte em TXT.", 422, "alfabeto");
  }

  const W = 595.28, H = 841.89, M = 64;
  let page = doc.addPage([W, H]);
  let y = H - M;
  const line = (text: string, font: PDFFont, size: number, lead: number, color = rgb(0.1, 0.09, 0.13)) => {
    for (const row of wrap(text, font, size, W - 2 * M)) {
      if (y < M + lead) {
        page = doc.addPage([W, H]);
        y = H - M;
      }
      page.drawText(row, { x: M, y: y - size, size, font, color });
      y -= lead;
    }
  };
  const grey = rgb(0.42, 0.4, 0.48);
  line(p.title, bold, 24, 30);
  line(`${p.proposal.identidade}, ${p.proposal.bpm} BPM`, body, 11, 16, grey);
  line(`Referências: ${p.artists.map((a) => `${a.name} ${a.weight}%`).join(", ")}`, body, 11, 16, grey);
  y -= 14;
  for (const b of p.blocks) {
    const rows = b.texto.split("\n");
    if (y < M + 60) {
      page = doc.addPage([W, H]);
      y = H - M;
    }
    y -= 8;
    line(BLOCK_TYPES[b.tipo], bold, 11, 18, rgb(0.42, 0.22, 0.85));
    for (const r of rows) r.trim() ? line(r.trim(), body, 12, 18) : (y -= 9);
    y -= 8;
  }
  y -= 8;
  line("Letra criada na SONORA com auxílio de inteligência artificial.", italic, 9, 13, grey);
  return doc.save();
}

function wrap(text: string, font: PDFFont, size: number, width: number) {
  const rows: string[] = [];
  let cur = "";
  for (const word of text.replace(/\s+/g, " ").split(" ")) {
    const next = cur ? `${cur} ${word}` : word;
    if (cur && font.widthOfTextAtSize(next, size) > width) {
      rows.push(cur);
      cur = word;
    } else cur = next;
  }
  if (cur) rows.push(cur);
  return rows;
}
