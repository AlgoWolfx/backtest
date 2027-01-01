export function downloadCsv(filename: string, header: string[], rows: (string | number)[][]) {
  saveFile(filename, new Blob([[header, ...rows].map((r) => r.join(',')).join('\n')], { type: 'text/csv' }));
}

export function saveFile(filename: string, blob: Blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
