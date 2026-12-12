async function searchFiles(query) {
  const url = `https://commons.wikimedia.org/w/api.php?action=query&format=json&list=search&srsearch=${encodeURIComponent(query)}&srnamespace=6&srlimit=8`;
  const res = await fetch(url, { headers: { 'User-Agent': 'HosseinRoostaEngineEncyclopedia/1.0 (academic; car-engineering)' } });
  const data = await res.json();
  const titles = data?.query?.search?.map(s => s.title) || [];
  if (titles.length === 0) return [];
  const infoUrl = `https://commons.wikimedia.org/w/api.php?action=query&format=json&titles=${encodeURIComponent(titles.join('|'))}&prop=imageinfo&iiprop=url|size|extmetadata`;
  const infoRes = await fetch(infoUrl, { headers: { 'User-Agent': 'HosseinRoostaEngineEncyclopedia/1.0 (academic; car-engineering)' } });
  const infoData = await infoRes.json();
  const pages = Object.values(infoData?.query?.pages || {});
  return pages.map(p => ({
    title: p.title,
    width: p.imageinfo?.[0]?.width || 0,
    height: p.imageinfo?.[0]?.height || 0,
    url: p.imageinfo?.[0]?.url || '',
    artist: p.imageinfo?.[0]?.extmetadata?.Artist?.value?.replace(/<[^>]+>/g, '').trim() || 'Unknown',
    license: p.imageinfo?.[0]?.extmetadata?.LicenseShortName?.value || 'CC'
  })).filter(x => x.url && !x.url.endsWith('.pdf') && !x.url.endsWith('.tif') && !x.url.endsWith('.opus') && !x.url.endsWith('.ogg'));
}

async function run() {
  const queries = [
    "filetype:bitmap turbocharger wastegate",
    "filetype:bitmap wastegate actuator",
    "filetype:bitmap compressor wheel turbine",
    "filetype:bitmap turbo CHRA cartridge",
    "filetype:bitmap boost control solenoid",
    "filetype:bitmap blow off valve car",
    "filetype:bitmap roots supercharger",
    "filetype:bitmap oil separator engine",
    "filetype:bitmap catch can engine",
    "filetype:bitmap PCV valve engine",
    "filetype:bitmap charcoal canister EVAP",
    "filetype:bitmap purge valve",
    "filetype:bitmap catalytic converter cutaway",
    "filetype:bitmap catalytic converter honeycomb",
    "filetype:bitmap lambda sensor waveform oscilloscope"
  ];

  for (const q of queries) {
    console.log(`\n=== Query: ${q} ===`);
    const results = await searchFiles(q);
    for (const r of results.slice(0, 4)) {
      console.log(`- ${r.title} (${r.width}x${r.height}, ${r.license}, ${r.artist})`);
      console.log(`  ${r.url}`);
    }
    await new Promise(res => setTimeout(res, 1200));
  }
}
run();
