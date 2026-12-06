import { createHash } from 'node:crypto';
import { AppError, ValidationError } from '../auth/auth-validation.js';

export const MAX_SNAPSHOT_FILES = 500;
export const MAX_SNAPSHOT_FILE_BYTES = 2 * 1024 * 1024;
export const MAX_SNAPSHOT_BYTES = 32 * 1024 * 1024;
export const MAX_FILE_PAGE = 100;
export const MAX_TEXT_PREVIEW_BYTES = 64 * 1024;
const TEXT_EXTENSIONS = new Set(['.txt', '.md', '.json', '.ts', '.tsx', '.js', '.jsx', '.css', '.html', '.xml', '.yaml', '.yml', '.toml', '.sh', '.py', '.go', '.rs', '.java', '.kt', '.sql', '.c', '.h', '.cpp', '.hpp']);

export interface SnapshotFileInput { readonly path: string; readonly content: Uint8Array; readonly kind?: 'file' | 'symlink' }
export interface PreparedSnapshotFile { readonly path: string; readonly content: Buffer; readonly sizeBytes: number; readonly sha256: string }
export interface WorkspaceFilesQuery { readonly limit: number; readonly cursor?: { readonly snapshotId: string; readonly afterPath: string } }
export interface WorkspaceFileContentQuery { readonly path: string; readonly revision: number }

export function compareWorkspacePaths(left: string, right: string): number {
  return Buffer.compare(Buffer.from(left, 'utf8'), Buffer.from(right, 'utf8'));
}

export function workspaceManifestSha256(files: readonly Pick<PreparedSnapshotFile, 'path' | 'sizeBytes' | 'sha256'>[]): string {
  return createHash('sha256').update(JSON.stringify(files.map(({ path, sizeBytes, sha256 }) => ({ path, sizeBytes, sha256 })))).digest('hex');
}

export function canonicalWorkspacePath(value: unknown): string {
  if (typeof value !== 'string' || value.length === 0 || Buffer.byteLength(value, 'utf8') > 1024
      || value.startsWith('/') || value.includes('\\') || value.includes('\0')
      || value !== value.normalize('NFC') || /^[A-Za-z]:/.test(value)
      || value.split('/').some(part => !part || part === '.' || part === '..' || /[\u0000-\u001f\u007f]/.test(part))) {
    throw new ValidationError('Invalid workspace file path');
  }
  return value;
}

export function prepareSnapshotFiles(files: readonly SnapshotFileInput[]): readonly PreparedSnapshotFile[] {
  if (!Array.isArray(files) || files.length > MAX_SNAPSHOT_FILES) throw new ValidationError('Snapshot has too many files');
  const paths = new Set<string>(); let total = 0;
  const prepared = files.map(file => {
    if (file.kind !== undefined && file.kind !== 'file') throw new ValidationError('Snapshot symlinks and non-file entries are not supported');
    const path = canonicalWorkspacePath(file.path);
    if (!(file.content instanceof Uint8Array)) throw new ValidationError('Invalid snapshot content');
    if (paths.has(path)) throw new ValidationError('Duplicate snapshot path');
    paths.add(path);
    const content = Buffer.from(file.content);
    if (content.length > MAX_SNAPSHOT_FILE_BYTES) throw new ValidationError('Snapshot file exceeds size limit');
    total += content.length;
    if (total > MAX_SNAPSHOT_BYTES) throw new ValidationError('Snapshot exceeds total size limit');
    return { path, content, sizeBytes: content.length, sha256: createHash('sha256').update(content).digest('hex') };
  });
  return prepared.sort((a, b) => compareWorkspacePaths(a.path, b.path));
}

function queryValue(query: Record<string, string[]>, key: string): string | undefined {
  const values = query[key];
  if (values && values.length !== 1) throw new ValidationError('Invalid query parameters');
  return values?.[0];
}

export function workspaceFilesQuery(query: Record<string, string[]>, workspaceId: string): WorkspaceFilesQuery {
  if (Object.keys(query).some(key => !['limit', 'cursor'].includes(key))) throw new ValidationError('Invalid query parameters');
  const rawLimit = queryValue(query, 'limit');
  if (rawLimit !== undefined && !/^(?:[1-9][0-9]?|100)$/.test(rawLimit)) throw new ValidationError('Limit must be between 1 and 100');
  const rawCursor = queryValue(query, 'cursor');
  if (rawCursor === undefined) return { limit: rawLimit === undefined ? 50 : Number(rawLimit) };
  try {
    if (!/^[A-Za-z0-9_-]{1,2048}$/.test(rawCursor)) throw new Error();
    const decoded = Buffer.from(rawCursor, 'base64url');
    if (decoded.toString('base64url') !== rawCursor) throw new Error();
    const value = JSON.parse(decoded.toString('utf8')) as Record<string, unknown>;
    if (!value || Object.keys(value).sort().join(',') !== 'afterPath,kind,snapshotId,workspaceId'
        || value.kind !== 'workspace-files' || value.workspaceId !== workspaceId
        || typeof value.snapshotId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value.snapshotId)) throw new Error();
    return { limit: rawLimit === undefined ? 50 : Number(rawLimit), cursor: {
      snapshotId: value.snapshotId, afterPath: canonicalWorkspacePath(value.afterPath),
    } };
  } catch { throw new ValidationError('Invalid workspace file cursor'); }
}

export function encodeWorkspaceFilesCursor(workspaceId: string, snapshotId: string, afterPath: string): string {
  return Buffer.from(JSON.stringify({ kind: 'workspace-files', workspaceId, snapshotId, afterPath })).toString('base64url');
}

export function workspaceFileContentQuery(query: Record<string, string[]>): WorkspaceFileContentQuery {
  if (Object.keys(query).some(key => !['path', 'revision'].includes(key))) throw new ValidationError('Invalid query parameters');
  const path = queryValue(query, 'path'), revision = queryValue(query, 'revision');
  if (path === undefined || revision === undefined || !/^[1-9][0-9]{0,8}$/.test(revision)) {
    throw new ValidationError('File path and snapshot revision are required');
  }
  return { path: canonicalWorkspacePath(path), revision: Number(revision) };
}

export function previewText(path: string, bytes: Buffer): { content: string; truncated: boolean } {
  const dot = path.lastIndexOf('.');
  const extension = dot < 0 ? '' : path.slice(dot).toLowerCase();
  if (!TEXT_EXTENSIONS.has(extension) || bytes.includes(0)) throw new AppError('BINARY_FILE_UNAVAILABLE', 'Only supported text files can be previewed', 415);
  let full: string;
  try { full = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
  catch { throw new AppError('BINARY_FILE_UNAVAILABLE', 'Only supported text files can be previewed', 415); }
  if (Buffer.byteLength(full, 'utf8') <= MAX_TEXT_PREVIEW_BYTES) return { content: full, truncated: false };
  let end = MAX_TEXT_PREVIEW_BYTES;
  while (end > 0 && (bytes[end]! & 0xc0) === 0x80) end--;
  return { content: new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, end)), truncated: true };
}
