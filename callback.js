(() => {
  const form = document.querySelector('form[name="callback-request"]');
  if (!form || !window.fetch || !window.FormData || !window.URLSearchParams) return;
  const button = form.querySelector('button[type="submit"]');
  const status = document.getElementById('callback-status');
  let submitting = false;
  let completed = false;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submitting || completed || !form.reportValidity()) return;
    submitting = true;
    button.disabled = true;
    button.textContent = 'Sending…';
    status.hidden = false;
    status.textContent = 'Sending your callback request…';
    try {
      const response = await fetch('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(new FormData(form)).toString()
      });
      if (!response.ok) throw new Error('Submission was not accepted');
    } catch {
      submitting = false;
      button.disabled = false;
      button.textContent = 'Get My Free Callback';
      status.textContent = 'We could not confirm your request. Please try again or call (858) 910-5724.';
      return;
    }
    completed = true;
    submitting = false;
    button.textContent = 'Request received';
    status.textContent = 'Thank you! Your callback request has been received. We will follow up during business hours.';
    form.reset();
    // Record accepted requests only; never send contact details to Analytics.
    try {
      if (typeof window.gtag === 'function') {
        window.gtag('event', 'generate_lead', {
          send_to: 'G-PN7LN1165Y',
          form_name: 'callback-request'
        });
      }
    } catch {
      // Analytics failures must not affect successful requests.
    }
  });
})();
