document.addEventListener("DOMContentLoaded", () => {
    const token = localStorage.getItem("token");

    if (!token) {
        window.location.href = "/auth/login";
        return;
    }

    const username = localStorage.getItem("username") || "User";
    document.getElementById("navUsername").textContent = username;

    // Retrieve the product selected from the product page
    const selectedProductId = localStorage.getItem("selectedProductId");

    // Clear the temporary product selection
    localStorage.removeItem("selectedProductId");
    localStorage.removeItem("selectedProductName");

    const reviewForm = document.getElementById("reviewForm");
    const purchaseSelect = document.getElementById("purchaseSelect");
    const purchaseInfo = document.getElementById("purchaseInfo");
    const ratingInput = document.getElementById("rating");
    const reviewTextInput = document.getElementById("reviewText");
    const submitButton = document.getElementById("submitButton");
    const messageElement = document.getElementById("message");
    const logoutButton = document.getElementById("logoutButton");

    const ratingStars = document.querySelectorAll(".rating-star");
const ratingDescription = document.getElementById("ratingDescription");

const ratingDescriptions = [
    "Select a rating",
    "Very poor",
    "Poor",
    "Average",
    "Good",
    "Excellent"
];

// Display the selected rating
function displayRating(selectedRating) {
    ratingInput.value = selectedRating || "";

    ratingStars.forEach((star) => {
        const starRating = Number(star.dataset.rating);
        const isSelected = starRating <= selectedRating;

        star.classList.toggle("selected", isSelected);
        star.textContent = isSelected ? "★" : "☆";

        star.setAttribute(
            "aria-pressed",
            String(starRating === selectedRating)
        );
    });

    ratingDescription.textContent = ratingDescriptions[selectedRating];
}

    // Display feedback messages
    function showMessage(message, type) {
        messageElement.textContent = message;
        messageElement.className = `message ${type}`;
        messageElement.hidden = false;
    }

    // Handle expired or invalid authentication
    function redirectToLogin(response, data) {
        if (
            response.status === 401 ||
            (response.status === 403 &&
                data.message === "Invalid or expired token.")
        ) {
            localStorage.clear();
            window.location.href = "/auth/login";
            return true;
        }

        return false;
    }

    // Retrieve completed purchases eligible for review
    async function loadPurchases() {
        submitButton.disabled = true;

        try {
            const response = await fetch("/api/reviews/purchases/eligible", {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            const data = await response.json();

            if (redirectToLogin(response, data)) {
                return;
            }

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Failed to retrieve purchases.");
            }

            // Display purchases of the selected product when applicable
            const eligiblePurchases = selectedProductId ? data.purchases.filter((purchase) =>
            String(purchase.productId) === selectedProductId
            )
            : data.purchases;

            purchaseSelect.replaceChildren();

            const placeholder = document.createElement("option");
            placeholder.value = "";
            placeholder.textContent = "Select a purchased product";
            purchaseSelect.appendChild(placeholder);

            if (eligiblePurchases.length === 0) {
                placeholder.textContent = "No eligible purchases";
                purchaseInfo.textContent = selectedProductId ? "You have no eligible purchases for this product. Open Write a Review to see all eligible purchases."
                : "You have no completed, unreviewed purchases.";

                purchaseSelect.disabled = true;
                return;
            }

            purchaseSelect.disabled = false;

            eligiblePurchases.forEach((purchase) => {
                const option = document.createElement("option");

                option.value = purchase.saleOrderItemId;
                option.textContent =
                    `${purchase.productName} — Order #${purchase.orderId} ` +
                    `(Qty: ${purchase.quantity})`;

                purchaseSelect.appendChild(option);
            });

            purchaseInfo.textContent =
                "Only completed, unreviewed purchases are shown.";

            submitButton.disabled = false;

        } catch (error) {
            showMessage(error.message, "error");
        }
    }

    // Submit a new review
    reviewForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        messageElement.hidden = true;
        submitButton.disabled = true;
        submitButton.textContent = "Submitting...";

        const saleOrderItemId = purchaseSelect.value
            ? Number(purchaseSelect.value)
            : null;

        const rating = ratingInput.value
            ? Number(ratingInput.value)
            : null;

        const reviewText = reviewTextInput.value;

        try {
            const response = await fetch("/api/reviews/create", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    saleOrderItemId,
                    rating,
                    reviewText
                })
            });

            const data = await response.json();

            if (redirectToLogin(response, data)) {
                return;
            }

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Failed to create review.");
            }

            showMessage(data.message, "success");

            reviewForm.reset();

            // Remove newly reviewed purchases from the dropdown
            await loadPurchases();

        } catch (error) {
            showMessage(error.message, "error");
            submitButton.disabled = false;

        } finally {
            submitButton.textContent = "Submit Review";
        }
    });

    // Allow customers to select a rating by clicking a star
    ratingStars.forEach((star) => {
    star.addEventListener("click", () => {
        displayRating(Number(star.dataset.rating));
    });
    });

    // Clear the selected rating when the form is reset
    reviewForm.addEventListener("reset", () => {
    displayRating(0);
    });

    // Logout
    logoutButton.addEventListener("click", () => {
    localStorage.clear();
    window.location.href = "/auth/login";
    });

    loadPurchases();
});

