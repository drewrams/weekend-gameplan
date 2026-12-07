import { NextResponse } from "next/server";

export async function GET() {
  try {
    const response = await fetch(
      "https://www.thesportsdb.com/api/v1/json/123/eventsnextleague.php?id=4387",
      { next: { revalidate: 3600 } }
    );

    if (!response.ok) {
      throw new Error("Sports API request failed");
    }

    const data = await response.json();

    return NextResponse.json({
      success: true,
      games: data.events ?? [],
    });
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: "Unable to load games",
      },
      { status: 500 }
    );
  }
}
