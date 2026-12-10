import * as mammoth from 'mammoth';
import * as XLSX from 'xlsx';

export interface ParsedGridResult {
  rows: string[][];
  sourceType: 'excel' | 'word' | 'csv' | 'text';
}

function normalizeCell(val: unknown): string {
  if (val === null || val === undefined) return '';
  return String(val)
    .replace(/\u00a0/g, ' ')
    .replace(/\r?\n/g, ' ')
    .trim();
}

function stripEmptyRows(grid: string[][]): string[][] {
  return grid
    .map((row) => row.map((cell) => normalizeCell(cell)))
    .filter((row) => row.some((cell) => cell.length > 0));
}

function parseCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseDelimitedTextToGrid(rawText: string): string[][] {
  const lines = rawText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trimEnd())
    .filter((l) => l.trim().length > 0);

  if (lines.length === 0) return [];

  const first = lines[0];
  let delimiter = '\t';
  if (first.includes('\t')) {
    delimiter = '\t';
  } else if (first.includes('|')) {
    delimiter = '|';
  } else if (first.includes(';')) {
    delimiter = ';';
  } else if (first.includes(',')) {
    delimiter = ',';
  }

  const grid = lines.map((line) => {
    const cells =
      delimiter === ',' || delimiter === ';'
        ? parseCsvLine(line, delimiter)
        : line.split(delimiter).map((c) => c.trim());
    if (delimiter === '|' && cells.length > 2) {
      // Trim leading/trailing empty cells from Markdown-style | a | b | lines
      const start = cells[0] === '' ? 1 : 0;
      const end = cells[cells.length - 1] === '' ? cells.length - 1 : cells.length;
      return cells.slice(start, end);
    }
    return cells;
  });

  return stripEmptyRows(grid);
}

function extractTablesFromHtml(html: string): string[][] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const tables = Array.from(doc.querySelectorAll('table'));
  if (tables.length === 0) return [];

  const rows: string[][] = [];
  for (const table of tables) {
    const trs = Array.from(table.querySelectorAll('tr'));
    for (const tr of trs) {
      const cells = Array.from(tr.querySelectorAll('th, td')).map((td) =>
        normalizeCell(td.textContent || ''),
      );
      if (cells.some((c) => c.length > 0)) {
        rows.push(cells);
      }
    }
  }
  return stripEmptyRows(rows);
}

export async function parseUploadedBatchFile(file: File): Promise<ParsedGridResult> {
  const name = file.name.toLowerCase();

  if (name.endsWith('.xlsx') || name.endsWith('.xls') || name.endsWith('.ods')) {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, {type: 'array'});
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      throw new Error('The Excel file does not contain any readable worksheet.');
    }
    const sheet = workbook.Sheets[firstSheetName];
    const rawRows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {header: 1, defval: ''});
    const grid = stripEmptyRows(rawRows.map((r) => (Array.isArray(r) ? r.map(normalizeCell) : [])));
    return {rows: grid, sourceType: 'excel'};
  }

  if (name.endsWith('.docx')) {
    const buffer = await file.arrayBuffer();
    const htmlRes = await mammoth.convertToHtml({arrayBuffer: buffer});
    const tableGrid = extractTablesFromHtml(htmlRes.value || '');
    if (tableGrid.length > 0) {
      return {rows: tableGrid, sourceType: 'word'};
    }
    const textRes = await mammoth.extractRawText({arrayBuffer: buffer});
    return {rows: parseDelimitedTextToGrid(textRes.value || ''), sourceType: 'word'};
  }

  if (name.endsWith('.doc') || name.endsWith('.html') || name.endsWith('.htm')) {
    const text = await file.text();
    if (text.toLowerCase().includes('<table')) {
      const tableGrid = extractTablesFromHtml(text);
      if (tableGrid.length > 0) {
        return {rows: tableGrid, sourceType: 'word'};
      }
    }
    return {rows: parseDelimitedTextToGrid(text), sourceType: 'word'};
  }

  if (name.endsWith('.csv') || name.endsWith('.tsv')) {
    const text = await file.text();
    return {rows: parseDelimitedTextToGrid(text), sourceType: 'csv'};
  }

  // Fallback text / clipboard export
  const text = await file.text();
  return {rows: parseDelimitedTextToGrid(text), sourceType: 'text'};
}

export function normalizeHeaderKey(header: string): string {
  return header
    .trim()
    .toLowerCase()
    .replace(/\*+/g, '')
    .replace(/\(.*?\)/g, '')
    .replace(/['"`_-]/g, '')
    .replace(/\s+/g, '');
}

export function mapRowsWithAliases<TField extends string>(
  grid: string[][],
  orderedFields: readonly TField[],
  aliasMap: Record<TField, readonly string[]>,
): Array<Record<TField, string>> {
  if (grid.length === 0) return [];

  const firstRow = grid[0];
  const colToField = new Map<number, TField>();
  let matchedHeaderCols = 0;

  firstRow.forEach((cell, colIdx) => {
    const norm = normalizeHeaderKey(cell);
    if (!norm) return;
    for (const field of orderedFields) {
      const aliases = aliasMap[field];
      if (
        aliases.some((alias) => {
          const cleanAlias = normalizeHeaderKey(alias);
          return norm === cleanAlias || norm.includes(cleanAlias);
        })
      ) {
        colToField.set(colIdx, field);
        matchedHeaderCols++;
        break;
      }
    }
  });

  const hasHeader = matchedHeaderCols >= 2;
  const dataRows = hasHeader ? grid.slice(1) : grid;

  return dataRows.map((row) => {
    const record = {} as Record<TField, string>;
    for (const field of orderedFields) {
      record[field] = '';
    }

    if (hasHeader) {
      colToField.forEach((field, colIdx) => {
        if (colIdx < row.length && !record[field]) {
          record[field] = normalizeCell(row[colIdx]);
        }
      });
    } else {
      orderedFields.forEach((field, idx) => {
        if (idx < row.length) {
          record[field] = normalizeCell(row[idx]);
        }
      });
    }

    return record;
  });
}

export function downloadExcelTemplate(
  filename: string,
  sheetName: string,
  headers: string[],
  sampleRow: string[],
) {
  const ws = XLSX.utils.aoa_to_sheet([headers, sampleRow]);
  ws['!cols'] = headers.map((h) => ({wch: Math.max(18, h.length + 4)}));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function downloadWordTemplate(
  filename: string,
  title: string,
  note: string,
  headers: string[],
  sampleRow: string[],
) {
  const ths = headers
    .map(
      (h) =>
        `<th style="border:1px solid #cbd5e1;background:#f1f5f9;padding:8px 10px;text-align:left;font-size:12px;">${escapeHtml(
          h,
        )}</th>`,
    )
    .join('');
  const tds = sampleRow
    .map(
      (c) =>
        `<td style="border:1px solid #cbd5e1;padding:8px 10px;font-size:12px;">${escapeHtml(
          c,
        )}</td>`,
    )
    .join('');

  const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<style>
  body { font-family: Calibri, Arial, sans-serif; color: #0f172a; padding: 20px; }
  h2 { margin: 0 0 6px 0; font-size: 16px; }
  p { margin: 0 0 14px 0; font-size: 12px; color: #475569; }
  table { border-collapse: collapse; width: 100%; }
</style>
</head>
<body>
  <h2>${escapeHtml(title)}</h2>
  <p>${escapeHtml(note)}</p>
  <table>
    <thead><tr>${ths}</tr></thead>
    <tbody><tr>${tds}</tr></tbody>
  </table>
</body>
</html>`;

  const blob = new Blob(['\ufeff', html], {type: 'application/msword;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.doc') ? filename : `${filename}.doc`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
