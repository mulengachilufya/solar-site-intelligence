"use client";

import { useEffect, useRef, useState } from "react";
import maplibregl, { Map as MLMap } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { LatLng } from "@/lib/types";

/**
 * Real satellite + 3D terrain viewport.
 *
 * Default (keyless): Esri World Imagery satellite tiles + AWS Terrain Tiles
 * (terrarium-encoded Copernicus/SRTM DEM) for true 3D terrain — both free,
 * production-grade sources. When NEXT_PUBLIC_MAPBOX_TOKEN is set, the same
 * map upgrades to Mapbox Satellite Streets + Mapbox terrain-RGB.
 */

const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;

function buildStyle(): any {
  if (MAPBOX_TOKEN) {
    return {
      version: 8,
      glyphs: "https://fonts.openmaptiles.org/{fontstack}/{range}.pbf",
      sources: {
        satellite: {
          type: "raster",
          tiles: [
            `https://api.mapbox.com/v4/mapbox.satellite/{z}/{x}/{y}@2x.jpg90?access_token=${MAPBOX_TOKEN}`,
          ],
          tileSize: 256,
          maxzoom: 19,
          attribution: "© Mapbox © Maxar",
        },
        dem: {
          type: "raster-dem",
          tiles: [
            `https://api.mapbox.com/v4/mapbox.terrain-rgb/{z}/{x}/{y}.pngraw?access_token=${MAPBOX_TOKEN}`,
          ],
          encoding: "mapbox",
          tileSize: 256,
          maxzoom: 14,
        },
      },
      layers: [
        { id: "bg", type: "background", paint: { "background-color": "#0a0f14" } },
        { id: "satellite", type: "raster", source: "satellite" },
      ],
    };
  }
  return {
    version: 8,
    glyphs: "https://fonts.openmaptiles.org/{fontstack}/{range}.pbf",
    sources: {
      satellite: {
        type: "raster",
        tiles: [
          "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        ],
        tileSize: 256,
        maxzoom: 19,
        attribution:
          "Imagery © Esri, Maxar, Earthstar Geographics | DEM © Mapzen/AWS Terrain Tiles",
      },
      dem: {
        type: "raster-dem",
        tiles: [
          "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png",
        ],
        encoding: "terrarium",
        tileSize: 256,
        maxzoom: 14,
      },
    },
    layers: [
      { id: "bg", type: "background", paint: { "background-color": "#0a0f14" } },
      { id: "satellite", type: "raster", source: "satellite" },
    ],
  };
}

export interface OverlayData {
  power: GeoJSON.FeatureCollection;
  water: GeoJSON.FeatureCollection;
  protected: GeoJSON.FeatureCollection;
}

export interface LayerVisibility {
  grid: boolean;
  water: boolean;
  environment: boolean;
  terrain: boolean; // hillshade
}

export interface MapViewProps {
  mode: "pin" | "draw";
  point: LatLng | null;
  polygon: LatLng[];
  terrain3d: boolean;
  layers: LayerVisibility;
  overlays: OverlayData | null;
  flyTo?: { center: LatLng; zoom?: number } | null;
  onPick: (p: LatLng) => void;
  onPolygonChange: (ring: LatLng[]) => void;
  onPolygonComplete: () => void;
}

const EMPTY_FC: GeoJSON.FeatureCollection = { type: "FeatureCollection", features: [] };

export default function MapView({
  mode,
  point,
  polygon,
  terrain3d,
  layers,
  overlays,
  flyTo,
  onPick,
  onPolygonChange,
  onPolygonComplete,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const readyRef = useRef(false);
  const [ready, setReady] = useState(false);
  // Refs so map event handlers always see current props without rebinding.
  const modeRef = useRef(mode);
  const polygonRef = useRef(polygon);
  const cbRef = useRef({ onPick, onPolygonChange, onPolygonComplete });
  modeRef.current = mode;
  polygonRef.current = polygon;
  cbRef.current = { onPick, onPolygonChange, onPolygonComplete };

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: buildStyle(),
      center: [28.3, -14.4], // Zambia
      zoom: 5.2,
      pitch: 0,
      maxPitch: 75,
      attributionControl: { compact: true },
    });
    mapRef.current = map;

    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "bottom-right");
    map.addControl(new maplibregl.ScaleControl({ unit: "metric" }), "bottom-left");

    map.on("load", () => {
      // Selection sources/layers
      map.addSource("selection", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addSource("hillshade-dem", {
        type: "raster-dem",
        tiles: (buildStyle().sources.dem as any).tiles,
        encoding: (buildStyle().sources.dem as any).encoding,
        tileSize: 256,
        maxzoom: 14,
      });
      map.addLayer({
        id: "hillshade",
        type: "hillshade",
        source: "hillshade-dem",
        layout: { visibility: "none" },
        paint: {
          "hillshade-shadow-color": "#0a0f14",
          "hillshade-highlight-color": "#f6c76e",
          "hillshade-exaggeration": 0.45,
        },
      });
      map.addLayer({
        id: "sel-buffer",
        type: "fill",
        source: "selection",
        filter: ["==", ["get", "kind"], "buffer"],
        paint: { "fill-color": "#e09526", "fill-opacity": 0.08 },
      });
      map.addLayer({
        id: "sel-buffer-line",
        type: "line",
        source: "selection",
        filter: ["==", ["get", "kind"], "buffer"],
        paint: {
          "line-color": "#e09526",
          "line-width": 1.2,
          "line-dasharray": [2, 2],
          "line-opacity": 0.7,
        },
      });
      map.addLayer({
        id: "sel-poly",
        type: "fill",
        source: "selection",
        filter: ["==", ["get", "kind"], "polygon"],
        paint: { "fill-color": "#e09526", "fill-opacity": 0.18 },
      });
      map.addLayer({
        id: "sel-poly-line",
        type: "line",
        source: "selection",
        filter: ["any", ["==", ["get", "kind"], "polygon"], ["==", ["get", "kind"], "drawing"]],
        paint: { "line-color": "#f0ae45", "line-width": 2 },
      });
      map.addLayer({
        id: "sel-vertices",
        type: "circle",
        source: "selection",
        filter: ["==", ["get", "kind"], "vertex"],
        paint: {
          "circle-radius": 4.5,
          "circle-color": "#f0ae45",
          "circle-stroke-color": "#0a0f14",
          "circle-stroke-width": 1.5,
        },
      });
      map.addLayer({
        id: "sel-pin",
        type: "circle",
        source: "selection",
        filter: ["==", ["get", "kind"], "pin"],
        paint: {
          "circle-radius": 7,
          "circle-color": "#e09526",
          "circle-stroke-color": "#0a0f14",
          "circle-stroke-width": 2.5,
        },
      });

      // Live OSM overlay layers (populated after a site is selected).
      map.addSource("ov-power", { type: "geojson", data: EMPTY_FC });
      map.addSource("ov-water", { type: "geojson", data: EMPTY_FC });
      map.addSource("ov-protected", { type: "geojson", data: EMPTY_FC });

      map.addLayer(
        {
          id: "ov-protected-fill",
          type: "fill",
          source: "ov-protected",
          paint: { "fill-color": "#3da06b", "fill-opacity": 0.14 },
        },
        "sel-buffer"
      );
      map.addLayer(
        {
          id: "ov-protected-line",
          type: "line",
          source: "ov-protected",
          paint: { "line-color": "#3da06b", "line-width": 1.6, "line-dasharray": [3, 2] },
        },
        "sel-buffer"
      );
      map.addLayer(
        {
          id: "ov-water-line",
          type: "line",
          source: "ov-water",
          paint: { "line-color": "#3f8fd2", "line-width": 1.8, "line-opacity": 0.85 },
        },
        "sel-buffer"
      );
      map.addLayer(
        {
          id: "ov-power-line",
          type: "line",
          source: "ov-power",
          filter: ["==", ["geometry-type"], "LineString"],
          paint: { "line-color": "#f0ae45", "line-width": 2.2, "line-opacity": 0.9 },
        },
        "sel-buffer"
      );
      map.addLayer(
        {
          id: "ov-power-substation",
          type: "circle",
          source: "ov-power",
          filter: ["==", ["geometry-type"], "Point"],
          paint: {
            "circle-radius": 5.5,
            "circle-color": "#f0ae45",
            "circle-stroke-color": "#0a0f14",
            "circle-stroke-width": 2,
          },
        },
        "sel-pin"
      );

      readyRef.current = true;
      setReady(true);
      syncSelection(map, point, polygon);
    });

    map.on("click", (e) => {
      const p = { lat: e.lngLat.lat, lng: e.lngLat.lng };
      if (modeRef.current === "pin") {
        cbRef.current.onPick(p);
      } else {
        cbRef.current.onPolygonChange([...polygonRef.current, p]);
      }
    });

    map.on("dblclick", (e) => {
      if (modeRef.current === "draw" && polygonRef.current.length >= 3) {
        e.preventDefault();
        cbRef.current.onPolygonComplete();
      }
    });

    map.getCanvas().style.cursor = "crosshair";

    return () => {
      map.remove();
      mapRef.current = null;
      readyRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 3D terrain toggle
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const apply = () => {
      if (terrain3d) {
        map.setTerrain({ source: "dem", exaggeration: 1.6 });
        if (map.getPitch() < 20) map.easeTo({ pitch: 55, duration: 800 });
      } else {
        map.setTerrain(null);
        map.easeTo({ pitch: 0, duration: 600 });
      }
    };
    if (map.isStyleLoaded()) apply();
    else map.once("load", apply);
  }, [terrain3d, ready]);

  // Layer visibility toggles
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    const setVis = (ids: string[], on: boolean) => {
      for (const id of ids) {
        if (map.getLayer(id)) {
          map.setLayoutProperty(id, "visibility", on ? "visible" : "none");
        }
      }
    };
    setVis(["hillshade"], layers.terrain);
    setVis(["ov-power-line", "ov-power-substation"], layers.grid);
    setVis(["ov-water-line"], layers.water);
    setVis(["ov-protected-fill", "ov-protected-line"], layers.environment);
  }, [layers, ready]);

  // Overlay data updates
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    const set = (id: string, data: GeoJSON.FeatureCollection) => {
      const src = map.getSource(id) as maplibregl.GeoJSONSource | undefined;
      if (src) src.setData(data);
    };
    set("ov-power", overlays?.power ?? EMPTY_FC);
    set("ov-water", overlays?.water ?? EMPTY_FC);
    set("ov-protected", overlays?.protected ?? EMPTY_FC);
  }, [overlays, ready]);

  // Selection rendering
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    syncSelection(map, point, polygon);
  }, [point, polygon, ready]);

  // FlyTo requests
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !flyTo) return;
    map.flyTo({
      center: [flyTo.center.lng, flyTo.center.lat],
      zoom: flyTo.zoom ?? 13,
      duration: 1800,
    });
  }, [flyTo]);

  return <div ref={containerRef} className="h-full w-full" />;
}

function circleRing(center: LatLng, radiusKm: number, steps = 64): [number, number][] {
  const ring: [number, number][] = [];
  const dLat = radiusKm / 110.57;
  const dLng = radiusKm / (111.32 * Math.cos((center.lat * Math.PI) / 180));
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * 2 * Math.PI;
    ring.push([center.lng + Math.cos(a) * dLng, center.lat + Math.sin(a) * dLat]);
  }
  return ring;
}

function syncSelection(map: MLMap, point: LatLng | null, polygon: LatLng[]) {
  const src = map.getSource("selection") as maplibregl.GeoJSONSource | undefined;
  if (!src) return;
  const features: any[] = [];

  if (polygon.length >= 3) {
    features.push({
      type: "Feature",
      properties: { kind: "polygon" },
      geometry: {
        type: "Polygon",
        coordinates: [[...polygon.map((p) => [p.lng, p.lat]), [polygon[0].lng, polygon[0].lat]]],
      },
    });
  } else if (polygon.length > 0) {
    features.push({
      type: "Feature",
      properties: { kind: "drawing" },
      geometry: { type: "LineString", coordinates: polygon.map((p) => [p.lng, p.lat]) },
    });
  }
  for (const v of polygon) {
    features.push({
      type: "Feature",
      properties: { kind: "vertex" },
      geometry: { type: "Point", coordinates: [v.lng, v.lat] },
    });
  }

  if (point && polygon.length === 0) {
    features.push({
      type: "Feature",
      properties: { kind: "pin" },
      geometry: { type: "Point", coordinates: [point.lng, point.lat] },
    });
    // Soft context buffer (~1 km radius) around a point pick.
    features.push({
      type: "Feature",
      properties: { kind: "buffer" },
      geometry: { type: "Polygon", coordinates: [circleRing(point, 1)] },
    });
  }

  src.setData({ type: "FeatureCollection", features });
}
