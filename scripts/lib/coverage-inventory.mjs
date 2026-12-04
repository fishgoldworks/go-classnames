/** Require a measured TAP row for every module in the coverage scope. */
export function assertCoverageInventory(report, expectedFiles) {
  const lines = report.split(/\r?\n/);
  const start = lines.lastIndexOf('# start of coverage report');
  const end = lines.indexOf('# end of coverage report', start + 1);

  if (start < 0 || end < 0 || expectedFiles.length === 0) {
    throw new Error('Missing coverage report or source inventory');
  }

  const covered = new Set();
  const directories = [];

  for (const line of lines.slice(start + 1, end)) {
    const match = /^#( +)([^|]+?)\s+\|([^|]*)\|([^|]*)\|([^|]*)\|/.exec(line);

    if (!match) continue;
    const [, spaces, rawName, ...rawColumns] = match;
    const name = rawName.trim();
    const columns = rawColumns.map((column) => column.trim());
    const directory = columns.every((column) => column === '');
    const measured = columns.every((column) => /^\d+(?:\.\d+)?$/.test(column) && Number(column) <= 100);

    if ((!directory && !measured) || (spaces.length === 1 && name === 'all files' && measured)) continue;
    const depth = spaces.length;

    while (directories.length && directories[directories.length - 1].depth >= depth) directories.pop();
    if (directory) directories.push({ depth, name });
    else covered.add([...directories.map((entry) => entry.name), name].join('/'));
  }

  const missing = expectedFiles.filter((file) => !covered.has(file));

  if (missing.length) {
    throw new Error(missing.map((file) => 'Missing source coverage entry: ' + file).join('\n'));
  }
}
