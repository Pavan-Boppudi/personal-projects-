# Complete Guide to Detecting AI-Modified & Edited Photos
## Advanced Image Forensics for Subtle Alterations (Expiry Dates, Pricing, etc.)
### Edition: Pixel-Data-Only Analysis + Color Space Forensics

---

## Executive Summary

When someone changes an expiry date, price tag, or batch number in a product photo while keeping everything else authentic, advanced pixel-level forensic techniques can expose the tampering with high confidence. This **guide** provides an end-to-end workflow covering:

- **Pixel-level forensics** (ELA, noise, clone detection, edge analysis)
- **Color space analysis** (RGB, HSV, Lab channel forensics)
- **AI inpainting detection** (saturation artifacts, color contamination)
- **Photo-of-photo scenarios** (recapture artifacts)
- **Complete case studies** with real-world examples

**Key principle:** Metadata is optional and treated as a weak signal. Decisions must be explainable from pixel-level evidence because EXIF can be missing, stripped, or forged.

---

## Part 0: Digital Images 101 (So the Forensics Make Sense)

This section is for non-technical readers. If you already know image fundamentals, skip to Part 1.

### What Is a Pixel?

A **pixel** ("picture element") is the smallest addressable unit of a digital image. Think of an image as a grid:
- width = number of pixel columns
- height = number of pixel rows

Each pixel stores one or more **numbers** that represent its color/brightness.

### Channels: Why a Pixel Has Multiple Numbers

Most photos are stored as **RGB**:
- **R channel**: red intensity (0-255 in common 8-bit images)
- **G channel**: green intensity
- **B channel**: blue intensity

So one pixel is typically three values (R,G,B). Some images also include **alpha** (transparency), making **RGBA**.

### Bit Depth (Why 0-255 Is Common)

In a typical JPEG/PNG, each channel is **8-bit**, meaning values range **0 to 255**.
- 0 = none of that channel
- 255 = max intensity

Higher bit depth exists (10/12/16-bit) but is less common in consumer claim photos.

### JPEG vs PNG (And Why It Matters for Forensics)

**JPEG**:
- Lossy compression (throws away information to reduce size)
- Can introduce visible/hidden artifacts, especially after multiple saves
- Common in messaging apps and phone camera outputs

**PNG**:
- Lossless compression (keeps exact pixel values)
- Typically larger
- Often used for screenshots; screenshots are a common "laundering" step

Many forensic techniques explicitly depend on JPEG behavior, so the file format affects which tests are meaningful.

### JPEG 8x8 Blocks: The Forensics “Grid Inside the Grid”

JPEG compresses images in **8×8 pixel blocks**. When an image is edited and saved again, the edited area may be recompressed differently than surrounding areas, creating detectable inconsistencies.

This is why tampering sometimes shows up as:
- block boundaries
- region-specific compression differences
- uneven recompression error patterns

### Noise: The “Grain” Cameras Produce Naturally

Real camera sensors produce small random variations called **sensor noise**. It tends to be:
- present everywhere (though it varies with brightness)
- statistically consistent across nearby regions

Edits (copy-paste, inpainting, text overlay) often disrupt this natural noise pattern:
- edited regions can look too smooth ("plastic")
- or have a different noise texture than the rest of the image

### Resampling (Resize/Rotate) and Interpolation

When an image is resized or rotated, software must invent new pixel values via **interpolation** (bilinear, bicubic, etc.). Resampling creates patterns that can be detected, especially if it happens locally (only the edited region was rescaled).

### Why Metadata Is Not Enough

Metadata (EXIF) can be:
- stripped by apps,
- falsified by attackers,
- or inconsistent across upload pipelines.

This guide focuses on pixel evidence because pixel-level artifacts are harder to fake perfectly, especially across multiple forensic tests.

---

## Part 1: Pixel Forensics Fundamentals

### Why Edited Regions Leave Digital Traces

Every image modification creates detectable artifacts purely in pixel data:

1. **JPEG Recompression Anomalies** – Tampered regions compress differently than surrounding areas
2. **Pixel Noise Inconsistencies** – Real sensors produce granular noise; edits create unnatural uniformity
3. **Color and Lighting Mismatches** – Edited text may have RGB/HSV values misaligned with surroundings
4. **Edge and Gradient Distortions** – Edited areas have artificially sharp or blurred pixel boundaries
5. **Local Texture Changes** – Cloned or pasted regions disrupt natural pixel distribution patterns
6. **Saturation Anomalies** – Edited content often has inconsistent HSV saturation levels
7. **Channel Imbalance** – RGB channels show asymmetric distribution in edited areas

---

## Part 2: Visual Inspection (First-Pass Screen)

### Quick Pixel-Level Visual Checks (2 minutes)

Zoom to **400-600%** on suspect area for these checks:

**Text & Date Inspection:**
- **Pixel sharpness:** Original printed dates have consistent edge blur; edited dates often differ
- **Color uniformity:** Edited numbers may have RGB values visibly different from surrounding text
- **Noise grain:** Original has camera noise; edited appears too smooth or blocky
- **Boundary artifacts:** Look for halos, color fringing, or hard transitions around edited text

**Lighting Consistency:**
- Real products have smooth brightness gradients across labels
- Edited text shows pixel value discontinuities: sudden bright/dark patches not matching label lighting

**Edge Analysis:**
- **Authentic edges:** Smooth pixel gradation (anti-aliasing), natural color blending
- **Edited edges:** Hard transitions, color fringing, inconsistent anti-aliasing

**Example Red Flag:**
Original "Exp: 01/25": Crisp with halftone dot pattern (camera noise visible)
Edited "Exp: 03/25": Plastic-like smoothness (too uniform) + sharper edges (hard pixel transitions)
→ Suspect: Numbers replaced with digital text lacking natural camera grain

---

## Part 3: Error Level Analysis (ELA) – Core Pixel Forensics

### What ELA Detects

ELA reveals **pixel-level recompression differences** by analyzing JPEG compression blocks[1][4]:

1. JPEGs store images in 8×8 pixel blocks
2. When edited and resaved, some blocks recompress with different mathematical patterns
3. ELA resaves at known quality, then compares per-pixel error differences
4. Edited regions show distinctly higher error levels (brighter visualization)

**Why this works:**
- Original image: All blocks compressed once with camera's encoder
- Edited pixels: Recompressed after editing, creating different error patterns
- Result: Date area glows (high error) vs. uniform background (low error)

### Using FotoForensics (Free)

1. Go to **fotoforensics.com**
2. Click "Analyze Photo" → Upload image
3. Select "Error Level Analysis"
4. Adjust brightness slider (10-15 optimal)
5. Focus on expiry date region

**Interpretation:**
- Dark/uniform areas = original pixels, single compression
- Bright/colored areas = edited pixels, recompressed differently
- **Key question:** Does date area glow differently from surrounding text?

**ELA Output Examples:**
```
✓ Authentic label: Uniform dark pixels everywhere
✗ Edited date: BRIGHT YELLOW/MAGENTA SPOTS in date area
→ Conclusion: Date was edited
```

### ELA Limitations

- Cannot detect single-pixel changes reliably
- Needs minimum 20-40 pixels (multiple 8×8 blocks)
- Loses signal with heavy recompression
- Screen gloss can create false positives

---

## Part 4: Noise Analysis – Detecting Unnatural Pixels

### Understanding Pixel Noise

Real camera sensors introduce **random electronic noise** in every pixel. This is:
- Granular and consistent across the image
- Natural and difficult to replicate when editing
- Different from compression artifacts

Edited regions show unnatural noise:
- **Too smooth:** Editing removes noise when pasting text
- **Blocky patterns:** Resampling creates unnatural groupings
- **Inconsistent grain:** Texture differs from surrounding pixels

### Using Forensically.app (Free)

1. Go to **29a.ch/photo-forensics/**
2. Click "Noise" tab
3. View "Noise Level" visualization:
   - **Uniform grayscale** = consistent camera noise (original)
   - **Spotty/blocky patterns** = inconsistent noise (suspicious)

**Pixel Interpretation:**
- Authentic text: Fine, granular noise matching background
- Edited digital text: Smooth, plastic appearance with missing noise
- Edited-then-printed: Artificial uniformity or uniform compression blocks

### Using PictureForensics.com (Free)

1. Go to **pictureforensics.com**
2. Upload → Click "Run All Tests"
3. Select individual tests:
   - **Noise** – Detects uniformity/discontinuity
   - **Gradient** – Highlights unnatural brightness transitions
   - **PCA** – Amplifies subtle pixel differences

**Reading results:**
- Red/yellow zones = anomalous pixels (likely edited)
- Consistent color zones = normal noise (likely original)

### Practical Noise Comparison

1. Zoom to 400% on suspect date
2. Examine pixel texture:
   - Does date grain match surrounding label?
   - Is background noise consistent?
3. Download authentic product images online
4. Compare noise grain texture at same magnification

**Example:**
Authentic noise: Fine, consistent granular texture
Edited noise: Smooth, plastic-like with uniform pixel blocks
→ Red flag: Date lacks natural camera noise

---

## Part 5: Clone Detection – Finding Copied Pixels

### How Clone Detection Works

Clone detection identifies **pixel blocks appearing in multiple locations**:

**Forgery scenario:**
- Original: "Exp: 01/25"
- Forger copies "2" and "5" using clone tool
- Result: Same pixel patterns appear twice (unnatural)

**Detection:**
- Algorithm divides image into pixel blocks
- Finds exact or near-exact matches
- Highlights suspicious duplications

### Using Forensically.app

1. Upload to **29a.ch/photo-forensics/**
2. Click "Clone" tab
3. Look for colored circles/boxes around date
4. If detection highlights date = pixel blocks match elsewhere = forgery

**Interpretation:**
- Small highlights (5-10 pixels): Often natural (printed patterns repeat)
- Medium highlights (20-50 pixels): Suspicious
- Large highlights around date: Strong forgery evidence

### Using PictureForensics.com

1. Upload → Run "Copy-Move Forgery Detection"
2. Highlighted regions show suspected copied pixel blocks

**Example output:**
Original date (01/25): Each digit has unique pixels
Clone detection: Highlights "2" and "5"
Interpretation: Exact pixels appear twice
→ Red flag: Numbers were copied with clone/stamp tool

---

## Part 6: Advanced Pixel Analysis – Splicing & Resampling

### Detecting Pasted/Resampled Pixels

When content is pasted, scaled, rotated, or warped, **pixel interpolation** leaves artifacts:

1. **Bilinear/bicubic resampling** creates predictable patterns
2. **Frequency domain analysis** reveals periodic distortions
3. **Edge analysis** shows unnaturally sharp or blurred boundaries

### Forensically.app Advanced Tests

1. **Luminance Gradient** – Shows unnatural brightness transitions
   - Authentic: Smooth gradation
   - Edited: Abrupt pixel value jumps

2. **Average Distance** – Deviation of pixel blocks
   - Uniform = original
   - Spotty = suspicious

3. **Fourier Analysis** – Frequency anomalies (resampling)
   - Normal: Natural frequency distribution
   - Edited: Unnatural periodic patterns

### Manual Edge Inspection

1. Zoom to 600-800% on date
2. Examine text-background boundary:
   - **Authentic:** Smooth pixel gradation, natural blending
   - **Edited:** Hard transitions, color fringing, unnatural sharpness

**Example:**
Authentic "0": Gradual pixel transition from black to background
Edited "0": Abrupt transitions + color halos
→ Red flag: Text pasted from another source

---

## Part 7: Color Space Analysis – HSV & RGB Forensics

### Why Color Spaces Reveal Editing

Different color spaces expose different tampering signatures[66][68][69][79][80][83]:

**RGB Color Space (Red, Green, Blue):**
- Encodes color as intensity of three primary colors
- Doesn't separate color from brightness
- **Forensic advantage:** Edits appear as irregular channel mixing
- **Detection:** One channel shifted (e.g., Red high, others normal) = color tampering

**HSV Color Space (Hue, Saturation, Value):**
- **H (Hue)** = actual color (0-360°)
- **S (Saturation)** = color vibrancy (0-100%, where 0=gray, 100=pure color)
- **V (Value)** = brightness (0-100%)
- **Forensic advantage:** Separates color from brightness
- **Detection:** Saturation channel shows isolated patches = localized color manipulation

**Lab Color Space (Perceptual):**
- **L** = Lightness (0-100)
- **a** = Green-to-Red axis
- **b** = Blue-to-Yellow axis
- **Forensic advantage:** Most sensitive to AI inpainting; mimics human perception
- **Detection:** Color halos (fringing) show as a/b offset

### Saturation Tampering Detection

**What happens with saturation changes:**

1. **Direct adjustment:** Uniform saturation shift (obvious in histogram)
2. **AI inpainting:** Asymmetric shift with brightness limits (subtle)
3. **Color blending:** Artificially high/low saturation at boundaries

**Manual Detection (400% zoom):**
- **Authentic:** Muted, consistent color vibrancy
- **Edited:** More vivid OR duller than surrounding label
- **Red flag:** Plastic-like or artificially uniform saturation

**Saturation Forensics Table:**

| Region | S Value Range | Meaning |
|--------|--------------|---------|
| **Authentic black text** | 0-5 (nearly gray) | Natural camera/print |
| **Edited text** | 15-30 (elevated) | Color adjustments applied |
| **AI inpainted** | 20-40 (scattered) | Inconsistent saturation |

### RGB Channel Analysis

**How to detect channel imbalance:**

When AI/Photoshop blend colors, channels adjust differently:

| Scenario | R | G | B | Forensic Evidence |
|----------|---|---|---|------------------|
| Authentic black | 220 | 220 | 220 | Balanced; equal channels |
| Edited red | 200 | 40 | 35 | Imbalanced; R dominates |
| AI inpainting | 210 | 50 | 55 | Asymmetric G vs B |
| Color contamination | 190 | 80 | 75 | R channel shifted up |

**Detection at 600% zoom:**
- Examine individual pixels
- Do R, G, B look balanced (similar numbers)?
- Or does one channel dominate?

**Example:**
Authentic "3": All pixels R=25, G=25, B=25 (neutral black)
Edited "3": Pixels R=25, G=15, B=35 (blue-shifted)
→ Suspect: Edited text has color cast; original was neutral

### HSV Saturation Channel Analysis (Advanced)

**What saturation channel reveals:**

1. **Uniform histogram** = original pixels (smooth, single peak)
2. **Bimodal histogram** = two saturation levels (edited region)
3. **Shifted distribution** = global saturation edit
4. **Isolated patches** = AI inpainting or color correction

**Python/GIMP Workflow:**
```
1. Convert image to HSV
2. Extract Saturation channel (S layer)
3. Visualize as grayscale:
   - Black/dark = low saturation (grays, muted)
   - Bright/white = high saturation (vivid, pure)
4. Compare suspect vs. authentic regions
5. Look for:
   - Isolated bright/dark patches (different saturation)
   - Hard boundaries (unnatural transitions)
   - Histogram shift (bimodal = suspicious)
```

**Red flags:**
- Date area brighter = oversaturated (AI made colors too vivid)
- Date area darker = undersaturated (AI made colors too muted)
- Hard edges = unnatural blending

### AI Inpainting vs. Manual Photoshop: Color Signatures

AI-generated edits leave distinctive color artifacts different from manual edits[80][83]:

| Artifact | AI Inpainting | Manual Photoshop |
|----------|---------------|------------------|
| **Saturation edges** | Unnatural spikes/dips | Gradual transition |
| **Hue consistency** | Slight hue shifts | Perfectly preserved |
| **Channel correlation** | Breaks down | Maintained perfectly |
| **Color halos** | Visible fringing | Smooth, minimal |
| **Saturation histogram** | Isolated peaks | Smooth distribution |
| **Lab a/b channels** | High offset (contamination) | Minimal offset |

**Example AI Detection:**
- Saturation channel: Bright isolated patch in date area
- HSV histogram: Bimodal (two peaks) vs. single peak in authentic text
- Lab a/b: Offset toward yellow/blue (contamination)
→ High confidence: AI inpainting used (DALL-E, Photoshop Generative Fill, etc.)

### Free Tools for Color Analysis

**Forensically.app:**
1. Upload to **29a.ch/photo-forensics/**
2. Check "Metadata" tab for color profile
3. Visual inspection of color consistency

**PictureForensics.com:**
1. Upload → Run "All Tests"
2. Flag color inconsistencies
3. Look for color anomalies in edited region

**GIMP (open-source):**
1. Download GIMP (free)
2. Image → Mode → Decompose → HSV
3. Examine Saturation layer
4. Look for isolated bright/dark patches

**ImageMagick (command-line):**
```bash
convert image.jpg -colorspace HSV -separate %d.png
# Creates: 0.png (H), 1.png (S), 2.png (V)
# Examine 1.png (Saturation) for anomalies
```

### Practical 2-Minute Saturation Check

1. **Visual (400% zoom):** Does edited text appear more/less vivid than label?
2. **Channel check:** Are R, G, B values balanced in suspect pixels?
3. **Hue inspection:** Is text color identical in tone to authentic text?
4. **Cross-compare:** Find authentic product, compare saturation/hue

**Scoring:**
- All three match = likely untampered
- 2+ show discrepancy = likely edited

---

## Part 8: Photo-of-Photo Scenario – Pixel Analysis

### Understanding Recapture Artifacts

When photographing an edited image (printed or on-screen), new pixel artifacts appear[1][4]:

1. **Screen moiré patterns** – Screen pixels create interference, altering values
2. **Double compression** – Original JPEG + moiré + new camera compression
3. **Optical noise** – Camera sensor adds new noise over all previous layers
4. **Lighting degradation** – Room lighting affects captures differently

### Pixel Analysis on Photo-of-Photo

**ELA effectiveness:**
- Original edit creates pixel recompression layer #1
- Recapture creates pixel recompression layer #2
- Layers create distinct error signatures
- Edited region's error stands out even through recapture

**How to run ELA on recapture:**

1. Upload to FotoForensics
2. Run ELA normally
3. Expect moiré noise, but edited region still shows elevated error levels
4. Compare date pixels to surrounding text—edited area still appears brighter

**Noise analysis on recapture:**

Even with moiré, edited text shows unnatural pixel noise vs. printed text:
- **Authentic printed:** Consistent halftone dot pattern
- **Edited digital (recaptured):** Artificial smoothness or different dot distribution
- **Pixel inspection:** Edited text shows pixel uniformity despite moiré

### Photo-of-Photo Workflow

1. **Visual inspection** – Look for moiré (telltale screen/print), zoom to 600%
2. **ELA** – Primary test; edited pixels show higher error through recapture
3. **Noise** – Secondary; look for unnatural patterns in date vs. printed text
4. **Clone** – May be compromised by moiré; use as tertiary check
5. **Reverse search** – Download authentic versions, compare pixels
6. **Physical comparison** – If possible, compare actual product vs. photo

---

## Part 9: Comprehensive Pixel-Level Workflow (5-10 Minutes)

### Recommended Analysis Sequence

**Step 1: Visual pixel inspection (2 min)**
- Zoom to 400% on suspect area
- Check noise uniformity, edge sharpness, color consistency
- Note obvious anomalies

**Step 2: ELA analysis (2 min)**
- Upload to FotoForensics or Forensically
- Focus on date region
- Does it show higher error levels (brighter) than surrounding text?

**Step 3: Noise analysis (2 min)**
- Use Forensically or PictureForensics
- Compare grain in date vs. surrounding label
- Is noise uniform, or suspiciously smooth?

**Step 4: Clone detection (1 min)**
- Run clone detection
- Any copied pixel blocks in date area?

**Step 5: Color space analysis (2 min)**
- Visual saturation check: More/less vivid than label?
- Color channel check: RGB values balanced?
- Hue inspection: Same tone as authentic text?

**Step 6: Cross-compare pixel patterns (2 min)**
- Find authentic product online
- Zoom to 400% on their date areas
- Compare noise, edges, color, saturation

### Scoring: Confidence Assessment

**High confidence (4+ indicators):**
- ✅ ELA shows bright pixels in date area
- ✅ Noise analysis shows unnatural uniformity
- ✅ Clone detection flags copied blocks
- ✅ Visual inspection reveals edge artifacts
- ✅ Color saturation differs from authentic
- ✅ RGB channels show imbalance
→ **Conclusion:** Image was edited

**Medium confidence (2-3 indicators):**
- ⚠️ ELA shows anomaly but noise inconclusive
- ⚠️ Visual inspection shows oddities but clone negative
- ⚠️ Saturation differs but other tests pass
→ **Conclusion:** Suspicious; further investigation recommended

**Low confidence (0-1 indicator):**
- ❌ Only one test flags anomaly
- ❌ Authentic products show same patterns
→ **Conclusion:** Likely authentic or false positive

---

## Part 10: Tools Summary & Complete Reference

### Free Online Tools (Pixel & Color Analysis)

| Tool | Capabilities | Best For | URL |
|------|--------------|----------|-----|
| **FotoForensics** | ELA, metadata | Primary edited-pixel detection | fotoforensics.com |
| **Forensically** | ELA, Noise, Clone, Gradient, PCA | Comprehensive pixel analysis | 29a.ch/photo-forensics/ |
| **PictureForensics** | 17+ pixel tests (noise, clone, gradient, color) | Quick bundled verification | pictureforensics.com |
| **Google Images** | Reverse search | Finding authentic product images | images.google.com |

### 5-Minute Fast Analysis Checklist

1. **Visual zoom (2 min):** 400% magnification on date
   - [ ] Noise grain consistency?
   - [ ] Edge pixel sharpness?
   - [ ] Color uniformity?
   
2. **ELA test (1 min):** FotoForensics
   - [ ] Date pixels brighter than text?
   
3. **Noise + color (1 min):** Forensically
   - [ ] Date pixels too uniform/smooth?
   - [ ] Saturation noticeably different?
   
4. **Clone detection (1 min):** Check for duplication
   - [ ] Pixel blocks highlighted around date?
   
5. **Cross-check (1 min):** Authentic product comparison
   - [ ] Suspect pixels match authentic?

---

## Part 11: Building Your Forensic Assessment

### Pixel-Evidence Documentation

When reporting findings, include:

1. **High-magnification screenshots** – 400%+ zoom on suspect vs. authentic
2. **Tool outputs** – ELA heatmaps, noise visualizations, clone highlights
3. **Pixel-level comparisons** – Side-by-side at same magnification
4. **Convergent analysis** – List all tests flagging anomaly
5. **Color forensics** – Saturation/RGB analysis results
6. **Confidence statement** – Clear assessment level

**Example Report:**

"**Pixel-Level Analysis:**
- **ELA:** Date area shows 55% higher pixel error level than label background
- **Noise:** Date pixels show unnatural uniformity; surrounding label has camera grain
- **Clone:** No pixel duplication detected
- **Visual (600%):** Date text edges show pixel artifacts not in authentic products
- **Color:** Date saturation 35% higher than authentic; RGB channels imbalanced (B shifted)
- **Authentic comparison:** Pixel pattern differs from original product

**Assessment:** High confidence (6 convergent indicators) that expiry date was edited from 01/25 to 03/25. Color forensics suggest AI inpainting or Photoshop Generative Fill."

---

## Part 12: Defense Against False Positives

### Why Pixel Analysis Gives False Alarms

**Legitimate pixel variations:**

1. **Label printing variability** – Different batches print with different halftone patterns
2. **Screen gloss** – Shiny labels reflect light differently, altering pixel values
3. **JPEG recompression** – Opening/resaving a photo compresses pixels differently
4. **Camera noise variation** – Different lighting creates different natural noise
5. **Compression artifacts** – Low-quality JPEGs have spotty pixel error patterns

### Distinguishing Real Edits from False Positives

**Real edits show:**
- Localized anomalies confined to date region
- Consistent anomalies across 3+ independent tests
- Pixel patterns differ from authentic products
- Edge pixels show artifacts not explained by printing

**False positives show:**
- Scattered anomalies across entire label
- Anomalies in only one test
- Pixel patterns match authentic versions
- Anomalies explained by printing or camera noise

### Cross-Verification to Eliminate False Positives

1. Find authentic product images online
2. Download and zoom to exact same magnification (400%)
3. Compare pixel-by-pixel:
   - Noise grain pattern – same?
   - Text edge sharpness – same?
   - Color values – same?
   - Saturation – same?
4. If suspect matches authentic → likely false positive
5. If suspect differs significantly → likely real edit

**Example False Positive Resolution:**
```
FotoForensics ELA: Shows bright pixels on label
Forensically noise: UNIFORM noise across all areas (no anomalies)
Clone detection: Negative
Visual (400%): Normal halftone printing pattern
Reverse search: Authentic product shows SAME ELA pattern
Color analysis: Saturation matches authentic

→ Conclusion: False positive from screen gloss, not digital editing
```

---

## Part 13: Case Studies (Real-World Scenarios)

### Case 1: Digital Edit to Extend Expiry

**Scenario:** E-commerce listing shows "expires 12/2027"; reverse search shows authentic listing with "expires 01/26"

**Pixel-Level Investigation:**
1. **Visual (600% zoom):** Suspect date shows edge artifacts + color inconsistency
2. **ELA:** Date area pixels 55% brighter than background (high error)
3. **Noise:** Date pixels show unnatural uniformity; surrounding has camera grain
4. **Clone:** No duplication detected
5. **Color:** Date saturation 40% higher; RGB imbalanced (R dominant)
6. **Authentic comparison:** Pixel grain inconsistent; different saturation

**Evidence Convergence:** 5 independent tests flag date region as anomalous

**Conclusion:** High confidence—expiry date edited from 01/26 to 12/27

**AI vs. Manual:** Color analysis shows saturation spike + RGB imbalance → likely AI inpainting

---

### Case 2: Price Tampering

**Scenario:** Photo shows "₹299" but same SKU listed as ₹499 elsewhere

**Pixel-Level Investigation:**
1. **Visual:** Price numbers have different noise texture
2. **ELA:** Price area shows elevated error
3. **Clone:** Price digits show suspicious matching (copied elsewhere)
4. **Color:** Price saturation higher than surrounding label
5. **Authentic:** Shows "499" with consistent pixel distribution

**Evidence:** 4 tests flag price area

**Conclusion:** Medium-to-high confidence—price edited downward

---

### Case 3: False Positive (No Forgery)

**Scenario:** Image flagged; seller claims authentic

**Pixel-Level Investigation:**
1. **ELA:** Anomaly in date pixels
2. **Noise:** Uniform across entire label including date
3. **Clone:** Negative
4. **Visual (400%):** Normal halftone pattern
5. **Authentic comparison:** Identical pixel distribution + same ELA pattern
6. **Context:** Seller has 5-year history, 0 fraud cases; date reasonable for product age

**Evidence Resolution:** ELA anomaly from screen gloss; other tests negative

**Conclusion:** False positive—no forgery detected. Clear seller.

---

### Case 4: AI Inpainting Detection

**Scenario:** Batch code appears to be AI-generated (smooth, uniform appearance)

**Pixel-Level Investigation:**
1. **Visual:** Batch code appears with plastic-like smoothness
2. **ELA:** Moderate error elevation
3. **Noise:** Uniform pixel blocks (compression artifacts, not camera noise)
4. **Color (HSV):** Saturation channel shows isolated bright patch + hard boundaries
5. **Color (RGB):** Channels show asymmetric distribution (one channel dominant)
6. **Lab color:** a/b channels offset (color contamination halo)

**Color Forensics Convergence:** 3 color-space indicators
- Saturation bimodal histogram
- RGB channel imbalance
- Lab a/b offset

**Conclusion:** High confidence—AI inpainting used (DALL-E, Photoshop Generative Fill, or similar)

---

## Part 14: Advanced Techniques (Optional)

### Quantization Table Analysis (Professional-Grade)

JPEG quantization tables show mathematical profiles used during compression. Edited JPEGs have different quantization tables than originals.

**Limitation:** Requires specialized software (Cellebrite, Encase). Use only if free tools inconclusive.

### Sensor Pattern Noise (SPN) Analysis

Each camera's sensor creates unique fingerprint in every photo. Advanced analysis matches pixel patterns to specific camera models.

**Use case:** Proves recaptured version came from specific camera.

**Tools:** Professional forensic suites only.

### Deep Learning Tamper Localization

Modern CNNs trained on forgeries can flag suspicious images without manual analysis.

**Tools:** WasItAI, Hive Moderation, Content Credentials (Google/Adobe)

**Limitation:** Works best for obvious AI-generated images; less effective for subtle date changes.

---

## Conclusion

**Detecting subtle edits using only pixel data** requires layered forensic approach:

1. **Visual pixel inspection** (400-600% zoom) catches obvious anomalies
2. **Error Level Analysis** reveals pixel recompression differences
3. **Noise analysis** detects unnatural uniformity
4. **Clone detection** finds copied pixel blocks
5. **Color space analysis** (HSV, RGB, Lab) reveals saturation/channel anomalies
6. **AI detection** identifies inpainting artifacts
7. **Pixel-level comparison** against authentic products eliminates false positives

**Free tools (FotoForensics, Forensically, PictureForensics) make pixel-level forensics accessible.**

**Best practice:** Convergent evidence from 4+ independent tests before concluding forgery. Multiple methods agreeing on same region = reliable evidence.

---

## References

[1] Forensic Focus. (2020). Detecting Forged (Altered) Images. https://www.forensicfocus.com/articles/detecting-forged-altered-images/

[4] InfoSec Institute. (2013). Detect photoshop manipulation with error level analysis. https://www.infosecinstitute.com/resources/digital-forensics/error-level-analysis-detect-image-manipulation/

[5] Tencentcloud. (2025). How to detect tampering and forgery of image content. https://www.tencentcloud.com/techpedia/122235

[6] Camera Forensics. (2020). A quick guide to digital image forensics in 2020. https://www.cameraforensics.com/blog/2020/03/06/a-quick-guide-to-digital-image-forensics-in-2020/

[66] Document Image Forgery Detection Using RGB Color Channel. (2022). Journal of TMLAI. https://journals.scholarpublishing.org/index.php/TMLAI/article/view/13126

[68] An Active Image Forgery Detection Approach Based on Color Inconsistency. (2023). TechScience. https://www.techscience.com/cmc/v75n1/51531/html

[69] A Survey of Image Forensics: Exploring Forgery Detection Methods. (2025). TechScience. https://www.techscience.com/cmc/v84n3/63185/html

[79] Blind Detection of Digital Image Partial Saturation Tampering. (2022). JDIM. https://www.dline.info/fpaper/jdim/v14i3/jdimv14i3_9.pdf

[80] Image Inpainting Forgery Detection: A Review. (2024). PMC. https://pmc.ncbi.nlm.nih.gov/articles/PMC10889531/

[83] From RGB to Lab: Addressing Color Artifacts in AI Image Compositing. (2026). Towards Data Science. https://towardsdatascience.com/from-rgb-to-lab-addressing-color-artifacts-in-ai-image-compositing/

---

## Part 9: Turning Forensics Into Deterministic Rules (Rules-First MVP)

If you're building a production system, you can turn the techniques in this guide into a **rule library** that produces:
- consistent outputs across analysts,
- auditable reason codes,
- and a strong baseline before adding ML.

Rules do not replace ML forever, but they give you:
- fast wins on the most common fraud patterns (expiry dates, labels, copy-paste),
- clear failure modes ("insufficient evidence"),
- and an interpretable foundation for later model fusion.

### A Simple Rule Format (Recommended)

Each rule should have:
- **Rule ID**: stable identifier (e.g., `QC_JPEG_RECOMP_LOCAL`)
- **Intent**: what manipulation it detects
- **Preconditions**: when it is valid (JPEG only, min resolution, ROI available)
- **Computation**: the measurable signal
- **Threshold(s)**: what triggers the rule
- **Output**:
  - `triggered: true/false`
  - `strength: 0..1`
  - `notes: plain language`
  - optional `region: {x,y,w,h}`
- **Known false positives**: glare, natural textures, screenshots

### How to Combine Many Rules Into One Risk Score

Use a conservative fusion:
- **Hard gates**: if input is too low quality, return `insufficient_evidence`.
- **High-confidence rules**: allow a small number of strong triggers to push a case to "likely tampered."
- **Corroboration requirement**: avoid making a high-confidence decision from only one weak rule.

Example (illustrative) fusion logic:
```text
if rule(INPUT_TOO_SMALL) or rule(CORRUPT_IMAGE):
  label = insufficient_evidence
else:
  score = weighted_sum(triggered_rules)
  score += corroboration_bonus_if(>=2 independent_categories_triggered)
  score -= quality_penalty_if(heavy_recompression or screenshot_likely)
  label = map_score_to_label(score, thresholds_by_workflow)
```

### Starter Rule Library (High-Signal, Common Fraud Patterns)

These are suggested "v1" rules to implement before ML. They are intentionally redundant because attackers may evade any single test.

#### A) Input Quality and Laundering Gates

1. **`INPUT_TOO_SMALL`**
   - Triggers when shortest side is below a minimum (e.g., < 256px).
   - Output: `insufficient_evidence` recommendation: request a clearer photo.

2. **`INPUT_HEAVY_BLUR`**
   - Triggers when edge sharpness metrics indicate strong blur.
   - Output: lower confidence; often request more proof.

3. **`INPUT_HEAVY_COMPRESSION`**
   - Triggers when JPEG quality estimate is very low / block artifacts dominate.
   - Output: quality penalty + caveat.

4. **`LAUNDERING_SCREENSHOT_LIKELY`**
   - Triggers on screenshot traits (uniform sharp UI text edges, atypical metadata patterns when present, or pixel-grid/subpixel hints).
   - Output: caveat: screenshot laundering reduces forensic certainty.

5. **`LAUNDERING_RECAPTURE_LIKELY`** (photo of screen/print)
   - Triggers on moire/banding patterns and inconsistent focus plane artifacts.
   - Output: quality penalty; suggest additional proof.

#### B) Metadata (Optional, Never Sufficient Alone)

6. **`META_EDIT_SOFTWARE_TAG`**
   - Triggers when metadata indicates editing software (if EXIF exists).
   - Output: weak signal only; never a standalone "tampered" decision.

7. **`META_EXIF_MISSING`**
   - Triggers when EXIF is absent.
   - Output: informational only (many pipelines strip EXIF).

#### C) JPEG Recompression and Block Artifacts (Pixel-Based)

8. **`JPEG_DOUBLE_COMPRESSION_GLOBAL`**
   - Detects telltale patterns of double compression across the whole image.
   - Output: suspicious but not conclusive (many apps recompress).

9. **`JPEG_RECOMP_LOCAL_INCONSISTENT`**
   - Detects areas with local compression behavior that differs from surrounding regions.
   - Output: strong if localized near relevant content (expiry date/label).

10. **`JPEG_BLOCK_BOUNDARY_ANOMALY_IN_ROI`**
   - Detects unusually strong 8x8 block boundaries inside a suspect ROI.

#### D) Noise and Texture Consistency

11. **`NOISE_RESIDUAL_MISMATCH_ROI`**
   - Noise residual statistics differ significantly between ROI and nearby background.
   - Strong for "text overlay" and inpainting edits.

12. **`NOISE_TOO_SMOOTH_ROI`**
   - ROI appears unnaturally smooth compared to surrounding label texture.

13. **`TEXTURE_PATCH_STATS_OUTLIER`**
   - Local texture descriptors become outliers inside ROI (common for pasted digits).

#### E) Copy-Move / Cloning

14. **`COPY_MOVE_DETECTED_MEDIUM`**
   - Medium-sized repeated patches detected; suspicious.

15. **`COPY_MOVE_DETECTED_LARGE_IN_ROI`**
   - Large repeated patches involving ROI; high suspicion.

#### F) Edges, Halos, and Blending Artifacts

16. **`EDGE_SHARPNESS_MISMATCH_TEXT`**
   - Edges in suspected text region are much sharper/softer than nearby authentic text.

17. **`HALO_OR_COLOR_FRINGE_AROUND_TEXT`**
   - Detects halos/fringing consistent with compositing or poor blending.

18. **`GRADIENT_DISCONTINUITY_IN_LABEL`**
   - Label lighting is smooth except for abrupt discontinuities near edited region.

#### G) Color Space and Illumination Consistency

19. **`HSV_SATURATION_SPIKE_ROI`**
   - Saturation spikes in ROI relative to neighborhood (common in inpainting/overlay).

20. **`LAB_AB_CHANNEL_OUTLIER_ROI`**
   - Color opponent channels are inconsistent locally (good at spotting subtle compositing).

21. **`WHITE_BALANCE_LOCAL_SHIFT`**
   - Local region has different white balance than the surrounding scene.

#### H) Resampling and Geometric Artifacts

22. **`LOCAL_RESAMPLING_DETECTED_ROI`**
   - Interpolation patterns suggest the ROI was transformed independently.

23. **`TEXT_BASELINE_WARP_INCONSISTENT`**
   - Printed text lines typically have consistent perspective/warp; edits often break it.

#### I) Domain-Specific Rules (Quick Commerce / Food)

24. **`QC_EXPIRY_ROI_NOT_VISIBLE`**
   - Expiry date area is occluded/cropped.
   - Output: recommend requesting a new photo with expiry visible.

25. **`QC_DEFECT_INSERTION_SUSPECT`**
   - Defect-looking region (worms/rot) shows multiple corroborating inconsistencies (noise + edge + color).
   - Output: route to review with highlighted region and caveats.

### Rule Categories Matter (Independence)

In production, treat these as *different evidence categories*:
- compression artifacts,
- noise/texture,
- copy-move,
- edges/blending,
- color/illumination,
- resampling,
- laundering.

Two triggered rules from the same category are weaker than one rule from two independent categories.

---

## Part 10: AI Marking + Exact Edited-Region Output (Production-Ready Explainability)

Fraud operations often needs an answer in this form:
- "This image is likely edited (94%)."
- "The edited part is here (highlighted)."
- "Here are the top reasons and the most likely non-fraud alternatives (glare/compression/etc.)."

To achieve that, you should output **two things**:
1) a **global decision** with probabilities
2) a **localization artifact** (mask/heatmap/boxes) that marks the suspicious region

### A) Global Probabilities (Why Probabilities Matter)

Instead of only returning `tampered: true/false`, return calibrated probabilities:
- `P(clean)`
- `P(tampered)` (manual edits, copy-paste, splicing)
- `P(ai_edited)` (inpainting/outpainting/AI edits)
- `P(ai_generated)` (fully synthetic image)

Probabilities let you:
- set different thresholds for "auto actions" vs. "route to review"
- keep behavior stable as base rates change
- audit decisions over time

### B) Localization Artifacts (Mask, Heatmap, Boxes)

Localization options:
- **Heatmap (0..1)**: shows suspiciousness; good for explainability and soft evidence.
- **Mask (binary)**: hard "edited vs. not edited"; useful when you need crisp marking.
- **Bounding boxes**: simple rectangles; easier to render and store, but less precise.

Recommendation:
- generate heatmaps from multiple detectors
- fuse them
- threshold into a mask (only when confidence is high)
- always provide at least boxes + reason codes when you cannot provide a reliable mask

### C) How to Build Localization Without ML (Strong Baseline)

You can generate suspect-region heatmaps using classic forensics:
- ELA-style recompression delta map (JPEG)
- noise residual mismatch map (edited regions disrupt natural noise)
- copy-move match map (cloned regions)
- edge/halo anomaly map (bad blending)
- color-space outlier map (HSV/Lab inconsistencies)
- local resampling map (interpolation patterns)

Fuse these into a single suspiciousness heatmap:
```text
heatmap = w1*compression + w2*noise + w3*copy_move + w4*edges + w5*color + w6*resampling
heatmap -= penalty_if(laundering_likely or heavy_recompression)
```

Then:
- extract top connected components as bounding boxes
- optionally threshold into a mask for display

### D) How to Build Localization With ML (When You’re Ready)

ML helps when:
- edits are subtle (AI inpainting of dates/labels)
- laundering destroys classic signals
- you need better generalization across packaging and capture conditions

Two practical ML approaches:
1. **Patch grid classifier**: classify many small patches and stitch results into a heatmap.
2. **Segmentation model**: predict an edited-region mask directly (requires ground-truth masks).

ML should not replace classic evidence; it should add coverage and a second opinion.

### E) “Probable Explanations” (Prevent Overconfidence)

Always include probable alternative explanations when confidence is not high:
- glare/reflection on packaging
- heavy recompression from messaging apps
- screenshot laundering
- motion blur / out-of-focus capture

This prevents analysts from treating a weak signal as proof.

### F) What to Do When You Can’t Localize Reliably

If the image is too small, too blurry, or too heavily transformed:
- return `insufficient_evidence`
- recommend next proof (e.g., "new photo with expiry date visible and in focus")
- do not hallucinate a precise edited region

---

## Part 11: Attack Taxonomy (What We Detect)

If you want high accuracy, you need to name the attacks precisely. Below is a practical taxonomy that maps directly to rules, features, and datasets.

### A) Local Pixel Edits (Manual)
- **Text/digit replacement** (expiry dates, batch numbers, amounts)
- **Copy-move** (clone tool) to copy digits/texture from nearby
- **Splicing** (paste a patch from another image)
- **Local blur/sharpen** to hide seams or make text match
- **Color/lighting adjustment** in ROI to blend pasted regions

### B) AI-Assisted Edits (Partial)
- **Inpainting** (remove/replace digits/defects)
- **Outpainting** (extend background then paste)
- **Generative repair** (fill missing pixels so edits look natural)

### C) Fully Synthetic Images
- Entire image generated by a model, optionally with postprocessing to look like a phone photo.

### D) Laundering / Evidence Destruction
- **Resave/recompress** repeatedly to destroy artifacts
- **Resize/resample** to change pixel statistics
- **Screenshot** (PNG) to remove JPEG history
- **Print and recapture / photo of screen** to remove digital traces
- **Collage** multiple photos into one "proof"

### E) Replay Attacks (No Edit Needed)
- Reuse the same photo across multiple claims, sometimes with minor crops or overlays.

---

## Part 12: Advanced Forensics Signals (Optional, Powerful, Harder to Maintain)

These techniques can improve accuracy but may require careful engineering and evaluation to avoid false positives.

### A) CFA / Demosaicing Artifacts (Camera Pipeline Consistency)
Most phone cameras reconstruct colors from a sensor mosaic. Certain edits can disrupt expected demosaicing patterns, especially when a small patch is inserted from a different source.

### B) Lens/Camera Artifacts (Chromatic Aberration, Vignetting)
Real photos often have consistent optical signatures (subtle color fringing toward edges, falloff). Local edits may fail to match these signatures.

### C) PRNU / Sensor Pattern Noise (Advanced)
Camera sensors leave a faint fingerprint. In theory, edits or splices disrupt it. In practice, this is fragile under heavy compression and cross-device unknowns.

### D) Frequency-Domain Cues (DCT / FFT)
Many manipulations create anomalies in frequency space (unnatural periodicity, missing high-frequency content, or inconsistent DCT statistics in a region).

Use these signals as corroborating evidence, not as single-point decisions.

---

## Part 13: Edge Case Library (How to Avoid False Positives)

High accuracy comes from being honest about non-fraud causes of anomalies. Your system should detect these and downgrade confidence.

### Common Non-Fraud Causes (With Recommended Handling)

1. **Glare/reflection on shiny packaging**
   - Looks like: blown highlights, texture loss, edge distortions.
   - Handling: lower confidence; recommend retake from different angle with diffuse lighting.

2. **Motion blur / out-of-focus**
   - Looks like: smeared edges; OCR fails; noise seems "smooth."
   - Handling: mark as insufficient evidence; request clearer photo.

3. **Curved surfaces**
   - Looks like: warped baselines; uneven sharpness across ROI.
   - Handling: ROI-aware checks; request multiple angles.

4. **Messaging-app compression**
   - Looks like: block artifacts everywhere; ELA lights up unpredictably.
   - Handling: apply heavy-compression flag; avoid confident localization; request original.

5. **Screenshots of legitimate content**
   - Looks like: very sharp UI-like edges; PNG; strange scaling.
   - Handling: detect screenshot-laundering; route to review; request original camera photo.

6. **Printed patterns that repeat naturally**
   - Looks like: clone detection matches in packaging textures.
   - Handling: raise clone thresholds; require corroboration from other categories.

7. **Low light / high ISO noise**
   - Looks like: heavy noise; noise inconsistency tests become noisy.
   - Handling: treat noise tests carefully; rely on multiple categories.

8. **Platform resizing**
   - Looks like: resampling artifacts across entire image.
   - Handling: global resampling should not imply local tamper; focus on local-only resampling.

9. **Collages**
   - Looks like: sharp seams, inconsistent lighting, mixed resolutions.
   - Handling: explicitly detect collage layout; route to review.

10. **Legitimate redactions**
   - Looks like: hard blocks, blur patches.
   - Handling: classify as "edited" but not necessarily "fraud"; leave policy decision to customer.

---

## Quick Reference Cheat Sheet

### 5-Minute Analysis
1. Zoom 400% on date → Check grain, edges, color
2. Upload to FotoForensics → Run ELA, focus on date
3. Forensically → Noise + color test
4. Clone detection → Any matches?
5. Reverse search → Compare to authentic

### High Confidence Indicators (3+)
- ✅ ELA elevated in date area
- ✅ Unnatural noise uniformity
- ✅ Clone detection flags
- ✅ Visual edge artifacts
- ✅ Saturation differs
- ✅ RGB channels imbalanced

### Red Flags
- Plastic-like smoothness in text
- Color halos around edges
- Hard pixel transitions
- Noise uniformity in date vs. grain elsewhere
- Saturation spikes in isolated regions
- One RGB channel dominates

### Tools You'll Need
- FotoForensics.com (ELA)
- Forensically.app (comprehensive)
- PictureForensics.com (bundled tests)
- Google Images (authentic comparison)
- GIMP (optional, HSV analysis)
