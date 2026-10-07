import {
  describe,
  expect,
  it,
} from "vitest";

import {
  nextAggregateRevision,
} from "../../src/memberActivity/aggregateRevision";

describe("nextAggregateRevision", () => {
  it("starts legacy aggregates at revision 1", () => {
    expect(nextAggregateRevision(undefined)).toBe(1);
  });

  it("increments an existing revision", () => {
    expect(nextAggregateRevision(1)).toBe(2);
    expect(nextAggregateRevision(7)).toBe(8);
  });

  it("rejects zero", () => {
    expect(() => nextAggregateRevision(0))
      .toThrow("INVALID_AGGREGATE_REVISION");
  });

  it("rejects negative revisions", () => {
    expect(() => nextAggregateRevision(-1))
      .toThrow("INVALID_AGGREGATE_REVISION");
  });

  it("rejects fractional revisions", () => {
    expect(() => nextAggregateRevision(1.5))
      .toThrow("INVALID_AGGREGATE_REVISION");
  });

  it("rejects non-numeric revisions", () => {
    expect(() => nextAggregateRevision("1"))
      .toThrow("INVALID_AGGREGATE_REVISION");

    expect(() => nextAggregateRevision(null))
      .toThrow("INVALID_AGGREGATE_REVISION");
  });
});
