const { query } = require("../config/database");

// Create a review for a completed purchase
const createReview = async (memberId, saleOrderItemId, rating, reviewText) => {
  const result = await query(
    "SELECT public.create_review($1, $2, $3, $4) AS review_id",
    [memberId, saleOrderItemId, rating, reviewText]
  );

  return result.rows[0].reviewId;
};

// Retrieve all reviews belonging to a member
const getReviews = async (memberId) => {
  const result = await query(
    `SELECT
        id,
        sale_order_item_id,
        order_id,
        product_id,
        product_name,
        image_url,
        rating,
        review_text,
        created_at::TEXT AS created_at,
        updated_at::TEXT AS updated_at
     FROM public.get_reviews($1)`,
    [memberId]
  );

  return result.rows;
};

// Update an existing review
const updateReview = async (memberId, reviewId, rating, reviewText) => {
  const result = await query(
    "SELECT public.update_review($1, $2, $3, $4) AS review_id",
    [memberId, reviewId, rating, reviewText]
  );

  return result.rows[0].reviewId;
};

// Delete an existing review
const deleteReview = async (memberId, reviewId) => {
  const result = await query(
    "SELECT public.delete_review($1, $2) AS review_id",
    [memberId, reviewId]
  );

  return result.rows[0].reviewId;
};

// Retrieve completed purchases that are eligible for review
const getReviewablePurchases = async (memberId) => {
  const result = await query(
    `SELECT
        sale_order_item_id,
        order_id,
        product_id,
        product_name,
        image_url,
        quantity,
        order_datetime::TEXT AS order_datetime
     FROM public.get_reviewable_purchases($1)`,
    [memberId]
  );

  return result.rows;
};

module.exports = {
  createReview,
  getReviews,
  updateReview,
  deleteReview,
  getReviewablePurchases
};
