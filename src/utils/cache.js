const cache = new Map();

const TTL = 30 * 1000;
const MAX_ENTRIES = 200;

// Get cached data
function get(key) {
  const entry = cache.get(key);

  if (!entry) {
    return null;
  }

  if (Date.now() >= entry.expiresAt) {
    cache.delete(key);
    return null;
  }

  return entry.data;
}

// Store data in cache
function set(key, data) {
  if (!cache.has(key) && cache.size >= MAX_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    cache.delete(oldestKey);
  }

  cache.set(key, {
    data,
    expiresAt: Date.now() + TTL
  });
}

// Clear cached data after database changes
function clear() {
  cache.clear();
}

module.exports = {
  get,
  set,
  clear
};