// Multer middleware configuration for handling PDF and Excel quote uploads.
import multer from 'multer'

export const upload = multer({ storage: multer.memoryStorage() })
