import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { LocateFixed, Layers, Plus, Minus } from "lucide-react";
import shapes from "./basemap.json";
import type { Project } from "./model";
const home: L.LatLngBoundsExpression = [
  [55.63, 20.87],
  [58.12, 28.3],
];
const cities: [string, number, number][] = [
  ["Rīga", 56.95, 24.1],
  ["Liepāja", 56.5, 21.01],
  ["Ventspils", 57.39, 21.56],
  ["Jelgava", 56.65, 23.72],
  ["Valmiera", 57.54, 25.42],
  ["Cēsis", 57.31, 25.27],
  ["Daugavpils", 55.87, 26.52],
  ["Rēzekne", 56.51, 27.33],
  ["Jēkabpils", 56.5, 25.87],
  ["Madona", 56.85, 26.22],
  ["Kuldīga", 56.97, 21.97],
  ["Talsi", 57.25, 22.58],
  ["Alūksne", 57.42, 27.04],
  ["Dobele", 56.62, 23.27],
  ["Bauska", 56.41, 24.2],
  ["Saldus", 56.66, 22.49],
  ["LATVIJA", 56.91, 25.05],
  ["IGAUNIJA", 58.16, 25.26],
  ["LIETUVA", 55.67, 23.6],
  ["BALTIJAS JŪRA", 57.12, 20.48],
  ["RĪGAS LĪCIS", 57.69, 23.64],
];
const fill: Record<string, string> = {
  lv: "#f6f5e9",
  land: "#e5e9de",
  water: "#c9dfdf",
  river: "#abcacb",
};
export function RegistryMap({
  projects,
  selected,
  onSelect,
  onPlace,
  point,
}: {
  projects: Project[];
  selected?: string;
  onSelect?: (p: Project) => void;
  onPlace?: (lat: number, lon: number) => void;
  point?: [number, number] | null;
}) {
  const el = useRef<HTMLDivElement>(null),
    m = useRef<L.Map | null>(null),
    markers = useRef<L.LayerGroup | null>(null),
    labels = useRef<L.LayerGroup | null>(null),
    ref = useRef({ onSelect, onPlace });
  ref.current = { onSelect, onPlace };
  const [osm, setOsm] = useState(false),
    [tileError, setTileError] = useState(false);
  useEffect(() => {
    if (!el.current) return;
    const map = L.map(el.current, {
      zoomControl: false,
      attributionControl: false,
      minZoom: 5,
      maxZoom: 18,
      zoomSnap: 0.25,
      scrollWheelZoom: false,
      keyboard: true,
      dragging: true,
    });
    m.current = map;
    map.fitBounds(home, { padding: [18, 20] });
    const base = L.layerGroup().addTo(map);
    for (const s of shapes) {
      const p = s.p.map(([x, y]) => [y, x] as [number, number]);
      if (s.t === "river")
        L.polyline(p, {
          color: fill.river,
          weight: 1.2,
          interactive: false,
        }).addTo(base);
      else
        L.polygon(p, {
          fillColor: fill[s.t],
          fillOpacity: 1,
          color:
            s.t === "lv" ? "#9aa694" : s.t === "water" ? "#b8d2d3" : "#b8c2ad",
          weight: s.t === "lv" ? 1.5 : 0.65,
          interactive: false,
        }).addTo(base);
    }
    labels.current = L.layerGroup().addTo(map);
    for (const [city, lat, lng] of cities) {
      const upper = city === city.toUpperCase();
      L.marker([lat, lng], {
        interactive: false,
        keyboard: false,
        zIndexOffset: -500,
        icon: L.divIcon({
          className: upper ? "country-label" : "town-label",
          html: city,
          iconSize: [100, 16],
          iconAnchor: [50, upper ? 5 : -9],
        }),
      }).addTo(labels.current);
    }
    markers.current = L.layerGroup().addTo(map);
    map.on("click", (e: L.LeafletMouseEvent) =>
      ref.current.onPlace?.(+e.latlng.lat.toFixed(5), +e.latlng.lng.toFixed(5)),
    );
    let first = true;
    const ro = new ResizeObserver(() => {
      map.invalidateSize();
      if (first) {
        map.fitBounds(home, { padding: [18, 20] });
        first = false;
      }
    });
    ro.observe(el.current);
    return () => {
      ro.disconnect();
      map.remove();
      m.current = null;
    };
  }, []);
  useEffect(() => {
    const layer = markers.current;
    if (!layer) return;
    layer.clearLayers();
    for (const p of projects) {
      if (p.lat === null || p.lon === null) continue;
      const marker = L.marker([p.lat, p.lon], {
        alt: p.name,
        title: p.name,
        keyboard: true,
        zIndexOffset: p.id === selected ? 200 : 20,
        icon: L.divIcon({
          className: "marker-wrap",
          iconSize: [24, 24],
          iconAnchor: [12, 12],
          html:
            '<span class="map-marker ' +
            (p.id === selected ? "selected" : "") +
            '"></span>',
        }),
      }).addTo(layer);
      const label = document.createElement("span");
      label.textContent = p.name;
      marker.bindTooltip(label);
      marker.on("click", () => ref.current.onSelect?.(p));
    }
    if (point)
      L.circleMarker(point, {
        radius: 8,
        color: "white",
        fillColor: "#a85429",
        fillOpacity: 1,
        weight: 3,
      }).addTo(layer);
  }, [projects, selected, point]);
  useEffect(() => {
    if (!osm || !m.current) return;
    const map = m.current;
    map.removeLayer(labels.current!);
    const tiles = L.tileLayer(
      "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      { maxZoom: 19 },
    );
    tiles.on("tileerror", () => {
      setTileError(true);
      setOsm(false);
    });
    tiles.addTo(map);
    return () => {
      tiles.remove();
      labels.current?.addTo(map);
    };
  }, [osm]);
  return (
    <div className={"map-shell " + (onPlace ? "placement" : "")}>
      <div
        ref={el}
        aria-label="Latvijas interaktīvā karte"
        className="map-canvas"
      />
      <div className="map-tools">
        <button
          title="Pietuvināt"
          aria-label="Pietuvināt"
          onClick={() => m.current?.zoomIn()}
        >
          <Plus size={16} />
        </button>
        <button
          title="Attālināt"
          aria-label="Attālināt"
          onClick={() => m.current?.zoomOut()}
        >
          <Minus size={16} />
        </button>
        <button
          title="Visa Latvija"
          aria-label="Visa Latvija"
          onClick={() => m.current?.fitBounds(home, { padding: [18, 20] })}
        >
          <LocateFixed size={16} />
        </button>
      </div>
      <button
        className="map-layer"
        onClick={() => {
          setTileError(false);
          setOsm(!osm);
        }}
      >
        <Layers size={14} />
        {osm ? "Ielu karte" : "Pamatkarte"}
      </button>
      <div className="map-credit">
        {tileError ? "Ielu karte nav pieejama. " : ""}
        {osm ? (
          <a
            href="https://www.openstreetmap.org/copyright"
            target="_blank"
            rel="noreferrer"
          >
            © OpenStreetMap dalībnieki
          </a>
        ) : (
          "Natural Earth"
        )}
      </div>
    </div>
  );
}
