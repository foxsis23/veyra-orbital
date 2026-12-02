export const CABIN_SLUGS = ['ascent', 'orbit', 'zenith'] as const
export type CabinSlug = (typeof CABIN_SLUGS)[number]
