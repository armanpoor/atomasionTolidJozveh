const topics = [
  { id: 2, q: "Turbocharger compressor wheel turbine" },
  { id: 3, q: "Turbocharger CHRA cartridge" },
  { id: 4, q: "Internal wastegate turbo" },
  { id: 5, q: "Wastegate external turbo" },
  { id: 6, q: "Boost control solenoid N75 valve" },
  { id: 7, q: "Blow off valve automotive turbo" },
  { id: 11, q: "Crankcase ventilation oil separator" },
  { id: 12, q: "Positive crankcase ventilation PCV" },
  { id: 13, q: "EGR valve exhaust gas" },
  { id: 14, q: "EVAP canister automotive" },
  { id: 15, q: "Catalytic converter ceramic honeycomb" },
  { id: 16, q: "Lambda sensor oscilloscope" }
];

async function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

async function searchTopic(t) {
  const url = `https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrsearch=${encodeURIComponent(t.q)}&gsrnamespace=6&gsrlimit=4&prop=imageinfo&iiprop=url|size|extmetadata`;
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'HosseinRoostaEngineEncyclopedia/1.0 (contact: hossein.roosta.90@gmail.com; educational)' } });
    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      console.log(`Failed to parse response for ${t.q}: ${text.slice(0, 100)}`);
      return;
    }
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
    await sleep(2000);
  }
}
main();
