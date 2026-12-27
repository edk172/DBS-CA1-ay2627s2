const adminModel = require("../models/adminModel");

// Retrieve the sales order summary
async function getSaleOrderSummary(req, res) {
    try {
        // Retrieve the administrator ID from the verified JWT
        const adminId = req.user.id;

        // Retrieve the selected filters
        const filters = {
            startDate: req.query.startDate,
            endDate: req.query.endDate,
            productType: req.query.productType,
            gender: req.query.gender,
            status: req.query.status,
            ageGroup: req.query.ageGroup,
            sortBy: req.query.sortBy,
            productSortBy: req.query.productSortBy
        };

        // Ensure each supplied filter is a single string
        for (const value of Object.values(filters)) {
            if (
                value !== undefined &&
                typeof value !== "string"
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid filter format."
                });
            }
        }

        const summaryData =
            await adminModel.getSaleOrderSummary(
                adminId,
                filters
            );

        return res.status(200).json({
            success: true,
            data: summaryData
        });

    } catch (error) {
        // Handle database administrator access validation
        if (
            error.code === "P0001" &&
            error.message ===
                "Only administrators can access the sales order summary."
        ) {
            return res.status(403).json({
                success: false,
                message: error.message
            });
        }

        // Handle validation errors raised by the SQL function
        if (error.code === "P0001") {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }

        // Handle invalid date input
        if (
            error.code === "22007" ||
            error.code === "22008"
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid date."
            });
        }

        // Handle unexpected server errors
        console.error("Failed to retrieve sales order summary:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve sales order summary."
        });
    }
}

module.exports = {
    getSaleOrderSummary
};