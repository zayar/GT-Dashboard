import type { Clinic } from './ClinicContext';

export interface ApiClinic {
  id: string;
  logo?: string | null;
  name: string;
  code: string | null;
  company_id?: string | null;
  company?: { name: string } | null;
  currency?: string | null;
  pass?: string | null;
}

export const STORED_CLINICS_KEY = '_clinics_';

export function normalizeClinicClaims(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.flatMap((entry) => {
    if (typeof entry === 'string') {
      return entry.trim() ? [entry] : [];
    }

    if (entry && typeof entry === 'object' && 'id' in entry) {
      const id = (entry as { id?: unknown }).id;
      return typeof id === 'string' && id.trim() ? [id] : [];
    }

    return [];
  });
}

/**
 * Resolve authorized clinic IDs from Firebase token claims, falling back to
 * the `_clinics_` list cached from the `gauth2` login response.
 */
export function resolveAuthorizedClinicIds(
  claimsClinics: unknown,
  storedClinicsRaw: string | null | undefined,
): string[] {
  const fromClaims = normalizeClinicClaims(claimsClinics);
  if (fromClaims.length > 0) {
    return fromClaims;
  }

  if (!storedClinicsRaw) {
    return [];
  }

  try {
    return normalizeClinicClaims(JSON.parse(storedClinicsRaw));
  } catch {
    return [];
  }
}

function parsePass(value: string | null | undefined) {
  if (!value) {
    return {};
  }

  try {
    const pass = JSON.parse(value) as { id?: unknown; key?: unknown };
    return {
      pass_id: typeof pass.id === 'string' ? pass.id : undefined,
      pass_key: typeof pass.key === 'string' ? pass.key : undefined,
    };
  } catch {
    return {};
  }
}

export function mapAuthorizedClinics(clinics: ApiClinic[], allowedClinicIds: string[]): Clinic[] {
  const allowedIds = new Set(allowedClinicIds);
  const clinicsById = new Map<string, Clinic>();

  clinics.forEach((clinic) => {
    if (!allowedIds.has(clinic.id) || !clinic.code?.trim()) {
      return;
    }

    clinicsById.set(clinic.id, {
      id: clinic.id,
      code: clinic.code,
      name: clinic.name,
      logo: clinic.logo ?? '',
      active: 1,
      companyId: clinic.company_id ?? undefined,
      companyName: clinic.company?.name,
      currency: clinic.currency ?? undefined,
      ...parsePass(clinic.pass),
    });
  });

  return [...clinicsById.values()].sort((left, right) => left.name.localeCompare(right.name));
}
