import { CreateBucketCommand, S3ServiceException } from "@aws-sdk/client-s3"

import { storage } from "@/storage/client"

if (!storage) throw new Error("Set the S3 variables in .env first")
const { client, bucket } = storage

try {
  await client.send(new CreateBucketCommand({ Bucket: bucket }))
} catch (error) {
  const isExisting =
    error instanceof S3ServiceException &&
    error.name === "BucketAlreadyOwnedByYou"
  if (!isExisting) throw error
}
console.log(`The bucket "${bucket}" is ready`)
