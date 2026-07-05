import { NextRequest, NextResponse } from "next/server";
import { analyzeSite } from "@/lib/analyze";

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const lat = Number(body?.point?.lat);
  const lng = Number(body?.point?.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return NextResponse.json({ error: "Valid point {lat,lng} required" }, { status: 400 });
  }

  try {
    const report = await analyzeSite({
      point: { lat, lng },
      polygon: Array.isArray(body.polygon)
        ? body.polygon
            .filter(
              (p: any) => Number.isFinite(Number(p?.lat)) && Number.isFinite(Number(p?.lng))
            )
            .map((p: any) => ({ lat: Number(p.lat), lng: Number(p.lng) }))
        : undefined,
      areaHa: Number(body.areaHa) || 100,
      targetMw: Number(body.targetMw) || 50,
      technology: body.technology === "tracker" ? "tracker" : "fixed",
      maxSlopePct: Number(body.maxSlopePct) || 8,
      placeName: typeof body.placeName === "string" ? body.placeName.slice(0, 120) : undefined,
    });
    return NextResponse.json(report);
  } catch (e) {
    console.error("analyze failed", e);
    return NextResponse.json({ error: "Analysis failed — please retry" }, { status: 500 });
  }
}
