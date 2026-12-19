/**
 * Apply baseline HTTP security headers without external dependencies.
 */
function securityHeaders(req, res, next) {
    res.setHeader("X-Content-Type-Options", "nosniff")
    res.setHeader("X-Frame-Options", "DENY")
    res.setHeader("Referrer-Policy", "no-referrer")
    res.setHeader("X-XSS-Protection", "0")
    res.setHeader("Cross-Origin-Opener-Policy", "same-origin")
    next()
}

/**
 * Create a lightweight in-memory fixed-window rate limiter keyed by client IP.
 */
function createRateLimiter({ windowMs = 60 * 1000, max = 60, message = "Too many requests, please try again later" } = {}) {
    const hits = new Map()

    const middleware = (req, res, next) => {
        if (process.env.NODE_ENV === "test" && req.headers["x-enable-rate-limit"] !== "true") {
            return next()
        }

        const key = req.ip || req.socket?.remoteAddress || "unknown"
        const now = Date.now()
        const entry = hits.get(key)

        if (!entry || now >= entry.resetAt) {
            hits.set(key, { count: 1, resetAt: now + windowMs })
            res.setHeader("X-RateLimit-Limit", String(max))
            res.setHeader("X-RateLimit-Remaining", String(Math.max(0, max - 1)))
            return next()
        }

        entry.count += 1
        const remaining = Math.max(0, max - entry.count)
        res.setHeader("X-RateLimit-Limit", String(max))
        res.setHeader("X-RateLimit-Remaining", String(remaining))

        if (entry.count > max) {
            const retryAfter = Math.max(1, Math.ceil((entry.resetAt - now) / 1000))
            res.setHeader("Retry-After", String(retryAfter))
            return res.status(429).json({ message })
        }

        return next()
    }

    middleware.reset = () => hits.clear()
    return middleware
}

module.exports = {
    securityHeaders,
    createRateLimiter
}
