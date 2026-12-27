const commentModel = require("../models/commentModel");

// Handle database validation errors
function handleCommentError(error, res) {
    if (error.code === "P0001") {

        if (
            error.message === "Member does not exist." ||
            error.message === "Review does not exist." ||
            error.message === "Comment does not exist." ||
            error.message === "Parent comment does not exist."
        ) {
            return res.status(404).json({
                success: false,
                message: error.message
            });
        }

        if (
            error.message ===
                "You cannot create a top-level comment on your own review." ||
            error.message ===
                "You can only reply to comments made by other members on your own review." ||
            error.message ===
                "You can only delete your own comments."
        ) {
            return res.status(403).json({
                success: false,
                message: error.message
            });
        }

        return res.status(400).json({
            success: false,
            message: error.message
        });
    }

    // Handle invalid PostgreSQL input values
    if (
        error.code === "22P02" ||
        error.code === "22003" ||
        error.code === "23502"
    ) {
        return res.status(400).json({
            success: false,
            message: "Invalid comment information."
        });
    }

    // Handle foreign key constraint violations
    if (error.code === "23503") {
        return res.status(409).json({
            success: false,
            message: "The associated review, member or parent comment is unavailable."
        });
    }

    // Handle check constraint violations
    if (error.code === "23514") {
        return res.status(400).json({
            success: false,
            message: "The comment does not meet the required constraints."
        });
    }

    console.error("Comment operation failed:", error);

    return res.status(500).json({
        success: false,
        message: "An unexpected error occurred."
    });
}

// Create a comment or reply
async function createComment(req, res) {
    const memberId = req.user.id;

    const {
        reviewId,
        commentText,
        parentCommentId
    } = req.body || {};

    try {
        const commentId = await commentModel.createComment(
            memberId,
            reviewId,
            commentText,
            parentCommentId
        );

        return res.status(201).json({
            success: true,
            message: "Comment created successfully.",
            commentId
        });

    } catch (error) {
        return handleCommentError(error, res);
    }
}

// Retrieve comments belonging to a review
async function getComments(req, res) {
    const reviewId = req.params.reviewId;

    try {
        const comments = await commentModel.getComments(reviewId);

        return res.status(200).json({
            success: true,
            comments
        });

    } catch (error) {
        return handleCommentError(error, res);
    }
}

// Delete a comment
async function deleteComment(req, res) {
    const memberId = req.user.id;
    const { commentId } = req.body || {};

    try {
        const deletedCommentId = await commentModel.deleteComment(
            memberId,
            commentId
        );

        return res.status(200).json({
            success: true,
            message: "Comment deleted successfully.",
            commentId: deletedCommentId
        });

    } catch (error) {
        return handleCommentError(error, res);
    }
}

module.exports = {
    createComment,
    getComments,
    deleteComment
};