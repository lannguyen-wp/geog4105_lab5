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

// Save the default view so we can reset later
const DEFAULT_VIEW = {
  center: [51.0447, -114.0719],
  zoom: 11
};

document.getElementById("resetViewBtn").addEventListener("click", () => {
  map.setView(DEFAULT_VIEW.center, DEFAULT_VIEW.zoom);
});

// 2) Left list (checkbox toggles)
const listEl = document.getElementById("layerList");

LAYERS.forEach(layerName => {
  const li = document.createElement("li");

  const cb = document.createElement("input");
  cb.type = "checkbox";
  cb.checked = true;           // start ON
  cb.id = `cb-${layerName}`;   // unique id

  const label = document.createElement("label");
  label.htmlFor = cb.id;
  label.textContent = layerName;
  label.style.marginLeft = "6px";

  li.appendChild(cb);
  li.appendChild(label);
  listEl.appendChild(li);

  // Toggle on/off
  cb.addEventListener("change", () => {
    const lyr = layerByName[layerName];
    if (!lyr) {
      console.warn("Layer not loaded yet:", layerName);
      cb.checked = true; // keep checked so UI matches reality
      return;
    }
    if (cb.checked) lyr.addTo(group);
    else group.removeLayer(lyr);
  });
});


// 3) Group to hold all layers
const group = L.layerGroup().addTo(map);

// Store Leaflet layers after they load, so checkboxes can toggle them
const layerByName = {};

// JS assigns a CSS class; CSS controls the actual symbology
function styleByLayer(layerName) {
  if (layerName === "census_families_and_households_by_community") return { className: "lyr-census" };
  if (layerName === "corporate_structures") return { className: "lyr-structures" };
  if (layerName === "traffic_volumes") return { className: "lyr-traffic" };
  return {};
}

/**
 * ------------- NEW: popup configuration -------------
 * Choose which fields to show for each layer.
 * (Edit these once you know your actual attribute names.)
 */
const POPUP_FIELDS = {
  census_families_and_households_by_community: [
    "community_",
    "total_priv",
    "avg_househ",
    "couples",
    "one_parent"
  ],
  corporate_structures: [
    "common_nam",
    "structure_",
    "bld_addres",
    "parcel_add",
    "community",
    "ward"
  ],
  traffic_volumes: [
    "section_na",
    "volume",
    "year",
    "collection"
  ],
  private_water_hydrants: [
    "hydrant_cd",
    "owner_cd",
    "rotation"
  ]
};

// Escape HTML to avoid broken popups if values contain < > &
function escapeHtml(v) {
  return String(v)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

// Build a simple table of key attributes.
// If a field is missing, it’s skipped.
// If none of the chosen fields exist, show the first few available props.
function buildPopupHtml(layerName, feature) {
  const props = feature?.properties || {};
  const desired = POPUP_FIELDS[layerName] || [];

  let rows = [];

  // a) Try the "desired" fields first
  for (const k of desired) {
    if (props[k] !== undefined && props[k] !== null && props[k] !== "") {
      rows.push(`<tr><th>${escapeHtml(k)}</th><td>${escapeHtml(props[k])}</td></tr>`);
    }
  }

  // b) Fallback: show first few available keys if none matched
  if (rows.length === 0) {
    const keys = Object.keys(props).slice(0, 6); // show up to 6 fields
    for (const k of keys) {
      rows.push(`<tr><th>${escapeHtml(k)}</th><td>${escapeHtml(props[k])}</td></tr>`);
    }
  }

  return `
    <div class="popup">
      <div class="popup-title"><b>${escapeHtml(layerName)}</b></div>
      <table class="popup-table">${rows.join("")}</table>
    </div>
  `;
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

      // DEBUG: print attribute field names for this layer
      //if (gj.features && gj.features.length > 0) {
      //  console.log("Layer:", name);
      //  console.log("Fields:", Object.keys(gj.features[0].properties));
      //} else {
      //  console.log("Layer:", name, "(no features)");
      //}  

      const lyr = L.geoJSON(gj, {
        style: styleByLayer(name),

        // bind popup to every feature
        onEachFeature: (feature, layer) => {
          const html = buildPopupHtml(name, feature);
          layer.bindPopup(html, { maxWidth: 320 });
        },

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
      layerByName[name] = lyr;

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


