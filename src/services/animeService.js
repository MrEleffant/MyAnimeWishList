const { publishSeasonalForumIfNewSeason } = require("./seasonalPublicationService");
const { publishDailyPlanningPosts } = require("./dailyPublicationService");

module.exports = {
    publishSeasonalForumIfNewSeason,
    publishDailyPlanningPosts,
};
