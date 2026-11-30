export interface PermissionState {
  signedIn: boolean;
  unrestrictedAdmin: boolean;
  individualOnly: boolean;
  hasCustomPermissions: boolean;
  permissions: ReadonlySet<string>;
  individualDenied?: ReadonlySet<string>;
  pdvPermissions: ReadonlySet<string> | null;
  pdvDenied: ReadonlySet<string>;
}

/** Explicit refusals win; otherwise attached accounts inherit their PDV's rights. */
export function hasEffectivePermission(state: PermissionState, key: string): boolean {
  if (!state.signedIn) return false;
  if (state.unrestrictedAdmin) return true;
  if (state.individualOnly) return state.permissions.has(key);
  if (state.pdvPermissions === null) return false;
  if (state.pdvDenied.has(key)) return false;
  if (state.individualDenied?.has(key)) return false;
  return state.permissions.has(key) || state.pdvPermissions.has(key);
}