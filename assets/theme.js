// A kerék színei. A legnagyobb nyeremény mindig arany, a nulla sötét,
// a többi a nyeremény nagysága szerint kap színt.

const COLORS = ["#0f7a55", "#14a06f", "#1f6fb2", "#7b3fc4", "#c2367a", "#e0662b", "#d94545", "#2a9aa5"];

export function tierStyles(segments) {
  const amounts = [...new Set(segments.map((s) => s.amount).filter((a) => a > 0))].sort((a, b) => a - b);
  const max = amounts[amounts.length - 1];
  return function styleFor(amount) {
    if (amount === 0) return { fill: "#16241f", ink: "#7f978d", kind: "zero" };
    if (amount === max) return { fill: "#f2c94c", ink: "#2b1a02", kind: "jackpot" };
    const rank = amounts.indexOf(amount);
    return { fill: COLORS[rank % COLORS.length], ink: "#ffffff", kind: "win" };
  };
}
