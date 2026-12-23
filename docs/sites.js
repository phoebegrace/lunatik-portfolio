// The sites shown on this page. Each one is a full website kept in sites/<id>/ and also in its own repository.
const SITES = [
  { id: 'hotel', name: "Phoebe's Hotel", kind: 'Hotel', repo: 'phoebes-hotel', tint: '#0b1730', on: '#f3eee4', dot: '#d9b56a',
    line: 'Choose a floor on a glowing tower, then fly in through the glass.',
    feats: ['A floor picker on a rendered tower, with real camera fly-ins', 'Rooms by morning or evening light, and a cutaway floor plan', 'A reservation that adds up nights and extras as you type'] },
  { id: 'antique', name: 'Antique', kind: 'Province tourism', repo: 'antique-tourism', tint: '#10382f', on: '#f4efe2', dot: '#1f7a5c',
    line: 'Where the mountains meet the sea: a whole province on one map.',
    feats: ['An interactive map of all 18 towns, from official boundaries', 'A trip planner that measures the road for you', 'Real credited photographs, researched history, language cards and a blog'] },
  { id: 'burgers', name: "Phoebe's Burgers", kind: 'Restaurant', repo: 'phoebes-burgers', tint: '#c9311c', on: '#fff4e2', dot: '#e03a1e',
    line: 'Drag ingredients onto your burger and watch the price keep up.',
    feats: ['A drag-and-drop burger builder with photoreal layers', 'Mix-and-match combos and ready-made signatures to tweak', 'Pickup or delivery with time slots, ending in an order ticket'] },
  { id: 'dental', name: 'Phoebe Dental Studio', kind: 'Dental clinic', repo: 'phoebe-dental', tint: '#e3edff', on: '#14254f', dot: '#4b7bff',
    line: 'A clinic site that is calm, bubbly and easy to book from.',
    feats: ['A smile studio: straighten, whiten and try a clear aligner', 'Booking in four friendly steps with real-feeling time slots', 'A cost estimator with instalments, and a brushing timer'] },
  { id: 'atelier', name: 'Phoebe Atelier', kind: 'Apparel', repo: 'phoebe-atelier', tint: '#e7e0d2', on: '#141414', dot: '#ff5a1f',
    line: 'Clothes on a line. Slide it along, then pick a piece off its hanger.',
    feats: ['A rope of garments that swings as you drag it', 'Colours and prints that change on the garment itself', 'Sizes, a bag and a checkout, all without leaving the page'] },
];
