const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const TimedMap = require('.');

const count = Number(process.argv[2] ?? 10000);
if (
  !Number.isInteger(count) ||
  count < 1 ||
  count > 100000 ||
  process.argv.length > 3
) {
  console.error('Usage: npm run benchmark -- [entries from 1 to 100000]');
  process.exit(1);
}

function measureBatch(operation) {
  const start = performance.now();
  for (let key = 0; key < count; key++) operation(key);
  return performance.now() - start;
}

function run() {
  const map = new TimedMap();
  try {
    // Keep real timers pending throughout this synchronous workload.
    const set = measureBatch((key) => map.set(key, key, 60000));
    assert.equal(map.size, count);

    let sum = 0;
    const get = measureBatch((key) => {
      sum += map.get(key);
    });
    assert.equal(sum, (count * (count - 1)) / 2);

    let touched = 0;
    const touch = measureBatch((key) => {
      if (map.touch(key)) touched++;
    });
    assert.equal(touched, count);

    const remove = measureBatch((key) => map.delete(key));
    assert.equal(map.size, 0);
    return { set, get, touch, delete: remove };
  } finally {
    map.clear();
  }
}

run(); // Warm up before collecting samples.
const samples = Array.from({ length: 5 }, run);
console.log(`Node ${process.version}, ${count} entries, median of 5 runs`);
for (const operation of Object.keys(samples[0])) {
  const times = samples
    .map((sample) => sample[operation])
    .sort((a, b) => a - b);
  console.log(`${operation}: ${times[2].toFixed(4)} ms per batch`);
}
