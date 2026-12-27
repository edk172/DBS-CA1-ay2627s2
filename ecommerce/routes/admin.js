const express = require("express");
const router = express.Router();

const adminController = require("../controllers/adminController");

const {
    verifyToken,
    verifyAdmin
} = require("../middleware/auth");

// Retrieve sales order summary for administrators
router.get(
    "/dashboard/salesOrderSummary",
    verifyToken,
    verifyAdmin,
    adminController.getSaleOrderSummary
);

module.exports = router;