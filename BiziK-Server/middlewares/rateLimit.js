// Each limiter has its own counters, keyed by visitor only: /api/login/, /API/login
// or ?x=1 reach the same route and must not start a fresh count.
const rateLimit = ({ windowMs = 15 * 60 * 1000, max = 20 } = {}) => {
  const hits = new Map();
  // Forget visitors whose attempts have all expired, so the map cannot grow forever.
  setInterval(() => {
    const now = Date.now();
    for (const [key, times] of hits)
      if (times.every((time) => now - time >= windowMs)) hits.delete(key);
  }, windowMs).unref();

  return (req, res, next) => {
    const key = req.ip;
    const now = Date.now();
    const recent = (hits.get(key) || []).filter((time) => now - time < windowMs);
    if (recent.length >= max) {
      return res.status(429).send("Too many attempts. Please try again later.");
    }
    recent.push(now);
    hits.set(key, recent);
    next();
  };
};

module.exports = rateLimit;
