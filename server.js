const express = require("express");
const app = express();
const PORT = 5501;

// serve your web files (index.html, app.js, styles.css)
app.use(express.static("."));

// WFS proxy route (dynamic layer)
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

  const url =
    "http://127.0.0.1:8080/geoserver/ne/ows?" +
    new URLSearchParams({
      service: "WFS",
      version: "1.1.0",
      request: "GetFeature",
      typeName: `ne:${layer}`,
      outputFormat: "application/json"
    });

  try {
    const r = await fetch(url);
    const text = await r.text();

    res.status(r.status);
    res.set("Content-Type", r.headers.get("content-type") || "application/json");
    res.send(text);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Proxy failed", message: err.message });
  }
});

app.listen(PORT, () =>
  console.log(`✅ Express running → http://127.0.0.1:${PORT}`)
);
