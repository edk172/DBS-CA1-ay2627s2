document.addEventListener("DOMContentLoaded", () => {
    const token = localStorage.getItem("token");

    if (!token) {
        window.location.href = "/auth/login";
        return;
    }

    const username = localStorage.getItem("username") || "User";
    document.getElementById("navUsername").textContent = username;

    // Retrieve product and navigation information from the URL
    const urlParams = new URLSearchParams(window.location.search);
    const selectedProductId = urlParams.get("productId");
    const reviewSource = urlParams.get("from");

    const returnPath = selectedProductId
        ? reviewSource === "catalogue"
            ? "/product/retrieve"
            : `/product/retrieve?id=${encodeURIComponent(selectedProductId)}`
        : null;

    // Page elements
    const toReviewTab = document.getElementById("toReviewTab");
    const reviewedTab = document.getElementById("reviewedTab");
    const toReviewCount = document.getElementById("toReviewCount");
    const reviewedCount = document.getElementById("reviewedCount");
    const purchaseList = document.getElementById("purchaseList");
    const messageElement = document.getElementById("message");
    const logoutButton = document.getElementById("logoutButton");

    // Review dialog elements
    const reviewDialog = document.getElementById("reviewDialog");
    const reviewForm = document.getElementById("reviewForm");
    const closeDialogButton = document.getElementById("closeDialogButton");
    const cancelReviewButton = document.getElementById("cancelReviewButton");
    const modalMessage = document.getElementById("modalMessage");

    const dialogTitle = document.getElementById("dialogTitle");
    const dialogSubtitle = document.getElementById("dialogSubtitle");

    const selectedProductName = document.getElementById("selectedProductName");
    const selectedOrderInfo = document.getElementById("selectedOrderInfo");
    const selectedVerifiedPurchase = document.getElementById("selectedVerifiedPurchase");

    const purchaseSelectionGroup = document.getElementById("purchaseSelectionGroup");
    const purchaseSelect = document.getElementById("purchaseSelect");

    const ratingInput = document.getElementById("rating");
    const ratingDescription = document.getElementById("ratingDescription");
    const ratingStars = document.querySelectorAll(".rating-star");
    const reviewTextInput = document.getElementById("reviewText");
    const submitButton = document.getElementById("submitButton");

    let pendingPurchases = [];
    let reviewedPurchases = [];
    let modalPurchases = [];

    let activeTab = "pending";
    let isSubmitting = false;
    let messageTimeout;

    const ratingDescriptions = {
        1: "Very Poor",
        2: "Poor",
        3: "Average",
        4: "Good",
        5: "Excellent"
    };

    // Create HTML elements safely
    function createElement(tag, className, text) {
        const element = document.createElement(tag);

        if (className) {
            element.className = className;
        }

        if (text !== undefined) {
            element.textContent = text;
        }

        return element;
    }

    // Format dates for display
    function formatDate(dateValue) {
        if (!dateValue) {
            return "";
        }

        const date = new Date(String(dateValue).replace(" ", "T"));

        if (Number.isNaN(date.getTime())) {
            return "";
        }

        return date.toLocaleDateString("en-SG", {
            day: "numeric",
            month: "short",
            year: "numeric"
        });
    }

    // Display page feedback messages
    function showMessage(message, type) {
        clearTimeout(messageTimeout);

        messageElement.textContent = message;
        messageElement.className = `message ${type}`;
        messageElement.hidden = false;

        if (type === "success") {
            messageTimeout = setTimeout(() => {
                messageElement.hidden = true;
            }, 4000);
        }
    }

    // Display feedback inside the review dialog
    function showModalMessage(message, type) {
        modalMessage.textContent = message;
        modalMessage.className = `message ${type}`;
        modalMessage.hidden = false;
    }

    // Send authenticated API requests
    async function requestData(url, options = {}) {
        const response = await fetch(url, {
            ...options,
            headers: {
                Authorization: `Bearer ${token}`,
                ...options.headers
            }
        });

        const data = await response.json();

        if (
            response.status === 401 ||
            (response.status === 403 &&
                data.message === "Invalid or expired token.")
        ) {
            localStorage.clear();
            window.location.href = "/auth/login";
            throw new Error("Your session has expired.");
        }

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Something went wrong.");
        }

        return data;
    }

    // Retrieve eligible purchases and previously submitted reviews
    async function loadReviewData() {
        try {
            const [purchaseData, reviewData] = await Promise.all([
                requestData("/api/reviews/purchases/eligible"),
                requestData("/api/reviews/retrieve/all")
            ]);

            pendingPurchases = purchaseData.purchases;
            reviewedPurchases = reviewData.reviews;

            renderPurchaseList();

            return true;

        } catch (error) {
            purchaseList.textContent = "Unable to load purchases.";
            showMessage(error.message, "error");

            return false;
        }
    }

    // Create an individual purchase card
    function createPurchaseCard(purchase, isReviewed) {
        const card = createElement("article", "purchase-card");

        // Order information
        const header = createElement("div", "purchase-card-header");

        const orderDetails = createElement("div");

        const orderNumber = createElement(
            "strong",
            "",
            `Order #${purchase.orderId}`
        );

        const date = formatDate(
            isReviewed ? purchase.createdAt : purchase.orderDatetime
        );

        const dateLabel = createElement(
            "span",
            "",
            date
                ? ` | ${isReviewed ? "Reviewed on" : "Purchased on"} ${date}`
                : ""
        );

        orderDetails.append(orderNumber, dateLabel);

        const status = createElement(
            "span",
            "purchase-status",
            isReviewed ? "✓ Review submitted" : "✓ Completed"
        );

        header.append(orderDetails, status);

        // Product information
        const body = createElement("div", "purchase-card-body");

        const image = createElement("div", "purchase-image", "🍶");

        const details = createElement("div", "purchase-details");

        const productName = createElement(
            "h3",
            "",
            purchase.productName
        );

        details.appendChild(productName);

        if (isReviewed) {
            const rating = Number(purchase.rating);

            const stars = createElement(
                "div",
                "review-stars",
                "★".repeat(rating) + "☆".repeat(5 - rating)
            );

            const reviewText = createElement(
                "p",
                "",
                purchase.reviewText
            );

            details.append(stars, reviewText);

        } else {
            const quantity = createElement(
                "p",
                "",
                `Quantity: ${purchase.quantity}`
            );

            details.appendChild(quantity);
        }

        const productLink = createElement(
            "a",
            "purchase-product-link",
            "View Product ↗"
        );

        productLink.href =
            `/product/retrieve?id=${encodeURIComponent(purchase.productId)}`;

        details.appendChild(productLink);

        // Purchase action
        const action = createElement("div", "purchase-action");

        if (isReviewed) {
            const viewReviewButton = createElement(
                "a",
                "btn-update-review",
                "View Your Review →"
            );

            viewReviewButton.href =
                `/review/retrieve/all#review-${purchase.id}`;

            action.appendChild(viewReviewButton);

        } else {
            const writeReviewButton = createElement(
                "button",
                "btn-review",
                "Write a Review"
            );

            writeReviewButton.type = "button";

            writeReviewButton.addEventListener("click", () => {
                openReviewDialog([purchase], purchase.productName);
            });

            action.appendChild(writeReviewButton);
        }

        body.append(image, details, action);
        card.append(header, body);

        return card;
    }

    // Render purchases based on the selected tab
    function renderPurchaseList() {
        toReviewCount.textContent = pendingPurchases.length;
        reviewedCount.textContent = reviewedPurchases.length;

        toReviewTab.classList.toggle(
            "active",
            activeTab === "pending"
        );

        reviewedTab.classList.toggle(
            "active",
            activeTab === "reviewed"
        );

        toReviewTab.setAttribute(
            "aria-pressed",
            String(activeTab === "pending")
        );

        reviewedTab.setAttribute(
            "aria-pressed",
            String(activeTab === "reviewed")
        );

        purchaseList.replaceChildren();

        const isReviewed = activeTab === "reviewed";

        const purchases = isReviewed
            ? reviewedPurchases
            : pendingPurchases;

        if (purchases.length === 0) {
            const emptyState = createElement("div", "purchase-empty");

            const heading = createElement(
                "h2",
                "",
                isReviewed
                    ? "No reviews yet"
                    : "You're all caught up!"
            );

            const description = createElement(
                "p",
                "",
                isReviewed
                    ? "Your submitted reviews will appear here."
                    : "You have no more eligible purchases to review."
            );

            const action = createElement(
                isReviewed ? "button" : "a",
                "btn-review",
                isReviewed ? "View Eligible Purchases" : "Browse Products"
            );

            if (isReviewed) {
                action.type = "button";

                action.addEventListener("click", () => {
                    activeTab = "pending";
                    renderPurchaseList();
                });

            } else {
                action.href = "/product/retrieve";
            }

            emptyState.append(heading, description, action);
            purchaseList.appendChild(emptyState);

            return;
        }

        purchases.forEach((purchase) => {
            purchaseList.appendChild(
                createPurchaseCard(purchase, isReviewed)
            );
        });
    }

    // Switch between To Review and Reviewed
    toReviewTab.addEventListener("click", () => {
        activeTab = "pending";
        renderPurchaseList();
    });

    reviewedTab.addEventListener("click", () => {
        activeTab = "reviewed";
        renderPurchaseList();
    });

    // Display the selected star rating
    function displayRating(rating) {
        ratingStars.forEach((star) => {
            const starRating = Number(star.dataset.rating);
            const isSelected = starRating <= rating;

            star.textContent = isSelected ? "★" : "☆";

            star.classList.toggle("selected", isSelected);

            star.setAttribute(
                "aria-pressed",
                String(starRating === rating)
            );

            star.style.color = isSelected
                ? "#e89d28"
                : "#b8c2cc";
        });

        ratingDescription.textContent =
            ratingDescriptions[rating] || "Select a rating";
    }

    // Handle star selection and hover
    ratingStars.forEach((star) => {
        star.addEventListener("click", () => {
            ratingInput.value = star.dataset.rating;
            displayRating(Number(ratingInput.value));
        });

        star.addEventListener("mouseenter", () => {
            displayRating(Number(star.dataset.rating));
        });

        star.addEventListener("mouseleave", () => {
            displayRating(Number(ratingInput.value));
        });
    });

    // Display the currently selected purchase in the dialog
    function renderSelectedPurchase() {
        const purchase = modalPurchases.find((item) =>
            String(item.saleOrderItemId) === purchaseSelect.value
        );

        if (!purchase) {
            selectedOrderInfo.textContent =
                modalPurchases.length > 0
                    ? "Select the order you want to review."
                    : "No eligible purchases for this product.";

            selectedVerifiedPurchase.hidden = true;
            submitButton.disabled = true;

            return;
        }

        selectedProductName.textContent = purchase.productName;

        selectedOrderInfo.textContent =
            `Order #${purchase.orderId} · Quantity: ${purchase.quantity}`;

        selectedVerifiedPurchase.hidden = false;
        submitButton.disabled = isSubmitting;
    }

    // Open the review pop-up
    function openReviewDialog(purchases, productName) {
        modalPurchases = purchases;

        reviewForm.reset();
        displayRating(0);

        modalMessage.hidden = true;

        selectedProductName.textContent = productName;

        purchaseSelect.replaceChildren();

        // No completed, unreviewed purchases for this product
        if (purchases.length === 0) {

            dialogTitle.textContent = "Review Unavailable";

            dialogSubtitle.textContent =
            "This product is currently not eligible for a review.";

            cancelReviewButton.textContent = "Got It";

            selectedOrderInfo.textContent = "No eligible purchases";

            selectedVerifiedPurchase.hidden = true;
            purchaseSelectionGroup.hidden = true;
            reviewForm.hidden = true;
            submitButton.hidden = true;

            showModalMessage(
                "You can only review completed purchases that have not already been reviewed.",
                "error"
            );

        } else {
                dialogTitle.textContent = "How did you like it?";

                dialogSubtitle.textContent =
                    "Share your honest experience with your purchase.";

                cancelReviewButton.textContent = "Cancel";

                reviewForm.hidden = false;
                submitButton.hidden = false;

                purchaseSelectionGroup.hidden =
                purchases.length === 1;

            // Ask the customer to select an order only if necessary
            if (purchases.length > 1) {
                const placeholder = createElement(
                    "option",
                    "",
                    "Select an order"
                );

                placeholder.value = "";
                purchaseSelect.appendChild(placeholder);
            }

            purchases.forEach((purchase) => {
                const option = createElement(
                    "option",
                    "",
                    `Order #${purchase.orderId} (Qty: ${purchase.quantity})`
                );

                option.value = purchase.saleOrderItemId;

                purchaseSelect.appendChild(option);
            });

            // Automatically select the purchase when there is only one
            if (purchases.length === 1) {
                purchaseSelect.value = purchases[0].saleOrderItemId;
            }

            renderSelectedPurchase();
        }

        if (!reviewDialog.open) {
            reviewDialog.showModal();
        }
    }

    purchaseSelect.addEventListener("change", renderSelectedPurchase);

    // Close the review dialog or return to the original page
    function closeReviewDialog() {
        if (isSubmitting) {
            return;
        }

        if (returnPath) {
            window.location.href = returnPath;
        } else {
            reviewDialog.close();
        }
    }

    closeDialogButton.addEventListener("click", closeReviewDialog);
    cancelReviewButton.addEventListener("click", closeReviewDialog);

    // Handle the Escape key
    reviewDialog.addEventListener("cancel", (event) => {
        event.preventDefault();
        closeReviewDialog();
    });

    // Submit a new review
    reviewForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        if (isSubmitting || !purchaseSelect.value) {
            return;
        }

        modalMessage.hidden = true;

        isSubmitting = true;

        submitButton.disabled = true;
        cancelReviewButton.disabled = true;
        closeDialogButton.disabled = true;

        submitButton.textContent = "Submitting...";

        const saleOrderItemId = Number(purchaseSelect.value);

        const rating = ratingInput.value
            ? Number(ratingInput.value)
            : null;

        const reviewText = reviewTextInput.value;

        try {
            const data = await requestData("/api/reviews/create", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    saleOrderItemId,
                    rating,
                    reviewText
                })
            });

            // Return to the product page if the review was started there
            if (returnPath) {
                sessionStorage.setItem(
                    "productReviewSuccessMessage",
                    data.message
                );

                window.location.href = returnPath;

                return;
            }

            // Close the dialog and refresh both purchase lists
            reviewDialog.close();

            await loadReviewData();

            showMessage(data.message, "success");

        } catch (error) {
            showModalMessage(error.message, "error");

        } finally {
            isSubmitting = false;

            submitButton.disabled = !purchaseSelect.value;
            cancelReviewButton.disabled = false;
            closeDialogButton.disabled = false;

            submitButton.textContent = "Submit Review";
        }
    });

    // Handle reviews started from the product catalogue or details page
    async function initialisePage() {
        const loaded = await loadReviewData();

        if (!loaded || !selectedProductId) {
            return;
        }

        const matchingPurchases = pendingPurchases.filter((purchase) =>
            String(purchase.productId) === selectedProductId
        );

        let productName = "Selected Product";

        if (matchingPurchases.length > 0) {
            productName = matchingPurchases[0].productName;

        } else {
            try {
                const data = await requestData(
                    `/api/product/retrieve/${encodeURIComponent(selectedProductId)}`
                );

                productName = data.product.name;

            } catch (error) {
                showMessage(error.message, "error");
            }
        }

        openReviewDialog(matchingPurchases, productName);
    }

    // Logout
    logoutButton.addEventListener("click", () => {
        localStorage.clear();
        window.location.href = "/auth/login";
    });

    initialisePage();
});