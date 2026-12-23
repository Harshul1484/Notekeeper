/** A tiny PDF 1.4 writer for the bundled welcome document: Helvetica text, one page per entry, no dependencies. */
export interface PdfPage {
  title: string;
  /** Paragraphs; one starting with "- " is drawn as a bullet. */
  paragraphs: string[];
}

const W = 595, H = 842, MARGIN = 72, LEAD = 15;
// shortcut: no font metrics, so lines wrap by character count sized for 11pt Helvetica prose; revisit if copy ever uses wide glyphs
const COLS = 80;

const esc = (s: string) => s.replace(/[\\()]/g, (c) => `\\${c}`);

function wrap(text: string, cols: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    if (line && line.length + 1 + word.length > cols) {
      lines.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  return line ? [...lines, line] : lines;
}

function content(page: PdfPage) {
  const ops = [`BT /F2 18 Tf ${MARGIN} ${H - MARGIN} Td (${esc(page.title)}) Tj ET`];
  let y = H - MARGIN - 34;
  for (const p of page.paragraphs) {
    const bullet = p.startsWith("- ");
    const lines = wrap(bullet ? p.slice(2) : p, bullet ? COLS - 3 : COLS);
    // \225 is the bullet in WinAnsiEncoding
    ops.push(`BT /F1 11 Tf ${LEAD} TL ${MARGIN} ${y} Td ${bullet ? "(\\225) Tj 14 0 Td " : ""}${lines.map((l) => `(${esc(l)}) Tj T*`).join(" ")} ET`);
    y -= lines.length * LEAD + 7;
    if (y < MARGIN) throw new Error(`minipdf: page "${page.title}" overflows`);
  }
  return ops.join("\n");
}

export function makePdf(pages: PdfPage[]): Blob {
  const objs: string[] = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "", // the page tree, filled once the pages exist
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
  ];
  const kids = pages.map((p) => {
    const stream = content(p);
    objs.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${objs.length} 0 R >>`);
    return `${objs.length} 0 R`;
  });
  objs[1] = `<< /Type /Pages /Kids [${kids.join(" ")}] /Count ${pages.length} >>`;
  let out = "%PDF-1.4\n";
  const offsets = objs.map((body, i) => {
    const at = out.length;
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
    return at;
  });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  // Offsets are byte offsets, which only equal string offsets for single-byte characters.
  if (/[^\x00-\xff]/.test(out)) throw new Error("minipdf: text must be Latin-1");
  return new Blob([Uint8Array.from(out, (c) => c.charCodeAt(0))], { type: "application/pdf" });
}
