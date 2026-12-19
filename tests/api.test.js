process.env.NODE_ENV = "test"
process.env.JSON_SECRET_KEY = process.env.JSON_SECRET_KEY || "test-secret-key-for-unit-suite"

const test = require("node:test")
const assert = require("node:assert/strict")
const jwt = require("jsonwebtoken")
const mongoose = require("mongoose")

const app = require("../src/app")
const userModel = require("../src/models/user.model")
const accountModel = require("../src/models/account.model")
const tokenBlackListModel = require("../src/models/blackList.model")
const { createRateLimiter } = require("../src/middleware/security.middleware")

let server
let baseUrl

test.before(async () => {
    await new Promise((resolve) => {
        server = app.listen(0, "127.0.0.1", () => {
            const addr = server.address()
            baseUrl = `http://127.0.0.1:${addr.port}`
            resolve()
        })
    })
})

test.after(async () => {
    if (server) {
        await new Promise((resolve) => server.close(resolve))
    }
})

function stubMethod(obj, method, impl) {
    const original = obj[method]
    obj[method] = impl
    return () => {
        obj[method] = original
    }
}

function makeChainableQuery(result) {
    return {
        select() {
            return Promise.resolve(result)
        },
        then(resolve, reject) {
            return Promise.resolve(result).then(resolve, reject)
        }
    }
}

test("GET /api/health returns 200 and baseline security headers", async () => {
    const res = await fetch(`${baseUrl}/api/health`)
    const data = await res.json()

    assert.equal(res.status, 200)
    assert.equal(data.status, "ok")
    assert.equal(res.headers.get("x-content-type-options"), "nosniff")
    assert.equal(res.headers.get("x-frame-options"), "DENY")
    assert.equal(res.headers.get("x-powered-by"), null)
})

test("Protected route /api/accounts rejects missing token with 401", async () => {
    const res = await fetch(`${baseUrl}/api/accounts/`)
    assert.equal(res.status, 401)
})

test("POST /api/transactions rejects non-positive amount with 400", async () => {
    const userId = new mongoose.Types.ObjectId()
    const token = jwt.sign({ userId }, process.env.JSON_SECRET_KEY)

    const restoreBlacklist = stubMethod(tokenBlackListModel, "findOne", async () => null)
    const restoreUser = stubMethod(userModel, "findById", () =>
        makeChainableQuery({ _id: userId, email: "a@test.com", name: "Test" })
    )

    try {
        const res = await fetch(`${baseUrl}/api/transactions/`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({
                fromAccount: new mongoose.Types.ObjectId().toString(),
                toAccount: new mongoose.Types.ObjectId().toString(),
                amount: -100,
                idempotencyKey: "k-neg"
            })
        })
        const data = await res.json()
        assert.equal(res.status, 400)
        assert.match(data.message, /positive number/i)
    } finally {
        restoreBlacklist()
        restoreUser()
    }
})

test("POST /api/transactions blocks transfer from another user's account with 403", async () => {
    const userId = new mongoose.Types.ObjectId()
    const otherUserId = new mongoose.Types.ObjectId()
    const fromAccId = new mongoose.Types.ObjectId()
    const toAccId = new mongoose.Types.ObjectId()
    const token = jwt.sign({ userId }, process.env.JSON_SECRET_KEY)

    const restoreBlacklist = stubMethod(tokenBlackListModel, "findOne", async () => null)
    const restoreUser = stubMethod(userModel, "findById", () =>
        makeChainableQuery({ _id: userId, email: "a@test.com", name: "Test" })
    )
    const restoreAcc = stubMethod(accountModel, "findById", async (id) => {
        if (String(id) === String(fromAccId)) {
            return { _id: fromAccId, user: otherUserId, status: "ACTIVE" }
        }
        return { _id: toAccId, user: userId, status: "ACTIVE" }
    })

    try {
        const res = await fetch(`${baseUrl}/api/transactions/`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({
                fromAccount: fromAccId.toString(),
                toAccount: toAccId.toString(),
                amount: 100,
                idempotencyKey: "k-owner"
            })
        })
        assert.equal(res.status, 403)
    } finally {
        restoreBlacklist()
        restoreUser()
        restoreAcc()
    }
})

test("POST /api/transactions rejects wrong 4-digit PIN with 403", async () => {
    const userId = new mongoose.Types.ObjectId()
    const fromAccId = new mongoose.Types.ObjectId()
    const toAccId = new mongoose.Types.ObjectId()
    const token = jwt.sign({ userId }, process.env.JSON_SECRET_KEY)

    const restoreBlacklist = stubMethod(tokenBlackListModel, "findOne", async () => null)
    const restoreUser = stubMethod(userModel, "findById", () =>
        makeChainableQuery({
            _id: userId,
            email: "a@test.com",
            name: "Test",
            transactionPin: "hashed",
            async compareTransactionPin(pin) {
                return pin === "4321"
            }
        })
    )
    const restoreAcc = stubMethod(accountModel, "findById", async (id) => ({
        _id: id,
        user: userId,
        status: "ACTIVE"
    }))

    try {
        const res = await fetch(`${baseUrl}/api/transactions/`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({
                fromAccount: fromAccId.toString(),
                toAccount: toAccId.toString(),
                amount: 100,
                idempotencyKey: "k-pin",
                pin: "9999"
            })
        })
        const data = await res.json()
        assert.equal(res.status, 403)
        assert.match(data.message, /Transaction PIN/i)
    } finally {
        restoreBlacklist()
        restoreUser()
        restoreAcc()
    }
})

test("Rate limiter blocks requests exceeding max threshold with 429", async () => {
    const limiter = createRateLimiter({ windowMs: 10000, max: 2 })
    let nextCount = 0
    const mockRes = () => {
        const res = {
            statusCode: 200,
            headers: {},
            body: null,
            setHeader(k, v) { this.headers[k] = v },
            status(code) { this.statusCode = code; return this },
            json(obj) { this.body = obj; return this }
        }
        return res
    }
    const req = { ip: "127.0.0.1", headers: { "x-enable-rate-limit": "true" } }

    limiter(req, mockRes(), () => { nextCount += 1 })
    limiter(req, mockRes(), () => { nextCount += 1 })
    const blockedRes = mockRes()
    limiter(req, blockedRes, () => { nextCount += 1 })

    assert.equal(nextCount, 2)
    assert.equal(blockedRes.statusCode, 429)
})
