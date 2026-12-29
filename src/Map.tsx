import { useEffect, useRef, useState } from "react";
import {
  Map as GLMap,
  Marker,
  LngLat,
  AttributionControl,
  setWorkerUrl,
  type StyleSpecification,
  type MapGeoJSONFeature,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
setWorkerUrl(workerUrl);
import {
  LocateFixed,
  Layers,
  Plus,
  Minus,
  Search as SearchIcon,
} from "lucide-react";
import {
  latvia,
  bounds,
  outside,
  insideLatvia,
  closestLatvia,
} from "../shared/geo.mjs";
import { api } from "./api";
import type { Project } from "./model";
import type { Feature, Geometry } from "geojson";
const remote = "https://tiles.openfreemap.org/styles/liberty";
type Address = { address: string; lat: number; lon: number };
type Props = {
  projects: Project[];
  selected?: string;
  onSelect?: (p: Project) => void;
  onPlace?: (lat: number, lon: number) => void;
  onAddress?: (a: Address) => void;
  point?: [number, number] | null;
};
const boundaryCredit = "Geoportal of Latvia / geoBoundaries (CC BY 4.0)";
const feature = (geometry: Geometry): Feature => ({
  type: "Feature",
  properties: {},
  geometry,
});
function styled(style?: StyleSpecification): StyleSpecification {
  const bg = {
    id: "jmp-background",
    type: "background" as const,
    paint: { "background-color": "#edf1e8" },
  };
  const fill = {
    id: "jmp-country-fill",
    type: "fill" as const,
    source: "jmp-country",
    paint: { "fill-color": "#dce8d7", "fill-opacity": 1 },
  };
  const outline = {
    id: "jmp-country-line",
    type: "line" as const,
    source: "jmp-country",
    paint: { "line-color": "#53755d", "line-width": 1.5 },
  };
  const mask = {
    id: "jmp-lv-mask",
    type: "fill" as const,
    source: "jmp-outside",
    paint: {
      "fill-color": "#edf1e8",
      "fill-opacity": 1,
      "fill-antialias": false,
    },
  };
  const layers = (style?.layers || []).map((l) => {
    if (
      l.type === "symbol" &&
      "source-layer" in l &&
      l.layout?.["text-field"] &&
      (["place", "poi"].includes(String(l["source-layer"])) ||
        l.id.startsWith("highway-name-"))
    ) {
      return {
        ...l,
        layout: {
          ...l.layout,
          "text-field": [
            "coalesce",
            ["get", "name:lv"],
            ["get", "name"],
            ["get", "name_en"],
            "",
          ],
        },
      } as typeof l;
    }
    return l;
  });
  return {
    ...style,
    version: 8,
    sources: {
      ...style?.sources,
      "jmp-country": { type: "geojson", data: feature(latvia) },
      "jmp-outside": { type: "geojson", data: feature(outside) },
    },
    layers: [
      bg,
      ...layers.filter((l) => l.type === "background"),
      fill,
      ...layers.filter((l) => l.type !== "background"),
      mask,
      outline,
    ],
  };
}
export function RegistryMap(props: Props) {
  const { projects, selected, point } = props;
  const el = useRef<HTMLDivElement>(null),
    m = useRef<GLMap | null>(null),
    markers = useRef<Marker[]>([]),
    pin = useRef<Marker | null>(null),
    latest = useRef(props);
  latest.current = props;
  const [state, ss] = useState<
      "loading" | "osm" | "offline" | "degraded" | "unsupported"
    >("loading"),
    [network, sn] = useState(true),
    [q, sq] = useState(""),
    [results, sr] = useState<Address[]>([]),
    [error, se] = useState(""),
    [busy, sb] = useState(false),
    [fallback, fb] = useState(false),
    [chosen, sc] = useState<Address | null>(null),
    [zoom, sz] = useState(0),
    [ready, setReady] = useState(false);
  const homeMode = useRef(true);
  const goHome = () => {
    homeMode.current = true;
    m.current?.fitBounds(bounds, { padding: 24, duration: 350 });
    sc(null);
  };
  const goAddress = (a: Address) => {
    if (!insideLatvia(a.lon, a.lat)) return;
    homeMode.current = false;
    sc(a);
    sr([]);
    sq(a.address);
    m.current?.easeTo({ center: [a.lon, a.lat], zoom: 17, duration: 500 });
    latest.current.onAddress?.(a);
    if (!latest.current.onAddress) latest.current.onPlace?.(a.lat, a.lon);
  };
  async function search() {
    if (!q.trim() || busy) return;
    sb(true);
    se("");
    sr([]);
    try {
      const data = await api("addresses?q=" + encodeURIComponent(q.trim()));
      const all = (data.results as Address[]).filter((a) =>
        insideLatvia(a.lon, a.lat),
      );
      sr(all);
      if (!all.length) se("Latvijā atbilstoša adrese nav atrasta.");
    } catch (e: any) {
      se(e.message || "Adreses meklējums neizdevās.");
    } finally {
      sb(false);
    }
  }
  useEffect(() => {
    if (!el.current) return;
    let map: GLMap;
    try {
      map = new GLMap({
        container: el.current,
        style: styled(),
        center: [24.6, 56.9],
        zoom: 6,
        minZoom: 4,
        maxZoom: 20,
        maxBounds: [
          [18.5, 53.8],
          [31, 60],
        ],
        renderWorldCopies: false,
        dragRotate: false,
        pitchWithRotate: false,
        keyboard: true,
        attributionControl: false,
        transformCameraUpdate: ({ center }) =>
          insideLatvia(center.lng, center.lat)
            ? {}
            : { center: new LngLat(...closestLatvia(center.lng, center.lat)) },
      });
    } catch (e) {
      ss("unsupported");
      fb(true);
      return;
    }
    m.current = map;
    map.touchZoomRotate.disableRotation();
    map.addControl(
      new AttributionControl({
        compact: true,
        customAttribution:
          '<a href="https://www.geoboundaries.org/" target="_blank" rel="noopener">Geoportal of Latvia / geoBoundaries (CC BY 4.0)</a>',
      }),
      "bottom-right",
    );
    map.fitBounds(bounds, { padding: 24, duration: 0 });
    sz(Math.round(map.getZoom() * 10) / 10);
    map.on("render", () => {
      if (
        map.getSource("jmp-country") &&
        map.isSourceLoaded("jmp-country") &&
        map.getLayer("jmp-lv-mask")
      )
        setReady(true);
    });
    map.on("zoom", () => sz(Math.round(map.getZoom() * 10) / 10));
    map.on("moveend", () => {
      const c = map.getCenter();
      if (el.current) el.current.dataset.center = c.lng + "," + c.lat;
    });
    map.on("idle", () => {
      const layers =
        map
          .getStyle()
          ?.layers?.filter(
            (l) =>
              "source-layer" in l &&
              ["building", "transportation"].includes(
                String(l["source-layer"]),
              ),
          )
          .map((l) => l.id) || [];
      let n = 0;
      if (layers.length) {
        n = map.queryRenderedFeatures(undefined, { layers }).length;
      }
      if (el.current) el.current.dataset.osmFeatures = String(n);
    });
    map.on("click", (e) => {
      if (insideLatvia(e.lngLat.lng, e.lngLat.lat)) {
        se("");
        latest.current.onPlace?.(
          +e.lngLat.lat.toFixed(6),
          +e.lngLat.lng.toFixed(6),
        );
      } else if (latest.current.onPlace)
        se("Kartes punkts drīkst būt tikai Latvijas teritorijā.");
    });
    map.on("error", () => {
      ss((s) => (s === "osm" ? "degraded" : s));
    });
    map.on("dragstart", () => {
      homeMode.current = false;
    });
    map.on("zoomstart", (e) => {
      if (e.originalEvent) homeMode.current = false;
    });
    const ro = new ResizeObserver(() => {
      map.resize();
      if (homeMode.current) map.fitBounds(bounds, { padding: 24, duration: 0 });
    });
    ro.observe(el.current);
    return () => {
      ro.disconnect();
      markers.current.forEach((x) => x.remove());
      pin.current?.remove();
      map.remove();
      m.current = null;
    };
  }, []);
  useEffect(() => {
    const map = m.current;
    if (!map) return;
    let canceled = false;
    const c = new AbortController();
    if (!network) {
      map.setStyle(styled(), { diff: false });
      ss("offline");
      return;
    }
    fetch(remote, {
      signal: c.signal,
      credentials: "omit",
      referrerPolicy: "strict-origin-when-cross-origin",
    })
      .then((r) => {
        if (!r.ok) throw Error("map");
        return r.json();
      })
      .then((style) => {
        if (!canceled) {
          map.setStyle(styled(style), { diff: false });
          ss("osm");
        }
      })
      .catch(() => {
        if (!canceled) ss("offline");
      });
    const timer = setTimeout(() => c.abort(), 12000);
    return () => {
      canceled = true;
      c.abort();
      clearTimeout(timer);
    };
  }, [network]);
  useEffect(() => {
    const map = m.current;
    markers.current.forEach((x) => x.remove());
    markers.current = [];
    if (!map) return;
    for (const p of projects) {
      if (p.lat === null || p.lon === null || !insideLatvia(p.lon, p.lat))
        continue;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "marker-wrap";
      button.title = p.name;
      button.setAttribute("aria-label", p.name);
      const dot = document.createElement("span");
      dot.className = "map-marker " + (p.id === selected ? "selected" : "");
      button.append(dot);
      button.addEventListener("click", (e) => {
        e.stopPropagation();
        latest.current.onSelect?.(p);
      });
      const marker = new Marker({ element: button, anchor: "center" })
        .setLngLat([p.lon, p.lat])
        .addTo(map);
      markers.current.push(marker);
    }
  }, [projects, selected]);
  useEffect(() => {
    const map = m.current;
    pin.current?.remove();
    pin.current = null;
    if (!map) return;
    const pos = point
      ? [point[1], point[0]]
      : chosen
        ? [chosen.lon, chosen.lat]
        : null;
    if (pos && insideLatvia(pos[0], pos[1])) {
      const el = document.createElement("span");
      el.className = "address-pin";
      pin.current = new Marker({ element: el, anchor: "center" })
        .setLngLat([pos[0], pos[1]])
        .addTo(map);
    }
  }, [point, chosen]);
  const svgProj = (lon: number, lat: number) => [
    (lon - 20.5) * 110,
    (58.35 - lat) * 196,
  ];
  const pts = latvia.coordinates[0][0]
    .map(([x, y]) => svgProj(x, y).join(","))
    .join(" ");
  return (
    <div className={"map-shell " + (props.onPlace ? "placement" : "")}>
      <div
        ref={el}
        className="map-canvas"
        aria-label="Latvijas interaktīvā karte"
        data-renderer={fallback ? "fallback" : "webgl"}
        data-ready={ready ? "true" : "false"}
      />
      {fallback && (
        <svg
          className="map-fallback"
          viewBox="0 0 890 600"
          aria-label="Latvijas ģeometrija"
        >
          <polygon
            points={pts}
            fill="#dce8d7"
            stroke="#53755d"
            strokeWidth="1.5"
          />
          {projects
            .filter(
              (p) =>
                p.lat !== null && p.lon !== null && insideLatvia(p.lon, p.lat),
            )
            .map((p) => {
              const [cx, cy] = svgProj(p.lon!, p.lat!);
              return (
                <circle
                  key={p.id}
                  cx={cx}
                  cy={cy}
                  r="6"
                  fill="#215d47"
                  stroke="white"
                  role="button"
                  onClick={() => props.onSelect?.(p)}
                >
                  <title>{p.name}</title>
                </circle>
              );
            })}
        </svg>
      )}
      <div className="map-search">
        <div className="map-search-row">
          <input
            aria-label="Meklēt adresi Latvijā"
            placeholder="Iela, mājas numurs, pilsēta"
            value={q}
            onChange={(e) => sq(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void search();
              }
            }}
          />
          <button
            type="button"
            className="primary"
            disabled={busy}
            title="Meklēt VZD adrešu reģistrā"
            onClick={() => void search()}
          >
            <SearchIcon size={16} />
            {busy ? "Meklē…" : "Meklēt"}
          </button>
        </div>
        <small title="Ja nav lokālā indeksa, tikai ievadītais adreses teksts tiek meklēts Latvijas Atvērto datu portālā.">
          VZD adrešu reģistrs (CC BY 4.0)
        </small>
        {error && <p role="alert">{error}</p>}
        {results.length > 0 && (
          <div className="address-results">
            {results.map((a, i) => (
              <button type="button" key={i} onClick={() => goAddress(a)}>
                {a.address}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="map-tools">
        <button
          type="button"
          disabled={fallback}
          title="Pietuvināt"
          aria-label="Pietuvināt"
          onClick={() => {
            homeMode.current = false;
            m.current?.zoomIn();
          }}
        >
          <Plus size={16} />
        </button>
        <button
          type="button"
          disabled={fallback}
          title="Attālināt"
          aria-label="Attālināt"
          onClick={() => {
            homeMode.current = false;
            m.current?.zoomOut();
          }}
        >
          <Minus size={16} />
        </button>
        <button
          type="button"
          disabled={fallback}
          title="Visa Latvija"
          aria-label="Visa Latvija"
          onClick={goHome}
        >
          <LocateFixed size={16} />
        </button>
      </div>
      <button
        type="button"
        className="map-layer"
        disabled={fallback}
        onClick={() => sn(!network)}
      >
        <Layers size={14} />
        {state === "unsupported"
          ? "WebGL nav pieejams"
          : !network
            ? "Pamatkarte"
            : state === "osm"
              ? "OSM vektoru karte"
              : state === "loading"
                ? "Ielādē karti…"
                : state === "degraded"
                  ? "OSM daļēji nepieejams"
                  : "Bezsaistes pamatkarte"}
        <span className="map-zoom">z{zoom.toFixed(1)}</span>
      </button>
      {fallback && <div className="map-credit">{boundaryCredit}</div>}
    </div>
  );
}
