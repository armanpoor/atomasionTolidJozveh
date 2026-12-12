const topics = [
  { id: 1, q: "Turbocharger cutaway" },
  { id: 2, q: "Turbine wheel compressor wheel" },
  { id: 3, q: "Turbocharger CHRA" },
  { id: 4, q: "Wastegate turbocharger" },
  { id: 5, q: "Wastegate valve" },
  { id: 6, q: "Solenoid valve car" },
  { id: 7, q: "Blow off valve" },
  { id: 8, q: "Twin scroll turbo" },
  { id: 9, q: "Variable geometry turbocharger" },
  { id: 10, q: "Supercharger cutaway" },
  { id: 11, q: "Crankcase ventilation" },
  { id: 12, q: "PCV valve" },
  { id: 13, q: "EGR valve" },
  { id: 14, q: "EVAP canister" },
  { id: 15, q: "Catalytic converter cutaway" },
  { id: 16, q: "Oxygen sensor" }
];

async function searchTopic(t) {
  const url = `https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrsearch=${encodeURIComponent(t.q)}&gsrnamespace=6&gsrlimit=5&prop=imageinfo&iiprop=url|size|extmetadata`;
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'EncyclopediaBuilder/1.0 (academic; car-engineering)' } });
    const data = await res.json();
    const pages = Object.values(data?.query?.pages || {});
    console.log(`\n=== Topic ${t.id}: ${t.q} (${pages.length} results) ===`);
    for (const p of pages) {
      const info = p.imageinfo?.[0];
      if (!info) continue;
      const title = p.title;
      const width = info.width;
      const height = info.height;
      const artist = info.extmetadata?.Artist?.value?.replace(/<[^>]+>/g, '').trim() || 'Unknown';
      const license = info.extmetadata?.LicenseShortName?.value || 'CC';
      console.log(`- ${title} | ${width}x${height} | ${license} | ${artist}`);
      console.log(`  URL: ${info.url}`);
    }
  } catch (err) {
    console.error(`Error on topic ${t.id}:`, err.message);
  }
}

async function main() {
  for (const t of topics) {
    await searchTopic(t);
  }
}
main();
