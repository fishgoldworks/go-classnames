# Performance — go-classnames

> Historical measurements of internal drafts labelled 0.3.2 and 0.3.1, taken on 18 September 2026 before the first publication. These labels identify development snapshots, not published releases. Recorded samples and evidence filenames below describe that run. See [test strategy](project-testing.md#performance-evidence) for current methodology and the [development guide](../CONTRIBUTING.md) for commands.

Current workload definitions and input builders live in [benchmarks/cases.cjs](../benchmarks/cases.cjs). The measurement loops, output comparison and sample statistics live in [scripts/lib/benchmark-suite.cjs](../scripts/lib/benchmark-suite.cjs); [scripts/benchmark.mjs](../scripts/benchmark.mjs) owns CLI options, generated-runtime freshness checks and JSON reports. Workload construction stays outside the timed loops. This ownership split preserves all 36 scenarios, their input pools and iteration counts; it does not change the runtime algorithm or remeasure the historical results below.

The current benchmark refuses stale or missing generated CJS/ESM runtime files. Its JSON records `currentRuntimeSha256` for all current runtime modules, `baselineEntrypointSha256` for the selected baseline entrypoint only, and `outputComparison`. The baseline hash does not fingerprint the complete dependency graph. Without a baseline, the benchmark does not independently compare output equality; run correctness tests separately. Build before measuring.

Comparison between the internal 0.3.1 and 0.3.2 drafts. This is a targeted normalizer and verification-quality update, not a universal speedup claim.

## Runtime change

After trimming ASCII separators in the short-string path, a canonical remaining span of at least 128 UTF-16 code units can return without another JavaScript character scan. Total input length must still be at most 256 code units; longer inputs retain the existing native replacement. Tiny dirty inputs avoid the additional check. Input validation, token characters, ordering, duplicates, cycles, getters and output prototypes retain their previous contracts.

The first experimental shortcut applied the extra check to every trimmed short string. It helped medium trim-only inputs but slowed small dirty-string cases, so that experiment was rejected. The retained implementation is the narrower version.

## Measurement method

Measured on 18 September 2026 with v22.16.0, V8 12.4.254.21-node.26, linux x64; reported CPU: INTEL(R) XEON(R) PLATINUM 8573C.

The full table is the fresh isolated run in `benchmark-isolated.json`: seven measured rounds, same output checks and alternating implementation order, with no test/compiler tasks deliberately running alongside it. Input pools are prebuilt. Some cases use 32 varying inputs; others intentionally repeat a fixed shape. Loop, call and result-consumption overhead remain in the timings. Input construction, real application rendering, cold-start behaviour, memory allocation and sustained garbage-collection pressure are not measured.

`produce` reads the returned string lengths, including every own map value. `consume` additionally hashes every returned character. MAD below is median absolute deviation expressed as a percentage of the current median. It is sample spread, not a confidence interval. Full raw samples, baseline/current dispersion and batch durations are in the JSON evidence. A baseline/current ratio greater than 1 means lower measured time for draft 0.3.2.

## Full measured results

### Produce mode

| Scenario | Draft 0.3.1 ns/call | Draft 0.3.2 ns/call | Baseline/current | Current MAD |
| --- | ---: | ---: | ---: | ---: |
| Resolve empty | 13.4 | 14.1 | 0.95x | 3.2% |
| Resolve single token | 33.0 | 36.4 | 0.91x | 4.5% |
| Resolve single number | 26.6 | 33.0 | 0.81x | 13.5% |
| Resolve canonical ten-token list | 122.2 | 117.2 | 1.04x | 8.4% |
| Resolve three strings | 165.5 | 175.3 | 0.94x | 1.6% |
| Resolve flat array | 214.4 | 228.6 | 0.94x | 10.2% |
| Resolve heterogeneous arguments | 286.7 | 286.1 | 1.00x | 2.6% |
| Resolve nested arrays | 570.4 | 611.5 | 0.93x | 11.5% |
| Resolve 250-level nesting | 13,534.6 | 13,000.1 | 1.04x | 3.4% |
| Resolve 64 nested groups | 14,913.5 | 12,603.9 | 1.18x | 1.7% |
| Resolve short dirty string | 378.3 | 350.0 | 1.08x | 1.2% |
| Resolve 129-unit trim-only | 738.5 | 694.6 | 1.06x | 2.9% |
| Resolve 129-unit separator-heavy | 2,237.0 | 2,216.7 | 1.01x | 2.3% |
| Resolve 130-unit trim-only | 697.7 | 175.8 | 3.97x | 3.3% |
| Resolve 130-unit separator-heavy | 2,290.8 | 2,249.8 | 1.02x | 4.4% |
| Resolve 131-unit trim-only | 662.5 | 191.9 | 3.45x | 5.5% |
| Resolve 131-unit separator-heavy | 2,202.0 | 2,260.8 | 0.97x | 2.8% |
| Resolve 255-unit trim-only | 1,116.9 | 286.8 | 3.89x | 5.1% |
| Resolve 255-unit separator-heavy | 4,415.8 | 4,523.8 | 0.98x | 5.4% |
| Resolve 256-unit trim-only | 1,251.6 | 292.0 | 4.29x | 9.3% |
| Resolve 256-unit separator-heavy | 4,219.5 | 4,468.4 | 0.94x | 2.7% |
| Resolve 257-unit trim-only | 455.0 | 428.0 | 1.06x | 7.7% |
| Resolve 257-unit separator-heavy | 6,696.9 | 6,607.2 | 1.01x | 1.5% |
| Resolve long canonical string | 3,338.7 | 3,176.1 | 1.05x | 2.0% |
| Resolve long dirty string | 32,220.5 | 31,169.5 | 1.03x | 3.2% |
| Resolve 4000 whitespace characters | 3,625.2 | 3,846.1 | 0.94x | 2.3% |
| Resolve 1000 string fragments | 28,699.7 | 29,360.5 | 0.98x | 5.1% |
| Merge one clean key | 59.8 | 68.6 | 0.87x | 6.7% |
| Merge one dirty key | 219.1 | 219.8 | 1.00x | 9.5% |
| Merge twelve clean keys | 872.6 | 826.5 | 1.06x | 2.5% |
| Merge two disjoint maps | 882.9 | 898.3 | 0.98x | 4.9% |
| Merge four overlaps | 575.6 | 571.1 | 1.01x | 5.2% |
| Merge twenty overlaps | 1,380.9 | 1,407.9 | 0.98x | 4.0% |
| Merge four dirty contributions | 472.8 | 482.3 | 0.98x | 4.7% |
| Merge 128 keys | 14,011.5 | 13,317.6 | 1.05x | 0.9% |
| Merge prototype-named keys | 1,010.5 | 931.1 | 1.09x | 4.1% |

### Consume mode

| Scenario | Draft 0.3.1 ns/call | Draft 0.3.2 ns/call | Baseline/current | Current MAD |
| --- | ---: | ---: | ---: | ---: |
| Resolve empty | 14.6 | 16.1 | 0.91x | 6.0% |
| Resolve single token | 56.1 | 57.0 | 0.98x | 4.1% |
| Resolve single number | 30.9 | 33.5 | 0.92x | 4.2% |
| Resolve canonical ten-token list | 410.4 | 413.0 | 0.99x | 3.7% |
| Resolve three strings | 217.6 | 228.6 | 0.95x | 1.7% |
| Resolve flat array | 234.1 | 240.6 | 0.97x | 4.9% |
| Resolve heterogeneous arguments | 350.4 | 350.3 | 1.00x | 3.6% |
| Resolve nested arrays | 636.0 | 616.5 | 1.03x | 2.1% |
| Resolve 250-level nesting | 12,672.0 | 12,218.6 | 1.04x | 4.1% |
| Resolve 64 nested groups | 12,757.5 | 12,529.0 | 1.02x | 4.4% |
| Resolve short dirty string | 490.5 | 547.1 | 0.90x | 8.7% |
| Resolve 129-unit trim-only | 966.3 | 986.6 | 0.98x | 4.8% |
| Resolve 129-unit separator-heavy | 2,877.0 | 2,737.3 | 1.05x | 4.2% |
| Resolve 130-unit trim-only | 989.1 | 477.3 | 2.07x | 2.7% |
| Resolve 130-unit separator-heavy | 2,711.3 | 2,974.4 | 0.91x | 11.5% |
| Resolve 131-unit trim-only | 1,034.6 | 664.5 | 1.56x | 31.9% |
| Resolve 131-unit separator-heavy | 2,915.5 | 2,886.9 | 1.01x | 4.5% |
| Resolve 255-unit trim-only | 1,994.1 | 905.2 | 2.20x | 4.5% |
| Resolve 255-unit separator-heavy | 5,556.9 | 5,564.9 | 1.00x | 3.5% |
| Resolve 256-unit trim-only | 1,910.5 | 893.6 | 2.14x | 7.1% |
| Resolve 256-unit separator-heavy | 5,537.6 | 5,765.9 | 0.96x | 4.0% |
| Resolve 257-unit trim-only | 1,098.8 | 1,136.6 | 0.97x | 6.6% |
| Resolve 257-unit separator-heavy | 7,472.1 | 7,694.5 | 0.97x | 1.6% |
| Resolve long canonical string | 13,215.7 | 13,478.1 | 0.98x | 5.2% |
| Resolve long dirty string | 38,569.2 | 39,546.5 | 0.98x | 3.7% |
| Resolve 4000 whitespace characters | 3,672.5 | 3,733.0 | 0.98x | 5.1% |
| Resolve 1000 string fragments | 37,918.7 | 38,971.6 | 0.97x | 3.6% |
| Merge one clean key | 104.7 | 104.0 | 1.01x | 4.5% |
| Merge one dirty key | 350.3 | 355.7 | 0.98x | 3.9% |
| Merge twelve clean keys | 978.3 | 939.6 | 1.04x | 1.9% |
| Merge two disjoint maps | 1,001.1 | 956.7 | 1.05x | 2.0% |
| Merge four overlaps | 835.4 | 841.2 | 0.99x | 1.2% |
| Merge twenty overlaps | 1,893.7 | 1,902.4 | 1.00x | 1.1% |
| Merge four dirty contributions | 550.2 | 520.9 | 1.06x | 1.3% |
| Merge 128 keys | 15,663.7 | 16,494.1 | 0.95x | 5.7% |
| Merge prototype-named keys | 962.1 | 974.7 | 0.99x | 4.0% |

## Focused repeat measurements

These fresh-process repeats use 11 rounds. The short-dirty repeat doubles iterations (`--scale 2`); the crossover repeat uses the normal iteration counts. They show why one speedup ratio should not be treated as universal.

| Scenario | Mode | Draft 0.3.1 ns/call | Draft 0.3.2 ns/call | Baseline/current |
| --- | --- | ---: | ---: | ---: |
| Resolve short dirty string | produce | 253.7 | 213.4 | 1.19x |
| Resolve short dirty string | consume | 368.4 | 378.7 | 0.97x |
| Resolve 256-unit trim-only | produce | 543.7 | 255.5 | 2.13x |
| Resolve 256-unit separator-heavy | produce | 3,645.3 | 3,719.1 | 0.98x |
| Resolve 256-unit trim-only | consume | 1,141.0 | 866.6 | 1.32x |
| Resolve 256-unit separator-heavy | consume | 4,893.9 | 4,933.6 | 0.99x |

## Interpretation and limitations

The 256-unit trim-only case improved in both runs: 4.29x/2.14x (produce/consume) in the complete suite and 2.13x/1.32x in the focused repeat. The magnitude is workload- and execution-profile-sensitive. Other cases were unchanged, faster or slower; all measured cases are shown rather than only the wins.

The full run measured roughly 10% more time for short dirty input with full consumption, while its focused repeat was approximately 3% slower in that mode. It also reported slower small calls and some map cases despite their largely unchanged implementations. Do not dismiss those results, but do not attribute small shared-environment timing changes to a source change without further repeated application-level measurements.

No browser-engine performance or production browser-bundle execution was verified during the September measurement. At that time the supplied esbuild installation contained a Windows binary, the host was Linux and network dependency installation was unavailable. These are historical limitations, separate from the current browser validation workflow. A configured CI matrix is not evidence of executed remote jobs.

Later measurements compared byte-identical authored and generated implementations across 72 scenario/mode pairs with seven rounds each. Their median baseline/current ratio was approximately 0.993x, ranging from 0.666x to 1.095x. The 0.666x heterogeneous-argument produce outlier became approximately 0.99x in an isolated 11-round repeat. These results illustrate run-specific noise and engine effects; no runtime change explains that comparison.

Bounded diagnostics also exercised approximately 16K–262K UTF-16 string units, 1K–12K acyclic array nesting levels and 128–2,048 map keys. Elapsed times increased with input size, while post-GC heap deltas varied. Those measurements do not prove leak freedom, a precise complexity bound or safe handling of unrestricted untrusted inputs. Getter/proxy code and live-growing arrays can consume unbounded time. Detailed measurements remain in external review evidence; they are not allocation benchmarks or release validation.

## Reproduce

```sh
npm run build
npm run benchmark -- --baseline /path/to/baseline/src/index.cjs --output ./benchmark-results.json
npm run benchmark -- --mode consume --rounds 11 --scale 2
npm run benchmark -- --filter "256-unit" --rounds 11
```

Use the complete baseline source folder so relative imports resolve. Run benchmarks after test/compiler jobs stop. Increase iterations when batch durations are too short. Correctness does not depend on a timing threshold. The review evidence includes the original baseline runtime, final raw measurements and explicitly labelled experimental runs.
