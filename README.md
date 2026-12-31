# Fugitive

Painters call a colour *fugitive* when light destroys it. Fugitive shows which colours in a picture will go first, and when, in the room where it hangs.

**Try it:** https://aayush10shah-tech.github.io/fugitive/

Made for InnovArt 2027 (theme: preserving, revitalizing and restoring artwork). Built on December 31, 2026. It is a new project and has not been entered anywhere else.

## What it does
1. **Pick a picture.** Van Gogh's bedroom, a felt-tip drawing, your own drawing made on the page, or a photo of your work.
2. **Choose the light.** From a dim museum room to full daylight, with or without UV-filtering glass.
3. **Move the years.** The picture fades. A cardboard mat covers one edge, as in a real frame, and sliding it off shows the original colour next to what is left.
4. **Make it last.** It works out what moving the picture, UV glass, showing it part of the year, or better paint would buy.

Say what each colour is made of, or tape over half of a swatch in your own window and set the marker to what you saw.

## How it works
- `fade.js` has the model. Light doses for a just noticeable fade come from the Canadian Conservation Institute (Table 4 of its light page), and so do the groups of materials (Table 3). "Just noticeable" is a CIELAB difference of 1.7, step 4 of the ISO 105-A02 grey scale.
- Each pixel is split between the one or two colours that explain it best, using the Kubelka-Munk model for dyed paper. Each colour then loses a constant share of itself for each unit of light.
- It runs in the browser in plain JavaScript. Pictures are never uploaded.

## Checks
`npm test` runs 8 tests. They include:
- All 30 "just noticeable" times in the institute's Table 3 are reproduced within a factor of 1.4. That table is heavily rounded.
- A check that was not tuned for: the institute says near-total fading takes at least 30 doses and more likely 100. For six pen colours, the model leaves 22% to 51% of the colour at 30 doses and at most 3% at 100.
- A picture that has not faded comes back unchanged, byte for byte.

## Limits
- It is an estimate from a photo and from what you say each colour is made of. It uses red, green and blue, not full spectra. Real colours often fade fast and then slow down.
- The range for one group is wide: the slowest felt-tip can last about seven times longer than the fastest. The speeds in the sample drawing are examples, not measurements.
- In the Van Gogh, the violet walls follow what conservators in Chicago found, but the amount of red put back is a guess, and only walls and doors are changed.
- Paper yellowing, heat, damp and air are left out.

## Others' work
Museums have better tools for this. The Canadian Conservation Institute has a [Light Damage Calculator](https://app.pch.gc.ca/application/cdl-ldc/description-about.app?lang=en) for colour samples, and researchers in Norway simulated [the future of The Scream](https://gizmodo.com/what-will-the-scream-look-like-in-300-years-this-tool-simulates-its-future-2000735346). Fugitive is for people making and hanging art at home and at school: your own picture, your own room, and what to change.

## Credits
Made by Aayush Shah with the assistance of Claude Code.
- Canadian Conservation Institute, [Light, ultraviolet and infrared](https://www.canada.ca/en/conservation-institute/services/agents-deterioration/light.html)
- Science Friday, [Van Gogh's "Bedroom" Walls Weren't Always Blue](https://www.sciencefriday.com/articles/van-goghs-bedroom-walls-werent-always-blue/)
- Vincent van Gogh, *The Bedroom*, 1889, Art Institute of Chicago, public domain, from [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Vincent_van_Gogh_-_The_Bedroom_-_1926.417_-_Art_Institute_of_Chicago.jpg)
- Font: Schibsted Grotesk (SIL Open Font License)
