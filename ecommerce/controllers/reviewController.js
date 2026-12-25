const reviewModel = require("../models/reviewModel");

// Handle known database validation errors
const handleReviewError = (error, res) => {
  if (error.code === "P0001") {
    switch (error.message) {
      case "Member does not exist.":
      case "Review does not exist.":
      case "Order item does not exist.":
        return res.status(404).json({
          success: false,
          message: error.message,
        });

      case "You can only review your own purchases.":
      case "You can only update your own reviews.":
      case "You can only delete your own reviews.":
        return res.status(403).json({
          success: false,
          message: error.message,
        });

      case "You have already reviewed this product in this order.":
        return res.status(409).json({
          success: false,
          message: error.message,
        });

      case "Only completed orders can be reviewed.":
      case "Rating must be between 1 and 5.":
      case "Review text cannot be empty.":
        return res.status(400).json({
          success: false,
          message: error.message,
        });
    }
  }

  // Handle invalid SQL parameter types
  if (error.code === "22P02" || error.code === "22003") {
    return res.status(400).json({
      success: false,
      message: "Invalid input provided.",
    });
  }

  // Handle duplicate review constraints
  if (error.code === "23505") {
    return res.status(409).json({
      success: false,
      message: "A review already exists for this purchase.",
    });
  }

  // Do not expose unexpected database errors to users
  console.error(error);

  return res.status(500).json({
    success: false,
    message: "An unexpected server error occurred.",
  });
};

// Create a review
const createReview = async (req, res) => {
  try {
    const memberId = req.user.id;
    const { saleOrderItemId, rating, reviewText } = req.body || {};

    const reviewId = await reviewModel.createReview(
      memberId,
      saleOrderItemId,
      rating,
      reviewText
    );

    return res.status(201).json({
      success: true,
      message: "Review created successfully.",
      reviewId,
    });
  } catch (error) {
    return handleReviewError(error, res);
  }
};

// Retrieve all reviews belonging to a member
const getReviews = async (req, res) => {
  try {
    const memberId = req.user.id;
    const reviews = await reviewModel.getReviews(memberId);

    return res.status(200).json({
      success: true,
      reviews,
    });
  } catch (error) {
    return handleReviewError(error, res);
  }
};

// Update an existing review
const updateReview = async (req, res) => {
  try {
    const memberId = req.user.id;
    const reviewId = req.params.id;
    const { rating, reviewText } = req.body || {};

    const updatedReviewId = await reviewModel.updateReview(
      memberId,
      reviewId,
      rating,
      reviewText
    );

    return res.status(200).json({
      success: true,
      message: "Review updated successfully.",
      reviewId: updatedReviewId,
    });
  } catch (error) {
    return handleReviewError(error, res);
  }
};

// Delete an existing review
const deleteReview = async (req, res) => {
  try {
    const memberId = req.user.id;
    const reviewId = req.params.id;

    const deletedReviewId = await reviewModel.deleteReview(
      memberId,
      reviewId
    );

    return res.status(200).json({
      success: true,
      message: "Review deleted successfully.",
      reviewId: deletedReviewId,
    });
  } catch (error) {
    return handleReviewError(error, res);
  }
};

// Retrieve purchases that are eligible for review
const getReviewablePurchases = async (req, res) => {
  try {
    const memberId = req.user.id;
    const purchases = await reviewModel.getReviewablePurchases(memberId);

    return res.status(200).json({
      success: true,
      purchases,
    });
  } catch (error) {
    return handleReviewError(error, res);
  }
};

module.exports = {
  createReview,
  getReviews,
  updateReview,
  deleteReview,
  getReviewablePurchases,
};
