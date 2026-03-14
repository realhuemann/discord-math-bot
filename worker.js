const { create, all } = require('mathjs');
const workerpool = require('workerpool');

const math = create(all, {});

math.import({
  import: () => { throw new Error('Disabled') },
  createUnit: () => { throw new Error('Disabled') }
}, { override: true });

workerpool.worker({
  evaluate: (input) => math.evaluate(input)
});
