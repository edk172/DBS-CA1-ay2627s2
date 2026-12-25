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

    const reviewForm = document.getElementById("reviewForm");
    const productName = document.getElementById("productName");
    const orderInfo = document.getElementById("orderInfo");
    const verifiedPurchase = document.getElementById("verifiedPurchase");
    const ratingInput = document.getElementById("rating");
    const ratingStars = document.querySelectorAll(".rating-star");
    const ratingDescription = document.getElementById("ratingDescription");
    const reviewTextInput = document.getElementById("reviewText");
    const submitButton = document.getElementById("submitButton");
    const messageElement = document.getElementById("message");
    const logoutButton = document.getElementById("logoutButton");

    const ratingDescriptions = [
        "Select a rating",
        "Very poor",
        "Poor",
        "Average",
        "Good",
        "Excellent"
    ];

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

    // Enable or disable the review form
    function setFormEnabled(isEnabled) {
        reviewTextInput.disabled = !isEnabled;
        submitButton.disabled = !isEnabled;

        ratingStars.forEach((star) => {
            star.disabled = !isEnabled;
        });
    }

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

        ratingDescription.textContent =
            ratingDescriptions[selectedRating];
    }

    // Retrieve and display the existing review
    async function loadReview() {
        setFormEnabled(false);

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

            // Find the selected review from the member's reviews
            const selectedReview = data.reviews.find((review) =>
                String(review.id) === reviewId
            );

            if (!selectedReview) {
                throw new Error(
                    "Review not found or unavailable to your account."
                );
            }

            // Prefill the existing purchase and review information
            productName.textContent = selectedReview.productName;
            orderInfo.textContent = `Order #${selectedReview.orderId}`;
            verifiedPurchase.hidden = false;

            reviewTextInput.value = selectedReview.reviewText;
            displayRating(Number(selectedReview.rating));

            setFormEnabled(true);

        } catch (error) {
            productName.textContent = "Review unavailable";
            showMessage(error.message, "error");
        }
    }

    // Allow customers to change their rating
    ratingStars.forEach((star) => {
        star.addEventListener("click", () => {
            displayRating(Number(star.dataset.rating));
        });
    });

    // Submit the updated review
    reviewForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        if (submitButton.disabled) {
            return;
        }

        messageElement.hidden = true;
        setFormEnabled(false);
        submitButton.textContent = "Saving...";

        const rating = ratingInput.value
            ? Number(ratingInput.value)
            : null;

        const reviewText = reviewTextInput.value;

        try {
            const response = await fetch(
                `/api/reviews/update/${encodeURIComponent(reviewId)}`,
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        rating,
                        reviewText
                    })
                }
            );

            const data = await response.json();

            if (redirectToLogin(response, data)) {
                return;
            }

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message || "Failed to update review."
                );
            }

            // Store the success message for the My Reviews page
sessionStorage.setItem("reviewSuccessMessage", data.message);

// Redirect after a successful update
window.location.href = "/review/retrieve/all";

} catch (error) {
    showMessage(error.message, "error");

    setFormEnabled(true);
    submitButton.textContent = "Save Changes";
}
    });

    // Logout
    logoutButton.addEventListener("click", () => {
        localStorage.clear();
        window.location.href = "/auth/login";
    });
    
    loadReview();
});