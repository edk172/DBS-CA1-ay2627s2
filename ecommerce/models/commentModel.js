const { query } = require("../config/database");

// Create a top-level comment or reply
async function createComment(
    memberId,
    reviewId,
    commentText,
    parentCommentId = null
) {
    const result = await query(
        `SELECT public.create_comment($1, $2, $3, $4)
            AS comment_id`,
        [memberId, reviewId, commentText, parentCommentId]
    );

    return result.rows[0].commentId;
}

// Retrieve all comments and replies belonging to a review
async function getComments(reviewId) {
    const result = await query(
        `SELECT
            id,
            review_id,
            member_id,
            username,
            parent_comment_id,
            comment_text,
            created_at::TEXT AS created_at,
            depth
        FROM public.get_comments($1)`,
        [reviewId]
    );

    return result.rows;
}

// Delete a comment belonging to the member
async function deleteComment(memberId, commentId) {
    const result = await query(
        `SELECT public.delete_comment($1, $2)
            AS comment_id`,
        [memberId, commentId]
    );

    return result.rows[0].commentId;
}

module.exports = {
    createComment,
    getComments,
    deleteComment
};