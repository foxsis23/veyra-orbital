# Earth texture credits

All source imagery is from NASA and is in the public domain (NASA media usage
guidelines: https://www.nasa.gov/nasa-brand-center/images-and-media/). NASA does
not endorse VEYRA ORBITAL, which is fictional. The WebP files here were derived
with `apps/web/scripts/build-earth-textures.mjs`; the raw sources are not
committed.

| File                                                                 | Derived from                                                          | Processing                                                                                                                                                    |
| -------------------------------------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `earth-day-4k.webp` (4096x2048), `earth-day-2k.webp` (2048x1024)     | Blue Marble Next Generation with Topography and Bathymetry, July 2004 | Lanczos downscale. The alpha channel holds an ocean mask (land 255, water 128) for the specular glint, thresholded from the GEBCO bathymetry map below.       |
| `earth-night-4k.webp` (4096x2048), `earth-night-2k.webp` (2048x1024) | Earth at Night (Black Marble) 2016 colour map, 3 km                   | Red channel only (lights are warm, the land backdrop is blue). Black point at 48/255 removes the land backdrop, then a light blur. Tinted warm in the shader. |
| `earth-clouds-2k.webp` (2048x1024)                                   | Blue Marble clouds (`cloud_combined_2048.jpg`)                        | Single channel, re-encoded.                                                                                                                                   |

## Sources

- **Blue Marble Next Generation, July (day colour).** Credit: NASA Earth Observatory, Reto Stöckli (Blue Marble Next Generation).
  Page: https://visibleearth.nasa.gov/images/73909/december-blue-marble-next-generation-w-topography-and-bathymetry (series page that lists every month)
  File: https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-topography-bathymetry/july/world.topo.bathy.200407.3x5400x2700.jpg
- **Bathymetry (ocean mask only).** Credit: NASA Earth Observatory, Blue Marble Next Generation bathymetry, based on the GEBCO_08 grid.
  Page: https://visibleearth.nasa.gov/images/73963/bathymetry
  File: https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bathymetry/gebco_08_rev_bath_5400x2700.jpg
- **Earth at Night 2016 (Black Marble).** Credit: NASA Earth Observatory images by Joshua Stevens, using Suomi NPP VIIRS data from Miguel Román, NASA Goddard Space Flight Center.
  Page: https://visibleearth.nasa.gov/images/144898/earth-at-night-black-marble-2016-color-maps
  File: https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144898/BlackMarble_2016_3km.jpg
- **Blue Marble clouds.** Credit: NASA Goddard Space Flight Center, Reto Stöckli (clouds); Terra MODIS data.
  Page: https://visibleearth.nasa.gov/images/57747/blue-marble-clouds
  File: https://eoimages.gsfc.nasa.gov/images/imagerecords/57000/57747/cloud_combined_2048.jpg
  The `eoimages.gsfc.nasa.gov` host was unreachable on 2026-12-02 and the new
  assets host has no copy, so the identical file was retrieved from the Internet
  Archive: https://web.archive.org/web/20260721145653/https://eoimages.gsfc.nasa.gov/images/imagerecords/57000/57747/cloud_combined_2048.jpg

The posters in `public/images/earth-poster-*.webp` are renders of the scene made
from these textures (`apps/web/scripts/capture-earth-posters.mjs`).
