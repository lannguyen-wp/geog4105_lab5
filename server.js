const express = require("express");
const app = express();
const PORT = 5501;
const { Client } = require('pg');

// Connect to Render PostgreSQL database (hardcoded for demonstration)
const client = new Client({
  connectionString: 'postgresql://geoadmin:owur9ugNRkvx1xXSDgOLSwp1o8uOTR5J@dpg-d6n5jp4r85hc73de2r5g-a.oregon-postgres.render.com/geodb_geog4105',
  ssl: true
});

(async () => {
  try {
    await client.connect();
    console.log('✅ Connected to Render PostgreSQL database');

    // serve your web files (index.html, app.js, styles.css)
    app.use(express.static("."));

    // WFS proxy route (dynamic layer) - now queries PostgreSQL directly
    app.get("/wfs", async (req, res) => {
      const layer = req.query.layer || "corporate_structures"; // default

      const allowed = new Set([
        "census_families_and_households_by_community",
        "corporate_structures",
        "private_water_hydrants",
        "traffic_volumes"
      ]);

      if (!allowed.has(layer)) {
        return res.status(400).json({
          error: "Invalid layer name",
          allowed: Array.from(allowed),
          received: layer
        });
      }

      try {
        // Query the table, assuming 'geom' is the geometry column
        const query = `SELECT ST_AsGeoJSON(geom) as geometry, * FROM ${layer}`;
        const result = await client.query(query);

        // Build GeoJSON FeatureCollection
        const features = result.rows.map(row => {
          const { geometry, ...properties } = row;
          return {
            type: 'Feature',
            geometry: JSON.parse(geometry),
            properties: properties
          };
        });

        const geojson = {
          type: 'FeatureCollection',
          features: features
        };

        res.json(geojson);
      } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Database query failed", message: err.message });
      }
    });

    app.listen(PORT, () =>
      console.log(`✅ Express running → http://127.0.0.1:${PORT}`)
    );
  } catch (err) {
    console.error('❌ Failed to connect to database:', err);
    process.exit(1);
  }
})();
