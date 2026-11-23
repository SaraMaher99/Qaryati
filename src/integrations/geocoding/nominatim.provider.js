
const BASE_URL = 'https://nominatim.openstreetmap.org/search';

const CACHE_TTL = 24 * 60 * 60 * 1000;
const MIN_INTERVAL = 1100;

const cache = new Map();

let lastRequestTime = 0;
let requestInProgress = false;

function makeError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function normalizeName(value) {
  return String(value || '')
    .normalize('NFKC')
    .trim()
    .toLowerCase();
}

function isMatchingSettlement(item, name) {
  if (!item || typeof item !== 'object') {
    return false;
  }

  const allowedTypes = new Set([
    'city',
    'town',
    'village',
    'hamlet',
    'suburb',
    'neighbourhood',
    'quarter',
    'residential'
  ]);

  const isSettlement =
    (
      item.category === 'place' &&
      allowedTypes.has(item.type)
    ) ||
    (
      item.category === 'boundary' &&
      item.type === 'administrative' &&
      allowedTypes.has(item.addresstype)
    );

  if (!isSettlement) {
    return false;
  }

  const alternativeNames =
    item.namedetails &&
    typeof item.namedetails === 'object'
      ? Object.values(item.namedetails)
      : [];

  const names = [
    item.name,
    ...alternativeNames,
    String(item.display_name || '').split(',')[0]
  ];

  return names.some(
    candidate => normalizeName(candidate) === normalizeName(name)
  );
}

async function geocodeVillage(villageName) {
  const name = String(villageName || '').trim();

  if (name.length < 2 || name.length > 150) {
    throw makeError('Invalid village name', 400);
  }

  const cacheKey = name.toLowerCase();
  const cached = cache.get(cacheKey);

  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const userAgent = process.env.GEOCODING_USER_AGENT;

  if (!userAgent) {
    throw makeError(
      'Geocoding provider is not configured',
      503
    );
  }

  if (
    requestInProgress ||
    Date.now() - lastRequestTime < MIN_INTERVAL
  ) {
    throw makeError(
      'Geocoding rate limit reached. Please try later.',
      429
    );
  }

  const url = new URL(BASE_URL);

  // Structured Search
  url.searchParams.set('city', name);
  url.searchParams.set('format', 'jsonv2');
  url.searchParams.set('limit', '10');
  url.searchParams.set('countrycodes', 'ps');
  url.searchParams.set('namedetails', '1');

  const controller = new AbortController();

  const timer = setTimeout(() => {
    controller.abort();
  }, 4000);

  requestInProgress = true;
  lastRequestTime = Date.now();

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'User-Agent': userAgent,
        'Accept': 'application/json'
      },
      signal: controller.signal
    });

    if (!response.ok) {
      throw makeError(
        'External geocoding provider unavailable',
        503
      );
    }

    const results = await response.json();

    if (!Array.isArray(results)) {
      throw makeError(
        'Invalid geocoding response',
        502
      );
    }

    // Select only a matching settlement,
    // not a bank, hotel or unrelated building.
    const first = results.find(
      item => isMatchingSettlement(item, name)
    ) || null;

    let location = null;

    if (first) {
      const latitude = Number(first.lat);
      const longitude = Number(first.lon);

      if (
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        latitude < -90 ||
        latitude > 90 ||
        longitude < -180 ||
        longitude > 180
      ) {
        throw makeError(
          'Invalid geocoding response',
          502
        );
      }

      location = {
        latitude,
        longitude,
        displayName: first.display_name,
        provider: 'Nominatim',
        attribution: '© OpenStreetMap contributors'
      };
    }

    if (cache.size >= 500) {
      cache.delete(cache.keys().next().value);
    }

    cache.set(cacheKey, {
      data: location,
      expiresAt: Date.now() + CACHE_TTL
    });

    return location;

  } catch (error) {
    if (error.name === 'AbortError') {
      throw makeError(
        'Geocoding request timed out',
        504
      );
    }

    if (error.statusCode) {
      throw error;
    }

    throw makeError(
      'Geocoding service unavailable',
      503
    );

  } finally {
    clearTimeout(timer);
    requestInProgress = false;
  }
}

module.exports = {
  geocodeVillage
};
