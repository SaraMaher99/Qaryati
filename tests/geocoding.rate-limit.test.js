
const { test } = require('node:test');
const assert = require('node:assert/strict');

const { geocodeVillage } = require(
  '../src/integrations/geocoding/nominatim.provider'
);

test('Geocoding enforces rate limiting', async (t) => {
  const originalFetch = global.fetch;
  const originalUserAgent = process.env.GEOCODING_USER_AGENT;

  t.after(() => {
    global.fetch = originalFetch;

    if (originalUserAgent === undefined) {
      delete process.env.GEOCODING_USER_AGENT;
    } else {
      process.env.GEOCODING_USER_AGENT = originalUserAgent;
    }
  });

  process.env.GEOCODING_USER_AGENT = 'Qaryati-Test/1.0';

  let fetchCount = 0;

  global.fetch = async () => {
    fetchCount++;

    return {
      ok: true,
      json: async () => []
    };
  };

  const results = await Promise.allSettled([
    geocodeVillage('RateLimitVillageA'),
    geocodeVillage('RateLimitVillageB')
  ]);

  assert.equal(results[0].status, 'fulfilled');
  assert.equal(results[1].status, 'rejected');
  assert.equal(results[1].reason.statusCode, 429);
  assert.equal(fetchCount, 1);
});
