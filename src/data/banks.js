// Real bank logo assets — /public/assets/images/bank-logos
// All fifteen are WebP. The three that used to ship as PNG (ABBank,
// KienLongBank, SeaBank) were re-encoded as LOSSLESS WebP, so the pixels —
// alpha included — are byte-for-byte the same image and the marquee's
// brightness(0) invert(1) filter behaves identically.
export const bankLogos = [
  { name: 'ABBank', file: 'ABBank.webp' },
  { name: 'ACB', file: 'ACB.webp' },
  { name: 'Agribank', file: 'Agribank.webp' },
  { name: 'BIDV', file: 'BIDV.webp' },
  { name: 'HDBank', file: 'HDBank.webp' },
  { name: 'KienLongBank', file: 'KienLongBank.webp' },
  { name: 'MBBank', file: 'MBBank.webp' },
  { name: 'MSB', file: 'MSB.webp' },
  { name: 'OceanBank', file: 'OceanBank.webp' },
  { name: 'PVcomBank', file: 'PVcombank.webp' },
  { name: 'SeaBank', file: 'SeaBank.webp' },
  { name: 'TechcomBank', file: 'TechcomBank.webp' },
  { name: 'VPBank', file: 'VPBank.webp' },
  { name: 'Vietcombank', file: 'Vietcombank.webp' },
  { name: 'VietinBank', file: 'VietinBank.webp' },
].map((b) => ({ ...b, src: `/assets/images/bank-logos/${b.file}` }));
