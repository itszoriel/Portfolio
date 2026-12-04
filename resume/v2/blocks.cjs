// Shared building blocks for the two-column resume / CV style.
// Left column: section labels and dates. Right column: content. No tables except
// the optional photo header (used only in the Philippine photo resume).
const fs = require('fs');
const {
  Document, Packer, Paragraph, TextRun, ExternalHyperlink, ImageRun, Table, TableRow, TableCell,
  WidthType, BorderStyle, TabStopType, LevelFormat, AlignmentType, Footer, PageNumber, VerticalAlign,
} = require('docx');

function make(opts = {}) {
  const FONT = opts.font || 'Arial';
  const BODY = opts.body || 20;            // half-points
  const INK = '000000';
  const MUTED = opts.muted || INK;         // labels/dates/meta color
  const PAGE_W = 12240, MARGIN_X = opts.marginX || 1008;
  const CONTENT_W = PAGE_W - 2 * MARGIN_X;
  const COL = opts.col || 2600;
  const RIGHT = CONTENT_W;

  const t = (text, o = {}) => new TextRun({ text, font: FONT, size: BODY, color: INK, ...o });
  const link = (text, url, o = {}) => new ExternalHyperlink({ link: url, children: [t(text, o)] });
  const tabs = () => [{ type: TabStopType.LEFT, position: COL }, { type: TabStopType.RIGHT, position: RIGHT }];
  const rowIndent = { left: COL, hanging: COL };
  const label = (s) => t(s.toUpperCase(), { color: MUTED, size: BODY - 1 });
  const meta = (s) => t(s, { color: MUTED, size: BODY - 1 });

  const rule = (before = 40, pageBreak = false) => new Paragraph({
    pageBreakBefore: pageBreak,
    keepNext: true,
    spacing: { before, after: 70 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: INK, space: 1 } },
    children: [],
  });

  function row({ left = '', date = '', runs = [], right = '', after = 40, before = 0, keepNext = false }) {
    const children = [];
    if (left) children.push(label(left));
    if (date) children.push(meta(date));
    children.push(t('\t'));
    children.push(...runs);
    if (right) children.push(t('\t'), meta(right));
    return new Paragraph({ tabStops: tabs(), indent: rowIndent, spacing: { before, after }, keepNext, children });
  }

  const bullet = (runs) => new Paragraph({
    numbering: { reference: 'bul', level: 0 },
    spacing: { before: 0, after: 30 },
    children: Array.isArray(runs) ? runs : [t(runs)],
  });

  // contactLines: array of lines; each line is an array of {text, url?}
  function contactParas(contactLines, indentLeft = 0) {
    return contactLines.map((items) => {
      const children = [];
      items.forEach((it, i) => {
        if (i) children.push(t('  |  ', { color: MUTED }));
        children.push(it.url ? link(it.text, it.url, { color: MUTED }) : t(it.text, { color: MUTED }));
      });
      return new Paragraph({ indent: { left: indentLeft }, spacing: { after: 0 }, children });
    });
  }

  function header({ name, title, contactLines, photo }) {
    const nameP = (indentLeft) => new Paragraph({
      indent: { left: indentLeft },
      spacing: { after: 80 },
      children: [t(name, { bold: true, size: 32 }), t(',  ' + title, { size: 28 })],
    });
    if (!photo) return [nameP(0), ...contactParas(contactLines)];
    const none = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
    const borders = { top: none, bottom: none, left: none, right: none, insideHorizontal: none, insideVertical: none };
    const size = opts.photoSize || 96; // px ~ 1 inch
    return [new Table({
      width: { size: CONTENT_W, type: WidthType.DXA },
      columnWidths: [COL, CONTENT_W - COL],
      borders,
      rows: [new TableRow({ children: [
        new TableCell({
          width: { size: COL, type: WidthType.DXA }, borders, margins: { top: 0, bottom: 0, left: 0, right: 0 },
          children: [new Paragraph({ children: [new ImageRun({ type: 'jpg', data: fs.readFileSync(photo), transformation: { width: size, height: size } })] })],
        }),
        new TableCell({
          width: { size: CONTENT_W - COL, type: WidthType.DXA }, borders, verticalAlign: VerticalAlign.CENTER,
          margins: { top: 0, bottom: 0, left: 0, right: 0 },
          children: [nameP(0), ...contactParas(contactLines)],
        }),
      ] })],
    })];
  }

  // Two-column list of short skill names
  function skillGrid(sectionLabel, items) {
    const SK2 = COL + Math.round((CONTENT_W - COL) / 2);
    const out = [];
    for (let i = 0; i < items.length; i += 2) {
      out.push(new Paragraph({
        tabStops: [{ type: TabStopType.LEFT, position: COL }, { type: TabStopType.LEFT, position: SK2 }],
        indent: rowIndent,
        spacing: { after: 30 },
        children: [i === 0 ? label(sectionLabel) : t(''), t('\t'), t(items[i], { bold: true }), t(items[i + 1] ? '\t' + items[i + 1] : '', { bold: true })],
      }));
    }
    return out;
  }

  // "Group: items" lines in the right column
  function skillLines(sectionLabel, groups) {
    return groups.map(([g, items], i) => row({ left: i === 0 ? sectionLabel : '', runs: [t(g + ': ', { bold: true }), t(items)], after: 40 }));
  }

  function doc({ title, creator, children, footerText }) {
    const footers = footerText ? {
      default: new Footer({ children: [new Paragraph({
        tabStops: [{ type: TabStopType.RIGHT, position: RIGHT }],
        children: [t(footerText, { size: BODY - 3, color: MUTED }), t('\tPage ', { size: BODY - 3, color: MUTED }),
          new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: BODY - 3, color: MUTED }),
          t(' of ', { size: BODY - 3, color: MUTED }),
          new TextRun({ children: [PageNumber.TOTAL_PAGES], font: FONT, size: BODY - 3, color: MUTED })],
      })] }),
    } : undefined;
    return new Document({
      creator, title,
      styles: {
        default: {
          document: { run: { font: FONT, size: BODY, color: INK } },
          title: { run: { font: FONT, color: INK } },
          heading1: { run: { font: FONT, color: INK } },
          heading2: { run: { font: FONT, color: INK } },
          heading3: { run: { font: FONT, color: INK } },
          heading4: { run: { font: FONT, color: INK } },
          heading5: { run: { font: FONT, color: INK } },
          heading6: { run: { font: FONT, color: INK } },
          hyperlink: { run: { color: INK, underline: {} } },
        },
      },
      numbering: { config: [{ reference: 'bul', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: COL + 260, hanging: 240 } } } }] }] },
      sections: [{
        properties: { page: { size: { width: PAGE_W, height: 15840 }, margin: { top: opts.marginTop || 792, bottom: opts.marginBottom || 648, left: MARGIN_X, right: MARGIN_X, footer: 400 } } },
        footers,
        children,
      }],
    });
  }

  const save = (d, out) => Packer.toBuffer(d).then((b) => { fs.writeFileSync(out, b); console.log('written', out); });

  return { t, link, rule, row, bullet, header, skillGrid, skillLines, doc, save, label, meta };
}

module.exports = { make };
