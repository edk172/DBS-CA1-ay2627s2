document.addEventListener("DOMContentLoaded", () => {
    const token = localStorage.getItem("token");

    if (!token) {
        window.location.href = "/auth/login";
        return;
    }

    const username = localStorage.getItem("username") || "User";
    document.getElementById("navUsername").textContent = username;

    // Retrieve the review ID from the URL
    const urlParams = new URLSearchParams(window.location.search);
    const reviewId = urlParams.get("id");

    const productName = document.getElementById("productName");
    const orderInfo = document.getElementById("orderInfo");
    const verifiedPurchase = document.getElementById("verifiedPurchase");
    const ratingStars = document.getElementById("ratingStars");
    const ratingValue = document.getElementById("ratingValue");
    const reviewText = document.getElementById("reviewText");
    const reviewDate = document.getElementById("reviewDate");
    const deleteButton = document.getElementById("deleteButton");
    const messageElement = document.getElementById("message");
    const logoutButton = document.getElementById("logoutButton");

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

    // Format the review creation date
    function formatDate(dateValue) {
        const date = new Date(dateValue.replace(" ", "T"));

        return date.toLocaleString("en-SG", {
            day: "numeric",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit"
        });
    }

    // Retrieve the selected review
    async function loadReview() {
        deleteButton.disabled = true;

        if (!reviewId) {
            productName.textContent = "Review unavailable";
            showMessage("No review was selected.", "error");
            return;
        }

        try {
            const response = await fetch("/api/reviews/retrieve/all", {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            const data = await response.json();

            if (redirectToLogin(response, data)) {
                return;
            }

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message || "Failed to retrieve review."
                );
            }

            // Find the selected review belonging to the member
            const selectedReview = data.reviews.find((review) =>
                String(review.id) === reviewId
            );

            if (!selectedReview) {
                throw new Error(
                    "Review not found or unavailable to your account."
                );
            }

            // Display the existing review details
            productName.textContent = selectedReview.productName;
            orderInfo.textContent = `Order #${selectedReview.orderId}`;
            verifiedPurchase.hidden = false;

            ratingStars.textContent =
                "★".repeat(selectedReview.rating) +
                "☆".repeat(5 - selectedReview.rating);

            ratingValue.textContent =
                `${selectedReview.rating}/5`;

            reviewText.textContent = selectedReview.reviewText;

            reviewDate.textContent =
                `Reviewed on ${formatDate(selectedReview.createdAt)}`;

            deleteButton.disabled = false;

        } catch (error) {
            productName.textContent = "Review unavailable";
            showMessage(error.message, "error");
        }
    }

    // Delete the selected review
    deleteButton.addEventListener("click", async () => {
        if (deleteButton.disabled) {
            return;
        }

        messageElement.hidden = true;
        deleteButton.disabled = true;
        deleteButton.textContent = "Deleting...";

        try {
            const response = await fetch(
                `/api/reviews/delete/${encodeURIComponent(reviewId)}`,
                {
                    method: "DELETE",
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            const data = await response.json();

            if (redirectToLogin(response, data)) {
                return;
            }

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message || "Failed to delete review."
                );
            }

            // Store the success notification before redirecting
            sessionStorage.setItem(
                "reviewSuccessMessage",
                data.message
            );

            // Return to My Reviews after successful deletion
            window.location.href = "/review/retrieve/all";

        } catch (error) {
            showMessage(error.message, "error");

            deleteButton.disabled = false;
            deleteButton.textContent = "Delete Review";
        }
    });

    // Logout
    logoutButton.addEventListener("click", () => {
        localStorage.clear();
        window.location.href = "/auth/login";
    });

    loadReview();
});