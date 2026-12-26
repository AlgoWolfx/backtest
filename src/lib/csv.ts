export function downloadCsv(filename: string, header: string[], rows: (string | number)[][]) {
  saveText(filename, [header, ...rows].map((r) => r.join(',')).join('\n'));
}

export function saveText(filename: string, csv: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
