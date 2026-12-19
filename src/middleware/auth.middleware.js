const userModel = require("../models/user.model")
const jwt = require("jsonwebtoken")
const tokenBlackListModel = require("../models/blackList.model")



async function authenticateToken(req, res, next, requireSystemUser = false) {
    const token = req.cookies.token || req.headers.authorization?.split(" ")[ 1 ]

    if (!token) {
        return res.status(401).json({
            message: "Unauthorized access, token is missing"
        })
    }

    const isBlacklisted = await tokenBlackListModel.findOne({ token })

    if (isBlacklisted) {
        return res.status(401).json({
            message: "Unauthorized access, token is invalid"
        })
    }

    try {
        const decoded = jwt.verify(token, process.env.JSON_SECRET_KEY)

        const query = userModel.findById(decoded.userId)
        if (requireSystemUser) {
            query.select("+systemUser")
        }

        const user = await query

        if (!user) {
            return res.status(401).json({
                message: "Unauthorized access, user not found"
            })
        }

        if (requireSystemUser && !user.systemUser) {
            return res.status(403).json({
                message: "Forbidden access, not a system user"
            })
        }

        req.user = user

        return next()
    } catch (err) {
        return res.status(401).json({
            message: "Unauthorized access, token is invalid"
        })
    }
}

async function authMiddleware(req, res, next) {
    return authenticateToken(req, res, next, false)
}

async function authSystemUserMiddleware(req, res, next) {
    return authenticateToken(req, res, next, true)
}

module.exports = {
    authMiddleware,
    authSystemUserMiddleware
}