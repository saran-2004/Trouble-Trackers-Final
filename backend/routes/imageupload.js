import express from "express";
import multer from "multer";

import imagekit from "../utils/imagekit.js";
import authMiddleware from "../middleware/auth.js";

const router = express.Router();

// multer config
const upload = multer({
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB
  },

  fileFilter: (req, file, cb) => {
    const allowedMimeTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (allowedMimeTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      const err = new Error("Only JPEG, PNG, and WEBP images are allowed.");
      err.isUploadError = true; // the central error handler turns this into a 400
      cb(err);
    }
  },
});

// upload route
router.post(
  "/upload-images",
  authMiddleware,
  upload.array("images", 5),
  async (req, res) => {
    try {
      if (!req.files || req.files.length == 0) {
        return res.status(400).json({
          message: "No images uploaded.",
        });
      }

      const uploadedImages = [];

      for (const file of req.files) {
        const result = await imagekit.upload({
          file: file.buffer.toString("base64"),
          fileName: `${Date.now()}-${file.originalname}`,
          folder: "/complaints",
        });

        // Store both url and fileId explicitly from ImageKit response attributes
        uploadedImages.push({
          url: result.url,
          fileId: result.fileId,
        });
      }

      // Return unified structural payload array matching updated Complaint schema configuration mappings
      res.status(200).json({
        images: uploadedImages,
      });
    } catch (err) {
      console.error("Image upload failed:", err);

      // The frontend reads `message`
      res.status(500).json({
        message: "Image upload failed. Please try again.",
      });
    }
  }
);

export default router;