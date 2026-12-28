const form = document.forms.enrollment;
const byId = id => document.getElementById(id);
const selected = new URLSearchParams(location.search).get("package");
for (const option of form.elements.package) option.checked = option.id === selected;
const button = form.querySelector("button");
const today = new Intl.DateTimeFormat("sv-SE", {timeZone:"America/Los_Angeles"}).format(new Date());
byId("dob").max = byId("issued").max = today;
byId("expires").min = today;
function validate() {
  const dob = byId("dob").value;
  const minor = !!dob && Number(today.replaceAll("-", "")) - Number(dob.replaceAll("-", "")) < 180000;
  byId("guardian").hidden = byId("guardian").disabled = !minor;
  byId("guardianSigner").hidden = byId("guardianSignature").disabled = !minor;
  byId("issued").min = dob;
  const match = (field, name) => {
    const normalize = value => value.trim().toLowerCase().replace(/\s+/g, " ");
    field.setCustomValidity(normalize(field.value) === normalize(name.value) ? "" : "Type the same full name you entered above.");
  };
  match(byId("signature"), form.elements.namedItem("name"));
  match(byId("guardianSignature"), byId("guardianName"));
}
form.addEventListener("input", validate);
window.addEventListener("pageshow", validate);
validate();
let saved, reference;
form.addEventListener("submit", async event => {
  event.preventDefault();
  validate();
  if (button.disabled || !form.reportValidity() || form.elements["bot-field"].value) return;
  button.disabled = true;
  const result = byId("result");
  result.textContent = "Saving your request…";
  try {
    const record = {terms:byId("terms").innerText, package:form.elements.package.value};
    for (const key of ["name","email","phone","city","availability"]) {
      record[key] = form.elements.namedItem(key).value.trim();
    }
    for (const field of form.querySelectorAll("input[id]:not([name]):enabled, select[id]:enabled, textarea[id]:enabled")) {
      record[field.id] = field.type === "checkbox" ? field.checked : field.value.trim();
    }
    const body = JSON.stringify(record);
    if (saved !== body) {
      const response = await fetch("/.netlify/functions/enroll", {method:"POST", headers:{"Content-Type":"application/json"}, body});
      if (!response.ok) throw Error();
      reference = (await response.json()).reference;
      if (!reference) throw Error();
      saved = body;
    }
    form.elements.reference.value = reference;
    const notification = await fetch("/", {method:"POST", body:new URLSearchParams(new FormData(form))});
    if (!notification.ok) throw Error();
    form.reset();
    form.replaceChildren(result);
    result.textContent = "Thank you! Pioneer will call to confirm your lessons. Your reference is " + reference;
    result.scrollIntoView({block:"center"});
  } catch {
    result.textContent = "We couldn’t confirm your enrollment. Please retry or call (858) 910-5724." + (reference ? " Reference: " + reference : "");
    button.disabled = false;
  }
});
button.disabled = false;
