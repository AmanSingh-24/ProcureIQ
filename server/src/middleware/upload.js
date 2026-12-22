// Multer middleware and magic-byte validation for PDF and XLSX quote uploads.
import { createHash } from 'node:crypto'
import path from 'node:path'
import multer from 'multer'
import { ApiError } from '../utils/ApiError.js'

export const MAX_QUOTE_SIZE_BYTES = 5 * 1024 * 1024

const ALLOWED_EXTENSIONS = {
  '.pdf': 'application/pdf',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
}

function getSafeFilename(originalName) {
  const base = path.basename(String(originalName || 'quotation'))
  const cleaned = base.replace(/[\r\n"\\<>|:*?]/g, '_').trim()
  return cleaned || 'quotation'
}

function fileFilter(_req, file, cb) {
  const ext = path.extname(String(file.originalname || '')).toLowerCase()
  const expectedMime = ALLOWED_EXTENSIONS[ext]

  if (!expectedMime) {
    cb(
      new ApiError(400, 'Only .pdf and .xlsx files are allowed', {
        file: 'Only .pdf and .xlsx files are allowed',
      }),
    )
    return
  }

  if (file.mimetype !== expectedMime) {
    cb(
      new ApiError(400, 'Invalid file type. Upload a valid PDF or XLSX file', {
        file: 'Invalid file type. Upload a valid PDF or XLSX file',
      }),
    )
    return
  }

  cb(null, true)
}

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_QUOTE_SIZE_BYTES,
    files: 1,
  },
  fileFilter,
})

export function uploadSingleQuote(req, res, next) {
  upload.single('file')(req, res, (err) => {
    if (err) {
      next(err)
      return
    }
    next()
  })
}

export function validateQuoteFile(file) {
  if (!file) {
    throw new ApiError(400, 'Quotation file is required', {
      file: 'Please attach a PDF or XLSX file',
    })
  }

  if (!file.buffer || file.buffer.length === 0) {
    throw new ApiError(400, 'Uploaded file is empty', {
      file: 'Uploaded file is empty',
    })
  }

  if (file.size > MAX_QUOTE_SIZE_BYTES || file.buffer.length > MAX_QUOTE_SIZE_BYTES) {
    throw new ApiError(400, 'File size must not exceed 5 MB', {
      file: 'File size must not exceed 5 MB',
    })
  }

  const safeName = getSafeFilename(file.originalname)
  const ext = path.extname(safeName).toLowerCase()
  const expectedMime = ALLOWED_EXTENSIONS[ext]

  if (!expectedMime || file.mimetype !== expectedMime) {
    throw new ApiError(400, 'Only valid .pdf and .xlsx files are allowed', {
      file: 'Only valid .pdf and .xlsx files are allowed',
    })
  }

  const buffer = file.buffer
  const isPdfSignature =
    buffer.length >= 4 &&
    buffer[0] === 0x25 && // %
    buffer[1] === 0x50 && // P
    buffer[2] === 0x44 && // D
    buffer[3] === 0x46    // F

  const isZipSignature =
    buffer.length >= 2 &&
    buffer[0] === 0x50 && // P
    buffer[1] === 0x4b    // K

  if (ext === '.pdf' && !isPdfSignature) {
    throw new ApiError(400, 'File content does not match a valid PDF document', {
      file: 'File content does not match a valid PDF document',
    })
  }

  if (ext === '.xlsx' && !isZipSignature) {
    throw new ApiError(400, 'File content does not match a valid XLSX workbook', {
      file: 'File content does not match a valid XLSX workbook',
    })
  }

  const sha256 = createHash('sha256').update(buffer).digest('hex')

  return {
    buffer,
    name: safeName,
    mimeType: expectedMime,
    size: buffer.length,
    sha256,
  }
}
