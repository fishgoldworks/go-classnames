import assert from 'assert';
import cn from 'go-classnames';
import check from './behavior.js';
async function main() {
  const { createRequire } = await import('module');
  const cjs = createRequire(import.meta.url)('go-classnames');
  assert.strictEqual(cn, cjs);
  check(cn);
  console.log(process.version + ': native ESM callable and merge consumer contracts passed');
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
