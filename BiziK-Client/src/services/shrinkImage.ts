// Cards show their image a few hundred pixels wide, and it is stored inside the card
// itself, so an uploaded photo is redrawn small before it is saved.
const MAX_SIDE = 800;

const readAsDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

export const shrinkImage = async (file: File): Promise<string> => {
  const original = await readAsDataUrl(file);
  // Redrawing would freeze an animated GIF and rasterise an SVG
  if (/^image\/(gif|svg)/.test(file.type)) return original;
  try {
    const image = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
    image.close();
    // A browser without webp export answers with a png, which still keeps transparency
    const small = canvas.toDataURL("image/webp", 0.8);
    return small.length < original.length ? small : original;
  } catch {
    return original;
  }
};
