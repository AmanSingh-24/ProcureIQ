// Extracts plain text from uploaded PDF and XLSX quotation buffers.
import ExcelJS from 'exceljs'
import { PDFParse } from 'pdf-parse'
import { ApiError } from '../utils/ApiError.js'

const MIN_TEXT_LENGTH = 20

function cellToString(rawValue) {
  if (rawValue === null || rawValue === undefined) return ''
  if (typeof rawValue === 'string') return rawValue.trim()
  if (typeof rawValue === 'number' || typeof rawValue === 'boolean') return String(rawValue)
  if (rawValue instanceof Date) return rawValue.toISOString().slice(0, 10)
  if (typeof rawValue === 'object') {
    // Formula cells: always prefer computed result over raw formula text.
    if ('result' in rawValue && rawValue.result !== undefined && rawValue.result !== null) {
      return cellToString(rawValue.result)
    }
    if (Array.isArray(rawValue.richText)) {
      return rawValue.richText.map((part) => part.text || '').join('').trim()
    }
    if (typeof rawValue.text === 'string') {
      return rawValue.text.trim()
    }
    if ('error' in rawValue) {
      return ''
    }
  }
  return ''
}

async function readPdf(buffer) {
  const parser = new PDFParse({ data: buffer })
  try {
    const result = await parser.getText()
    return String(result?.text || '')
  } catch {
    throw new ApiError(400, 'Could not read PDF file. Ensure it is a valid text-based PDF')
  } finally {
    await parser.destroy().catch(() => {})
  }
}

async function readXlsx(buffer) {
  const workbook = new ExcelJS.Workbook()
  try {
    await workbook.xlsx.load(buffer)
  } catch {
    throw new ApiError(400, 'Could not read XLSX file. Ensure it is a valid Excel workbook')
  }

  const lines = []
  for (const worksheet of workbook.worksheets) {
    worksheet.eachRow({ includeEmpty: false }, (row) => {
      const cells = []
      const maxCol = row.cellCount
      for (let col = 1; col <= maxCol; col += 1) {
        const text = cellToString(row.getCell(col).value)
        cells.push(text)
      }
      // Trim trailing empty cells while keeping internal alignment.
      while (cells.length > 0 && cells[cells.length - 1] === '') {
        cells.pop()
      }
      if (cells.some((c) => c !== '')) {
        lines.push(cells.join(' | '))
      }
    })
  }

  return lines.join('\n')
}

export async function readDocument(buffer, mimeType) {
  if (!buffer || buffer.length === 0) {
    throw new ApiError(400, 'Scanned or empty files are not supported')
  }

  let text = ''
  if (mimeType === 'application/pdf') {
    text = await readPdf(buffer)
  } else if (
    mimeType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ) {
    text = await readXlsx(buffer)
  } else {
    throw new ApiError(400, 'Unsupported file type for document reading')
  }

  const normalized = text.replace(/\r\n/g, '\n').trim()
  const nonWhitespaceCount = normalized.replace(/\s+/g, '').length

  if (nonWhitespaceCount < MIN_TEXT_LENGTH) {
    throw new ApiError(400, 'Scanned or empty files are not supported')
  }

  return normalized
}
