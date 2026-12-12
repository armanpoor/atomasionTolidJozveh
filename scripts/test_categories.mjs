const cats = [
  "Category:Turbochargers",
  "Category:Cutaway diagrams of turbochargers",
  "Category:Blowoff valves",
  "Category:Superchargers",
  "Category:Crankcase ventilation systems",
  "Category:Exhaust gas recirculation",
  "Category:Catalytic converters",
  "Category:Oxygen sensors"
];

for (const c of cats) {
  const url = `https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=categorymembers&gcmtitle=${encodeURIComponent(c)}&gcmnamespace=6&gcmlimit=6&prop=imageinfo&iiprop=url|size|extmetadata`;
  const res = await fetch(url, { headers: { 'User-Agent': 'HosseinRoostaEngineEncyclopedia/1.0 (hossein.roosta.90@gmail.com)' } });
  const data = await res.json();
  const pages = Object.values(data?.query?.pages || {});
  console.log(`\n=== ${c} (${pages.length} images) ===`);
  for (const p of pages) {
    const info = p.imageinfo?.[0];
    if (!info) continue;
    console.log(`- ${p.title} | ${info.width}x${info.height} | ${info.url}`);
  }
}
