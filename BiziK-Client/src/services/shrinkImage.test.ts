import { afterEach, expect, test, vi } from "vitest";
import { shrinkImage } from "./shrinkImage";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const fakeCanvas = (result: string) => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage: () => {} } as any);
  return vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue(result);
};
const bitmap = (width: number, height: number) =>
  vi.stubGlobal("createImageBitmap", () => Promise.resolve({ width, height, close: () => {} }));
const photo = new File([new Uint8Array(3000)], "a.jpg", { type: "image/jpeg" });

test("a large photo is redrawn at most 800 pixels wide as webp", async () => {
  bitmap(4000, 2000);
  const toDataURL = fakeCanvas("data:image/webp;base64,AA==");
  expect(await shrinkImage(photo)).toBe("data:image/webp;base64,AA==");
  const canvas = toDataURL.mock.contexts[0] as HTMLCanvasElement;
  expect([canvas.width, canvas.height]).toEqual([800, 400]);
});

test("the original stays when the redrawn copy would be bigger", async () => {
  bitmap(100, 100);
  fakeCanvas("data:image/webp;base64," + "A".repeat(10000));
  expect(await shrinkImage(photo)).toMatch(/^data:image\/jpeg;base64,/);
});

test.each(["image/svg+xml", "image/gif"])("%s is never redrawn", async (type) => {
  bitmap(4000, 2000);
  fakeCanvas("data:image/webp;base64,AA==");
  expect(await shrinkImage(new File([new Uint8Array(3000)], "a", { type }))).toContain(`data:${type};base64,`);
});

test("an image the browser cannot redraw is kept as it is", async () => {
  vi.stubGlobal("createImageBitmap", () => Promise.reject(new Error("decode")));
  expect(await shrinkImage(photo)).toMatch(/^data:image\/jpeg;base64,/);
});
