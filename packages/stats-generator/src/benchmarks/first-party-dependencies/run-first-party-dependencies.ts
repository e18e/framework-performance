import { join } from 'node:path'
import {
  getFirstPartyDependencyManifest,
  getFirstPartyDependencyStats,
} from './first-party-dependencies.ts'
import { resolveIsolatedLockfile } from '../../utils/pnpm-lockfile.ts'
import { packagesDir } from '../../utils/paths.ts'

export function runFirstPartyDependencies(packageName: string) {
  const manifest = getFirstPartyDependencyManifest(packageName)
  const lockfile = resolveIsolatedLockfile(
    join(packagesDir, packageName),
    manifest,
  )
  return getFirstPartyDependencyStats(manifest, lockfile)
}
