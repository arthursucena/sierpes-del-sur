export function requireAggregateRevision(
  revision: unknown,
): number {
  if (
    typeof revision !== "number" ||
    !Number.isSafeInteger(revision) ||
    revision < 1
  ) {
    throw new Error("INVALID_AGGREGATE_REVISION");
  }

  return revision;
}

export function nextAggregateRevision(
  currentRevision: unknown,
): number {
  if (currentRevision === undefined) {
    return 1;
  }

  const revision = requireAggregateRevision(currentRevision);

  if (revision === Number.MAX_SAFE_INTEGER) {
    throw new Error("INVALID_AGGREGATE_REVISION");
  }

  return revision + 1;
}
