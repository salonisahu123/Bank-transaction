const userModel = require("../models/user.model")
const jwt = require("jsonwebtoken")
const emailService = require("../services/email.service")
const tokenBlackListModel = require("../models/blackList.model")

/**
* - user register controller
* - POST /api/auth/register
*/
async function userRegisterController(req, res) {
    const { email, password, name } = req.body

    if (!email || !password || !name) {
        return res.status(400).json({
            message: "Email, password and name are required",
            status: "failed"
        })
    }

    const isExists = await userModel.findOne({
        email: email
    })

    if (isExists) {
        return res.status(422).json({
            message: "User already exists with email.",
            status: "failed"
        })
    }

    const user = await userModel.create({
        email, password, name
    })

    const token = jwt.sign({ userId: user._id }, process.env.JSON_SECRET_KEY, { expiresIn: "3d" })

    res.cookie("token", token)

    res.status(201).json({
        user: {
            _id: user._id,
            email: user.email,
            name: user.name
        },
        token
    })

    await emailService.sendRegistrationEmail(user.email, user.name)
}

/**
 * - User Login Controller
 * - POST /api/auth/login
  */

async function userLoginController(req, res) {
    const { email, password } = req.body

    if (!email || !password) {
        return res.status(400).json({
            message: "Email and password are required"
        })
    }

    const user = await userModel.findOne({ email }).select("+password")

    if (!user) {
        return res.status(401).json({
            message: "Email or password is INVALID"
        })
    }

    const isValidPassword = await user.comparePassword(password)

    if (!isValidPassword) {
        return res.status(401).json({
            message: "Email or password is INVALID"
        })
    }

    const token = jwt.sign({ userId: user._id }, process.env.JSON_SECRET_KEY, { expiresIn: "3d" })

    res.cookie("token", token)

    res.status(200).json({
        user: {
            _id: user._id,
            email: user.email,
            name: user.name
        },
        token
    })

}


/**
 * - User Logout Controller
 * - POST /api/auth/logout
  */
async function userLogoutController(req, res) {
    const token = req.cookies.token || req.headers.authorization?.split(" ")[ 1 ]

    if (!token) {
        return res.status(200).json({
            message: "User logged out successfully"
        })
    }



    await tokenBlackListModel.updateOne(
        { token: token },
        { $setOnInsert: { token: token } },
        { upsert: true }
    )

    res.clearCookie("token")

    res.status(200).json({
        message: "User logged out successfully"
    })

}

/**
 * - Get current logged-in user
 * - GET /api/auth/me
 */
async function getMeController(req, res) {
    const user = await userModel.findById(req.user._id).select("+systemUser +transactionPin")
    return res.status(200).json({
        user: {
            _id: user._id,
            email: user.email,
            name: user.name,
            systemUser: Boolean(user.systemUser),
            hasTransactionPin: Boolean(user.transactionPin)
        }
    })
}

/**
 * - Update user profile (name)
 * - PATCH /api/auth/profile
 */
async function updateProfileController(req, res) {
    const { name } = req.body
    if (!name || !String(name).trim()) {
        return res.status(400).json({ message: "Name is required" })
    }

    const user = await userModel.findByIdAndUpdate(
        req.user._id,
        { name: String(name).trim() },
        { new: true }
    ).select("+systemUser +transactionPin")

    return res.status(200).json({
        message: "Profile updated successfully",
        user: {
            _id: user._id,
            email: user.email,
            name: user.name,
            systemUser: Boolean(user.systemUser),
            hasTransactionPin: Boolean(user.transactionPin)
        }
    })
}

/**
 * - Change account password
 * - POST /api/auth/change-password
 */
async function changePasswordController(req, res) {
    const { currentPassword, newPassword } = req.body
    if (!currentPassword || !newPassword) {
        return res.status(400).json({ message: "Current password and new password are required" })
    }
    if (String(newPassword).length < 6) {
        return res.status(400).json({ message: "New password must be at least 6 characters" })
    }

    const user = await userModel.findById(req.user._id).select("+password")
    const isValid = await user.comparePassword(currentPassword)
    if (!isValid) {
        return res.status(401).json({ message: "Current password is incorrect" })
    }

    user.password = newPassword
    await user.save()

    return res.status(200).json({ message: "Password updated successfully" })
}

/**
 * - Set or update 4-digit transaction PIN
 * - POST /api/auth/pin
 */
async function setTransactionPinController(req, res) {
    const { pin, currentPin } = req.body

    if (!pin || !/^\d{4}$/.test(String(pin))) {
        return res.status(400).json({ message: "Transaction PIN must be exactly 4 digits" })
    }

    const user = await userModel.findById(req.user._id).select("+transactionPin")
    if (user.transactionPin) {
        if (!currentPin || !(await user.compareTransactionPin(currentPin))) {
            return res.status(401).json({ message: "Current transaction PIN is incorrect" })
        }
    }

    user.transactionPin = String(pin)
    await user.save()

    return res.status(200).json({
        message: "Transaction PIN updated successfully",
        hasTransactionPin: true
    })
}


module.exports = {
    userRegisterController,
    userLoginController,
    userLogoutController,
    getMeController,
    updateProfileController,
    changePasswordController,
    setTransactionPinController
}