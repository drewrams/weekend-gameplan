import { NextRequest, NextResponse } from "next/server";

// A single pilot venue. Later, replace this with venue geocoding for nationwide coverage.
const VENUES: Record<string, { lat: number; lon: number }> = {
  "gainbridge fieldhouse": { lat: 39.7639, lon: -86.1555 },
};

type OsmElement = {
  type: string; id: number; lat?: number; lon?: number;
  center?: { lat: number; lon: number };
  tags?: { name?: string; amenity?: string; tourism?: string };
};

export async function GET(request: NextRequest) {
  const venue = (request.nextUrl.searchParams.get("venue") ?? "").trim().toLowerCase();
  const coords = VENUES[venue];
  if (!coords) return NextResponse.json({ places: [], supported: false });

  const query = `[out:json][timeout:15];(nwr["amenity"~"^(restaurant|bar|pub|cafe)$"]["name"](around:1200,${coords.lat},${coords.lon});nwr["tourism"~"^(museum|attraction)$"]["name"](around:1200,${coords.lat},${coords.lon}););out center;`;
  try {
    const response = await fetch("https://overpass.kumi.systems/api/interpreter", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ data: query }),
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) throw new Error("Overpass unavailable");
    const json: { elements?: OsmElement[] } = await response.json();
    const places = (json.elements ?? []).flatMap((item) => {
      const point = item.center ?? (item.lat !== undefined && item.lon !== undefined ? { lat: item.lat, lon: item.lon } : null);
      if (!point || !item.tags?.name) return [];
      const dy = (point.lat - coords.lat) * 111195;
      const dx = (point.lon - coords.lon) * 111195 * Math.cos(coords.lat * Math.PI / 180);
      return [{ id: `${item.type}-${item.id}`, name: item.tags.name, category: item.tags.amenity ?? item.tags.tourism ?? "place", distanceMeters: Math.round(Math.hypot(dx, dy)) }];
    }).sort((a, b) => a.distanceMeters - b.distanceMeters);
    // A balanced small selection, not an exhaustive listing or quality ranking.
    const selected = ["restaurant", "bar", "pub", "cafe", "museum", "attraction"].flatMap(category => places.filter(place => place.category === category).slice(0, 3));
    return NextResponse.json({ places: selected, supported: true });
  } catch (error) {
  console.error("Places API error:", error);
    return NextResponse.json({ error: "Nearby place data unavailable", places: [] }, { status: 503 });
  }
}
