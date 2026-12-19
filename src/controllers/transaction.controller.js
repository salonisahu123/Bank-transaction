const transactionModel = require("../models/transaction.model")
const ledgerModel = require("../models/ledger.model")
const accountModel = require("../models/account.model")
const userModel = require("../models/user.model")
const emailService = require("../services/email.service")
const mongoose = require("mongoose")

async function resolveDestinationAccount(destination) {
    const value = String(destination || "").trim()
    if (!value) return null

    if (value.includes("@")) {
        const targetUser = await userModel.findOne({ email: value.toLowerCase() })
        if (!targetUser) return null
        return await accountModel
            .findOne({ user: targetUser._id, status: "ACTIVE" })
            .sort({ createdAt: 1 })
    }

    if (/^LB\d+$/i.test(value)) {
        return await accountModel.findOne({ accountNumber: value.toUpperCase() })
    }

    if (mongoose.Types.ObjectId.isValid(value)) {
        return await accountModel.findById(value)
    }

    return null
}

async function handleExistingIdempotencyKey(idempotencyKey, res) {
    const existingTransaction = await transactionModel.findOne({ idempotencyKey })

    if (!existingTransaction) {
        return false
    }

    if (existingTransaction.status === "COMPLETED") {
        res.status(200).json({
            message: "Transaction already processed",
            transaction: existingTransaction
        })
        return true
    }

    if (existingTransaction.status === "PENDING") {
        res.status(200).json({
            message: "Transaction is still processing"
        })
        return true
    }

    if (existingTransaction.status === "FAILED") {
        res.status(500).json({
            message: "Transaction processing failed, please retry"
        })
        return true
    }

    if (existingTransaction.status === "REVERSED") {
        res.status(500).json({
            message: "Transaction was reversed, please retry"
        })
        return true
    }

    return false
}

async function executeAtomicTransfer({ fromAccountId, toAccountId, amount, idempotencyKey }) {
    const session = await mongoose.startSession()
    session.startTransaction()

    try {
        const [ transaction ] = await transactionModel.create([ {
            fromAccount: fromAccountId,
            toAccount: toAccountId,
            amount,
            idempotencyKey,
            status: "PENDING"
        } ], { session })

        await ledgerModel.create([ {
            account: fromAccountId,
            amount,
            transaction: transaction._id,
            type: "DEBIT"
        } ], { session })

        await ledgerModel.create([ {
            account: toAccountId,
            amount,
            transaction: transaction._id,
            type: "CREDIT"
        } ], { session })

        const completedTransaction = await transactionModel.findOneAndUpdate(
            { _id: transaction._id },
            { status: "COMPLETED" },
            { session, new: true }
        )

        await session.commitTransaction()
        return completedTransaction
    } catch (error) {
        await session.abortTransaction()
        throw error
    } finally {
        session.endSession()
    }
}

/**
 * - Create a new transaction
 * THE 10-STEP TRANSFER FLOW:
 * 1. Validate request
 * 2. Validate idempotency key
 * 3. Check account status
 * 4. Derive sender balance from ledger
 * 5. Create transaction (PENDING)
 * 6. Create DEBIT ledger entry
 * 7. Create CREDIT ledger entry
 * 8. Mark transaction COMPLETED
 * 9. Commit MongoDB session
 * 10. Send email notification
 */
async function createTransaction(req, res) {
    /**
     * 1. Validate request
     */
    const { fromAccount, toAccount, toAccountNumber, toEmail, amount, idempotencyKey, pin } = req.body
    const destinationInput = toAccount || toAccountNumber || toEmail

    if (!fromAccount || !destinationInput || amount === undefined || amount === null || !idempotencyKey) {
        return res.status(400).json({
            message: "FromAccount, destination account (ID, account number, or email), amount and idempotencyKey are required"
        })
    }

    if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) {
        return res.status(400).json({
            message: "Amount must be a positive number"
        })
    }

    if (!mongoose.Types.ObjectId.isValid(fromAccount)) {
        return res.status(400).json({
            message: "Invalid fromAccount"
        })
    }

    const [ fromUserAccount, toUserAccount, senderUser ] = await Promise.all([
        accountModel.findById(fromAccount),
        resolveDestinationAccount(destinationInput),
        userModel.findById(req.user._id).select("+transactionPin")
    ])

    if (!fromUserAccount || !toUserAccount) {
        return res.status(400).json({
            message: "Invalid fromAccount or destination account not found"
        })
    }

    if (fromUserAccount._id.toString() === toUserAccount._id.toString()) {
        return res.status(400).json({
            message: "fromAccount and toAccount cannot be the same"
        })
    }

    if (fromUserAccount.user.toString() !== req.user._id.toString()) {
        return res.status(403).json({
            message: "Forbidden access, you do not own the source account"
        })
    }

    if (senderUser?.transactionPin) {
        if (!pin || !(await senderUser.compareTransactionPin(pin))) {
            return res.status(403).json({
                message: "Invalid or missing 4-digit Transaction PIN"
            })
        }
    }

    /**
     * 2. Validate idempotency key
     */
    if (await handleExistingIdempotencyKey(idempotencyKey, res)) {
        return
    }

    /**
     * 3. Check account status
     */
    if (fromUserAccount.status !== "ACTIVE" || toUserAccount.status !== "ACTIVE") {
        return res.status(400).json({
            message: "Both fromAccount and toAccount must be ACTIVE to process transaction"
        })
    }

    /**
     * 4. Derive sender balance from ledger
     */
    const balance = await fromUserAccount.getBalance()

    if (balance < amount) {
        return res.status(400).json({
            message: `Insufficient balance. Current balance is ${balance}. Requested amount is ${amount}`
        })
    }

    let transaction
    try {
        transaction = await executeAtomicTransfer({
            fromAccountId: fromUserAccount._id,
            toAccountId: toUserAccount._id,
            amount,
            idempotencyKey
        })
    } catch (error) {
        return res.status(500).json({
            message: "Transaction failed, please retry after sometime"
        })
    }

    /**
     * 10. Send email notification
     */
    await emailService.sendTransactionEmail(req.user.email, req.user.name, amount, toUserAccount._id)

    return res.status(201).json({
        message: "Transaction completed successfully",
        transaction
    })
}

async function createInitialFundsTransaction(req, res) {
    const { toAccount, amount, idempotencyKey } = req.body

    if (!toAccount || amount === undefined || amount === null || !idempotencyKey) {
        return res.status(400).json({
            message: "toAccount, amount and idempotencyKey are required"
        })
    }

    if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) {
        return res.status(400).json({
            message: "Amount must be a positive number"
        })
    }

    if (await handleExistingIdempotencyKey(idempotencyKey, res)) {
        return
    }

    const [ toUserAccount, fromUserAccount ] = await Promise.all([
        resolveDestinationAccount(toAccount),
        accountModel.findOne({ user: req.user._id })
    ])

    if (!toUserAccount) {
        return res.status(400).json({
            message: "Invalid toAccount"
        })
    }

    if (!fromUserAccount) {
        return res.status(400).json({
            message: "System user account not found"
        })
    }

    if (toUserAccount.status !== "ACTIVE") {
        return res.status(400).json({
            message: "Target account must be ACTIVE"
        })
    }

    if (fromUserAccount._id.toString() === toUserAccount._id.toString()) {
        return res.status(400).json({
            message: "Target account cannot be the same as the system source account"
        })
    }

    try {
        const transaction = await executeAtomicTransfer({
            fromAccountId: fromUserAccount._id,
            toAccountId: toUserAccount._id,
            amount,
            idempotencyKey
        })

        return res.status(201).json({
            message: "Initial funds transaction completed successfully",
            transaction
        })
    } catch (error) {
        return res.status(500).json({
            message: "Initial funds transaction failed, please retry"
        })
    }
}

async function reverseTransaction(req, res) {
    const { transactionId } = req.params

    if (!mongoose.Types.ObjectId.isValid(transactionId)) {
        return res.status(400).json({ message: "Invalid transaction ID" })
    }

    const originalTx = await transactionModel.findById(transactionId)
    if (!originalTx) {
        return res.status(404).json({ message: "Transaction not found" })
    }

    if (originalTx.status !== "COMPLETED") {
        return res.status(400).json({
            message: `Only COMPLETED transactions can be reversed (current: ${originalTx.status})`
        })
    }

    const [ fromAcc, toAcc, currentUser ] = await Promise.all([
        accountModel.findById(originalTx.fromAccount),
        accountModel.findById(originalTx.toAccount),
        userModel.findById(req.user._id).select("+systemUser")
    ])

    if (!fromAcc || !toAcc) {
        return res.status(400).json({ message: "Associated accounts not found" })
    }

    const isRecipientOwner = toAcc.user.toString() === req.user._id.toString()
    const isSystem = Boolean(currentUser?.systemUser)
    if (!isRecipientOwner && !isSystem) {
        return res.status(403).json({
            message: "Only the receiving account owner or a system user can reverse/refund a transaction"
        })
    }

    if (fromAcc.status !== "ACTIVE" || toAcc.status !== "ACTIVE") {
        return res.status(400).json({
            message: "Both accounts must be ACTIVE to reverse this transaction"
        })
    }

    const recipientBalance = await toAcc.getBalance()
    if (recipientBalance < originalTx.amount) {
        return res.status(400).json({
            message: `Insufficient balance in recipient account to refund (${recipientBalance} < ${originalTx.amount})`
        })
    }

    const session = await mongoose.startSession()
    session.startTransaction()
    try {
        const [ reversalTx ] = await transactionModel.create([ {
            fromAccount: originalTx.toAccount,
            toAccount: originalTx.fromAccount,
            amount: originalTx.amount,
            idempotencyKey: `reverse-${originalTx._id}`,
            status: "COMPLETED"
        } ], { session })

        await ledgerModel.create([ {
            account: originalTx.toAccount,
            amount: originalTx.amount,
            transaction: reversalTx._id,
            type: "DEBIT"
        } ], { session })

        await ledgerModel.create([ {
            account: originalTx.fromAccount,
            amount: originalTx.amount,
            transaction: reversalTx._id,
            type: "CREDIT"
        } ], { session })

        const updatedOriginal = await transactionModel.findOneAndUpdate(
            { _id: originalTx._id, status: "COMPLETED" },
            { status: "REVERSED" },
            { session, new: true }
        )

        if (!updatedOriginal) {
            throw new Error("Transaction already reversed")
        }

        await session.commitTransaction()
        return res.status(200).json({
            message: "Transaction reversed and refunded successfully",
            originalTransaction: updatedOriginal,
            reversalTransaction: reversalTx
        })
    } catch (error) {
        await session.abortTransaction()
        return res.status(400).json({
            message: error.message || "Could not reverse transaction"
        })
    } finally {
        session.endSession()
    }
}

async function getUserTransactions(req, res) {
    const accounts = await accountModel.find({ user: req.user._id }).select("_id accountNumber")
    const accountIds = accounts.map((acc) => acc._id)
    const accountIdStrings = new Set(accountIds.map((id) => id.toString()))

    if (accountIds.length === 0) {
        return res.status(200).json({
            transactions: [],
            pagination: { total: 0, page: 1, limit: 20, totalPages: 1 },
            summary: { totalSent: 0, totalReceived: 0, monthly: [] }
        })
    }

    const { type, search, fromDate, toDate, page = 1, limit = 50 } = req.query
    const parsedPage = Math.max(1, Number(page) || 1)
    const parsedLimit = Math.min(100, Math.max(1, Number(limit) || 50))

    const baseOr = [
        { fromAccount: { $in: accountIds } },
        { toAccount: { $in: accountIds } }
    ]

    let queryFilter = { $or: baseOr }
    if (type === "SENT") {
        queryFilter = { fromAccount: { $in: accountIds } }
    } else if (type === "RECEIVED") {
        queryFilter = { toAccount: { $in: accountIds }, fromAccount: { $nin: accountIds } }
    }

    if (fromDate || toDate) {
        queryFilter.createdAt = {}
        if (fromDate) queryFilter.createdAt.$gte = new Date(fromDate)
        if (toDate) {
            const end = new Date(toDate)
            end.setHours(23, 59, 59, 999)
            queryFilter.createdAt.$lte = end
        }
    }

    let allMatching = await transactionModel
        .find(queryFilter)
        .populate("fromAccount", "accountNumber")
        .populate("toAccount", "accountNumber")
        .sort({ createdAt: -1 })

    if (search && String(search).trim()) {
        const term = String(search).trim().toLowerCase()
        allMatching = allMatching.filter((tx) => {
            const fromId = String(tx.fromAccount?._id || tx.fromAccount).toLowerCase()
            const toId = String(tx.toAccount?._id || tx.toAccount).toLowerCase()
            const fromNum = String(tx.fromAccount?.accountNumber || "").toLowerCase()
            const toNum = String(tx.toAccount?.accountNumber || "").toLowerCase()
            const status = String(tx.status || "").toLowerCase()
            const amt = String(tx.amount)
            return (
                fromId.includes(term) ||
                toId.includes(term) ||
                fromNum.includes(term) ||
                toNum.includes(term) ||
                status.includes(term) ||
                amt.includes(term)
            )
        })
    }

    // Compute overall analytics across all user's completed transactions
    const allUserTxs = await transactionModel
        .find({ $or: baseOr, status: "COMPLETED" })
        .sort({ createdAt: 1 })

    let totalSent = 0
    let totalReceived = 0
    const monthlyMap = new Map()

    for (const tx of allUserTxs) {
        const isOut = accountIdStrings.has(String(tx.fromAccount))
        const isIn = accountIdStrings.has(String(tx.toAccount))
        if (isOut && isIn) continue

        const date = tx.createdAt ? new Date(tx.createdAt) : new Date()
        const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`
        const monthLabel = date.toLocaleString("en-IN", { month: "short", year: "2-digit" })

        if (!monthlyMap.has(monthKey)) {
            monthlyMap.set(monthKey, { key: monthKey, label: monthLabel, sent: 0, received: 0 })
        }
        const bucket = monthlyMap.get(monthKey)

        if (isOut) {
            totalSent += tx.amount
            bucket.sent += tx.amount
        } else if (isIn) {
            totalReceived += tx.amount
            bucket.received += tx.amount
        }
    }

    const total = allMatching.length
    const totalPages = Math.max(1, Math.ceil(total / parsedLimit))
    const paged = allMatching.slice((parsedPage - 1) * parsedLimit, parsedPage * parsedLimit)

    const formatted = paged.map((tx) => ({
        _id: tx._id,
        fromAccount: tx.fromAccount?._id || tx.fromAccount,
        toAccount: tx.toAccount?._id || tx.toAccount,
        fromAccountNumber: tx.fromAccount?.accountNumber || null,
        toAccountNumber: tx.toAccount?.accountNumber || null,
        amount: tx.amount,
        status: tx.status,
        idempotencyKey: tx.idempotencyKey,
        createdAt: tx.createdAt
    }))

    return res.status(200).json({
        transactions: formatted,
        pagination: { total, page: parsedPage, limit: parsedLimit, totalPages },
        summary: {
            totalSent,
            totalReceived,
            monthly: Array.from(monthlyMap.values()).slice(-6)
        }
    })
}

module.exports = {
    createTransaction,
    createInitialFundsTransaction,
    reverseTransaction,
    getUserTransactions
}

