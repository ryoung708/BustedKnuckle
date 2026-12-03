// Match the canonical owner/case/object namespace produced by the Case Vault.
// Keep the check at the privileged file-signing boundary; never infer ownership from metadata alone.
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export function isOwnedAttachmentPath(path, ownerId, caseId) {
  if (typeof path !== "string" || typeof ownerId !== "string" || typeof caseId !== "string" || !uuid.test(ownerId) || !uuid.test(caseId)) return false;
  const parts = path.split("/");
  return parts.length === 3 && parts[0] === ownerId && parts[1] === caseId &&
    /^[A-Za-z0-9._-]+$/.test(parts[2]) && parts[2] !== "." && parts[2] !== "..";
}
