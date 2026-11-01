// SVG icons (24x24 stroke paths), shared by the server-rendered pages and the browser script.
export const P: Record<string, string> = {
 "up": "<path d=\"M12 19V5M6 11l6-6 6 6\"/>",
 "plumbers": "<path d=\"M14.7 6.3a4 4 0 0 0-5.4 5.2L3.6 17.2a1.8 1.8 0 0 0 2.6 2.6l5.7-5.7a4 4 0 0 0 5.2-5.4l-2.5 2.5-2.3-.5-.5-2.3z\"/>",
 "electricians": "<path d=\"M13 2 4 14h7l-1 8 9-12h-7z\"/>",
 "hvac": "<path d=\"M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7\"/><path d=\"m9 4 3 2 3-2M9 20l3-2 3 2\"/>",
 "roofers": "<path d=\"M2.5 12 12 4l9.5 8\"/><path d=\"M5 10.5V20h14v-9.5\"/><path d=\"M10 20v-5h4v5\"/>",
 "landscapers": "<path d=\"M5 20c0-9 6-15 15-15 0 9-6 15-15 15z\"/><path d=\"M5 20 13 12\"/>",
 "house-cleaners": "<path d=\"M11 3l1.9 5.1L18 10l-5.1 1.9L11 17l-1.9-5.1L4 10l5.1-1.9z\"/><path d=\"M19 15l.8 2.2 2.2.8-2.2.8L19 21l-.8-2.2-2.2-.8 2.2-.8z\"/>",
 "painters": "<rect x=\"3\" y=\"3\" width=\"14\" height=\"6\" rx=\"1\"/><path d=\"M17 6h3v6h-8v3\"/><rect x=\"10.5\" y=\"15\" width=\"3\" height=\"6\" rx=\"1\"/>",
 "pest-control": "<path d=\"M8 11a4 4 0 0 1 8 0v3a4 4 0 0 1-8 0z\"/><path d=\"M9.5 7.5a2.5 2.5 0 0 1 5 0M12 11v7M4 9l4 2.5M20 9l-4 2.5M3.5 15H8M20.5 15H16M5 20.5l3.5-3M19 20.5l-3.5-3\"/>",
 "garage-doors": "<path d=\"M3 21V9l9-5 9 5v12\"/><path d=\"M7 21v-9h10v9M7 15h10M7 18h10\"/>",
 "movers": "<rect x=\"2\" y=\"6\" width=\"12\" height=\"10\" rx=\"1\"/><path d=\"M14 9.5h4l3 3.5v3h-7z\"/><circle cx=\"6.5\" cy=\"18\" r=\"2\"/><circle cx=\"17.5\" cy=\"18\" r=\"2\"/>",
 "search": "<circle cx=\"11\" cy=\"11\" r=\"7\"/><path d=\"m20 20-4-4\"/>",
 "pin": "<path d=\"M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z\"/><circle cx=\"12\" cy=\"9.5\" r=\"2.5\"/>",
 "phone": "<path d=\"M5 3.5h3.5l2 5-2.6 1.6a11 11 0 0 0 5 5l1.6-2.6 5 2V18a2 2 0 0 1-2 2A16.5 16.5 0 0 1 3 5.5a2 2 0 0 1 2-2z\"/>",
 "chev": "<path d=\"m6 9 6 6 6-6\"/>",
 "back": "<path d=\"M15 18l-6-6 6-6\"/>",
 "check": "<path d=\"M5 12.5l4.5 4.5L19 7\"/>",
 "route": "<path d=\"M3 11 21 3l-8 18-2-8z\"/>",
 "clock": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 7v5l3 2\"/>",
 "ten": "<path d=\"M4 5h16M4 12h16M4 19h10\"/>",
 "star": "<path d=\"m12 3 2.8 5.8 6.2.8-4.6 4.3 1.2 6.2L12 17l-5.6 3.1 1.2-6.2L3 9.6l6.2-.8z\"/>",
 "refresh": "<path d=\"M20 11a8 8 0 1 0-2.3 5.7\"/><path d=\"M20 4v7h-7\"/>",
 "city": "<path d=\"M3 21h18M5 21V8l6-3v16M11 21V10h8v11M8 10v.01M8 14v.01M15 14v.01M15 17v.01\"/>",
 "alert": "<path d=\"M12 3 2 20h20z\"/><path d=\"M12 10v4M12 17v.01\"/>",
 "copy": "<rect x=\"8\" y=\"8\" width=\"12\" height=\"12\" rx=\"2\"/><path d=\"M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3\"/>",
 "x": "<path d=\"M6 6l12 12M18 6 6 18\"/>",
 "arrow": "<path d=\"M5 12h14M13 6l6 6-6 6\"/>",
 "info": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 11v5M12 8v.01\"/>",
 "flag": "<path d=\"M5 21V4M5 4h11l-2 4 2 4H5\"/>",
 "next": "<path d=\"M9 6l6 6-6 6\"/>",
 "plus": "<path d=\"M12 5v14M5 12h14\"/>",
 "locate": "<circle cx=\"12\" cy=\"12\" r=\"7\"/><circle cx=\"12\" cy=\"12\" r=\"2.5\"/><path d=\"M12 2v3M12 19v3M2 12h3M19 12h3\"/>",
 "history": "<path d=\"M3 12a9 9 0 1 0 3-6.7\"/><path d=\"M3 4v4h4\"/><path d=\"M12 8v4l3 2\"/>"
};

export const svg = (k: string, cls?: string) =>
  '<svg' + (cls ? ' class="' + cls + '"' : '') + ' viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[k] || '') + '</svg>';
