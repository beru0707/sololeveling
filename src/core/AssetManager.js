// Tải và giữ ảnh dùng trong game. Ảnh lỗi không làm game dừng: getImage() trả về null
// và nơi vẽ tự dùng hình dự phòng vẽ bằng code.

export class AssetManager {
  /**
   * @param {() => HTMLImageElement} [createImage] Cho phép thay thế khi test (Node không có Image)
   */
  constructor(createImage = () => new Image()) {
    this.createImage = createImage;
    this.images = new Map();
    this.flashes = new Map(); // key -> bản silhouette trắng để vẽ hiệu ứng nháy khi trúng đòn
    this.failed = [];
  }

  /**
   * Tải toàn bộ ảnh trong manifest { key: url }. Luôn hoàn thành (không reject);
   * ảnh lỗi được ghi vào `failed`.
   */
  loadImages(manifest) {
    const jobs = Object.entries(manifest).map(([key, url]) => this.loadImage(key, url));
    return Promise.all(jobs);
  }

  loadImage(key, url) {
    return new Promise((resolve) => {
      const image = this.createImage();
      image.onload = () => {
        this.images.set(key, image);
        resolve(true);
      };
      image.onerror = () => {
        this.failed.push(key);
        console.warn(`Không tải được ảnh "${key}": ${url}`);
        resolve(false);
      };
      image.src = url;
    });
  }

  getImage(key) {
    return this.images.get(key) ?? null;
  }

  /** Bản silhouette trắng của ảnh (tạo một lần rồi nhớ). Trả về null nếu không có canvas. */
  getFlash(key) {
    if (this.flashes.has(key)) return this.flashes.get(key);
    const image = this.getImage(key);
    if (!image || typeof document === 'undefined') return null;

    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0);
    ctx.globalCompositeOperation = 'source-in'; // Chỉ tô lên phần có pixel của ảnh
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    this.flashes.set(key, canvas);
    return canvas;
  }
}
