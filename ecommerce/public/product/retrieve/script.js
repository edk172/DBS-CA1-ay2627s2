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

// Send authenticated requests to the comment API
async function requestComment(url, method = "GET", body = null) {
    const token = localStorage.getItem("token");

    const options = {
        method,
        headers: {
            Authorization: `Bearer ${token}`
        }
    };

    if (body !== null) {
        options.headers["Content-Type"] = "application/json";
        options.body = JSON.stringify(body);
    }

    const response = await fetch(url, options);
    const data = await response.json();

    // Handle invalid or expired authentication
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
        throw new Error(
            data.message || "Unable to complete the comment operation."
        );
    }

    return data;
}

// Create a comment or reply
async function createComment(
    reviewId,
    commentText,
    parentCommentId = null
) {
    return requestComment("/api/comment/create", "POST", {
        reviewId,
        commentText,
        parentCommentId
    });
}

// Delete a comment
async function deleteComment(commentId) {
    return requestComment("/api/comment/delete", "DELETE", {
        commentId
    });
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

    const currentUsername = localStorage.getItem("username");

    const isReviewAuthor =
        currentUsername === review.memberUsername;

    const heading = createElement(
        "h3",
        "comment-section-heading",
        `Comments (${comments.length})`
    );

    const feedback = createElement(
        "div",
        "comment-feedback"
    );

    feedback.setAttribute("aria-live", "polite");
    feedback.hidden = true;

    commentSection.append(heading, feedback);

    // Display an empty message when no comments exist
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
            createCommentCard(
                comment,
                review,
                comments,
                commentSection
            )
        );
    });

    // Only other customers can post top-level comments
    if (!isReviewAuthor) {
        commentSection.appendChild(
            createCommentForm(review, commentSection)
        );
    }

    return commentSection;
}

// Create an individual comment or nested reply
function createCommentCard(
    comment,
    review,
    allComments,
    commentSection
) {
    const commentCard = createElement(
        "div",
        "product-comment"
    );

    const currentUsername = localStorage.getItem("username");

    const isCommentOwner =
        currentUsername === comment.username;

    const isReviewAuthor =
        currentUsername === review.memberUsername;

    // Limit visual indentation for deeply nested replies
    const indentation = Math.min(Number(comment.depth), 4) * 20;

    commentCard.style.marginLeft = `${indentation}px`;

    const header = createElement(
        "div",
        "comment-header"
    );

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

    // Display the comment using textContent
    const commentText = createElement(
        "p",
        "comment-text",
        comment.commentText
    );

    commentCard.appendChild(commentText);

    // Comment actions
    const actions = createElement(
        "div",
        "comment-actions"
    );

    // The review author cannot reply to their own comment
    if (!(isReviewAuthor && isCommentOwner)) {
        const replyButton = createElement(
            "button",
            "comment-action comment-reply-button",
            "Reply"
        );

        replyButton.type = "button";

        replyButton.addEventListener("click", () => {
            openReplyForm(
                comment,
                review,
                commentCard,
                commentSection
            );
        });

        actions.appendChild(replyButton);
    }

    // Only the comment owner can see the delete button
    if (isCommentOwner) {
        const deleteButton = createElement(
            "button",
            "comment-action comment-delete-button",
            "Delete"
        );

        deleteButton.type = "button";

        deleteButton.addEventListener("click", () => {
            openDeleteCommentDialog(
                comment,
                review,
                commentSection
            );
        });

        actions.appendChild(deleteButton);
    }

    commentCard.appendChild(actions);

    return commentCard;
}

// Create a form for posting a comment or reply
function createCommentForm(
    review,
    commentSection,
    parentComment = null
) {
    const form = createElement(
        "form",
        parentComment
            ? "comment-form reply-form"
            : "comment-form"
    );

    const label = createElement(
        "label",
        "comment-form-label",
        parentComment
            ? `Reply to @${parentComment.username}`
            : "Join the discussion"
    );

    const textInput = createElement(
        "textarea",
        "comment-input"
    );

    textInput.placeholder = parentComment
        ? "Write your reply..."
        : "Share your thoughts or ask a question...";

    textInput.rows = 3;
    textInput.required = true;

    label.appendChild(textInput);

    const actions = createElement(
        "div",
        "comment-form-actions"
    );

    // Only reply forms require a cancel button
    if (parentComment) {
        const cancelButton = createElement(
            "button",
            "comment-cancel-button",
            "Cancel"
        );

        cancelButton.type = "button";

        cancelButton.addEventListener("click", () => {
            form.remove();
        });

        actions.appendChild(cancelButton);
    }

    const submitButton = createElement(
        "button",
        "comment-submit-button",
        parentComment ? "Post Reply" : "Post Comment"
    );

    submitButton.type = "submit";

    actions.appendChild(submitButton);

    form.append(label, actions);

    // Submit the comment or reply
    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        const commentText = textInput.value.trim();

        if (!commentText) {
            showCommentMessage(
                commentSection,
                "Please enter a comment.",
                "error"
            );

            textInput.focus();
            return;
        }

        const parentCommentId = parentComment
            ? parentComment.id
            : null;

        await runCommentOperation(
            review,
            commentSection,
            () => createComment(
                review.id,
                commentText,
                parentCommentId
            )
        );
    });

    return form;
}

// Open a reply form beneath a selected comment
function openReplyForm(
    comment,
    review,
    commentCard,
    commentSection
) {
    // Display only one reply form at a time within this review
    const existingReplyForm =
        commentSection.querySelector(".reply-form");

    if (existingReplyForm) {
        const isSameComment =
            existingReplyForm.parentElement === commentCard;

        existingReplyForm.remove();

        if (isSameComment) {
            return;
        }
    }

    const replyForm = createCommentForm(
        review,
        commentSection,
        comment
    );

    commentCard.appendChild(replyForm);

    replyForm.querySelector("textarea").focus();
}

// Display comment feedback
function showCommentMessage(commentSection, message, type) {
    const feedback = commentSection.querySelector(
        ".comment-feedback"
    );

    clearTimeout(feedback.hideTimeout);

    feedback.textContent = message;
    feedback.className = `comment-feedback ${type}`;
    feedback.hidden = false;

    if (type === "success") {
        feedback.hideTimeout = setTimeout(() => {
            feedback.hidden = true;
        }, 3000);
    }
}

// Execute a comment operation and refresh the comment section
async function runCommentOperation(
    review,
    commentSection,
    operation
) {
    // Prevent duplicate submissions
    if (commentSection.dataset.busy === "true") {
        return;
    }

    commentSection.dataset.busy = "true";

    const controls = commentSection.querySelectorAll(
        "button, textarea"
    );

    controls.forEach((control) => {
        control.disabled = true;
    });

    let operationResult;

    try {
        operationResult = await operation();

    } catch (error) {
        showCommentMessage(
            commentSection,
            error.message,
            "error"
        );

        commentSection.dataset.busy = "false";

        controls.forEach((control) => {
            control.disabled = false;
        });

        return;
    }

    // Retrieve the latest comments after a successful operation
    try {
        const data = await requestComment(
            `/api/comment/retrieve/${review.id}`
        );

        review.comments = data.comments;

        const updatedSection = renderCommentSection(review);

        commentSection.replaceWith(updatedSection);

        showCommentMessage(
            updatedSection,
            operationResult.message,
            "success"
        );

    } catch (error) {
        showCommentMessage(
            commentSection,
            `${operationResult.message} Please refresh the page to load the latest comments.`,
            "error"
        );
    }
}

// Display a confirmation dialog before deleting a comment
function openDeleteCommentDialog(
    comment,
    review,
    commentSection
) {
    const dialog = createElement(
        "dialog",
        "comment-delete-dialog"
    );

    const heading = createElement(
        "h2",
        "",
        "Delete Comment?"
    );

    dialog.setAttribute("aria-label", "Delete comment");

    const description = createElement(
        "p",
        "",
        "This comment and any replies beneath it will be permanently deleted."
    );

    const preview = createElement(
        "p",
        "comment-delete-preview",
        comment.commentText
    );

    const actions = createElement(
        "div",
        "comment-form-actions"
    );

    const cancelButton = createElement(
        "button",
        "comment-cancel-button",
        "Cancel"
    );

    const confirmButton = createElement(
        "button",
        "comment-confirm-delete-button",
        "Delete Comment"
    );

    cancelButton.type = "button";
    confirmButton.type = "button";

    cancelButton.addEventListener("click", () => {
        dialog.close();
    });

    confirmButton.addEventListener("click", async () => {
        dialog.close();

        await runCommentOperation(
            review,
            commentSection,
            () => deleteComment(comment.id)
        );
    });

    dialog.addEventListener("close", () => {
        dialog.remove();
    });

    actions.append(cancelButton, confirmButton);

    dialog.append(
        heading,
        description,
        preview,
        actions
    );

    document.body.appendChild(dialog);

    dialog.showModal();

    cancelButton.focus();
}

