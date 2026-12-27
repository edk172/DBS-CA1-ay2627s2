document.addEventListener("DOMContentLoaded", () => {
    const token = localStorage.getItem("token");

    if (!token) {
        window.location.href = "/auth/login";
        return;
    }

    const username = localStorage.getItem("username") || "User";
    document.getElementById("navUsername").textContent = username;

    const reviewList = document.getElementById("reviewList");
    const reviewCount = document.getElementById("reviewCount");
    const messageElement = document.getElementById("message");
    const logoutButton = document.getElementById("logoutButton");

    // Display feedback messages
    let messageTimeout;

// Display feedback messages
    function showMessage(message, type) {
        clearTimeout(messageTimeout);

        messageElement.textContent = message;
        messageElement.className = `message ${type}`;
        messageElement.hidden = false;

        // Automatically hide success messages after 4 seconds
        if (type === "success") {
            messageTimeout = setTimeout(() => {
                messageElement.hidden = true;
            }, 3000);
        }
    }

    // Format database timestamps into readable dates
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

    // Create an HTML element with a class and text content
    function createElement(tagName, className, text) {
        const element = document.createElement(tagName);
        element.className = className;

        if (text !== undefined) {
            element.textContent = text;
        }

        return element;
    }

    // Create an individual review card
    function createReviewCard(review) {
        const card = createElement("article", "review-card");

        card.id = `review-${review.id}`;

        const header = createElement("div", "review-card-header");

        const productIcon = createElement(
            "div", "review-product-icon", "🍶"
        );

        const productDetails = createElement("div", "review-product-details");

        const productName = createElement(
            "h2", "review-product-name", review.productName
        );

        const orderInfo = createElement(
            "p", "review-order-info", `Order #${review.orderId}`
        );

        const verifiedPurchase = createElement(
            "span", "verified-purchase", "✓ Verified purchase"
        );

        productDetails.append(
            productName,
            orderInfo,
            verifiedPurchase
        );

        header.append(productIcon, productDetails);

        // Display the rating
        const ratingContainer = createElement("div", "review-rating");

        const stars = "★".repeat(review.rating) +
            "☆".repeat(5 - review.rating);

        const ratingStars = createElement(
            "span", "display-stars", stars
        );

        const ratingValue = createElement(
            "span", "rating-value", `${review.rating}/5`
        );

        ratingContainer.append(ratingStars, ratingValue);

        // Display the review content
        const reviewText = createElement(
            "p", "review-content", review.reviewText
        );

        const createdDate = createElement(
            "p", "review-date",
            `Reviewed on ${formatDate(review.createdAt)}`
        );

        // Review action buttons
        const actions = createElement("div", "review-card-actions");

        const updateLink = createElement(
            "a", "btn-update-review", "Update"
        );

        updateLink.href =
            `/review/update?id=${encodeURIComponent(review.id)}`;

        const deleteLink = createElement(
            "a", "btn-delete-review", "Delete"
        );

        deleteLink.href =
            `/review/delete?id=${encodeURIComponent(review.id)}`;

        actions.append(updateLink, deleteLink);

        card.append(
            header,
            ratingContainer,
            reviewText,
            createdDate
        );

        // Display the modification date if the review was updated
        if (review.updatedAt !== review.createdAt) {
            const updatedDate = createElement(
                "p", "review-date",
                `Last updated on ${formatDate(review.updatedAt)}`
            );

            card.appendChild(updatedDate);
        }

        card.appendChild(actions);

        return card;
    }

    // Display all reviews
    function renderReviews(reviews) {
        reviewList.replaceChildren();

        reviewCount.textContent =
            `Showing ${reviews.length} review${reviews.length !== 1 ? "s" : ""}`;

        if (reviews.length === 0) {
            const emptyState = createElement("div", "review-empty");

            const heading = createElement(
                "h3", "empty-heading", "No reviews yet"
            );

            const description = createElement(
                "p", "empty-description",
                "You have not written any reviews for your purchases."
            );

            const createLink = createElement(
                "a", "btn-create-review", "Write your first review"
            );

            createLink.href = "/review/create";

            emptyState.append(heading, description, createLink);
            reviewList.appendChild(emptyState);

            return;
        }

        reviews.forEach((review) => {
            reviewList.appendChild(createReviewCard(review));
        });

        // Scroll to the review selected from the Reviewed tab
const selectedReviewCard = document.getElementById(
    window.location.hash.slice(1)
);

if (selectedReviewCard) {
    selectedReviewCard.scrollIntoView({
        block: "center",
        behavior: "smooth"
    });
}
    }

    // Retrieve reviews belonging to the logged-in member
    async function loadReviews() {
        try {
            const response = await fetch("/api/reviews/retrieve/all", {
                headers: {
                    Authorization: `Bearer ${token}`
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
                return;
            }

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message || "Failed to retrieve reviews."
                );
            }

            renderReviews(data.reviews);

        } catch (error) {
            reviewCount.textContent = "Unable to load reviews";
            showMessage(error.message, "error");
        }
    }

    // Logout
    logoutButton.addEventListener("click", () => {
        localStorage.clear();
        window.location.href = "/auth/login";
    });

    // Display a success message from a completed review operation
    const successMessage = sessionStorage.getItem("reviewSuccessMessage");

    if (successMessage) {
        showMessage(successMessage, "success");
        sessionStorage.removeItem("reviewSuccessMessage");
    }

    loadReviews();
});