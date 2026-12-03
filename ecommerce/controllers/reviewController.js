const reviewModel = require("../models/reviewModel");

const getReviews = async (req, res) => {
  try {
    const memberId = req.user.id;

    const reviews = await reviewModel.getReviews(memberId);

    res.json({
      success: true,
      reviews
    });
  } catch (err) {
    console.error(err);

    res.status(500).json({
      success: false,
      message: "Failed to retrieve reviews."
    });
  }
};

module.exports = { getReviews };