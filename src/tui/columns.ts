import { truncateToWidth, visibleWidth, type Component } from "@earendil-works/pi-tui";

export type ColumnsOptions = {
  left: Component;
  middle: Component;
  right: Component;
  /** Width ratios [left, middle, right]. Default: [1, 1, 1]. */
  ratios?: [number, number, number];
  /** Optional separator drawn between columns (visible width must be 1). Default: none. */
  separator?: string;
};

/**
 * Lays out three components horizontally (side by side).
 *
 * pi-tui has no built-in horizontal layout, so this Component allocates the
 * viewport width across the three children by ratio, renders each child at its
 * column width, and zips their lines together row by row. Every output line is
 * padded/truncated to exactly `width` because the TUI throws if a line exceeds
 * the viewport width.
 */
export class Columns implements Component {
  private readonly children: [Component, Component, Component];
  private readonly ratios: [number, number, number];
  private readonly separator: string;
  private cachedWidth?: number;
  private cachedLines?: string[];

  constructor(options: ColumnsOptions) {
    this.children = [options.left, options.middle, options.right];
    this.ratios = options.ratios ?? [1, 1, 1];
    const sep = options.separator ?? "";
    if (sep !== "" && visibleWidth(sep) !== 1) {
      throw new Error(`Columns separator must have visible width 1, got ${visibleWidth(sep)}`);
    }
    this.separator = sep;
  }

  render(width: number): string[] {
    if (this.cachedLines && this.cachedWidth === width) {
      return this.cachedLines;
    }

    const sepCount = this.separator ? 2 : 0;
    const available = Math.max(1, width - sepCount);
    const colWidths = allocate(this.ratios, available);

    const rendered = this.children.map((child, i) =>
      padLines(child.render(Math.max(1, colWidths[i])), colWidths[i])
    );
    const height = Math.max(...rendered.map((lines) => lines.length));

    const out: string[] = [];
    for (let row = 0; row < height; row++) {
      const left = rendered[0][row] ?? "";
      const middle = rendered[1][row] ?? "";
      const right = rendered[2][row] ?? "";
      const line = this.separator
        ? left + this.separator + middle + this.separator + right
        : left + middle + right;
      out.push(padLine(line, width));
    }

    this.cachedWidth = width;
    this.cachedLines = out;
    return out;
  }

  invalidate(): void {
    this.cachedWidth = undefined;
    this.cachedLines = undefined;
    for (const child of this.children) child.invalidate?.();
  }
}

/** Allocate `total` across weights, distributing remainder to the first columns. */
function allocate(weights: [number, number, number], total: number): [number, number, number] {
  const sum = weights.reduce((a, b) => a + b, 0);
  const raw = weights.map((w) => Math.floor((w / sum) * total));
  let used = raw.reduce((a, b) => a + b, 0);
  let i = 0;
  while (used < total && i < raw.length) {
    raw[i] += 1;
    used += 1;
    i += 1;
  }
  return [raw[0], raw[1], raw[2]];
}

/** Pad/truncate each line to exactly `width` visible columns. */
function padLines(lines: string[], width: number): string[] {
  return lines.map((line) => padLine(line, width));
}

function padLine(line: string, width: number): string {
  const vw = visibleWidth(line);
  if (vw > width) return truncateToWidth(line, width);
  if (vw < width) return line + " ".repeat(width - vw);
  return line;
}
