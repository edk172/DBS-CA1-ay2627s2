let currentOrders = [];

// Initialise the administrator dashboard
document.addEventListener("DOMContentLoaded", () => {
    const token = localStorage.getItem("token");
    const role = Number(localStorage.getItem("role"));

    // Redirect unauthenticated users and non-admins
    if (!token || role !== 1) {
        window.location.href = "/auth/login";
        return;
    }

    const username = localStorage.getItem("username") || "Admin";

    document.getElementById("navUsername").textContent =
        username;

    // Initially display all historical orders
    document.getElementById("startDate").value = "";
    document.getElementById("endDate").value = "";

    loadSummary();
});

// Create HTML elements safely
function createElement(tagName, className, text) {
    const element = document.createElement(tagName);

    if (className) {
        element.className = className;
    }

    if (text !== undefined) {
        element.textContent = text;
    }

    return element;
}

// Format monetary values
function formatCurrency(value) {
    if (value === null || value === undefined) {
        return "–";
    }

    return `S$${Number(value).toLocaleString("en-SG", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    })}`;
}

// Format order dates
function formatDate(dateValue) {
    if (!dateValue) {
        return "–";
    }

    const date = new Date(
        String(dateValue).slice(0, 10) + "T00:00:00"
    );

    if (Number.isNaN(date.getTime())) {
        return "–";
    }

    return date.toLocaleDateString("en-SG", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    });
}

// Retrieve the filtered sales order summary
async function loadSummary() {
    const token = localStorage.getItem("token");
    const messageElement = document.getElementById("message");

    const filters = {
        startDate: document.getElementById("startDate").value,
        endDate: document.getElementById("endDate").value,
        productType: document.getElementById("productCategory").value,
        sortBy: document.getElementById("sortBy").value,
        productSortBy: document.getElementById("productSortBy").value,
        gender: document.getElementById("genderFilter").value,
        status: document.getElementById("statusFilter").value,
        ageGroup: document.getElementById("ageGroup").value
    };

    const params = new URLSearchParams();

    // Include only filters selected by the administrator
    Object.entries(filters).forEach(([name, value]) => {
        if (value) {
            params.set(name, value);
        }
    });

    messageElement.className = "message hidden";

    currentOrders = [];

    setLoading(true);
    showLoadingRows();

    try {
        const response = await fetch(
            `/api/admin/dashboard/salesOrderSummary?${params.toString()}`,
            {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        const data = await response.json();

        // Handle authentication and administrator access errors
        if (
            response.status === 401 ||
            response.status === 403
        ) {
            localStorage.clear();

            window.location.href = "/auth/login";
            return;
        }

        if (!response.ok || !data.success) {
            throw new Error(
                data.message || "Failed to retrieve sales data."
            );
        }

        const dashboardData = data.data;

        currentOrders = dashboardData.orders;

        // Display database-generated results
        updateStatCards(dashboardData.summary);

        renderTable(dashboardData.orders);

        renderProductSummary(
            dashboardData.productSummary
        );

        renderCategoryChart(
            dashboardData.categorySummary
        );

    } catch (error) {
        clearDashboard();

        showMessage(
            messageElement,
            error.message,
            "error"
        );

    } finally {
        setLoading(false);
    }
}

// Enable or disable controls while retrieving data
function setLoading(isLoading) {
    const filterControls = document.querySelectorAll(
        ".filter-panel input, .filter-panel select, .filter-panel button"
    );

    filterControls.forEach((control) => {
        control.disabled = isLoading;
    });

    document.getElementById("sortBy").disabled = isLoading;

    const searchButton = document.querySelector(".btn-search");

    searchButton.textContent = isLoading
        ? "Loading..."
        : "🔍 Search";

    document.getElementById("exportButton").disabled =
        isLoading || currentOrders.length === 0;
}

// Display statistics calculated in PostgreSQL
function updateStatCards(summary) {
    document.getElementById("statTotalOrders").textContent =
        summary.totalOrders;

    document.getElementById("statTotalOrderValue").textContent =
    formatCurrency(summary.totalOrderValue);

    document.getElementById("statTotalRevenue").textContent =
        formatCurrency(summary.totalRevenue);

    document.getElementById("statTotalCustomers").textContent =
        summary.totalCustomers;

    document.getElementById("statAvgOrder").textContent =
        formatCurrency(summary.avgOrderValue);
}

// Display an empty state inside a table
function showEmptyTable(tableBody, columnCount, message) {
    const row = createElement("tr");

    const cell = createElement(
        "td",
        "table-placeholder",
        message
    );

    cell.colSpan = columnCount;

    row.appendChild(cell);

    tableBody.replaceChildren(row);
}

// Display detailed order records
function renderTable(rows) {
    const tableBody =
        document.getElementById("summaryTableBody");

    const countElement =
        document.getElementById("resultCount");

    tableBody.replaceChildren();

    countElement.textContent =
        `${rows.length} order item${rows.length !== 1 ? "s" : ""}`;

    if (rows.length === 0) {
        showEmptyTable(
            tableBody,
            10,
            "No order records match your selected filters."
        );

        return;
    }

    rows.forEach((order) => {
        const row = createElement("tr");

        // Order ID
        const orderIdCell = createElement(
            "td",
            "order-id",
            `#${order.orderId}`
        );

        // Gender display
        const gender = order.gender === "M"
            ? "Male"
            : order.gender === "F"
                ? "Female"
                : "–";

        // Product category badge
        const categoryCell = createElement("td");

        const categoryBadge = createElement(
            "span",
            "status-badge category-badge",
            order.productType || "Uncategorised"
        );

        categoryCell.appendChild(categoryBadge);

        // Order status badge
        const statusClasses = {
            COMPLETED: "status-completed",
            PACKING: "status-packing",
            CANCELLED: "status-cancelled"
        };

        const statusCell = createElement("td");

        const statusBadge = createElement(
            "span",
            `status-badge ${statusClasses[order.status] || ""}`,
            order.status || "Unknown"
        );

        statusCell.appendChild(statusBadge);

        // Append the order details
        row.append(
            orderIdCell,
            createElement(
                "td",
                "",
                formatDate(order.orderDatetime)
            ),
            createElement(
                "td",
                "",
                order.customerName || "–"
            ),
            createElement("td", "", gender),
            createElement(
                "td",
                "",
                order.productName || "Unnamed product"
            ),
            categoryCell,
            createElement("td", "", order.quantity),
            createElement(
                "td",
                "",
                formatCurrency(order.unitPrice)
            ),
            createElement(
                "td",
                "amount-cell",
                formatCurrency(order.totalAmount)
            ),
            statusCell
        );

        tableBody.appendChild(row);
    });
}

// Display product sales performance
function renderProductSummary(products) {
    const tableBody =
        document.getElementById("productSummaryBody");

    const countElement =
        document.getElementById("productSummaryCount");

    tableBody.replaceChildren();

    countElement.textContent =
        `${products.length} product${products.length !== 1 ? "s" : ""}`;

    if (products.length === 0) {
        showEmptyTable(
            tableBody,
            6,
            "No completed product sales match your filters."
        );

        return;
    }

    products.forEach((product) => {
        const row = createElement("tr");

        row.append(
            createElement(
                "td",
                "product-summary-name",
                product.productName || "Unnamed product"
            ),
            createElement(
                "td",
                "",
                product.productType || "Uncategorised"
            ),
            createElement(
                "td",
                "",
                product.totalOrders
            ),
            createElement(
                "td",
                "",
                product.totalCustomers
            ),
            createElement(
                "td",
                "",
                product.totalUnitsSold
            ),
            createElement(
                "td",
                "amount-cell",
                formatCurrency(product.totalRevenue)
            )
        );

        tableBody.appendChild(row);
    });
}

// Visualise category revenue using horizontal bars
function renderCategoryChart(categories) {
    const chart = document.getElementById("categoryChart");

    chart.replaceChildren();

    if (categories.length === 0) {
        chart.appendChild(
            createElement(
                "p",
                "analytics-empty",
                "No completed sales match your selected filters."
            )
        );

        return;
    }

    // Determine the visual scale for the chart
    const highestRevenue = Math.max(
        0,
        ...categories.map((category) =>
            Number(category.totalRevenue)
        )
    );

    categories.forEach((category) => {
        const chartRow = createElement("div", "chart-row");

        const categoryName = createElement(
            "span",
            "chart-label",
            category.productType
        );

        const revenue = Number(category.totalRevenue);

        const barTrack = createElement(
            "div",
            "chart-track"
        );

        const bar = createElement(
            "div",
            "chart-bar"
        );

        const barWidth = highestRevenue > 0
            ? (revenue / highestRevenue) * 100
            : 0;

        bar.style.width = `${barWidth}%`;

        barTrack.appendChild(bar);

        const revenueLabel = createElement(
            "span",
            "chart-value",
            formatCurrency(revenue)
        );

        chartRow.append(
            categoryName,
            barTrack,
            revenueLabel
        );

        chart.appendChild(chartRow);
    });
}

// Display loading states
function showLoadingRows() {
    document.getElementById("resultCount").textContent =
        "Loading...";

    document.getElementById("productSummaryCount").textContent =
        "Loading...";

    showEmptyTable(
        document.getElementById("summaryTableBody"),
        10,
        "Loading order records..."
    );

    showEmptyTable(
        document.getElementById("productSummaryBody"),
        6,
        "Loading product performance..."
    );

    document.getElementById("categoryChart").replaceChildren(
        createElement(
            "p",
            "analytics-empty",
            "Loading category revenue..."
        )
    );

    [
    "statTotalOrders",
    "statTotalOrderValue",
    "statTotalRevenue",
    "statTotalCustomers",
    "statAvgOrder"
    ].forEach((id) => {
        document.getElementById(id).textContent = "–";
    });
}

// Clear dashboard results after a failed request
function clearDashboard() {
    currentOrders = [];

    renderTable([]);
    renderProductSummary([]);
    renderCategoryChart([]);

    document.getElementById("resultCount").textContent =
        "No data loaded";

    [
    "statTotalOrders",
    "statTotalOrderValue",
    "statTotalRevenue",
    "statTotalCustomers",
    "statAvgOrder"
    ].forEach((id) => {
        document.getElementById(id).textContent = "–";
    });

    document.getElementById("exportButton").disabled = true;
}

// Reset filters and retrieve all sales records
function resetFilters() {
    document.getElementById("startDate").value = "";
    document.getElementById("endDate").value = "";
    document.getElementById("productCategory").value = "";
    document.getElementById("genderFilter").value = "";
    document.getElementById("statusFilter").value = "";
    document.getElementById("ageGroup").value = "";
    document.getElementById("sortBy").value = "order_date";
    document.getElementById("productSortBy").value = "revenue_desc";

    loadSummary();
}

// Escape CSV values and prevent spreadsheet formula injection
function escapeCSV(value) {
    let text = value === null || value === undefined
        ? ""
        : String(value);

    // Prevent user-generated text from becoming a spreadsheet formula
    if (
        typeof value === "string" &&
        /^[\t\r\n ]*[=+\-@]|^[\t\r\n]/.test(text)
    ) {
        text = "'" + text;
    }

    return `"${text.replace(/"/g, '""')}"`;
}

// Export the currently displayed order records
function exportCSV() {
    if (currentOrders.length === 0) {
        showMessage(
            document.getElementById("message"),
            "There are no order records to export.",
            "error"
        );

        return;
    }

    const headers = [
        "Order ID",
        "Order Date",
        "Customer Username",
        "Gender",
        "Product Name",
        "Category",
        "Quantity",
        "Unit Price (SGD)",
        "Total Amount (SGD)",
        "Status"
    ];

    const csvRows = [
        headers.map(escapeCSV).join(",")
    ];

    currentOrders.forEach((order) => {
        const row = [
            order.orderId,
            order.orderDatetime,
            order.customerName,
            order.gender,
            order.productName,
            order.productType,
            Number(order.quantity),
            Number(order.unitPrice),
            Number(order.totalAmount),
            order.status
        ];

        csvRows.push(
            row.map(escapeCSV).join(",")
        );
    });

    const csvContent = "\uFEFF" + csvRows.join("\r\n");

    const file = new Blob(
        [csvContent],
        {
            type: "text/csv;charset=utf-8;"
        }
    );

    const fileUrl = URL.createObjectURL(file);

    const downloadLink = document.createElement("a");

    downloadLink.href = fileUrl;
    downloadLink.download = "hydromax-sales-order-summary.csv";

    document.body.appendChild(downloadLink);

    downloadLink.click();

    downloadLink.remove();

    setTimeout(() => {
        URL.revokeObjectURL(fileUrl);
    }, 1000);
}

// Display feedback messages
function showMessage(element, message, type) {
    element.textContent = message;
    element.className = `message ${type}`;
}

// Logout
function logout() {
    localStorage.clear();
    window.location.href = "/auth/login";
}