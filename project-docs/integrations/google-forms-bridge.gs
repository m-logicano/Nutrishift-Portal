/**
 * Nutrishift Clinic Portal — Google Forms Ingestion Bridge
 *
 * This script runs in Google Apps Script attached to a Google Form.
 * When a patient/client submits the Google Form, this script triggers onFormSubmit,
 * extracts answers, maps pre-filled parameters (code/appointment), and delivers
 * the payload to the Nutrishift Assessment Webhook with exponential backoff retries.
 *
 * SETUP INSTRUCTIONS:
 * 1. Open your Google Form.
 * 2. Click the three dots icon (More) -> "Script editor" (Apps Script).
 * 3. Replace the content with this script.
 * 4. Configure CONFIG constants below (WEBHOOK_URL, WEBHOOK_SECRET, FORM_ID).
 * 5. In Apps Script, click the Clock icon (Triggers) on the left sidebar:
 *    - Click "Add Trigger"
 *    - Choose which function to run: "onFormSubmit"
 *    - Select event source: "From form"
 *    - Select event type: "On form submit"
 *    - Click "Save" and authorize permissions.
 */

var CONFIG = {
  // The Nutrishift Portal Google Forms Webhook endpoint
  WEBHOOK_URL: 'https://portal.nutri-shift.com/api/webhooks/assessments/google-forms',

  // The shared secret configured on Nutrishift (GOOGLE_FORMS_WEBHOOK_SECRET)
  WEBHOOK_SECRET: 'YOUR_GOOGLE_FORMS_WEBHOOK_SECRET_HERE',

  // The Form ID registered in Nutrishift Admin -> Forms Catalog
  FORM_ID: 'nutrishift-food-recall-72h',

  // Max retry attempts for transient network errors
  MAX_RETRIES: 3,
  INITIAL_BACKOFF_MS: 1000,

  // Mapping question titles to pre-filled identity parameters
  // Ensure the titles below match the exact question title in your Google Form
  PREFILLED_PARAM_MAP: {
    'كود المريض': 'code',
    'كود العميل': 'code',
    'Patient Code': 'code',
    'كود الحجز': 'code',
    'رقم الموعد': 'appointment',
    'Appointment ID': 'appointment',
    'رقم الهاتف': 'phone',
    'موبايل': 'phone',
    'Phone': 'phone',
    'الاسم بالكامل': 'name',
    'الاسم': 'name',
    'Full Name': 'name',
    'البريد': 'email',
    'Email': 'email',
  },
};

/**
 * Triggered automatically when a patient submits the Google Form.
 * @param {GoogleAppsScript.Events.FormsOnFormSubmit} e
 */
function onFormSubmit(e) {
  var response = e.response;
  var submissionId = response.getId();
  var submittedAt = response.getTimestamp().toISOString();
  var itemResponses = response.getItemResponses();

  var answers = [];
  var identity = {};

  for (var i = 0; i < itemResponses.length; i++) {
    var item = itemResponses[i].getItem();
    var title = item.getTitle().trim();
    var val = itemResponses[i].getResponse();

    // Collect answer matching GoogleFormsWebhookPayloadSchema
    answers.push({
      id: 'entry.' + item.getId(),
      title: title,
      name: title,
      type: item.getType().toString(),
      value: Array.isArray(val) ? val.join(', ') : val,
    });

    // Extract identity hints if question title matches mapping
    for (var keyPattern in CONFIG.PREFILLED_PARAM_MAP) {
      if (title.indexOf(keyPattern) !== -1 && val) {
        var paramKey = CONFIG.PREFILLED_PARAM_MAP[keyPattern];
        if (!identity[paramKey]) {
          identity[paramKey] = String(val).trim();
        }
      }
    }
  }

  var payload = {
    submissionId: submissionId,
    formId: CONFIG.FORM_ID,
    formName: FormApp.getActiveForm().getTitle(),
    submittedAt: submittedAt,
    patientCode: identity.code,
    patientPhone: identity.phone,
    patientName: identity.name,
    patientEmail: identity.email,
    appointmentId: identity.appointment,
    answers: answers,
  };

  sendWithRetry(payload);
}

/**
 * Delivers webhook payload with exponential backoff retry.
 * Fails loud per Nutrishift Constitution Principle I.
 */
function sendWithRetry(payload) {
  var options = {
    method: 'post',
    contentType: 'application/json',
    headers: {
      'x-google-forms-secret': CONFIG.WEBHOOK_SECRET,
    },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true,
  };

  var url = CONFIG.WEBHOOK_URL;
  var attempts = 0;
  var lastError = null;

  while (attempts < CONFIG.MAX_RETRIES) {
    attempts++;
    try {
      var res = UrlFetchApp.fetch(url, options);
      var code = res.getResponseCode();

      if (code >= 200 && code < 300) {
        Logger.log('[Nutrishift Bridge] Successfully submitted response ' + payload.submissionId + ' (HTTP ' + code + ')');
        return;
      }

      var body = res.getContentText();
      lastError = 'HTTP ' + code + ': ' + body;
      Logger.warn('[Nutrishift Bridge] Attempt ' + attempts + ' failed with status ' + code + ': ' + body);
    } catch (err) {
      lastError = err.toString();
      Logger.warn('[Nutrishift Bridge] Attempt ' + attempts + ' exception: ' + err);
    }

    if (attempts < CONFIG.MAX_RETRIES) {
      var backoff = CONFIG.INITIAL_BACKOFF_MS * Math.pow(2, attempts - 1);
      Utilities.sleep(backoff);
    }
  }

  // Fail Loud: Log error and throw so Apps Script trigger registers an execution failure
  var failureMessage = '[Nutrishift Bridge] FAILED after ' + CONFIG.MAX_RETRIES + ' attempts. SubmissionId: ' + payload.submissionId + '. Error: ' + lastError;
  Logger.error(failureMessage);
  throw new Error(failureMessage);
}
