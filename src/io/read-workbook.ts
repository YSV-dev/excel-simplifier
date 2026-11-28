import * as XLSX from 'xlsx';
export type Workbook = XLSX.WorkBook;
export function readWorkbook(data: ArrayBuffer): Workbook {
  return XLSX.read(data, { type: 'array', raw: true, cellDates: false });
}
