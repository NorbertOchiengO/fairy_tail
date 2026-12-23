// Stock placeholders (swap for the real resort's photos before launch).
const U = (id, w = 1400) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=85`
export const IMG = {
  hero: U('1470252649378-9c29740c9fa8', 2200), valley: U('1500534314209-a25ddb2bd429'), forest: U('1448375240586-882707db888b'),
  room1: U('1540518614846-7eded433c457', 1200), room2: U('1600607687939-ce8a6c25118c', 1200), room3: U('1600566753190-17f0baa2a6c3', 1200),
  hills: U('1500534623283-312aade485b7'), table: U('1524758631624-e2822e304c36'), path: U('1464822759023-fed622ff2c3b'),
  trees: U('1441974231531-c6227db76b6e'), leaves: U('1511497584788-876760111969'), lake: U('1470770841072-f978cf4d019e'),
}
