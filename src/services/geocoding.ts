import type { GeocodingResult } from "../types/Location.ts";

const OPEN_METEO_GEOCODING_URL =
  "https://geocoding-api.open-meteo.com/v1/search";

interface OpenMeteoSearchResponse {
  results?: Partial<GeocodingResult>[];
}

const isValidGeocodingResult = (
  item: Partial<GeocodingResult>,
): item is GeocodingResult =>
  typeof item.id === "number" &&
  Number.isInteger(item.id) &&
  item.id > 0 &&
  typeof item.name === "string" &&
  item.name.trim().length > 0 &&
  typeof item.country === "string" &&
  item.country.trim().length > 0 &&
  typeof item.latitude === "number" &&
  Number.isFinite(item.latitude) &&
  typeof item.longitude === "number" &&
  Number.isFinite(item.longitude) &&
  typeof item.elevation === "number" &&
  Number.isFinite(item.elevation);

export const formatLocationLabel = (location: GeocodingResult): string =>
  [location.name, location.admin1, location.country].filter(Boolean).join(", ");

export const searchLocations = async (
  query: string,
  signal?: AbortSignal,
): Promise<GeocodingResult[]> => {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return [];
  }

  const params = new URLSearchParams({
    name: trimmed,
    count: "5",
    language: "en",
    format: "json",
  });

  const response = await fetch(
    `${OPEN_METEO_GEOCODING_URL}?${params.toString()}`,
    { signal },
  );

  if (!response.ok) {
    throw new Error(`Geocoding search failed (${response.status})`);
  }

  const data = (await response.json()) as OpenMeteoSearchResponse;
  const rawResults = Array.isArray(data.results) ? data.results : [];

  return rawResults.filter(isValidGeocodingResult);
};
