const app = require("./server/app");
const { dbInitPromise } = require("./server/config/db");

const PORT = process.env.PORT || 5000;

dbInitPromise.finally(() => {
  app.listen(PORT, () => {
    console.log(`Client Tracker API running on http://localhost:${PORT}`);
  });
});
