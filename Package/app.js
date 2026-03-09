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

// 3) Load all layers from GeoServer (via Express proxy)
const group = L.layerGroup().addTo(map);

// Load one layer from Express proxy
async function loadLayer(name) {
  const r = await fetch(`/wfs?layer=${encodeURIComponent(name)}`);
  if (!r.ok) throw new Error(`${name}: HTTP ${r.status}`);
  return r.json();
}

// 4) Load and draw all layers
(async function () {
  const bounds = [];

  for (const name of LAYERS) {
    try {
      const gj = await loadLayer(name);
      const lyr = L.geoJSON(gj).addTo(group);
      const b = lyr.getBounds();
      if (b && b.isValid()) bounds.push(b);
    } catch (e) {
      console.error(e);
    }
  }

  if (bounds.length) {
    let all = bounds[0];
    for (let i = 1; i < bounds.length; i++) all = all.extend(bounds[i]);
    map.fitBounds(all.pad(0.1));
  }
})();
