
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

-- Retrieve filtered and summarised sales order data
CREATE OR REPLACE FUNCTION public.get_sale_order_summary(
    p_admin_id INTEGER,
    p_start_date DATE DEFAULT NULL,
    p_end_date DATE DEFAULT NULL,
    p_product_type TEXT DEFAULT NULL,
    p_gender TEXT DEFAULT NULL,
    p_status TEXT DEFAULT NULL,
    p_age_group TEXT DEFAULT NULL,
    p_sort_by TEXT DEFAULT 'order_date',
    p_product_sort_by TEXT DEFAULT 'revenue_desc'
)
RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
    result JSONB;
BEGIN

    -- Validate administrator access
    IF NOT EXISTS (
        SELECT 1
        FROM public.member
        WHERE id = p_admin_id
        AND role = 1
    ) THEN
        RAISE EXCEPTION
            'Only administrators can access the sales order summary.';
    END IF;

    -- Treat empty filter values as NULL
    p_product_type := NULLIF(TRIM(p_product_type), '');
    p_gender := NULLIF(TRIM(p_gender), '');
    p_status := NULLIF(TRIM(p_status), '');
    p_age_group := NULLIF(TRIM(p_age_group), '');

    p_sort_by := COALESCE(
        NULLIF(TRIM(p_sort_by), ''),
        'order_date'
    );

    p_product_sort_by := COALESCE(
    NULLIF(TRIM(p_product_sort_by), ''),
    'revenue_desc'
    );

    -- Validate date range
    IF p_start_date IS NOT NULL
        AND p_end_date IS NOT NULL
        AND p_start_date > p_end_date THEN

        RAISE EXCEPTION
            'Start date cannot be after end date.';
    END IF;

    -- Validate order status
    IF p_status IS NOT NULL
        AND p_status NOT IN (
            'COMPLETED',
            'PACKING',
            'CANCELLED'
        ) THEN

        RAISE EXCEPTION 'Invalid order status.';
    END IF;

    -- Validate age group
    IF p_age_group IS NOT NULL
        AND p_age_group NOT IN (
            'under_18',
            '18_24',
            '25_34',
            '35_44',
            '45_54',
            '55_plus'
        ) THEN

        RAISE EXCEPTION 'Invalid age group.';
    END IF;

    -- Validate detailed order sorting option
    IF p_sort_by NOT IN (
        'order_date',
        'order_date_asc',
        'total_amount',
        'total_amount_asc',
        'customer_name',
        'customer_name_desc',
        'status',
        'quantity',
        'quantity_asc'
    ) THEN

        RAISE EXCEPTION 'Invalid order sorting option.';
    END IF;

    -- Validate product performance sorting option
    IF p_product_sort_by NOT IN (
        'revenue_desc',
        'revenue_asc',
        'units_desc',
        'units_asc',
        'customers_desc',
        'orders_desc'
    ) THEN

        RAISE EXCEPTION 'Invalid product sorting option.';
    END IF;

    -- Join the four existing tables
    WITH order_details AS (
        SELECT
            sale_order.id AS order_id,
            sale_order_item.id AS sale_order_item_id,
            sale_order.order_datetime,
            member.id AS member_id,
            member.username AS customer_name,
            member.gender,
            product.id AS product_id,
            product.name AS product_name,
            product.product_type,
            sale_order_item.quantity,
            product.unit_price,

            sale_order_item.quantity * product.unit_price
                AS total_amount,

            sale_order.status,

            EXTRACT(
                YEAR FROM AGE(
                    sale_order.order_datetime::DATE,
                    member.dob
                )
            )::INTEGER AS customer_age

        FROM public.sale_order

        JOIN public.sale_order_item
            ON sale_order.id = sale_order_item.sale_order_id

        JOIN public.product
            ON sale_order_item.product_id = product.id

        LEFT JOIN public.member
            ON sale_order.member_id = member.id
    ),

    -- Apply all selected filters in combination
    filtered_orders AS (
        SELECT *
        FROM order_details
        WHERE
            (
                p_start_date IS NULL
                OR order_datetime >= p_start_date
            )
            AND (
                p_end_date IS NULL
                OR order_datetime < p_end_date + INTERVAL '1 day'
            )
            AND (
                p_product_type IS NULL
                OR product_type = p_product_type
            )
            AND (
                p_gender IS NULL
                OR gender = p_gender
            )
            AND (
                p_status IS NULL
                OR status = p_status
            )
            AND (
                p_age_group IS NULL
                OR CASE
                    WHEN customer_age < 18 THEN 'under_18'
                    WHEN customer_age BETWEEN 18 AND 24 THEN '18_24'
                    WHEN customer_age BETWEEN 25 AND 34 THEN '25_34'
                    WHEN customer_age BETWEEN 35 AND 44 THEN '35_44'
                    WHEN customer_age BETWEEN 45 AND 54 THEN '45_54'
                    WHEN customer_age >= 55 THEN '55_plus'
                END = p_age_group
            )
    ),

    -- Calculate overall dashboard statistics
    overall_summary AS (
        SELECT
            COUNT(DISTINCT order_id) AS total_orders,

            COALESCE(SUM(total_amount), 0) AS total_order_value,

            COUNT(DISTINCT member_id) AS total_customers,

            COUNT(DISTINCT order_id)
                FILTER (WHERE status = 'COMPLETED')
                AS completed_orders,

            COALESCE(
                SUM(total_amount)
                    FILTER (WHERE status = 'COMPLETED'),
                0
            ) AS total_revenue,

            COALESCE(
                SUM(quantity)
                    FILTER (WHERE status = 'COMPLETED'),
                0
            ) AS total_units_sold,

            ROUND(
                COALESCE(
                    SUM(total_amount)
                        FILTER (WHERE status = 'COMPLETED')
                    /
                    NULLIF(
                        COUNT(DISTINCT order_id)
                            FILTER (WHERE status = 'COMPLETED'),
                        0
                    ),
                    0
                ),
                2
            ) AS avg_order_value

        FROM filtered_orders
    ),

    -- Group completed sales by product
    product_summary AS (
        SELECT
            product_id,
            product_name,
            product_type,

            COUNT(DISTINCT order_id) AS total_orders,

            COUNT(DISTINCT member_id) AS total_customers,

            SUM(quantity) AS total_units_sold,

            ROUND(SUM(total_amount), 2) AS total_revenue

        FROM filtered_orders

        WHERE status = 'COMPLETED'

        GROUP BY
            product_id,
            product_name,
            product_type
    ),

    -- Group completed sales by product category
    category_summary AS (
        SELECT
            COALESCE(product_type, 'Uncategorised')
                AS product_type,

            COUNT(DISTINCT order_id) AS total_orders,

            SUM(quantity) AS total_units_sold,

            ROUND(SUM(total_amount), 2) AS total_revenue

        FROM filtered_orders

        WHERE status = 'COMPLETED'

        GROUP BY COALESCE(product_type, 'Uncategorised')
    )

    -- Combine all results into a single JSON response
    SELECT jsonb_build_object(

        'summary', (
            SELECT TO_JSONB(overall_summary)
            FROM overall_summary
        ),

        'orders', (
            SELECT COALESCE(
                JSONB_AGG(
                    TO_JSONB(filtered_orders)
                        - 'member_id'
                        - 'sale_order_item_id'

                    ORDER BY
                        CASE
                            WHEN p_sort_by = 'order_date'
                            THEN order_datetime
                        END DESC NULLS LAST,

                        CASE
                            WHEN p_sort_by = 'order_date_asc'
                            THEN order_datetime
                        END ASC NULLS LAST,

                        CASE
                            WHEN p_sort_by = 'total_amount'
                            THEN total_amount
                        END DESC NULLS LAST,

                        CASE
                            WHEN p_sort_by = 'total_amount_asc'
                            THEN total_amount
                        END ASC NULLS LAST,

                        CASE
                            WHEN p_sort_by = 'customer_name'
                            THEN customer_name
                        END ASC NULLS LAST,

                        CASE
                            WHEN p_sort_by = 'customer_name_desc'
                            THEN customer_name
                        END DESC NULLS LAST,

                        CASE
                            WHEN p_sort_by = 'status'
                            THEN status
                        END ASC NULLS LAST,

                        CASE
                            WHEN p_sort_by = 'quantity'
                            THEN quantity
                        END DESC NULLS LAST,

                        CASE
                            WHEN p_sort_by = 'quantity_asc'
                            THEN quantity
                        END ASC NULLS LAST,

                        order_datetime DESC,
                        order_id DESC,
                        sale_order_item_id ASC
                ),
                '[]'::JSONB
            )
            FROM filtered_orders
        ),

        'product_summary', (
    SELECT COALESCE(
        JSONB_AGG(
            TO_JSONB(product_summary)

            ORDER BY
                CASE
                    WHEN p_product_sort_by = 'revenue_desc'
                    THEN total_revenue
                END DESC NULLS LAST,

                CASE
                    WHEN p_product_sort_by = 'revenue_asc'
                    THEN total_revenue
                END ASC NULLS LAST,

                CASE
                    WHEN p_product_sort_by = 'units_desc'
                    THEN total_units_sold
                END DESC NULLS LAST,

                CASE
                    WHEN p_product_sort_by = 'units_asc'
                    THEN total_units_sold
                END ASC NULLS LAST,

                CASE
                    WHEN p_product_sort_by = 'customers_desc'
                    THEN total_customers
                END DESC NULLS LAST,

                CASE
                    WHEN p_product_sort_by = 'orders_desc'
                    THEN total_orders
                END DESC NULLS LAST,

                product_id ASC
        ),
        '[]'::JSONB
    )
    FROM product_summary
),

        'category_summary', (
            SELECT COALESCE(
                JSONB_AGG(
                    TO_JSONB(category_summary)
                    ORDER BY total_revenue DESC, product_type
                ),
                '[]'::JSONB
            )
            FROM category_summary
        )

    ) INTO result;

    RETURN result;

END;
$$;