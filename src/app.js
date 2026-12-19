const express = require("express")
const cookieParser = require("cookie-parser")
const path = require("path")
const fs = require("fs")
const { securityHeaders, createRateLimiter } = require("./middleware/security.middleware")

const app = express()
app.disable("x-powered-by")
app.use(securityHeaders)

const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173").split(",")
app.use((req, res, next) => {
    const origin = req.headers.origin
    if (origin && allowedOrigins.includes(origin)) {
        res.setHeader("Access-Control-Allow-Origin", origin)
        res.setHeader("Access-Control-Allow-Credentials", "true")
        res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS")
        res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization")
    }
    if (req.method === "OPTIONS") {
        return res.sendStatus(204)
    }
    return next()
})

app.use(express.json({ limit: "100kb" }))
app.use(cookieParser())

const authLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 30,
    message: "Too many authentication attempts, please try again later"
})

const transactionLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 60,
    message: "Too many transaction requests, please slow down"
})

/**
 * - Routes required
 */
const authRouter = require("./routes/auth.routes")
const accountRouter = require("./routes/account.routes")
const transactionRoutes = require("./routes/transaction.routes")

/**
 * - Use Routes
 */
app.get("/api/health", (req, res) => {
    res.status(200).json({ status: "ok", service: "backend-ledger" })
})

app.use("/api/auth/login", authLimiter)
app.use("/api/auth/register", authLimiter)
app.use("/api/auth", authRouter)
app.use("/api/accounts", accountRouter)
app.use("/api/transactions", transactionLimiter, transactionRoutes)

const frontendDistPath = path.join(__dirname, "..", "frontend", "dist")
const frontendIndexPath = path.join(frontendDistPath, "index.html")

if (fs.existsSync(frontendIndexPath)) {
    app.use(express.static(frontendDistPath))
    app.get(/^\/(?!api(?:\/|$)).*/, (req, res) => {
        res.sendFile(frontendIndexPath)
    })
} else {
    app.get("/", (req, res) => {
        res.send("Ledger Service is up and running")
    })
}

module.exports = app