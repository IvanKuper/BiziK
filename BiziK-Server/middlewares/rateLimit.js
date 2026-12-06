const hits = new Map();

const rateLimit = ({ windowMs = 15 * 60 * 1000, max = 20 } = {}) => {
  return (req, res, next) => {
    // Path without the query string, so ?x=1 cannot start a fresh counter.
    const key = `${req.ip}:${req.baseUrl}${req.path}`;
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
