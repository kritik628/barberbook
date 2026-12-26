// Fields used by more than one form
export const nameField = { name: "name", label: "Your name", minLength: 2, autoComplete: "name" };
export const phoneField = {
  name: "phone", label: "Mobile number", type: "tel", inputMode: "numeric",
  pattern: "[6-9][0-9]{9}", title: "10-digit mobile number", placeholder: "10 digits, without +91", autoComplete: "tel-national",
};
export const passwordField = {
  name: "password", label: "Password", type: "password", minLength: 8, maxLength: 72,
  hint: "At least 8 characters", autoComplete: "new-password",
};
