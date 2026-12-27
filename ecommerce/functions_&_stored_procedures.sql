
-- ============================================
-- REVIEW MANAGEMENT
-- ============================================

-- Create a review for a completed purchase
CREATE OR REPLACE FUNCTION public.create_review(
    p_member_id INTEGER,
    p_sale_order_item_id INTEGER,
    p_rating INTEGER,
    p_review_text TEXT
)
RETURNS INTEGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_member_id INTEGER;
    v_order_id INTEGER;
    v_product_id INTEGER;
    v_status VARCHAR(10);
    v_review_id INTEGER;
BEGIN
    -- Retrieve purchase information
    SELECT so.member_id, so.id, soi.product_id, so.status
    INTO v_member_id, v_order_id, v_product_id, v_status
    FROM public.sale_order_item soi
    JOIN public.sale_order so
        ON soi.sale_order_id = so.id
    WHERE soi.id = p_sale_order_item_id
    FOR UPDATE OF so;

    -- Check whether the order item exists
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Order item does not exist.';
    END IF;

    -- Check ownership
    IF p_member_id IS NULL
        OR v_member_id IS DISTINCT FROM p_member_id THEN
        RAISE EXCEPTION 'You can only review your own purchases.';
    END IF;

    -- Check order status
    IF v_status IS DISTINCT FROM 'COMPLETED' THEN
        RAISE EXCEPTION 'Only completed orders can be reviewed.';
    END IF;

    -- Check for an existing review of the product in this order
    IF EXISTS (
        SELECT 1
        FROM public.review r
        JOIN public.sale_order_item soi
            ON r.sale_order_item_id = soi.id
        WHERE soi.sale_order_id = v_order_id
            AND soi.product_id = v_product_id
    ) THEN
        RAISE EXCEPTION 'You have already reviewed this product in this order.';
    END IF;

    -- Validate rating
    IF p_rating IS NULL OR p_rating NOT BETWEEN 1 AND 5 THEN
        RAISE EXCEPTION 'Rating must be between 1 and 5.';
    END IF;

    -- Validate review text
    IF p_review_text IS NULL
        OR p_review_text !~ '[^[:space:]]' THEN
        RAISE EXCEPTION 'Review text cannot be empty.';
    END IF;

    -- Insert the review
    INSERT INTO public.review (
        sale_order_item_id,
        rating,
        review_text
    )
    VALUES (
        p_sale_order_item_id,
        p_rating,
        TRIM(p_review_text)
    )
    RETURNING id INTO v_review_id;

    RETURN v_review_id;
END;
$$;


-- Retrieve all reviews belonging to a member
CREATE OR REPLACE FUNCTION public.get_reviews(
    p_member_id INTEGER
)
RETURNS TABLE (
    id INTEGER,
    sale_order_item_id INTEGER,
    order_id INTEGER,
    product_id INTEGER,
    product_name VARCHAR,
    image_url VARCHAR,
    rating INTEGER,
    review_text TEXT,
    created_at TIMESTAMP,
    updated_at TIMESTAMP
)
LANGUAGE plpgsql
AS $$
BEGIN
    -- Validate that the member exists
    IF NOT EXISTS (
        SELECT 1
        FROM public.member AS member_record
        WHERE member_record.id = p_member_id
    ) THEN
        RAISE EXCEPTION 'Member does not exist.';
    END IF;

    -- Retrieve reviews with their associated purchase and product details
    RETURN QUERY
    SELECT
        review_record.id,
        review_record.sale_order_item_id,
        purchase_order.id,
        product.id,
        product.name,
        product.image_url,
        review_record.rating,
        review_record.review_text,
        review_record.created_at,
        review_record.updated_at
    FROM public.review AS review_record
    JOIN public.sale_order_item AS order_item
        ON review_record.sale_order_item_id = order_item.id
    JOIN public.sale_order AS purchase_order
        ON order_item.sale_order_id = purchase_order.id
    JOIN public.product AS product
        ON order_item.product_id = product.id
    WHERE purchase_order.member_id = p_member_id
    ORDER BY review_record.updated_at DESC, review_record.id DESC;
END;
$$;

-- Update an existing review belonging to the member
CREATE OR REPLACE FUNCTION public.update_review(
    p_member_id INTEGER,
    p_review_id INTEGER,
    p_rating INTEGER,
    p_review_text TEXT
)
RETURNS INTEGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_review_owner_id INTEGER;
BEGIN
    -- Retrieve the review owner's ID
    SELECT purchase_order.member_id
    INTO v_review_owner_id
    FROM public.review AS review_record
    JOIN public.sale_order_item AS order_item
        ON review_record.sale_order_item_id = order_item.id
    JOIN public.sale_order AS purchase_order
        ON order_item.sale_order_id = purchase_order.id
    WHERE review_record.id = p_review_id
    FOR UPDATE OF review_record;

    -- Validate that the review exists
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Review does not exist.';
    END IF;

    -- Validate review ownership
    IF p_member_id IS NULL
        OR v_review_owner_id IS DISTINCT FROM p_member_id THEN
        RAISE EXCEPTION 'You can only update your own reviews.';
    END IF;

    -- Validate rating
    IF p_rating IS NULL OR p_rating NOT BETWEEN 1 AND 5 THEN
        RAISE EXCEPTION 'Rating must be between 1 and 5.';
    END IF;

    -- Validate review text
    IF p_review_text IS NULL
        OR p_review_text !~ '[^[:space:]]' THEN
        RAISE EXCEPTION 'Review text cannot be empty.';
    END IF;

    -- Update the review and its modification timestamp
    UPDATE public.review
    SET
        rating = p_rating,
        review_text = TRIM(p_review_text),
        updated_at = CURRENT_TIMESTAMP
    WHERE id = p_review_id;

    RETURN p_review_id;
END;
$$;

-- Retrieve completed purchases that have not been reviewed
CREATE OR REPLACE FUNCTION public.get_reviewable_purchases(
    p_member_id INTEGER
)
RETURNS TABLE (
    sale_order_item_id INTEGER,
    order_id INTEGER,
    product_id INTEGER,
    product_name VARCHAR,
    image_url VARCHAR,
    quantity NUMERIC,
    order_datetime TIMESTAMP
)
LANGUAGE plpgsql
AS $$
BEGIN
    -- Validate that the member exists
    IF NOT EXISTS (
        SELECT 1
        FROM public.member AS member_record
        WHERE member_record.id = p_member_id
    ) THEN
        RAISE EXCEPTION 'Member does not exist.';
    END IF;

    -- Retrieve eligible purchases that have not been reviewed
    RETURN QUERY
    SELECT
        MIN(order_item.id),
        purchase_order.id,
        product.id,
        product.name,
        product.image_url,
        SUM(order_item.quantity),
        purchase_order.order_datetime
    FROM public.sale_order_item AS order_item
    JOIN public.sale_order AS purchase_order
        ON order_item.sale_order_id = purchase_order.id
    JOIN public.product AS product
        ON order_item.product_id = product.id
    WHERE purchase_order.member_id = p_member_id
        AND purchase_order.status = 'COMPLETED'
        AND NOT EXISTS (
            SELECT 1
            FROM public.review AS review_record
            JOIN public.sale_order_item AS reviewed_item
                ON review_record.sale_order_item_id = reviewed_item.id
            WHERE reviewed_item.sale_order_id = purchase_order.id
                AND reviewed_item.product_id = product.id
        )
    GROUP BY
        purchase_order.id,
        product.id,
        product.name,
        product.image_url,
        purchase_order.order_datetime
    ORDER BY
        purchase_order.order_datetime DESC,
        purchase_order.id DESC,
        product.name ASC,
        product.id ASC;
END;
$$;


-- Delete an existing review belonging to the member
CREATE OR REPLACE FUNCTION public.delete_review(
    p_member_id INTEGER,
    p_review_id INTEGER
)
RETURNS INTEGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_review_owner_id INTEGER;
BEGIN
    -- Retrieve the review owner's ID
    SELECT purchase_order.member_id
    INTO v_review_owner_id
    FROM public.review AS review_record
    JOIN public.sale_order_item AS order_item
        ON review_record.sale_order_item_id = order_item.id
    JOIN public.sale_order AS purchase_order
        ON order_item.sale_order_id = purchase_order.id
    WHERE review_record.id = p_review_id
    FOR UPDATE OF review_record;

    -- Validate that the review exists
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Review does not exist.';
    END IF;

    -- Validate review ownership
    IF p_member_id IS NULL
        OR v_review_owner_id IS DISTINCT FROM p_member_id THEN
        RAISE EXCEPTION 'You can only delete your own reviews.';
    END IF;

    -- Delete the review
    DELETE FROM public.review
    WHERE id = p_review_id;

    RETURN p_review_id;
END;
$$;

-- ============================================
-- COMMENT MANAGEMENT
-- ============================================

-- Create a top-level comment or a nested reply
CREATE OR REPLACE FUNCTION public.create_comment(
    p_member_id INTEGER,
    p_review_id INTEGER,
    p_comment_text TEXT,
    p_parent_comment_id INTEGER DEFAULT NULL
)
RETURNS INTEGER
LANGUAGE plpgsql
AS $$
DECLARE
    review_author_id INTEGER;
    parent_review_id INTEGER;
    parent_author_id INTEGER;
    new_comment_id INTEGER;

BEGIN
    -- Validate that the member exists
    IF NOT EXISTS (
        SELECT 1
        FROM public.member
        WHERE id = p_member_id
    ) THEN
        RAISE EXCEPTION 'Member does not exist.';
    END IF;

    -- Validate the comment content
    IF p_comment_text IS NULL
        OR p_comment_text !~ '[^[:space:]]' THEN

        RAISE EXCEPTION 'Comment text cannot be empty.';
    END IF;

    -- Retrieve the review author through the purchase relationship
    SELECT sale_order_record.member_id
    INTO review_author_id
    FROM public.review AS review_record
    JOIN public.sale_order_item AS order_item
        ON review_record.sale_order_item_id = order_item.id
    JOIN public.sale_order AS sale_order_record
        ON order_item.sale_order_id = sale_order_record.id
    WHERE review_record.id = p_review_id
    FOR KEY SHARE OF review_record;

    -- Validate that the review exists
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Review does not exist.';
    END IF;

    -- Handle top-level comments
    IF p_parent_comment_id IS NULL THEN

        -- Review authors cannot create top-level comments
        -- on their own reviews
        IF p_member_id = review_author_id THEN
            RAISE EXCEPTION
                'You cannot create a top-level comment on your own review.';
        END IF;

    ELSE

        -- Retrieve the parent comment details
        SELECT
            parent_comment.review_id,
            parent_comment.member_id
        INTO
            parent_review_id,
            parent_author_id
        FROM public.comment AS parent_comment
        WHERE parent_comment.id = p_parent_comment_id
        FOR KEY SHARE OF parent_comment;

        -- Validate that the parent comment exists
        IF NOT FOUND THEN
            RAISE EXCEPTION 'Parent comment does not exist.';
        END IF;

        -- Ensure the reply belongs to the same review
        IF parent_review_id <> p_review_id THEN
            RAISE EXCEPTION
                'The parent comment belongs to a different review.';
        END IF;

        -- Review authors may only reply to comments
        -- written by other members on their own reviews
        IF p_member_id = review_author_id
            AND parent_author_id = p_member_id THEN

            RAISE EXCEPTION
                'You can only reply to comments made by other members on your own review.';
        END IF;

    END IF;

    -- Insert the validated comment
    INSERT INTO public.comment (
        review_id,
        member_id,
        parent_comment_id,
        comment_text
    )
    VALUES (
        p_review_id,
        p_member_id,
        p_parent_comment_id,
        p_comment_text
    )
    RETURNING id INTO new_comment_id;

    RETURN new_comment_id;

END;
$$;

-- Retrieve all comments and nested replies for a review
CREATE OR REPLACE FUNCTION public.get_comments(
    p_review_id INTEGER
)
RETURNS TABLE (
    id INTEGER,
    review_id INTEGER,
    member_id INTEGER,
    username VARCHAR,
    parent_comment_id INTEGER,
    comment_text TEXT,
    created_at TIMESTAMP WITHOUT TIME ZONE,
    depth INTEGER
)
LANGUAGE plpgsql
AS $$
BEGIN
    -- Validate that the review exists
    IF NOT EXISTS (
        SELECT 1
        FROM public.review AS review_record
        WHERE review_record.id = p_review_id
    ) THEN
        RAISE EXCEPTION 'Review does not exist.';
    END IF;

    -- Retrieve comments in hierarchical order
    RETURN QUERY
    WITH RECURSIVE comment_hierarchy AS (

        -- Retrieve top-level comments
        SELECT
            comment_record.id,
            comment_record.review_id,
            comment_record.member_id,
            comment_record.parent_comment_id,
            comment_record.comment_text,
            comment_record.created_at,
            0 AS comment_depth,
            ARRAY[comment_record.id] AS comment_path

        FROM public.comment AS comment_record

        WHERE comment_record.review_id = p_review_id
            AND comment_record.parent_comment_id IS NULL

        UNION ALL

        -- Retrieve replies belonging to existing comments
        SELECT
            reply.id,
            reply.review_id,
            reply.member_id,
            reply.parent_comment_id,
            reply.comment_text,
            reply.created_at,
            parent_comment.comment_depth + 1,
            parent_comment.comment_path || reply.id

        FROM public.comment AS reply

        JOIN comment_hierarchy AS parent_comment
            ON reply.parent_comment_id = parent_comment.id

        WHERE reply.review_id = p_review_id
    )

    -- Retrieve author details and return the hierarchy
    SELECT
        hierarchy.id,
        hierarchy.review_id,
        hierarchy.member_id,
        member_record.username,
        hierarchy.parent_comment_id,
        hierarchy.comment_text,
        hierarchy.created_at,
        hierarchy.comment_depth

    FROM comment_hierarchy AS hierarchy

    JOIN public.member AS member_record
        ON hierarchy.member_id = member_record.id

    ORDER BY hierarchy.comment_path;

END;
$$;

-- Delete a comment belonging to the member
CREATE OR REPLACE FUNCTION public.delete_comment(
    p_member_id INTEGER,
    p_comment_id INTEGER
)
RETURNS INTEGER
LANGUAGE plpgsql
AS $$
DECLARE
    comment_author_id INTEGER;
    deleted_comment_id INTEGER;

BEGIN
    -- Validate that the member exists
    IF NOT EXISTS (
        SELECT 1
        FROM public.member
        WHERE id = p_member_id
    ) THEN
        RAISE EXCEPTION 'Member does not exist.';
    END IF;

    -- Retrieve the comment author and lock the comment
    SELECT comment_record.member_id
    INTO comment_author_id
    FROM public.comment AS comment_record
    WHERE comment_record.id = p_comment_id
    FOR UPDATE;

    -- Validate that the comment exists
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Comment does not exist.';
    END IF;

    -- Validate comment ownership
    IF comment_author_id <> p_member_id THEN
        RAISE EXCEPTION
            'You can only delete your own comments.';
    END IF;

    -- Delete the comment
    -- Associated replies are automatically deleted
    -- through the self-referencing foreign key
    DELETE FROM public.comment
    WHERE id = p_comment_id
    RETURNING id INTO deleted_comment_id;

    RETURN deleted_comment_id;

END;
$$;

-- Retrieve product reviews with associated hierarchical comments
CREATE OR REPLACE FUNCTION public.get_product_reviews(
    p_product_id INTEGER
)
RETURNS TABLE (
    id INTEGER,
    member_id INTEGER,
    member_username VARCHAR,
    rating INTEGER,
    review_text TEXT,
    created_at TIMESTAMP WITHOUT TIME ZONE,
    updated_at TIMESTAMP WITHOUT TIME ZONE,
    comments JSONB
)
LANGUAGE plpgsql
AS $$
BEGIN
    -- Validate that the product exists
    IF NOT EXISTS (
        SELECT 1
        FROM public.product AS product_record
        WHERE product_record.id = p_product_id
    ) THEN
        RAISE EXCEPTION 'Product does not exist.';
    END IF;

    RETURN QUERY
    SELECT
        review_record.id,
        member_record.id,
        member_record.username,
        review_record.rating,
        review_record.review_text,
        review_record.created_at,
        review_record.updated_at,

        -- Retrieve and aggregate comments for each review
        COALESCE(
            (
                SELECT jsonb_agg(
                    to_jsonb(comment_record) - 'ordinality'
                    ORDER BY comment_record.ordinality
                )
                FROM public.get_comments(review_record.id)
                    WITH ORDINALITY AS comment_record
            ),
            '[]'::JSONB
        ) AS comments

    FROM public.review AS review_record

    JOIN public.sale_order_item AS order_item
        ON review_record.sale_order_item_id = order_item.id

    JOIN public.sale_order AS sale_order_record
        ON order_item.sale_order_id = sale_order_record.id

    JOIN public.member AS member_record
        ON sale_order_record.member_id = member_record.id

    WHERE order_item.product_id = p_product_id

    ORDER BY
        review_record.updated_at DESC,
        review_record.id DESC;

END;
$$;