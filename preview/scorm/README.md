# Seeded SCORM package

`src/` is a real, minimal **SCORM 1.2** package authored for this preview so the
package stages in `OBJ-06` and `OBJ-02` have actual bytes to render instead of a
placeholder card.

It is deliberately small but not fake:

- a manifest with an organization, one SCO and a mastery score
- **relative** asset references — `assets/module.css`, which itself references
  `pattern.svg` via CSS `url()`, because resolving those is the whole problem a
  SCORM preview has to solve
- real calls to the SCORM 1.2 runtime: `LMSInitialize`, `LMSSetValue` for
  `lesson_location`, `score.raw` and `lesson_status`, `LMSCommit`, `LMSFinish`

## Rebuilding after an edit

```bash
cd "LMS App/preview/scorm/src"
python3 - <<'PY'
import zipfile, pathlib
out = pathlib.Path('..')/'secure-coding-scorm12.zip'
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    for f in ['imsmanifest.xml','index_lms.html','assets/module.css',
              'assets/module.js','assets/scorm-1.2.js','assets/pattern.svg']:
        z.write(f, f)
PY
```

Then re-encode it into the seed, because **the preview reads the base64, not the
zip** — pages here never `fetch()`, so the zip on disk is the source and
`_scorm.seed.js` is what actually ships:

```bash
cd "LMS App/preview"
python3 - <<'PY'
import base64, pathlib, textwrap, re
z = pathlib.Path('scorm/secure-coding-scorm12.zip').read_bytes()
b64 = '\n'.join("  '%s'," % ln for ln in textwrap.wrap(base64.b64encode(z).decode(), 100))
p = pathlib.Path('_scorm.seed.js'); s = p.read_text()
s = re.sub(r'(window\.LMS_SCORM_PACKAGE_B64 = \[\n).*?(\n\]\.join)', r'\1' + b64 + r'\2', s, flags=re.S)
s = re.sub(r'\d+ bytes of zip', f'{len(z)} bytes of zip', s)
p.write_text(s)
PY
```
