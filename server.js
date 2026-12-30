const app = require("./server/app");
const { dbInitPromise } = require("./server/config/db");
const { syncAllTables } = require("./server/utils/googleSheetsSync");

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Client Tracker API running on http://localhost:${PORT}`);
  dbInitPromise.finally(() => {
    syncAllTables()
      .then((res) => {
        if (res.synced) {
          console.log(`[GoogleSheetsSync] Startup sync complete (${res.results.length} tables).`);
        }
      })
      .catch((err) => {
        console.error("[GoogleSheetsSync] Startup sync error:", err.message);
      });
  });
});
