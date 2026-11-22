
const { test } = require('node:test');
const assert = require('node:assert/strict');

const { geocodeVillage } = require(
  '../src/integrations/geocoding/nominatim.provider'
);

test('Geocoding handles external failure with 503', async (t) => {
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

  // Simulate an external network failure
  global.fetch = async () => {
    throw new Error('Simulated network failure');
  };

  await assert.rejects(
    geocodeVillage('FailureVillage'),
    (error) => {
      assert.equal(error.statusCode, 503);
      assert.equal(
        error.message,
        'Geocoding service unavailable'
      );
      return true;
    }
  );
});
