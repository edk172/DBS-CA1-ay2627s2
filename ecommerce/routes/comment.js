const express = require("express");
const commentController = require("../controllers/commentController");
const { verifyToken } = require("../middleware/auth");

const router = express.Router();

// Create a comment or reply
router.post(
    "/create",
    verifyToken,
    commentController.createComment
);

// Retrieve all comments belonging to a review
router.get(
    "/retrieve/:reviewId",
    verifyToken,
    commentController.getComments
);

// Delete a comment
router.delete(
    "/delete",
    verifyToken,
    commentController.deleteComment
);

module.exports = router;