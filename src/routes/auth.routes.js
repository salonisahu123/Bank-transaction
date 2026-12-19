const express = require("express")
const authController = require("../controllers/auth.controller")
const { authMiddleware } = require("../middleware/auth.middleware")

const router = express.Router()


/* POST /api/auth/register */
router.post("/register", authController.userRegisterController)


/* POST /api/auth/login */
router.post("/login",authController.userLoginController)

/**
 * - POST /api/auth/logout
 */
router.post("/logout", authController.userLogoutController)

/**
 * - GET /api/auth/me
 */
router.get("/me", authMiddleware, authController.getMeController)

/**
 * - PATCH /api/auth/profile
 */
router.patch("/profile", authMiddleware, authController.updateProfileController)

/**
 * - POST /api/auth/change-password
 */
router.post("/change-password", authMiddleware, authController.changePasswordController)

/**
 * - POST /api/auth/pin
 */
router.post("/pin", authMiddleware, authController.setTransactionPinController)



module.exports = router