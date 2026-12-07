"use client";

import { useEffect, useMemo, useState } from "react";

const sports = [
  "NFL",
  "College Football",
  "College Basketball",
  "NBA",
];

const priorities = [
  "Atmosphere",
  "Best Game",
  "Best Value",
  "Food & Nightlife",
  "Convenience",
];

const trips = [
  {
    city: "Lexington",
    state: "KY",
    badge: "BEST MATCH",
    event: "Louisville at Kentucky",
    when: "Saturday • 12:00 PM",
    cost: 920,
    score: 91,
    atmosphere: 97,
    gameQuality: 92,
    value: 88,
    nightlife: 83,
    convenience: 83,
    drive: "1 hr 25 min",
    venue: "Kroger Field",
    hotel: "University-area hotel",
    hotelInfo: "Target $220–$260 • close to campus",
    pregame: "Drake's Lexington",
    pregameInfo: "Casual • sports-bar atmosphere",
    after: "Downtown Lexington",
    afterInfo: "Dinner and drinks after the game",
    costs: {
      Tickets: 350,
      Hotel: 240,
      "Gas + Parking": 75,
      "Food + Drinks": 255,
    },
    why:
      "An in-state rivalry gives you the strongest atmosphere while keeping the weekend closest to your target budget.",
  },
  {
    city: "Indianapolis",
    state: "IN",
    badge: "BEST SPORTS WEEKEND",
    event: "NBA + Football Weekend",
    when: "Friday–Sunday",
    cost: 1225,
    score: 94,
    atmosphere: 88,
    gameQuality: 87,
    value: 72,
    nightlife: 94,
    convenience: 96,
    drive: "1 hr 50 min",
    venue: "Downtown Indianapolis",
    hotel: "Downtown hotel",
    hotelInfo: "Walkable to the Gainbridge Fieldhouse area",
    pregame: "Downtown sports-bar district",
    pregameInfo: "Multiple pregame and postgame options",
    after: "Wholesale District",
    afterInfo: "Walkable nightlife",
    costs: {
      Tickets: 525,
      Hotel: 300,
      "Gas + Parking": 90,
      "Food + Drinks": 310,
    },
    why:
      "Indianapolis gives you multiple sports options and excellent walkability, but it requires more budget.",
  },
  {
    city: "Columbus",
    state: "OH",
    badge: "BUCKET LIST",
    event: "Michigan at Ohio State",
    when: "Saturday",
    cost: 1640,
    score: 98,
    atmosphere: 100,
    gameQuality: 100,
    value: 40,
    nightlife: 90,
    convenience: 78,
    drive: "1 hr 45 min",
    venue: "Ohio Stadium",
    hotel: "Campus-area hotel",
    hotelInfo: "Premium rivalry-weekend hotel pricing",
    pregame: "Ohio State game-day scene",
    pregameInfo: "Tailgates • bars • restaurants",
    after: "Short North",
    afterInfo: "Postgame dining and nightlife",
    costs: {
      Tickets: 950,
      Hotel: 350,
      "Gas + Parking": 90,
      "Food + Drinks": 250,
    },
    why:
      "This is the highest-atmosphere option, but rivalry ticket and hotel pricing push it well above your original budget.",
  },
];

// Prototype-only approximate routing. Replace with a routing API before launch.
const cityCoordinates: Record<string, [number, number]> = {
  "cincinnati, oh": [39.1031, -84.5120],
  "columbus, oh": [39.9612, -82.9988],
  "indianapolis, in": [39.7684, -86.1581],
  "lexington, ky": [38.0406, -84.5037],
  "louisville, ky": [38.2527, -85.7585],
  "dayton, oh": [39.7589, -84.1916],
  "cleveland, oh": [41.4993, -81.6944],
  "chicago, il": [41.8781, -87.6298],
};
function approximateDriveHours(from: [number, number], to: [number, number]) {
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const latDelta = radians(to[0] - from[0]);
  const lonDelta = radians(to[1] - from[1]);
  const a = Math.sin(latDelta / 2) ** 2 + Math.cos(radians(from[0])) * Math.cos(radians(to[0])) * Math.sin(lonDelta / 2) ** 2;
  const miles = 3959 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return miles === 0 ? 0 : (miles * 1.3 / 55) + 0.2;
}
function driveLabel(hours: number) {
  if (hours === 0) return "Local";
  const minutes = Math.round(hours * 60 / 5) * 5;
  return `${Math.floor(minutes / 60)} hr ${String(minutes % 60).padStart(2, "0")} min (approx.)`;
}

type NearbyPlace = { id: string; name: string; category: string; distanceMeters: number; };

type LiveGame = {
  idEvent: string;
  strEvent: string;
  dateEvent: string | null;
  strTime?: string | null;
  strVenue?: string | null;
};

// Arena-to-city mapping is deliberately limited until we add venue geocoding.
const nbaVenueCities: Record<string, string> = {
  "gainbridge fieldhouse": "indianapolis, in",
  "rocket arena": "cleveland, oh",
  "united center": "chicago, il",
};

type Trip = (typeof trips)[number];

export default function Home() {      
  const [screen, setScreen] = useState<"home" | "results">("home");
  const [startingLocation, setStartingLocation] = useState("Cincinnati, OH");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [travelers, setTravelers] = useState(4);
  const [budget, setBudget] = useState(1000);
  const [driveTime, setDriveTime] = useState(3);
  const [priority, setPriority] = useState("Atmosphere");
  const [selectedSports, setSelectedSports] = useState(sports);
  const [selectedTrip, setSelectedTrip] = useState<Trip | null>(null);
  const [liveGames, setLiveGames] = useState<LiveGame[]>([]);
  const [selectedLiveGame, setSelectedLiveGame] = useState<LiveGame | null>(null);
  const [nearbyPlaces, setNearbyPlaces] = useState<NearbyPlace[]>([]);
  const [placesLoading, setPlacesLoading] = useState(false);
  const [placesError, setPlacesError] = useState("");
  const [gamesLoading, setGamesLoading] = useState(false);
  const [gamesError, setGamesError] = useState("");

  useEffect(() => {
    if (screen !== "results" || !selectedSports.includes("NBA")) return;
    const controller = new AbortController();
    async function loadGames() {
      setGamesLoading(true);
      setGamesError("");
      try {
        const response = await fetch("/api/games", { signal: controller.signal });
        if (!response.ok) throw new Error("Could not load NBA games");
        const data: { success?: boolean; games?: LiveGame[] } = await response.json();
        if (!data.success || !Array.isArray(data.games)) throw new Error("NBA data unavailable");
        setLiveGames(data.games);
      } catch (error) {
        if (!controller.signal.aborted) setGamesError("NBA schedules are temporarily unavailable. Try again later.");
      } finally {
        if (!controller.signal.aborted) setGamesLoading(false);
      }
    }
    void loadGames();
    return () => controller.abort();
  }, [screen, selectedSports]);


  useEffect(() => {
    if (!selectedLiveGame) return;
    const controller = new AbortController();
    async function loadPlaces() {
      setNearbyPlaces([]);
      setPlacesError("");
      setPlacesLoading(true);
      try {
        const venue = selectedLiveGame?.strVenue ?? "";
        const response = await fetch(`/api/places?venue=${encodeURIComponent(venue)}`, { signal: controller.signal });
        if (!response.ok) throw new Error("Places unavailable");
        const data: { places?: NearbyPlace[] } = await response.json();
        setNearbyPlaces(Array.isArray(data.places) ? data.places : []);
      } catch {
        if (!controller.signal.aborted) setPlacesError("Nearby places are temporarily unavailable.");
      } finally {
        if (!controller.signal.aborted) setPlacesLoading(false);
      }
    }
    void loadPlaces();
    return () => controller.abort();
  }, [selectedLiveGame]);

  function toggleSport(sport: string) {
    setSelectedSports((current) =>
      current.includes(sport)
        ? current.filter((item) => item !== sport)
        : [...current, sport]
    );
  }

  function budgetStatus(cost: number) {
    if (cost <= budget) {
      return {
        text: "FITS BUDGET",
        style: "bg-emerald-100 text-emerald-800",
      };
    }

    if (cost <= budget * 1.15) {
      return {
        text: "BUDGET IS TIGHT",
        style: "bg-amber-100 text-amber-800",
      };
    }

    return {
      text: "OVER BUDGET",
      style: "bg-rose-100 text-rose-800",
    };
  }

  const origin = cityCoordinates[startingLocation.trim().toLowerCase()];
  const matchingTrips = origin ? trips.filter((trip) => {
    const destination = cityCoordinates[`${trip.city}, ${trip.state}`.toLowerCase()];
    return destination && approximateDriveHours(origin, destination) <= driveTime;
  }) : [];
  const tripDrive = (trip: Trip) => {
    const destination = cityCoordinates[`${trip.city}, ${trip.state}`.toLowerCase()];
    return origin && destination ? driveLabel(approximateDriveHours(origin, destination)) : "Unavailable";
  };
  const nearbyLiveGames = liveGames.filter((game) => {
    if (!origin || !game.dateEvent) return false;
    if (startDate && game.dateEvent < startDate) return false;
    if (endDate && game.dateEvent > endDate) return false;
    const destinationKey = nbaVenueCities[(game.strVenue ?? "").trim().toLowerCase()];
    const destination = destinationKey ? cityCoordinates[destinationKey] : undefined;
    return !!destination && approximateDriveHours(origin, destination) <= driveTime;
  });

  const rankedTrips = useMemo(() => {
    return [...matchingTrips].sort((a, b) => {
      const aPenalty = Math.max(0, a.cost - budget) / 20;
      const bPenalty = Math.max(0, b.cost - budget) / 20;

      const getPriorityBonus = (trip: Trip) => {
        if (priority === "Atmosphere") return trip.atmosphere * 0.13;
        if (priority === "Best Game") return trip.gameQuality * 0.13;
        if (priority === "Best Value") return trip.value * 0.13;
        if (priority === "Food & Nightlife") return trip.nightlife * 0.13;
        if (priority === "Convenience") return trip.convenience * 0.13;
        return 0;
      };

      const aFinal = a.score + getPriorityBonus(a) - aPenalty;
      const bFinal = b.score + getPriorityBonus(b) - bPenalty;

      return bFinal - aFinal;
    });
  }, [budget, priority, startingLocation, driveTime]);

  if (selectedLiveGame) {
    const game = selectedLiveGame;
    const gameDate = game.dateEvent ? new Date(`${game.dateEvent}T12:00:00`) : null;
    const dayName = gameDate && !Number.isNaN(gameDate.getTime())
      ? gameDate.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })
      : "Date to be confirmed";
    const destinationKey = nbaVenueCities[(game.strVenue ?? "").trim().toLowerCase()];
    const destination = destinationKey ? cityCoordinates[destinationKey] : undefined;
    const estimatedDrive = origin && destination
      ? driveLabel(approximateDriveHours(origin, destination))
      : "Not available";
    const isWeekend = gameDate ? [0, 5, 6].includes(gameDate.getDay()) : false;
    return (
      <main className="min-h-screen bg-[#f7f4ed] text-slate-900">
        <Header />
        <div className="mx-auto max-w-4xl px-6 py-10">
          <button className="font-bold text-emerald-900" onClick={() => setSelectedLiveGame(null)}>
            ← ALL RESULTS
          </button>
          <div className="mt-8 rounded-3xl bg-white p-8 shadow-sm">
            <span className="rounded-full bg-emerald-100 px-3 py-2 text-xs font-black text-emerald-900">REAL NBA SCHEDULE</span>
            <h1 className="mt-5 text-3xl font-black md:text-5xl">{game.strEvent}</h1>
            <p className="mt-4 text-lg font-bold">{dayName}</p>
            <p className="mt-2 text-slate-600">{game.strVenue ?? "Venue not listed"} • {destinationKey ?? "City unverified"}</p>
            <p className="mt-2 text-slate-600">Approximate drive from {startingLocation}: {estimatedDrive}</p>
            {!isWeekend && <p className="mt-5 rounded-xl bg-amber-50 p-4 text-amber-900">This game is on a weekday. This is a game-centered trip outline, not a Friday-to-Sunday weekend.</p>}
            <h2 className="mt-8 text-2xl font-black">Your Game Trip Outline</h2>
            <div className="mt-5 space-y-4">
              <div className="rounded-2xl border p-5"><strong>Before game day</strong><p className="mt-2 text-slate-600">Choose travel dates, confirm a hotel and plan a restaurant or local activity. No reservations have been made.</p></div>
              <div className="rounded-2xl border p-5"><strong>Game day: {dayName}</strong><p className="mt-2 text-slate-600">Travel to the venue, allow time for parking and pregame activities, and attend {game.strEvent}. Confirm tipoff time with the official team or venue schedule.</p></div>
              <div className="rounded-2xl border p-5"><strong>After the game</strong><p className="mt-2 text-slate-600">Plan a meal or overnight stay, then return home when convenient.</p></div>
            </div>
            <section className="mt-8">
              <h2 className="text-2xl font-black">Places Near the Arena</h2>
              <p className="mt-2 text-sm text-slate-600">Nearby restaurants, bars and attractions from OpenStreetMap. Distances are straight-line estimates. Check opening hours, suitability and availability before visiting.</p>
              {placesLoading ? <p className="mt-4">Finding nearby places...</p> : placesError ? <p className="mt-4 text-rose-700">{placesError}</p> : nearbyPlaces.length ? (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {nearbyPlaces.map(place => (
                    <div key={place.id} className="rounded-2xl border p-4">
                      <p className="font-bold">{place.name}</p>
                      <p className="mt-1 text-sm text-slate-600">{place.category} • ~{Math.round(place.distanceMeters / 100) / 10} km away</p>
                    </div>
                  ))}
                </div>
              ) : <p className="mt-4 text-slate-600">No nearby listings available for this venue yet.</p>}
              <p className="mt-3 text-xs text-slate-500">Place data © OpenStreetMap contributors (ODbL). This prototype currently supports Gainbridge Fieldhouse only.</p>
            </section>
            <div className="mt-7 rounded-2xl bg-slate-100 p-5 text-sm text-slate-700">
              <strong>Cost planning for {travelers} travelers</strong>
              <p className="mt-2">Group budget: ${budget.toLocaleString()} • ${Math.round(budget / Math.max(travelers, 1)).toLocaleString()} per person.</p>
              <p className="mt-2">Ticket prices, hotel rates, food costs and availability have not been verified. This is a planning outline, not a bookable package.</p>
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (selectedTrip) {
    const status = budgetStatus(selectedTrip.cost);

    const scoreRows = [
      ["Atmosphere", selectedTrip.atmosphere],
      ["Game Quality", selectedTrip.gameQuality],
      ["Value", selectedTrip.value],
      ["Food & Nightlife", selectedTrip.nightlife],
      ["Convenience", selectedTrip.convenience],
    ] as const;

    return (
      <main className="min-h-screen bg-[#f7f4ed] text-slate-900">
        <Header />

        <div className="mx-auto max-w-6xl px-6 py-10">
          <button
            onClick={() => setSelectedTrip(null)}
            className="font-bold text-emerald-900"
          >
            ← ALL RESULTS
          </button>

          <div className="mt-8 grid gap-8 lg:grid-cols-[1.2fr_.8fr]">
            <section>
              <div className="flex flex-wrap gap-2">
                <span className="rounded-full bg-[#d9ff69] px-3 py-2 text-xs font-black">
                  {selectedTrip.badge}
                </span>

                <span
                  className={`rounded-full px-3 py-2 text-xs font-black ${status.style}`}
                >
                  {status.text}
                </span>
              </div>

              <h1 className="mt-5 text-5xl font-black tracking-tight md:text-6xl">
                {selectedTrip.city}, {selectedTrip.state}
              </h1>

              <p className="mt-3 text-2xl font-bold">{selectedTrip.event}</p>

              <p className="mt-1 text-slate-500">
                {selectedTrip.when} • {tripDrive(selectedTrip)} from {startingLocation}
              </p>

              <div className="mt-8 rounded-3xl bg-[#102c24] p-7 text-white">
                <p className="text-sm font-black uppercase tracking-widest text-lime-300">
                  Gameplan Score
                </p>

                <div className="mt-2 text-6xl font-black">
                  {selectedTrip.score}
                  <span className="text-2xl text-white/40">/100</span>
                </div>

                <p className="mt-5 max-w-2xl leading-7 text-white/75">
                  {selectedTrip.why}
                </p>
              </div>

              <h2 className="mt-8 text-2xl font-black">Weekend Gameplan</h2>

              <div className="mt-4 grid gap-4">
                <InfoCard
                  emoji="🏟️"
                  title={selectedTrip.venue}
                  subtitle={selectedTrip.event}
                />

                <InfoCard
                  emoji="🏨"
                  title={selectedTrip.hotel}
                  subtitle={selectedTrip.hotelInfo}
                />

                <InfoCard
                  emoji="🍻"
                  title={selectedTrip.pregame}
                  subtitle={selectedTrip.pregameInfo}
                />

                <InfoCard
                  emoji="🌃"
                  title={selectedTrip.after}
                  subtitle={selectedTrip.afterInfo}
                />
              </div>
            </section>

            <aside>
              <div className="rounded-3xl bg-white p-7 shadow-lg">
                <p className="text-xs font-black uppercase tracking-widest text-slate-400">
                  Estimated Group Total
                </p>

                <p className="mt-2 text-5xl font-black">
                  ${selectedTrip.cost.toLocaleString()}
                </p>

                <div className="mt-7 space-y-4">
                  {Object.entries(selectedTrip.costs).map(([item, amount]) => (
                    <div
                      key={item}
                      className="flex justify-between border-b border-slate-100 pb-4"
                    >
                      <span className="text-slate-500">{item}</span>
                      <strong>${amount.toLocaleString()}</strong>
                    </div>
                  ))}
                </div>

                <div className="mt-6 rounded-2xl bg-slate-100 p-4 text-sm leading-6 text-slate-600">
                  Prototype pricing only. The production version will identify
                  pricing as live, recently checked, or estimated.
                </div>
              </div>

              <div className="mt-5 rounded-3xl bg-white p-7">
                <h3 className="text-xl font-black">Score Breakdown</h3>

                <div className="mt-6 space-y-5">
                  {scoreRows.map(([label, score]) => (
                    <div key={label}>
                      <div className="mb-2 flex justify-between text-sm">
                        <span>{label}</span>
                        <strong>{score}</strong>
                      </div>

                      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-emerald-800"
                          style={{ width: `${score}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </aside>
          </div>
        </div>
      </main>
    );
  }

  if (screen === "results") {
    return (
      <main className="min-h-screen bg-[#f7f4ed] text-slate-900">
        <Header />

        <div className="mx-auto max-w-6xl px-6 py-12">
          <button
            onClick={() => setScreen("home")}
            className="font-bold text-emerald-900"
          >
            ← EDIT SEARCH
          </button>

          <div className="mt-7 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-sm font-black uppercase tracking-[0.2em] text-emerald-700">
                {startingLocation} • {travelers} travelers • {driveTime}-hour drive • {startDate ? new Date(startDate + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : ""} → {endDate ? new Date(endDate + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : ""}
              </p>

              <h1 className="mt-2 text-4xl font-black md:text-5xl">
                Your Weekend Gameplans
              </h1>

              <p className="mt-3 text-slate-500">
                Ranked with <strong>{priority}</strong> as your top priority.
              </p>
            </div>

            <div className="rounded-2xl bg-white p-5 shadow-sm lg:min-w-[320px]">
              <div className="flex justify-between">
                <span className="font-bold">Flex My Budget</span>
                <strong>${budget.toLocaleString()}</strong>
              </div>

              <input
                type="range"
                min="500"
                max="2500"
                step="50"
                value={budget}
                onChange={(e) => setBudget(Number(e.target.value))}
                className="mt-4 w-full accent-[#102c24]"
              />
            </div>
          </div>

          <section className="mt-9 rounded-3xl bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl font-black">Real NBA Games Near You</h2>
              <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-900">LIVE SCHEDULE DATA</span>
            </div>
            <p className="mt-2 text-sm text-slate-600">
              Games from TheSportsDB, filtered by your dates and approximate driving range.
              This first version recognizes NBA venues in Indianapolis, Cleveland, and Chicago only.
              Tickets, hotels, and full itineraries are not connected yet.
            </p>
            {!selectedSports.includes("NBA") ? (
              <p className="mt-5 text-slate-600">Select NBA in your search to see live NBA schedules.</p>
            ) : gamesLoading ? (
              <p className="mt-5 text-slate-600">Loading NBA games...</p>
            ) : gamesError ? (
              <p className="mt-5 text-rose-700" role="alert">{gamesError}</p>
            ) : nearbyLiveGames.length === 0 ? (
              <p className="mt-5 text-slate-600">No matching NBA games in the currently available schedule. Try different dates or a longer drive. Some venues are not supported yet.</p>
            ) : (
              <div className="mt-5 grid gap-3 md:grid-cols-2">
                {nearbyLiveGames.map((game) => (
                  <div key={game.idEvent} className="rounded-2xl border border-slate-200 p-5">
                    <p className="text-lg font-black">{game.strEvent}</p>
                    <p className="mt-2 text-sm text-slate-600">{game.dateEvent} • {game.strVenue ?? "Venue not listed"}</p>
                    <p className="mt-2 text-xs text-slate-500">Scheduled event only. Times and availability should be verified before booking.</p>
                    <button type="button" onClick={() => setSelectedLiveGame(game)} className="mt-4 rounded-xl bg-emerald-900 px-5 py-3 font-bold text-white">VIEW TRIP OUTLINE →</button>
                  </div>
                ))}
              </div>
            )}
          </section>
          <h2 className="mt-10 text-2xl font-black">Sample Weekend Itineraries</h2>
          <p className="mt-2 text-sm text-slate-600">The trips below are examples, not verified events for your selected dates. Prices are illustrative.</p>
          {rankedTrips.length === 0 && (
  <div className="rounded-3xl bg-white p-8 text-center shadow-sm">
    <h2 className="text-2xl font-bold text-slate-900">
      🏟️ No Sports Weekends Found
    </h2>
    <p className="mt-3 text-slate-600">
      We couldn't find any trips within your selected driving distance.
      Try expanding your search to 2 or 3 hours.
    </p>
    <button
      onClick={() => setScreen("home")}
      className="mt-6 rounded-xl bg-emerald-900 px-6 py-3 font-bold text-white"
    >
      Adjust My Search
    </button>
  </div>
)}
          <div className="mt-9 grid gap-6 lg:grid-cols-3">
            {rankedTrips.map((trip, index) => {
              const status = budgetStatus(trip.cost);

              return (
                <div
                  key={trip.city}
                  className={`overflow-hidden rounded-3xl bg-white ${
                    index === 0
                      ? "ring-2 ring-[#102c24] shadow-xl"
                      : "border border-black/10"
                  }`}
                >
                  <div
                    className={`p-5 ${
                      index === 0 ? "bg-[#d9ff69]" : "bg-slate-100"
                    }`}
                  >
                    <div className="flex justify-between gap-3">
                      <span className="text-xs font-black uppercase tracking-wider">
                        #{index + 1} {trip.badge}
                      </span>

                      <span className="text-3xl font-black">{trip.score}</span>
                    </div>
                  </div>

                  <div className="p-6">
                    <h2 className="text-3xl font-black">{trip.city}</h2>

                    <p className="mt-2 font-bold">{trip.event}</p>

                    <p className="mt-1 text-sm text-slate-500">
                      {trip.when} • {tripDrive(trip)}
                    </p>

                    <div className="mt-6 flex items-end justify-between gap-3">
                      <div>
                        <p className="text-xs font-bold uppercase text-slate-400">
                          Estimated Total
                        </p>

                        <p className="text-3xl font-black">
                          ${trip.cost.toLocaleString()}
                        </p>
                      </div>

                      <span
                        className={`rounded-full px-3 py-2 text-[10px] font-black ${status.style}`}
                      >
                        {status.text}
                      </span>
                    </div>

                    <div className="mt-5 rounded-2xl bg-[#f7f4ed] p-4">
                      <div className="flex justify-between text-sm">
                        <span>Atmosphere</span>
                        <strong>{trip.atmosphere}/100</strong>
                      </div>

                      <div className="mt-2 flex justify-between text-sm">
                        <span>Game Quality</span>
                        <strong>{trip.gameQuality}/100</strong>
                      </div>

                      <div className="mt-2 flex justify-between text-sm">
                        <span>Value</span>
                        <strong>{trip.value}/100</strong>
                      </div>
                    </div>

                    <button
                      onClick={() => setSelectedTrip(trip)}
                      className="mt-6 w-full rounded-2xl bg-[#102c24] px-5 py-4 font-black text-white"
                    >
                      VIEW GAMEPLAN →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-8 rounded-3xl border border-dashed border-black/20 p-6 text-sm leading-6 text-slate-500">
            <strong className="text-slate-900">Prototype:</strong> move the
            budget slider above and watch the recommendation order change.
            Exceptional trips remain visible even when they exceed your target.
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f7f4ed] text-slate-900">
      <Header />

      <section className="mx-auto grid max-w-6xl gap-10 px-6 py-16 lg:grid-cols-2 lg:py-24">
        <div className="flex flex-col justify-center">
          <p className="mb-4 text-sm font-black uppercase tracking-[0.2em] text-emerald-700">
            Sports trips without the 12-tab research session
          </p>

          <h1 className="text-5xl font-black leading-[0.98] tracking-tight sm:text-7xl">
            Your free weekend just found a game plan.
          </h1>

          <p className="mt-6 max-w-xl text-lg leading-8 text-slate-600">
            Tell us your budget, travel radius, favorite sports, and trip
            priority. Weekend Gameplan finds the sports weekends that actually
            fit.
          </p>
        </div>

        <div className="rounded-[2rem] bg-[#d9ff69] p-7 shadow-xl sm:p-9">
          <p className="text-sm font-black uppercase tracking-widest">
            Find My Weekend
          </p>

          <div className="mt-6 space-y-4">
            <div className="rounded-2xl bg-white/80 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Starting From
              </p>

              <input
                value={startingLocation}
                onChange={(e) => setStartingLocation(e.target.value)}
                className="mt-1 w-full bg-transparent text-lg font-bold outline-none"
              />
            </div>

            <div className="rounded-2xl bg-white/80 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Weekend</p>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="rounded-xl bg-white p-3 font-bold outline-none" />
              <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="rounded-xl bg-white p-3 font-bold outline-none" />
              </div>
              </div>

            <SliderCard
              title="Travelers"
              display={`${travelers} people`}
              min={1}
              max={8}
              value={travelers}
              onChange={setTravelers}
            />

            <SliderCard
              title="Total Group Budget"
              display={`$${budget.toLocaleString()}`}
              min={500}
              max={2500}
              step={50}
              value={budget}
              onChange={setBudget}
            />

            <SliderCard
              title="Maximum Drive"
              display={`${driveTime} hours`}
              min={1}
              max={6}
              value={driveTime}
              onChange={setDriveTime}
            />

            <div className="rounded-2xl bg-white/80 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Sports
              </p>

              <div className="mt-3 flex flex-wrap gap-2">
                {sports.map((sport) => (
                  <button
                    key={sport}
                    onClick={() => toggleSport(sport)}
                    className={`rounded-full px-4 py-2 text-sm font-bold ${
                      selectedSports.includes(sport)
                        ? "bg-[#102c24] text-white"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {sport}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-white/80 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                What Matters Most?
              </p>

              <div className="mt-3 flex flex-wrap gap-2">
                {priorities.map((item) => (
                  <button
                    key={item}
                    onClick={() => setPriority(item)}
                    className={`rounded-full px-4 py-2 text-sm font-bold ${
                      priority === item
                        ? "bg-[#102c24] text-white"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button
            onClick={() => setScreen("results")}
            className="mt-6 w-full rounded-2xl bg-[#102c24] px-6 py-4 font-black text-white transition hover:bg-[#174336]"
          >
            FIND MY WEEKEND →
          </button>
        </div>
      </section>

      <section className="border-t border-black/10 bg-white">
        <div className="mx-auto max-w-6xl px-6 py-16">
          <p className="text-sm font-black uppercase tracking-[0.2em] text-emerald-700">
            How It Works
          </p>

          <h2 className="mt-3 text-4xl font-black">
            Stop searching. Start comparing.
          </h2>

          <div className="mt-8 grid gap-5 md:grid-cols-3">
            <StepCard
              emoji="🏟️"
              title="1. We find the games"
              text="We identify the sports and destinations that fit your dates and travel radius."
            />

            <StepCard
              emoji="💰"
              title="2. We price the trip"
              text="Tickets, lodging, transportation, food, and parking become one realistic estimate."
            />

            <div className="rounded-3xl bg-[#102c24] p-6 text-white">
              <div className="text-3xl">🏆</div>

              <h3 className="mt-4 text-xl font-black">
                3. You get the Gameplan
              </h3>

              <p className="mt-2 leading-7 text-white/70">
                Trips are ranked by atmosphere, value, game quality,
                entertainment, convenience, and your priorities.
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

function Header() {
  return (
    <header className="bg-[#102c24] text-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <div className="text-xl font-black tracking-tight">
          🏆 WEEKEND GAMEPLAN
        </div>

        <div className="hidden text-sm text-white/70 md:block">
          Find the weekend worth taking.
        </div>
      </div>
    </header>
  );
}

function SliderCard({
  title,
  display,
  min,
  max,
  step = 1,
  value,
  onChange,
}: {
  title: string;
  display: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="rounded-2xl bg-white/80 p-4">
      <div className="flex justify-between gap-4">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
          {title}
        </p>

        <strong>{display}</strong>
      </div>

      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-4 w-full accent-[#102c24]"
      />
    </div>
  );
}

function StepCard({
  emoji,
  title,
  text,
}: {
  emoji: string;
  title: string;
  text: string;
}) {
  return (
    <div className="rounded-3xl bg-[#f7f4ed] p-6">
      <div className="text-3xl">{emoji}</div>
      <h3 className="mt-4 text-xl font-black">{title}</h3>
      <p className="mt-2 leading-7 text-slate-600">{text}</p>
    </div>
  );
}

function InfoCard({
  emoji,
  title,
  subtitle,
}: {
  emoji: string;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="flex gap-4 rounded-2xl bg-white p-5">
      <div className="text-2xl">{emoji}</div>

      <div>
        <div className="font-black">{title}</div>
        <div className="mt-1 text-sm text-slate-500">{subtitle}</div>
      </div>
    </div>
  );
}
