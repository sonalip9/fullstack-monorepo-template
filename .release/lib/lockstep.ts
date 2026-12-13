const RELEASE_VERSION = /^\d+\.\d+\.\d+$/;

export const isReleaseVersion = (version: string): boolean => RELEASE_VERSION.test(version);

/** Sets "version" and keeps everything else as it was (2-space JSON, trailing newline). */
export function setVersion(manifest: string, version: string): string {
  if (!isReleaseVersion(version))
    throw new Error(`"${version}" is not a release version like 1.2.3.`);
  const data = JSON.parse(manifest) as Record<string, unknown>;
  if (typeof data['version'] !== 'string') throw new Error('The manifest has no "version" to set.');
  data['version'] = version;
  return `${JSON.stringify(data, null, 2)}\n`;
}

export interface VersionedManifest {
  readonly path: string;
  readonly version: string;
}

/** Every package moves together. Returns the manifests whose version differs from the first (the root). */
export function findDrift(manifests: readonly VersionedManifest[]): VersionedManifest[] {
  const [root] = manifests;
  return root ? manifests.filter((m) => m.version !== root.version) : [];
}
