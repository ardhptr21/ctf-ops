import {
  CreateBucketCommand,
  PutBucketCorsCommand,
  PutBucketLifecycleConfigurationCommand,
  S3ServiceException,
} from "@aws-sdk/client-s3"

import { env } from "@/lib/env"
import { storage } from "@/storage/client"

if (!storage) throw new Error("Set the S3 variables in .env first")
const { client, bucket } = storage

try {
  await client.send(new CreateBucketCommand({ Bucket: bucket }))
} catch (error) {
  const isExisting =
    error instanceof S3ServiceException &&
    (error.name === "BucketAlreadyOwnedByYou" ||
      error.name === "BucketAlreadyExists")
  if (!isExisting) throw error
}

const origin = new URL(env.BETTER_AUTH_URL).origin
try {
  await client.send(
    new PutBucketCorsCommand({
      Bucket: bucket,
      CORSConfiguration: {
        CORSRules: [
          {
            AllowedOrigins: [origin],
            AllowedMethods: ["GET", "PUT", "HEAD"],
            AllowedHeaders: ["*"],
            ExposeHeaders: ["ETag"],
            MaxAgeSeconds: 3600,
          },
        ],
      },
    })
  )
  console.log(`CORS configured for ${origin}`)
} catch (error) {
  console.warn(
    `Could not set bucket CORS automatically (configure AllowedOrigins=["${origin}"] with PUT/GET/HEAD in your S3 provider):`,
    error instanceof Error ? error.message : error
  )
}

try {
  await client.send(
    new PutBucketLifecycleConfigurationCommand({
      Bucket: bucket,
      LifecycleConfiguration: {
        Rules: [
          {
            ID: "abort-incomplete-multipart-uploads",
            Status: "Enabled",
            Filter: {},
            AbortIncompleteMultipartUpload: { DaysAfterInitiation: 1 },
          },
        ],
      },
    })
  )
  console.log("Lifecycle rule configured (abort incomplete multipart uploads after 1 day)")
} catch (error) {
  console.warn(
    "Could not set bucket lifecycle rule automatically (set an abort-incomplete-multipart rule in your S3 provider):",
    error instanceof Error ? error.message : error
  )
}

console.log(`The bucket "${bucket}" is ready`)
