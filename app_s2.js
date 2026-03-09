const LAYERS = [
  "census_families_and_households_by_community",
  "corporate_structures",
  "traffic_volumes",
  "private_water_hydrants"
];

// 1) Map
const map = L.map("map").setView([51.0447, -114.0719], 11);
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  attribution: "&copy; OpenStreetMap contributors"
}).addTo(map);

// 2) Left list (layer names only)
const listEl = document.getElementById("layerList");
LAYERS.forEach(name => {
  const li = document.createElement("li");
  li.textContent = name;
  listEl.appendChild(li);
});

// 3) Group to hold all layers
const group = L.layerGroup().addTo(map);

// JS assigns a CSS class; CSS controls the actual symbology
function styleByLayer(layerName) {
  if (layerName === "census_families_and_households_by_community") return { className: "lyr-census" };
  if (layerName === "corporate_structures") return { className: "lyr-structures" };
  if (layerName === "traffic_volumes") return { className: "lyr-traffic" };
  return {};
}

// Load one layer from Express proxy
async function loadLayer(layerName) {
  const r = await fetch(`/wfs?layer=${encodeURIComponent(layerName)}`);
  if (!r.ok) throw new Error(`${layerName}: HTTP ${r.status}`);
  return r.json();
}

// 4) Load and draw all layers
(async function () {
  const bounds = [];

  for (const name of LAYERS) {
    try {
      const gj = await loadLayer(name);

      const lyr = L.geoJSON(gj, {
        style: styleByLayer(name),
        // Hydrants = divIcon marker (CSS controls the symbol)
        pointToLayer: (feature, latlng) => {
          if (name === "private_water_hydrants") {
            return L.marker(latlng, {
              icon: L.divIcon({
                className: "hydrant-icon",
                html: "▲"
              })
            });
          }
          // default point behavior
          return L.marker(latlng);
        }
      }).addTo(group);

      const b = lyr.getBounds();
      if (b && b.isValid()) bounds.push(b);

    } catch (e) {
      console.error(e);
    }
  }

  // zoom to all layers
  if (bounds.length) {
    let all = bounds[0];
    for (let i = 1; i < bounds.length; i++) all = all.extend(bounds[i]);
    map.fitBounds(all.pad(0.1));
  }
})();
