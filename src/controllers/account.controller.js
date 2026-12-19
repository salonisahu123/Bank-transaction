const accountModel = require("../models/account.model");
const ledgerModel = require("../models/ledger.model");

async function createAccountController(req, res) {
    const user = req.user;

    const account = await accountModel.create({
        user: user._id
    });

    res.status(201).json({
        account
    });
}

async function getUserAccountsController(req, res) {
    const accounts = await accountModel.find({ user: req.user._id });

    // Backfill readable accountNumber for legacy accounts created before this field existed
    for (const acc of accounts) {
        if (!acc.accountNumber) {
            await acc.save();
        }
    }

    res.status(200).json({
        accounts
    });
}

async function getAccountBalanceController(req, res) {
    const { accountId } = req.params;

    const account = await accountModel.findOne({
        _id: accountId,
        user: req.user._id
    });

    if (!account) {
        return res.status(404).json({
            message: "Account not found"
        });
    }

    const balance = await account.getBalance();

    res.status(200).json({
        accountId: account._id,
        accountNumber: account.accountNumber,
        balance: balance
    });
}

async function updateAccountStatusController(req, res) {
    const { accountId } = req.params;
    const { status } = req.body;

    if (![ "ACTIVE", "FROZEN", "CLOSED" ].includes(status)) {
        return res.status(400).json({
            message: "Status must be ACTIVE, FROZEN, or CLOSED"
        });
    }

    const account = await accountModel.findOne({
        _id: accountId,
        user: req.user._id
    });

    if (!account) {
        return res.status(404).json({
            message: "Account not found"
        });
    }

    if (account.status === "CLOSED") {
        return res.status(400).json({
            message: "Closed accounts cannot be modified"
        });
    }

    if (status === "CLOSED") {
        const balance = await account.getBalance();
        if (balance !== 0) {
            return res.status(400).json({
                message: `Cannot close account with non-zero balance (${balance})`
            });
        }
    }

    account.status = status;
    await account.save();

    return res.status(200).json({
        message: `Account status updated to ${status}`,
        account
    });
}

async function getAccountLedgerController(req, res) {
    const { accountId } = req.params;

    const account = await accountModel.findOne({
        _id: accountId,
        user: req.user._id
    });

    if (!account) {
        return res.status(404).json({
            message: "Account not found"
        });
    }

    const entries = await ledgerModel
        .find({ account: account._id })
        .populate("transaction", "fromAccount toAccount status idempotencyKey createdAt")
        .sort({ createdAt: 1, _id: 1 });

    let runningBalance = 0;
    const passbook = entries.map((entry) => {
        runningBalance += entry.type === "CREDIT" ? entry.amount : -entry.amount;
        return {
            _id: entry._id,
            type: entry.type,
            amount: entry.amount,
            runningBalance,
            transactionId: entry.transaction?._id || entry.transaction,
            transactionStatus: entry.transaction?.status || "COMPLETED",
            createdAt: entry.createdAt || entry._id.getTimestamp()
        };
    }).reverse();

    return res.status(200).json({
        account,
        balance: runningBalance,
        entries: passbook
    });
}

module.exports = {
    createAccountController,
    getUserAccountsController,
    getAccountBalanceController,
    updateAccountStatusController,
    getAccountLedgerController
};