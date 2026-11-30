# Signed Image Palette Check

The signed ca191eed renderer displayed four first-party commands from its bundled extension worker. Seven image placements passed in the light and dark palettes for Default, Navy, Jade and Ember. The placements were a List item, an Action, a Grid item, a Detail label and tag, a Form Dropdown and a Form Tag Picker. Returning to Default Light restored all seven image crops byte for byte. [Pixel Results](palette-result.json)

The test verified the light PNG, the dark Checkmark fallback, tint and circle clipping in actual browser pixels at 1512 × 949 CSS pixels and a 2× scale. The Detail tag held focus throughout all nine palette observations. The fixture supplied the production palette tokens directly. The app’s Settings path, native menu presentation and hands-on accessibility remain open. [Ember Dark Detail](images/signed-image-detail-ember-dark.png) · [Jade Light Form](images/signed-image-form-jade-light.png)

All four fixture workers and the headless Chromium process group retired. Cleanup removed the private fixture files and browser profile. [Verification Record](proof.json)
