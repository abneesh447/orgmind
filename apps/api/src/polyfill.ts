const globals = globalThis as unknown as Record<string, unknown>;

if (globals.DOMMatrix === undefined) {
  globals.DOMMatrix = class DOMMatrixPolyfill {
    a = 1;
    b = 0;
    c = 0;
    d = 1;
    e = 0;
    f = 0;
  };
}

if (globals.ImageData === undefined) {
  globals.ImageData = class ImageDataPolyfill {
    data: Uint8ClampedArray;
    width: number;
    height: number;
    constructor(width = 1, height = 1) {
      this.width = width;
      this.height = height;
      this.data = new Uint8ClampedArray(width * height * 4);
    }
  };
}

if (globals.Path2D === undefined) {
  globals.Path2D = class Path2DPolyfill {};
}
