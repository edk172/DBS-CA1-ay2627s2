const { query } = require("../config/database");

const getAllProducts = async () => {
  const result = await query("SELECT * FROM public.product ORDER BY id");
  return result.rows;
};

const getProductById = async (id) => {
  const result = await query("SELECT * FROM public.product WHERE id = $1", [id]);
  return result.rows[0];
};

const getProductWithReviews = async (productId) => {
    const product = await getProductById(productId);

    if (!product) {
        return {
            product: null,
            reviews: []
        };
    }

    const result = await query(
        `SELECT
            id,
            member_id,
            member_username,
            rating,
            review_text,
            created_at::TEXT AS created_at,
            updated_at::TEXT AS updated_at,
            comments
        FROM public.get_product_reviews($1)`,
        [productId]
    );

    return {
        product: product,
        reviews: result.rows
    };
};

module.exports = { getAllProducts, getProductById, getProductWithReviews };