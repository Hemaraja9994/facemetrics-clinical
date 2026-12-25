/** Patient-facing and regulatory copy used on consent, reports and public pages. */

export const DEVICE_DISCLAIMER =
  "Clinical Decision Support & Visual Counselling Aid — Not a Diagnostic or Medical Device.";

export const SIMULATION_WATERMARK =
  "Simulation — visual counselling aid, not a surgical prediction";

export const COUNSELLING_NOTICE =
  "These pictures show a visual simulation for discussion. They are not a prediction of surgical results.";

export const CONSENT_LANGUAGES = [
  { id: "en", label: "English" },
  { id: "hi", label: "Hindi" },
  { id: "kn", label: "Kannada" },
  { id: "ml", label: "Malayalam" },
  { id: "ta", label: "Tamil" },
  { id: "te", label: "Telugu" },
  { id: "ar", label: "Arabic" },
  { id: "es", label: "Spanish" },
  { id: "fr", label: "French" },
] as const;

export const PATIENT_CONSENT_NOTICE = `FaceMetrics Clinical stores coded photographs and measurements for your care. Your name, phone number and hospital number are not entered here; the clinic keeps that link in its own records.

Photographs are used for clinical care. Teaching, publication and research use need separate consent. You may withdraw optional consents later.

If you are under 18, a parent or guardian must also consent.

You may ask the clinic for a copy of the records held under your coded ID, or ask for those records to be deleted, subject to the clinic's legal retention duties.

This software is a clinical decision support and visual counselling aid. It is not a diagnostic or medical device and does not replace a clinician's judgement.`;
