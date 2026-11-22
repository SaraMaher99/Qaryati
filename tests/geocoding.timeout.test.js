
const { test } = require('node:test');
const assert = require('node:assert/strict');

const { geocodeVillage } = require(
  '../src/integrations/geocoding/nominatim.provider'
);

test('Geocoding handles timeout with 504', async (t) => {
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

  global.fetch = (url, options) => {
    return new Promise((resolve, reject) => {
      options.signal.addEventListener('abort', () => {
        const error = new Error('Aborted');
        error.name = 'AbortError';
        reject(error);
      }, { once: true });
    });
  };

  await assert.rejects(
    geocodeVillage('TimeoutVillage'),
    (error) => {
      assert.equal(error.statusCode, 504);
      assert.equal(error.message, 'Geocoding request timed out');
      return true;
    }
  );
});