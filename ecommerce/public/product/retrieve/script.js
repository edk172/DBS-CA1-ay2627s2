let allProducts = [];

document.addEventListener("DOMContentLoaded", () => {
  const username = localStorage.getItem("username") || "User";
  document.getElementById("navUsername").textContent = username;

  const token = localStorage.getItem("token");
  if (!token) {
    window.location.href = "/auth/login";
    return;
  }

  // Display a success message after review creation
const successMessage = sessionStorage.getItem(
    "productReviewSuccessMessage"
);

if (successMessage) {
    const messageElement = document.getElementById("message");

    messageElement.textContent = successMessage;
    messageElement.className = "message success";

    sessionStorage.removeItem("productReviewSuccessMessage");

    setTimeout(() => {
        if (messageElement.classList.contains("success")) {
            messageElement.className = "message hidden";
        }
    }, 3000);
}

  // Determine whether to display the catalogue or a single product
const urlParams = new URLSearchParams(window.location.search);
const productId = urlParams.get("id");

if (productId) {
    loadSingleProduct(productId);
} else {
    loadProducts();
}
});

// =============================================================
// TODO: Implement this function to create a comment
// This function should:
// 1. Read the review ID and comment text from the form
// 2. Send a POST request to /api/comment/create
// 3. Display a success or error message
// =============================================================
function createComment(reviewId) {
  // TODO: Students to implement this function
}

// =============================================================
// TODO: Implement this function to delete a comment
// This function should:
// 1. Read the comment ID from the form
// 2. Send a DELETE request to /api/comment/delete
// 3. Display a success or error message
// =============================================================
function deleteComment(commentId) {
  // TODO: Students to implement this function
}

async function loadProducts() {
  const token = localStorage.getItem("token");
  try {
    const res = await fetch("/api/product/retrieve/all", {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (data.success) {
      allProducts = data.products;
      renderProducts(allProducts);
    } else {
      showError(data.message);
    }
  } catch (err) {
    showError("Failed to load products. Please try again.");
  }
}

function renderProducts(products) {
  const grid = document.getElementById("productGrid");
  const countEl = document.getElementById("productCount");

  countEl.textContent = `Showing ${products.length} product${products.length !== 1 ? "s" : ""}`;

  if (products.length === 0) {
    grid.innerHTML = `
      <div class="no-results">
        <div class="no-results-icon">🔍</div>
        <h3>No products found</h3>
        <p>Try adjusting your search or filter.</p>
      </div>`;
    return;
  }

  grid.innerHTML = products.map((p) => {
    const stockClass = p.stockQuantity === 0 ? "out" : p.stockQuantity < 20 ? "low" : "";
    const stockLabel = p.stockQuantity === 0 ? "Out of Stock" : `${p.stockQuantity} in stock`;
    return `
      <div class="product-card">
        <div class="product-image-wrapper">
          <div class="product-image-placeholder">🍶</div>
          <span class="product-type-badge">${p.productType || "Bottle"}</span>
        </div>
        <div class="product-body">
          <div class="product-name">${p.name}</div>
          <div class="product-description">${p.description || "No description available."}</div>
          <div class="product-country">🌏 Made in ${p.country || "N/A"}</div>
          <div class="product-meta">
            <span class="product-price">S$${parseFloat(p.unitPrice).toFixed(2)}</span>
            <span class="product-stock ${stockClass}">${stockLabel}</span>
          </div>
          <a href="/product/retrieve?id=${encodeURIComponent(p.id)}"
    class="btn-view-reviews">
    View Reviews
</a>
          <button class="btn-review" onclick="goToReview(${p.id})">
    ✍️ Write a Review
</button>
        </div>
      </div>`;
  }).join("");
}

function filterProducts() {
  const search = document.getElementById("searchInput").value.toLowerCase();
  const category = document.getElementById("categoryFilter").value;
  const sort = document.getElementById("sortFilter").value;

  let filtered = allProducts.filter((p) => {
    const matchSearch =
      p.name.toLowerCase().includes(search) ||
      (p.description && p.description.toLowerCase().includes(search));
    const matchCategory = !category || p.productType === category;
    return matchSearch && matchCategory;
  });

  if (sort === "price-asc") filtered.sort((a, b) => a.unitPrice - b.unitPrice);
  else if (sort === "price-desc") filtered.sort((a, b) => b.unitPrice - a.unitPrice);
  else if (sort === "name-asc") filtered.sort((a, b) => a.name.localeCompare(b.name));

  renderProducts(filtered);
}

function goToReview(productId, source = "catalogue") {
    const urlParams = new URLSearchParams({
        productId: String(productId),
        from: source
    });

    window.location.href = `/review/create?${urlParams}`;
}

function logout() {
  localStorage.clear();
  window.location.href = "/auth/login";
}

function showError(msg) {
  const el = document.getElementById("message");
  el.textContent = msg;
  el.className = "message error";
}

// Retrieve a single product and its associated reviews
async function loadSingleProduct(productId) {
    const token = localStorage.getItem("token");

    // Hide the product catalogue
    document.getElementById("filterBar").classList.add("hidden");
    document.getElementById("statsBar").classList.add("hidden");
    document.getElementById("productGrid").classList.add("hidden");

    // Display the single-product view
    document.getElementById("singleProductView")
        .classList.remove("hidden");

    document.getElementById("pageTitle").textContent =
        "Product Details";

    document.getElementById("pageSubtitle").textContent =
        "View product information and customer reviews.";

    document.getElementById("writeReviewButton").disabled = true;

    try {
        const response = await fetch(
            `/api/product/retrieve/${encodeURIComponent(productId)}`,
            {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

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
                data.message || "Failed to retrieve product."
            );
        }

        renderProductDetails(data.product);
        renderProductReviews(data.reviews);

    } catch (error) {
        document.getElementById("productReviewCount").textContent =
            "Unable to load reviews";

        showError(error.message);
    }
}

// Display the selected product details
function renderProductDetails(product) {
    document.getElementById("detailProductName").textContent =
        product.name;

    document.getElementById("detailProductType").textContent =
        product.productType || "Bottle";

    document.getElementById("detailProductDescription").textContent =
        product.description || "No description available.";

    document.getElementById("detailProductCountry").textContent =
        `🌏 Made in ${product.country || "N/A"}`;

    document.getElementById("detailProductPrice").textContent =
        `S$${Number(product.unitPrice).toFixed(2)}`;

    const stockQuantity = Number(product.stockQuantity);
    const stockElement = document.getElementById("detailProductStock");

    stockElement.className = "product-stock";

    if (stockQuantity === 0) {
        stockElement.textContent = "Out of Stock";
        stockElement.classList.add("out");
    } else {
        stockElement.textContent = `${stockQuantity} in stock`;

        if (stockQuantity < 20) {
            stockElement.classList.add("low");
        }
    }

    const writeReviewButton =
        document.getElementById("writeReviewButton");

    writeReviewButton.disabled = false;

    writeReviewButton.onclick = () => {
    goToReview(product.id, "product");
    };
}

// Create an HTML element safely
function createElement(tagName, className, text) {
    const element = document.createElement(tagName);
    element.className = className;

    if (text !== undefined) {
        element.textContent = text;
    }

    return element;
}

// Format database timestamps
function formatDate(dateValue) {
    const date = new Date(String(dateValue).replace(" ", "T"));

    return date.toLocaleString("en-SG", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
}

// Display all reviews belonging to the selected product
function renderProductReviews(reviews) {
    const reviewList =
        document.getElementById("productReviewList");

    const reviewCount =
        document.getElementById("productReviewCount");

    reviewList.replaceChildren();

    reviewCount.textContent =
        `${reviews.length} review${reviews.length !== 1 ? "s" : ""}`;

    if (reviews.length === 0) {
        const emptyState = createElement(
            "div",
            "product-reviews-empty",
            "No customer reviews yet."
        );

        reviewList.appendChild(emptyState);
        return;
    }

    reviews.forEach((review) => {
        reviewList.appendChild(createProductReviewCard(review));
    });
}

// Create a product review card
function createProductReviewCard(review) {
    const card = createElement("article", "product-review-card");

    // Review author information
    const header = createElement("div", "product-review-header");

    const username = createElement(
        "strong",
        "product-review-username",
        review.memberUsername
    );

    const verifiedPurchase = createElement(
        "span",
        "product-verified-purchase",
        "✓ Verified purchase"
    );

    header.append(username, verifiedPurchase);

    // Review rating
    const rating = createElement(
        "div",
        "product-review-stars",
        "★".repeat(review.rating) +
        "☆".repeat(5 - review.rating)
    );

    // Review content
    const reviewText = createElement(
        "p",
        "product-review-text",
        review.reviewText
    );

    const reviewDate = createElement(
        "p",
        "product-review-date",
        `Reviewed on ${formatDate(review.createdAt)}`
    );

    card.append(
        header,
        rating,
        reviewText,
        reviewDate
    );

    // Display modification date when applicable
    if (review.updatedAt !== review.createdAt) {
        const updatedDate = createElement(
            "p",
            "product-review-date",
            `Last updated on ${formatDate(review.updatedAt)}`
        );

        card.appendChild(updatedDate);
    }

    // Display associated comments
    card.appendChild(renderCommentSection(review));

    return card;
}

// Display all comments associated with a review
function renderCommentSection(review) {
    const commentSection = createElement(
        "section",
        "product-comment-section"
    );

    const comments = review.comments || [];

    const heading = createElement(
        "h3",
        "comment-section-heading",
        `Comments (${comments.length})`
    );

    commentSection.appendChild(heading);

    if (comments.length === 0) {
        const emptyMessage = createElement(
            "p",
            "comment-empty",
            "No comments yet."
        );

        commentSection.appendChild(emptyMessage);
    }

    // Display comments in the hierarchical order returned by SQL
    comments.forEach((comment) => {
        commentSection.appendChild(
            createCommentCard(comment, review, comments)
        );
    });

    return commentSection;
}

// Create an individual comment or nested reply
function createCommentCard(comment, review, allComments) {
    const commentCard = createElement("div", "product-comment");

    // Limit visual indentation to keep deep replies readable
    const indentation = Math.min(Number(comment.depth), 4) * 20;

    commentCard.style.marginLeft = `${indentation}px`;

    const header = createElement("div", "comment-header");

    const username = createElement(
        "strong",
        "comment-username",
        comment.username
    );

    header.appendChild(username);

    // Identify comments written by the review author
    if (comment.memberId === review.memberId) {
        const authorBadge = createElement(
            "span",
            "review-author-badge",
            "Author"
        );

        header.appendChild(authorBadge);
    }

    const createdDate = createElement(
        "span",
        "comment-date",
        formatDate(comment.createdAt)
    );

    header.appendChild(createdDate);
    commentCard.appendChild(header);

    // Identify the parent comment author
    if (comment.parentCommentId !== null) {
        const parentComment = allComments.find(
            (existingComment) =>
                existingComment.id === comment.parentCommentId
        );

        if (parentComment) {
            const replyInfo = createElement(
                "p",
                "comment-reply-info",
                `Replying to @${parentComment.username}`
            );

            commentCard.appendChild(replyInfo);
        }
    }

    const commentText = createElement(
        "p",
        "comment-text",
        comment.commentText
    );

    commentCard.appendChild(commentText);

    return commentCard;
}

