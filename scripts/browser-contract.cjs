'use strict';
/* global document */
// Shared behavior contract runs inside each loader/browser realm.
function checkBrowserContract(api) {
  function check(actual, expected) {
    if (JSON.stringify(actual) !== JSON.stringify(expected))
      throw Error('Unexpected result: ' + JSON.stringify({ actual, expected }));
  }

  check(api(' button ', ['active', { hidden: false }]), 'button active');
  check(Object.keys(api), ['merge', 'dedupe']);
  check(api.dedupe(' button active ', ['active', { button: true, wide: true }]), 'button active wide');
  const descriptor = Object.getOwnPropertyDescriptor(api, 'merge');
  if (descriptor.writable || descriptor.configurable || !descriptor.enumerable) throw Error('immutable merge alias');
  const source = Object.create(null);
  source.__proto__ = 'safe';
  source.hasOwnProperty = 'own';
  const merged = api.merge(source, { button: ' x  y ' });
  if (Object.getPrototypeOf(merged) !== Object.prototype || !Object.prototype.hasOwnProperty.call(merged, '__proto__'))
    throw Error('prototype safety');
  check(merged.__proto__, 'safe');
  check(merged.button, 'x y');
  const cyclic = [];
  cyclic.push(cyclic);
  let error;
  try {
    api(cyclic);
  } catch (caught) {
    error = caught;
  }
  if (!error) throw Error('cyclic array accepted');

  const callable = Proxy.revocable(function () {}, {});
  callable.revoke();
  check(api(callable.proxy), '');
  check(api('button', callable.proxy), 'button');
  check(api([callable.proxy, 'button']), 'button');

  check(api.merge(false, null, undefined, { button: ' base ' }, { button: ' active ' }), {
    button: 'base active'
  });
  if (typeof document !== 'undefined') {
    // document.all compares loosely equal to null but is not an optional-map sentinel.
    let laterReads = 0;
    let mergeError;
    try {
      api.merge(null, { button: 'base' }, document.all, {
        get later() {
          laterReads++;
          return 'unvisited';
        }
      });
    } catch (caught) {
      mergeError = caught;
    }
    if (!(mergeError instanceof TypeError) || !/argument 3\b/.test(mergeError.message))
      throw Error('document.all must be rejected at argument 3');
    check(laterReads, 0);
  }

  return true;
}
module.exports = checkBrowserContract;
