Title: Fugitive
Tagline: Hang a picture, choose the light, and watch which colours fade first, before it happens to the real one.

## Inspiration
Van Gogh wrote that the walls of his bedroom were pale violet. In Chicago today they are blue. When conservators turned over a chip of the paint, the side that had faced the light was blue and the hidden side was still purple ([Science Friday](https://www.sciencefriday.com/articles/van-goghs-bedroom-walls-werent-always-blue/)). Light had destroyed the red.

Painters call colours like that *fugitive*. They aren't only in museums. The Canadian Conservation Institute puts most felt-tip pens, cheap inks and colour photo prints in the group that fades fastest, so the art people hang at home and at school may be the first to go.

## What it does
1. **Pick a picture:** Van Gogh's Bedroom, a felt-tip drawing, one you draw on the page, or a photo of your own work.
2. **Choose the light,** from a dim museum room to full daylight, with or without UV-filtering glass.
3. **Move the years** and the picture fades, each colour at its own speed. Slide back a cardboard mat to see the original colours beside what is left.
4. **Make it last.** It shows how much time you would gain by moving the picture, adding UV glass, showing it part of the year, or using better paint.

You can say what each colour is made of. If you have tested a pen in your own window, you can set the time you saw.

## How it was built
Plain JavaScript in the browser, with no server, so your picture stays on your device.

- The light doses and groups of materials come from the [Canadian Conservation Institute](https://www.canada.ca/en/conservation-institute/services/agents-deterioration/light.html).
- Each pixel is split into the one or two colours that explain it best, using the Kubelka-Munk model for dyed paper. Each colour then fades with the light it receives. That is why a violet made of pink and blue turns blue when the pink goes.

## Is it right?
- It reproduces all 30 "just noticeable fade" times in the institute's table, within a factor of 1.4. That table is heavily rounded.
- One check was not tuned for. The institute says near-total fading takes at least 30 times the first dose, and more likely 100. For six pen colours, the model leaves 22% to 51% of the colour at 30 doses and at most 3% at 100.
- It has not been compared with real faded drawings.

## Challenges
Light and heavy strokes of one pen look like different colours in a photo. They had to be recognised as one ink, or half of a drawing would fade at the wrong speed.

## Limits
This is an estimate from a photo and from what you say each colour is made of. It works in red, green and blue, not full spectra. Two pens of the same colour can fade at very different speeds, and the speeds in the sample drawing are examples. The amount of red put back in the Bedroom is a guess. Yellowing paper, heat and damp are left out.

Museums have better tools, such as the institute's own Light Damage Calculator, and researchers in Norway have simulated the future of *The Scream*. Fugitive is for people making and hanging their own art.

## What's next
Test real pens: cover half of each swatch, leave them in a window, and compare. Then let people share their results, so the ranges get narrower.

## Use of AI
Made with the assistance of Claude Code, which wrote the code, tests, text and video. The voice in the video is synthetic. The app itself uses no AI.

Built on December 31, 2026 for InnovArt 2027. Not entered anywhere else.
