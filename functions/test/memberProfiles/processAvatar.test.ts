import {describe, expect, it} from "vitest";
import sharp from "sharp";

import {processAvatar} from "../../src/memberAvatars/processAvatar";

describe("processAvatar", () => {
  it("converts a valid PNG into a 512px WebP", async () => {
    const input = await sharp({
      create: {
        width: 1200,
        height: 800,
        channels: 3,
        background: "#336699",
      },
    }).png().toBuffer();

    const output = await processAvatar(input, "image/png");
    const metadata = await sharp(output).metadata();

    expect(metadata.format).toBe("webp");
    expect(metadata.width).toBe(512);
    expect(metadata.height).toBe(512);
  });

  it("rejects corrupted images with valid signatures", async () => {
    const corrupted = Buffer.from([0xff, 0xd8, 0xff, 0x00]);

    await expect(processAvatar(corrupted, "image/jpeg"))
      .rejects.toThrow("INVALID_AVATAR_IMAGE");
  });
});
