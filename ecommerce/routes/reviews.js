const express = require("express");
const router = express.Router();

const reviewController = require("../controllers/reviewController");
const { verifyToken } = require("../middleware/auth");

// Retrieve purchases that are eligible for review
router.get(
  "/purchases/eligible",
  verifyToken,
  reviewController.getReviewablePurchases
);

// Retrieve all reviews belonging to the member
router.get(
  "/retrieve/all",
  verifyToken,
  reviewController.getReviews
);

// Create a review
router.post(
  "/create",
  verifyToken,
  reviewController.createReview
);

// Update an existing review
router.put(
  "/update/:id",
  verifyToken,
  reviewController.updateReview
);

// Delete an existing review
router.delete(
  "/delete/:id",
  verifyToken,
  reviewController.deleteReview
);

module.exports = router;