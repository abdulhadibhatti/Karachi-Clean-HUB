import { z } from "zod";
import { COMPLAINT_STATUSES, URGENCY_LEVELS, WASTE_CATEGORIES } from "./types";

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
] as const;

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export interface ImageValidationResult {
  valid: boolean;
  error?: string;
  detectedMime?: string;
}

export function validateImageBuffer(
  buffer: Buffer,
  declaredMime: string,
  fileSize: number,
  fileName: string
): ImageValidationResult {
  if (!fileName || fileSize === 0 || buffer.length === 0) {
    return { valid: false, error: "The uploaded file is empty. Please choose a valid garbage photo." };
  }

  if (fileSize > MAX_IMAGE_SIZE_BYTES) {
    return {
      valid: false,
      error: `Image is too large (${(fileSize / (1024 * 1024)).toFixed(2)} MB). Maximum allowed size is 5 MB.`,
    };
  }

  const normalizedMime = declaredMime.toLowerCase();
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(normalizedMime as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])) {
    return {
      valid: false,
      error: "Unsupported image format. Please upload a JPEG, PNG, WEBP, or HEIC image.",
    };
  }

  // Basic magic byte verification so renamed non-image files are rejected
  const isJpeg = buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng =
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47;
  const isWebp =
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP";
  const isHeif =
    buffer.length >= 12 && buffer.subarray(4, 8).toString("ascii") === "ftyp";

  if (!isJpeg && !isPng && !isWebp && !isHeif) {
    return {
      valid: false,
      error: "The file content does not appear to be a valid image (corrupted or unsupported file signature).",
    };
  }

  return {
    valid: true,
    detectedMime: isJpeg ? "image/jpeg" : isPng ? "image/png" : isWebp ? "image/webp" : normalizedMime,
  };
}

export const CreateComplaintSchema = z.object({
  citizen_name: z.string().trim().min(2, "Name must be at least 2 characters").max(100).optional(),
  citizen_contact: z.string().trim().max(80).optional().nullable(),
  area: z.string().trim().min(2, "Please select a Karachi area").max(100),
  district: z.string().trim().max(80).optional(),
  landmark: z.string().trim().min(3, "Please provide a specific landmark or street").max(200),
  description: z
    .string()
    .trim()
    .min(10, "Please describe the garbage issue in at least 10 characters")
    .max(2000),
  user_selected_category: z.enum(WASTE_CATEGORIES).optional().nullable(),
});

export const AdminReviewComplaintSchema = z.object({
  status: z.enum(COMPLAINT_STATUSES),
  official_category: z.enum(WASTE_CATEGORIES).optional().nullable(),
  official_urgency: z.enum(URGENCY_LEVELS).optional().nullable(),
  official_department: z.string().trim().max(150).optional().nullable(),
  admin_notes: z.string().trim().max(1000).optional().nullable(),
  reviewed_by: z.string().trim().min(2, "Reviewer name is required for human audit trail").max(100),
  human_review_status: z.enum(["accepted", "modified", "dismissed"]).optional(),
});

export const ChatRequestSchema = z.object({
  sessionId: z.string().trim().min(4).max(120),
  message: z.string().trim().min(1, "Message cannot be empty").max(1500),
  language: z.enum(["en", "ur", "roman-ur", "auto"]).default("auto"),
});

export const ReportRequestSchema = z.object({
  reportType: z.enum(["daily", "weekly"]),
});
