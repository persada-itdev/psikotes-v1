import {
  AlignmentType,
  Document,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from "docx";

const PAGE_WIDTH = 10906; // A4 minus 500-twip margins, in twips

const para = (text: string, bold = false, center = false, size = 16) =>
  new Paragraph({
    alignment: center ? AlignmentType.CENTER : AlignmentType.LEFT,
    children: [new TextRun({ text, bold, size })],
  });

const heading = (text: string) =>
  new Paragraph({
    spacing: { before: 120, after: 60 },
    children: [new TextRun({ text, bold: true, size: 22 })],
  });

// Any CSS color (including oklch) -> "RRGGBB", or undefined if transparent
function toHex(color: string): string | undefined {
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 1, 1);
  const data = ctx.getImageData(0, 0, 1, 1).data;
  if (data[3] === 0) return;
  return Array.from(data.slice(0, 3))
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("");
}

// Turns a rendered HTML table into an editable Word table
function fromHtmlTable(el: HTMLTableElement): Table {
  const rows = Array.from(el.rows);
  const cols = Array.from(rows[0]?.cells ?? []).reduce(
    (n, c) => n + c.colSpan,
    0,
  );
  // Columns: aspect name, description, then the scale columns. Tweak widths here.
  const nameWidth = 1800;
  const scale = 420;
  const widths = [
    nameWidth,
    PAGE_WIDTH - nameWidth - scale * (cols - 2),
    ...Array(cols - 2).fill(scale),
  ];
  const taken: boolean[][] = rows.map(() => []);

  return new Table({
    width: { size: PAGE_WIDTH, type: WidthType.DXA },
    columnWidths: widths,
    rows: rows.map((row, r) => {
      let col = 0;
      const cells = Array.from(row.cells).map((cell) => {
        while (taken[r]?.[col]) col++;
        const start = col;
        // As in the browser, a rowSpan never crosses from <thead> into <tbody>
        const section = row.parentElement as HTMLTableSectionElement;
        const rowSpan = Math.min(
          cell.rowSpan,
          section.rows.length - row.sectionRowIndex,
        );
        for (let y = r; y < r + rowSpan; y++)
          for (let x = start; x < start + cell.colSpan; x++)
            taken[y]![x] = true;
        col += cell.colSpan;

        let text = cell.innerText.trim();
        // Marks drawn as icons or checkboxes have no text
        if (!text && cell.querySelector("svg, input:checked")) text = "X";

        // Header colours are often set on the row or section, not the cell
        const fill = [cell, row, section]
          .map((e) => toHex(getComputedStyle(e).backgroundColor))
          .find(Boolean);
        const bold = Number(getComputedStyle(cell).fontWeight) >= 600;
        const width = widths.slice(start, col).reduce((a, b) => a + b, 0);

        return new TableCell({
          columnSpan: cell.colSpan,
          rowSpan,
          width: { size: width, type: WidthType.DXA },
          shading: fill ? { fill, type: ShadingType.CLEAR } : undefined,
          margins: { top: 40, bottom: 40, left: 120, right: 120 },
          verticalAlign: VerticalAlign.CENTER,
          children: [para(text, bold, start >= 2 || (r === 0 && start === 0))],
        });
      });
      return new TableRow({ children: cells });
    }),
  });
}

function infoTable(info: [string, string][]): Table {
  const widths = [1700, 3753, 1700, 3753];
  const half = Math.ceil(info.length / 2);
  return new Table({
    width: { size: PAGE_WIDTH, type: WidthType.DXA },
    columnWidths: widths,
    rows: info.slice(0, half).map((left, r) => {
      const pair = [...left, ...(info[r + half] ?? ["", ""])];
      return new TableRow({
        children: pair.map(
          (text, i) =>
            new TableCell({
              width: { size: widths[i]!, type: WidthType.DXA },
              children: [para(text)],
            }),
        ),
      });
    }),
  });
}

export async function exportPsikogramToWord(opts: {
  fileName: string;
  info: [string, string][];
  sectionBTitle: string;
  iqScore: string;
  assessment: string;
  conclusion: string;
}) {
  const tableA = document.querySelector<HTMLTableElement>(
    "#page1 table.data-table",
  );
  const tableB = document.querySelector<HTMLTableElement>(
    "#page2 table.data-table",
  );
  if (!tableA || !tableB) throw new Error("Tables not found");

  const title = () => para("PSIKOGRAM", true, true, 28);

  const doc = new Document({
    styles: { default: { document: { run: { font: "Arial" } } } },
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 },
            margin: { top: 500, bottom: 500, left: 500, right: 500 },
          },
        },
        children: [
          para("RAHASIA", true, true, 24),
          title(),
          infoTable(opts.info),
          heading("A. KEMAMPUAN UMUM & SIKAP KERJA"),
          fromHtmlTable(tableA),
          heading(opts.sectionBTitle),
          fromHtmlTable(tableB),
          para(
            "(1 = Jauh dibawah rata-rata; 2 = Dibawah rata-rata; 3 = Rata-rata batas bawah; 4 = Rata-rata; 5 = Rata-rata batas atas; 6 = Diatas rata-rata; 7 = Jauh diatas rata-rata)",
          ),
          para(`IQ Score: ${opts.iqScore}`, true),
          heading(opts.assessment),
          para(opts.conclusion, false, false, 18),
        ],
      },
    ],
  });

  const url = URL.createObjectURL(await Packer.toBlob(doc));
  const a = document.createElement("a");
  a.href = url;
  a.download = opts.fileName;
  a.click();
  URL.revokeObjectURL(url);
}
