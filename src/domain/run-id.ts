export function createRunId(now = new Date(), label = "run") {
  const safeLabel = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/^-+|-+$/g, "");

  const stamp = now.toISOString().replace(/[:.]/g, "-");
  return safeLabel ? `${stamp}-${safeLabel}` : stamp;
}
