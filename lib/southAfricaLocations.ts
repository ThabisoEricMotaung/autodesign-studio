'use client';

export type LocationOptionType = 'province' | 'city' | 'district';

export type LocationOption = {
  label: string;
  value: string;
  type: LocationOptionType;
  province: string;
  description: string;
  latitude?: number;
  longitude?: number;
};

const normalizeSearchTerm = (value: string) => value.trim().toLowerCase();

export const SA_LOCATIONS: LocationOption[] = [
  {
    label: 'Gauteng',
    value: 'Gauteng',
    type: 'province',
    province: 'Gauteng',
    description: 'Province',
    latitude: -26.2708,
    longitude: 28.1126,
  },
  {
    label: 'Western Cape',
    value: 'Western Cape',
    type: 'province',
    province: 'Western Cape',
    description: 'Province',
    latitude: -33.9180,
    longitude: 18.4233,
  },
  {
    label: 'KwaZulu-Natal',
    value: 'KwaZulu-Natal',
    type: 'province',
    province: 'KwaZulu-Natal',
    description: 'Province',
    latitude: -29.0000,
    longitude: 31.0000,
  },
  {
    label: 'Eastern Cape',
    value: 'Eastern Cape',
    type: 'province',
    province: 'Eastern Cape',
    description: 'Province',
    latitude: -32.2968,
    longitude: 26.4194,
  },
  {
    label: 'Free State',
    value: 'Free State',
    type: 'province',
    province: 'Free State',
    description: 'Province',
    latitude: -28.4540,
    longitude: 26.7960,
  },
  {
    label: 'Limpopo',
    value: 'Limpopo',
    type: 'province',
    province: 'Limpopo',
    description: 'Province',
    latitude: -23.8958,
    longitude: 29.4689,
  },
  {
    label: 'Mpumalanga',
    value: 'Mpumalanga',
    type: 'province',
    province: 'Mpumalanga',
    description: 'Province',
    latitude: -25.4875,
    longitude: 30.9853,
  },
  {
    label: 'North West',
    value: 'North West',
    type: 'province',
    province: 'North West',
    description: 'Province',
    latitude: -26.9535,
    longitude: 25.6137,
  },
  {
    label: 'Northern Cape',
    value: 'Northern Cape',
    type: 'province',
    province: 'Northern Cape',
    description: 'Province',
    latitude: -29.0458,
    longitude: 24.4188,
  },
  {
    label: 'Johannesburg',
    value: 'Johannesburg',
    type: 'city',
    province: 'Gauteng',
    description: 'City',
    latitude: -26.2041,
    longitude: 28.0473,
  },
  {
    label: 'Cape Town',
    value: 'Cape Town',
    type: 'city',
    province: 'Western Cape',
    description: 'City',
    latitude: -33.9249,
    longitude: 18.4241,
  },
  {
    label: 'Durban',
    value: 'Durban',
    type: 'city',
    province: 'KwaZulu-Natal',
    description: 'City',
    latitude: -29.8587,
    longitude: 31.0218,
  },
  {
    label: 'Pretoria',
    value: 'Pretoria',
    type: 'city',
    province: 'Gauteng',
    description: 'City',
    latitude: -25.7479,
    longitude: 28.2293,
  },
  {
    label: 'Gqeberha',
    value: 'Gqeberha',
    type: 'city',
    province: 'Eastern Cape',
    description: 'City',
    latitude: -33.9608,
    longitude: 25.6022,
  },
  {
    label: 'Bloemfontein',
    value: 'Bloemfontein',
    type: 'city',
    province: 'Free State',
    description: 'City',
    latitude: -29.0852,
    longitude: 26.1596,
  },
  {
    label: 'Polokwane',
    value: 'Polokwane',
    type: 'city',
    province: 'Limpopo',
    description: 'City',
    latitude: -23.9045,
    longitude: 29.4689,
  },
  {
    label: 'Mbombela',
    value: 'Mbombela',
    type: 'city',
    province: 'Mpumalanga',
    description: 'City',
    latitude: -25.4667,
    longitude: 30.9833,
  },
  {
    label: 'East London',
    value: 'East London',
    type: 'city',
    province: 'Eastern Cape',
    description: 'City',
    latitude: -33.0146,
    longitude: 27.9116,
  },
  {
    label: 'Kimberley',
    value: 'Kimberley',
    type: 'city',
    province: 'Northern Cape',
    description: 'City',
    latitude: -28.7286,
    longitude: 24.7627,
  },
  {
    label: 'George',
    value: 'George',
    type: 'city',
    province: 'Western Cape',
    description: 'City',
    latitude: -33.9641,
    longitude: 22.4610,
  },
  {
    label: 'Stellenbosch',
    value: 'Stellenbosch',
    type: 'city',
    province: 'Western Cape',
    description: 'City',
    latitude: -33.9310,
    longitude: 18.8604,
  },
  {
    label: 'Paarl',
    value: 'Paarl',
    type: 'city',
    province: 'Western Cape',
    description: 'City',
    latitude: -33.7368,
    longitude: 18.9623,
  },
  {
    label: 'Soweto',
    value: 'Soweto',
    type: 'district',
    province: 'Gauteng',
    description: 'District',
    latitude: -26.2674,
    longitude: 27.8585,
  },
  {
    label: 'Sandton',
    value: 'Sandton',
    type: 'district',
    province: 'Gauteng',
    description: 'District',
    latitude: -26.1071,
    longitude: 28.0567,
  },
  {
    label: 'V&A Waterfront',
    value: 'V&A Waterfront',
    type: 'district',
    province: 'Western Cape',
    description: 'Destination',
    latitude: -33.9058,
    longitude: 18.4224,
  },
  {
    label: 'Melrose Arch',
    value: 'Melrose Arch',
    type: 'district',
    province: 'Gauteng',
    description: 'Destination',
    latitude: -26.1430,
    longitude: 28.0571,
  },
  {
    label: 'Sun City',
    value: 'Sun City',
    type: 'district',
    province: 'North West',
    description: 'Resort',
    latitude: -25.4181,
    longitude: 27.1106,
  },
  {
    label: 'Cradle of Humankind',
    value: 'Cradle of Humankind',
    type: 'district',
    province: 'Gauteng',
    description: 'Heritage Site',
    latitude: -25.9350,
    longitude: 27.7026,
  },
  {
    label: 'Umhlanga Rocks',
    value: 'Umhlanga Rocks',
    type: 'district',
    province: 'KwaZulu-Natal',
    description: 'Coastal district',
    latitude: -29.7093,
    longitude: 31.1030,
  },
  {
    label: 'Century City',
    value: 'Century City',
    type: 'district',
    province: 'Western Cape',
    description: 'Entertainment Precinct',
    latitude: -33.8861,
    longitude: 18.5191,
  },
];

export const TOP_LOCATION_SUGGESTIONS = SA_LOCATIONS.filter((location) => (
  location.type === 'city' || location.type === 'district'
)).slice(0, 8);

const haversineDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
  const toRad = (deg: number) => deg * (Math.PI / 180);
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return 6371 * c;
};

export const findNearestLocation = (latitude: number, longitude: number): LocationOption | null => {
  const candidates = SA_LOCATIONS.filter((location) => location.latitude !== undefined && location.longitude !== undefined);
  if (candidates.length === 0) return null;
  return candidates.reduce<LocationOption | null>((closest, location) => {
    if (!location.latitude || !location.longitude) return closest;
    const distance = haversineDistance(latitude, longitude, location.latitude, location.longitude);
    if (!closest) return location;
    const closestDistance = haversineDistance(latitude, longitude, closest.latitude!, closest.longitude!);
    return distance < closestDistance ? location : closest;
  }, null);
};

const scoreLocation = (location: LocationOption, query: string, nearby?: LocationOption) => {
  const label = normalizeSearchTerm(location.label);
  const province = normalizeSearchTerm(location.province);
  const normalizedQuery = normalizeSearchTerm(query);
  let score = 0;

  if (label.startsWith(normalizedQuery)) score += 100;
  if (province.startsWith(normalizedQuery)) score += 70;
  if (label.includes(normalizedQuery)) score += 50;
  if (province.includes(normalizedQuery)) score += 30;
  if (location.type === 'city') score += 15;
  if (location.type === 'district') score += 10;

  if (nearby) {
    if (location.province === nearby.province) score += 25;
    if (location.label === nearby.label) score += 45;
  }

  return score;
};

export const searchLocationOptions = (query: string, nearby?: LocationOption) => {
  const normalizedQuery = normalizeSearchTerm(query);
  if (!normalizedQuery) return [];

  const results = SA_LOCATIONS
    .map((location) => ({
      location,
      score: scoreLocation(location, normalizedQuery, nearby),
    }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.location.label.localeCompare(b.location.label);
    })
    .slice(0, 8)
    .map((item) => item.location);

  return results;
};
