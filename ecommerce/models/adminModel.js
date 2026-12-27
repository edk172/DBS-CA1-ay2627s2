const db = require("../config/database");

// Retrieve filtered and summarised sales order data
async function getSaleOrderSummary(adminId, filters) {
    const {
        startDate,
        endDate,
        productType,
        gender,
        status,
        ageGroup,
        sortBy,
        productSortBy
    } = filters;

    const result = await db.query(
        `
        SELECT public.get_sale_order_summary(
            $1::INTEGER,
            $2::DATE,
            $3::DATE,
            $4::TEXT,
            $5::TEXT,
            $6::TEXT,
            $7::TEXT,
            $8::TEXT,
            $9::TEXT
        ) AS summary_data
        `,
        [
            adminId,
            startDate || null,
            endDate || null,
            productType || null,
            gender || null,
            status || null,
            ageGroup || null,
            sortBy || "order_date",
            productSortBy || "revenue_desc"
        ]
    );

    return result.rows[0].summaryData;
}

module.exports = {
    getSaleOrderSummary
};