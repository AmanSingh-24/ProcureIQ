// GridFS helpers for storing, streaming, and deleting uploaded quote files.
import { Readable } from 'node:stream'
import mongoose from 'mongoose'

const BUCKET_NAME = 'deals'

function getBucket() {
  const db = mongoose.connection.db
  if (!db) {
    throw new Error('Database connection is not ready for GridFS operations')
  }
  return new mongoose.mongo.GridFSBucket(db, { bucketName: BUCKET_NAME })
}

export function uploadBufferToGridFS({ buffer, filename, contentType, metadata = {} }) {
  const bucket = getBucket()
  return new Promise((resolve, reject) => {
    const uploadStream = bucket.openUploadStream(filename, {
      contentType,
      metadata,
    })

    uploadStream.on('error', reject)
    uploadStream.on('finish', () => {
      resolve(uploadStream.id)
    })

    Readable.from(buffer).pipe(uploadStream)
  })
}

export function openGridFSDownloadStream(gridFsId) {
  const bucket = getBucket()
  const objectId =
    gridFsId instanceof mongoose.Types.ObjectId
      ? gridFsId
      : new mongoose.Types.ObjectId(gridFsId)
  return bucket.openDownloadStream(objectId)
}

export async function deleteFromGridFS(gridFsId) {
  const bucket = getBucket()
  const objectId =
    gridFsId instanceof mongoose.Types.ObjectId
      ? gridFsId
      : new mongoose.Types.ObjectId(gridFsId)
  await bucket.delete(objectId)
}

export async function gridFSFileExists(gridFsId) {
  const bucket = getBucket()
  const objectId =
    gridFsId instanceof mongoose.Types.ObjectId
      ? gridFsId
      : new mongoose.Types.ObjectId(gridFsId)
  const files = await bucket.find({ _id: objectId }).limit(1).toArray()
  return files.length > 0
}

export function readBufferFromGridFS(gridFsId) {
  return new Promise((resolve, reject) => {
    const chunks = []
    const stream = openGridFSDownloadStream(gridFsId)
    stream.on('data', (chunk) => chunks.push(chunk))
    stream.on('error', reject)
    stream.on('end', () => resolve(Buffer.concat(chunks)))
  })
}
