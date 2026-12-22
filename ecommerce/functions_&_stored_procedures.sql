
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
