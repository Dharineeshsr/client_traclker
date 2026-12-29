const express = require("express");
const router = express.Router();
const { getRewards, upsertReward, upsertRewardRemarks, clearAllRewardDates } = require("../controllers/rewardsController");

router.get("/rewards", getRewards);
router.put("/rewards", upsertReward);
router.put("/rewards/remarks", upsertRewardRemarks);
router.delete("/rewards/clear-dates", clearAllRewardDates);

module.exports = router;
