
const { test } = require('node:test');
const assert = require('node:assert/strict');

const { geocodeVillage } = require(
  '../src/integrations/geocoding/nominatim.provider'
);

test('Geocoding selects the village and uses cache', async (t) => {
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
      json: async () => [
        {
          category: 'amenity',
          type: 'bank',
          display_name: 'Bank of Palestine',
          lat: '32.21',
          lon: '35.28'
        },
        {
          category: 'place',
          type: 'village',
          display_name: 'Askar, Palestine',
          lat: '32.22',
          lon: '35.30',
          namedetails: {
            name: 'Askar',
            'name:ar': 'عسكر'
          }
        }
      ]
    };
  };

  const first = await geocodeVillage('Askar');
  const second = await geocodeVillage('Askar');

  assert.equal(first.displayName, 'Askar, Palestine');
  assert.equal(first.latitude, 32.22);
  assert.equal(first.longitude, 35.30);

  assert.deepEqual(second, first);
  assert.equal(fetchCount, 1);
});
