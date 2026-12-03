const { query } = require("../config/database");

const getReviews = async (memberId) => {
  const result = await query(
    "SELECT * FROM public.get_reviews($1)",
    [memberId]
  );

  return result.rows;
};

module.exports = { getReviews };