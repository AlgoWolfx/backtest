// En küçük .xlsx yazıcısı: sayfalar, sütun genişlikleri, sabit başlık, süzgeç ve sayı biçimleri.
// Dosya bir zip'tir (sıkıştırmasız). Metinler hücreye metin olarak yazılır: "=1+1" gibi notlar formül olmaz.

export type Style = 'text' | 'head' | 'date' | 'money' | 'r' | 'num' | 'pct';
type Value = string | number | null | undefined;
export interface Sheet {
  name: string;
  cols: { title: string; width: number; style?: Style }[];
  rows: Value[][];
}

const STYLES: Style[] = ['text', 'head', 'date', 'money', 'r', 'num', 'pct']; // cellXfs sırası
const NUM_FMT: Partial<Record<Style, string>> = {
  date: 'yyyy\\-mm\\-dd hh:mm',
  money: '[Color10]+#,##0.00;[Red]\\-#,##0.00;0.00',
  r: '[Color10]+0.00"R";[Red]\\-0.00"R";0.00"R"',
  num: '0.######',
  pct: '0"%"',
};

// XML 1.0'da yasak denetim karakterleri dosyayı açılmaz yapar; Excel hücresi en çok 32.767 karakter alır
const esc = (s: string) => s.slice(0, 32_000).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const colName = (i: number): string => (i >= 26 ? colName(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26));

function cell(v: Value, ref: string, style: Style): string {
  if (v == null || v === '' || (typeof v === 'number' && !Number.isFinite(v))) return '';
  const s = ` r="${ref}" s="${STYLES.indexOf(style)}"`;
  return typeof v === 'number' ? `<c${s}><v>${v}</v></c>` : `<c${s} t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
}

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PKG = 'http://schemas.openxmlformats.org/package/2006';

function sheetXml({ cols, rows }: Sheet): string {
  const row = (cells: Value[], r: number, style?: Style) => `<row r="${r}">${cells.map((v, i) => cell(v, colName(i) + r, style ?? cols[i].style ?? 'text')).join('')}</row>`;
  return `${XML}<worksheet xmlns="${NS}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols
    .map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.width}" customWidth="1"/>`)
    .join('')}</cols><sheetData>${row(cols.map((c) => c.title), 1, 'head')}${rows.map((r, i) => row(r, i + 2)).join('')}</sheetData><autoFilter ref="A1:${colName(cols.length - 1)}${rows.length + 1}"/></worksheet>`;
}

const stylesXml = `${XML}<styleSheet xmlns="${NS}"><numFmts count="${Object.keys(NUM_FMT).length}">${STYLES.flatMap((s, i) => (NUM_FMT[s] ? `<numFmt numFmtId="${164 + i}" formatCode="${esc(NUM_FMT[s])}"/>` : [])).join('')}</numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0C0D0F"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="${STYLES.length}">${STYLES.map((s, i) =>
  s === 'head'
    ? '<xf fontId="1" fillId="2" applyFont="1" applyFill="1"/>'
    : `<xf numFmtId="${NUM_FMT[s] ? 164 + i : 0}" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top"${s === 'text' ? ' wrapText="1"' : ''}/></xf>`,
).join('')}</cellXfs></styleSheet>`;

const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n;
});
const crc32 = (b: Uint8Array) => ~b.reduce((c, x) => CRC[(c ^ x) & 255] ^ (c >>> 8), -1) >>> 0;

function zip(files: [string, string][]): Uint8Array<ArrayBuffer> {
  const enc = new TextEncoder();
  const body: Uint8Array[] = [];
  const index: Uint8Array[] = [];
  let at = 0;
  for (const [path, text] of files) {
    const name = enc.encode(path);
    const data = enc.encode(text);
    // Yerel başlık ile dizin kaydının ortak 26 baytı: sürüm, UTF-8 ad, sıkıştırma yok, 1980-01-01, CRC, boylar
    const common = new DataView(new ArrayBuffer(26));
    [[0, 20], [2, 0x800], [8, 0x21]].forEach(([o, v]) => common.setUint16(o, v, true));
    [[10, crc32(data)], [14, data.length], [18, data.length]].forEach(([o, v]) => common.setUint32(o, v, true));
    common.setUint16(22, name.length, true);
    const shared = new Uint8Array(common.buffer);
    const tail = new DataView(new ArrayBuffer(14));
    tail.setUint32(10, at, true);
    body.push(Uint8Array.of(0x50, 0x4b, 3, 4), shared, name, data);
    index.push(Uint8Array.of(0x50, 0x4b, 1, 2, 20, 0), shared, new Uint8Array(tail.buffer), name);
    at += 30 + name.length + data.length;
  }
  const size = index.reduce((a, b) => a + b.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, size, true);
  end.setUint32(16, at, true);
  const out = new Uint8Array(at + size + 22);
  let o = 0;
  for (const b of [...body, ...index, new Uint8Array(end.buffer)]) {
    out.set(b, o);
    o += b.length;
  }
  return out;
}

export function xlsx(sheets: Sheet[]): Uint8Array<ArrayBuffer> {
  const n = sheets.map((_, i) => i + 1);
  return zip([
    ['[Content_Types].xml', `${XML}<Types xmlns="${PKG}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${n.map((i) => `<Override PartName="/xl/worksheets/sheet${i}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${XML}<Relationships xmlns="${PKG}/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${XML}<workbook xmlns="${NS}" xmlns:r="${REL}"><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${XML}<Relationships xmlns="${PKG}/relationships">${n.map((i) => `<Relationship Id="rId${i}" Type="${REL}/worksheet" Target="worksheets/sheet${i}.xml"/>`).join('')}<Relationship Id="rId${n.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', stylesXml],
    ...sheets.map((s, i): [string, string] => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s)]),
  ]);
}
