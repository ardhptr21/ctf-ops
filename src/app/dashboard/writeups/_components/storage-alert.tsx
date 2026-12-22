import { HardDriveIcon } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { isStorageReady } from "@/storage"

export function StorageAlert() {
  if (isStorageReady) return null

  return (
    <Alert>
      <HardDriveIcon aria-hidden />
      <AlertTitle>File storage isn&apos;t set up</AlertTitle>
      <AlertDescription>
        Teams can&apos;t upload yet. Set the S3 variables in .env, then restart
        the dashboard.
      </AlertDescription>
    </Alert>
  )
}
