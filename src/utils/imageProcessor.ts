/**
 * Image processing utilities for avatar upload
 *
 * Provides functions for:
 * - Compressing images to reduce file size
 * - Cropping images to square (center crop)
 * - Resizing images to target dimensions
 */

// Avatar constraints
export const AVATAR_MAX_SIZE = 512; // Max width/height in pixels
export const AVATAR_MAX_FILE_SIZE = 500 * 1024; // 500KB max file size
export const AVATAR_QUALITY = 0.85; // JPEG quality

export interface ProcessedImage {
  file: File;
  dataUrl: string;
  width: number;
  height: number;
}

/**
 * Load an image from a File object
 *
 * @param file - Image file to load
 * @returns Promise resolving to HTMLImageElement
 */
function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to load image"));

    const reader = new FileReader();
    reader.onload = (e) => {
      img.src = e.target?.result as string;
    };
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

/**
 * Crop image to square (center crop) and resize
 *
 * @param img - Source image element
 * @param targetSize - Target width/height in pixels
 * @returns Canvas with cropped and resized image
 */
function cropToSquare(img: HTMLImageElement, targetSize: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;

  // Set canvas size to target
  canvas.width = targetSize;
  canvas.height = targetSize;

  // Calculate crop dimensions (center crop)
  const minDim = Math.min(img.width, img.height);
  const sx = (img.width - minDim) / 2;
  const sy = (img.height - minDim) / 2;

  // Draw cropped and resized image
  ctx.drawImage(
    img,
    sx, sy, minDim, minDim, // Source rectangle (center crop)
    0, 0, targetSize, targetSize // Destination rectangle
  );

  return canvas;
}

/**
 * Convert canvas to File with compression
 *
 * @param canvas - Source canvas
 * @param filename - Output filename
 * @param quality - JPEG quality (0-1)
 * @returns Promise resolving to File
 */
function canvasToFile(
  canvas: HTMLCanvasElement,
  filename: string,
  quality: number
): Promise<File> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Failed to create blob"));
          return;
        }

        // Create file with proper name and type
        const file = new File([blob], filename, { type: "image/jpeg" });
        resolve(file);
      },
      "image/jpeg",
      quality
    );
  });
}

/**
 * Progressively compress image until it's under target size
 *
 * @param canvas - Source canvas
 * @param filename - Output filename
 * @param maxSize - Maximum file size in bytes
 * @returns Promise resolving to File
 */
async function compressToSize(
  canvas: HTMLCanvasElement,
  filename: string,
  maxSize: number
): Promise<File> {
  let quality = AVATAR_QUALITY;
  let file = await canvasToFile(canvas, filename, quality);

  // Progressively reduce quality until under size limit
  while (file.size > maxSize && quality > 0.1) {
    quality -= 0.1;
    file = await canvasToFile(canvas, filename, quality);
  }

  return file;
}

/**
 * Process avatar image: crop to square, resize, and compress
 *
 * @param file - Original image file
 * @param maxDimension - Maximum width/height (default: 512px)
 * @param maxFileSize - Maximum file size in bytes (default: 500KB)
 * @returns Promise resolving to processed image
 */
export async function processAvatarImage(
  file: File,
  maxDimension: number = AVATAR_MAX_SIZE,
  maxFileSize: number = AVATAR_MAX_FILE_SIZE
): Promise<ProcessedImage> {
  // Load original image
  const img = await loadImage(file);

  // Determine target size (don't upscale small images)
  const minDim = Math.min(img.width, img.height);
  const targetSize = Math.min(minDim, maxDimension);

  // Crop to square and resize
  const canvas = cropToSquare(img, targetSize);

  // Generate output filename
  const baseName = file.name.replace(/\.[^.]+$/, "");
  const outputFilename = `${baseName}_avatar.jpg`;

  // Compress to target size
  const processedFile = await compressToSize(canvas, outputFilename, maxFileSize);

  // Get data URL for preview
  const dataUrl = canvas.toDataURL("image/jpeg", AVATAR_QUALITY);

  return {
    file: processedFile,
    dataUrl,
    width: targetSize,
    height: targetSize,
  };
}

/**
 * Validate image file before processing
 *
 * @param file - File to validate
 * @returns Object with valid flag and error message
 */
export function validateImageFile(file: File): { valid: boolean; error?: string } {
  // Check file type
  const allowedTypes = ["image/jpeg", "image/png", "image/gif", "image/webp"];
  if (!allowedTypes.includes(file.type)) {
    return {
      valid: false,
      error: `不支持的图片格式，请上传 JPG、PNG、GIF 或 WebP 格式`,
    };
  }

  // Check original file size (reject extremely large files before processing)
  const maxOriginalSize = 20 * 1024 * 1024; // 20MB
  if (file.size > maxOriginalSize) {
    return {
      valid: false,
      error: `图片文件过大（最大 20MB），请选择较小的图片`,
    };
  }

  return { valid: true };
}
