const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const PASSWORD_RULES =
  "Use at least 8 characters, including one letter and one number.";

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export function validateEmail(email: string) {
  const value = normalizeEmail(email);
  if (!value) return "Enter your email address.";
  if (value.length > 254) return "That email address is too long.";
  if (!EMAIL_PATTERN.test(value)) return "Enter a valid email address.";
  return null;
}

export function validatePassword(password: string) {
  if (!password) return "Enter a password.";
  if (password.length < 8) return "Password must be at least 8 characters.";
  if (password.length > 72) return "Password must be 72 characters or fewer.";
  if (!/\p{L}/u.test(password)) return "Password must include at least one letter.";
  if (!/\p{N}/u.test(password)) return "Password must include at least one number.";
  return null;
}

export type SignUpInput = {
  displayName: string;
  email: string;
  password: string;
  confirmPassword: string;
};

export type FieldErrors = Partial<Record<keyof SignUpInput, string>>;

export function validateSignUp(input: SignUpInput): FieldErrors {
  const errors: FieldErrors = {};
  const name = input.displayName.trim();

  if (!name) errors.displayName = "Enter your name.";
  else if (name.length > 80) errors.displayName = "Name must be 80 characters or fewer.";

  const emailError = validateEmail(input.email);
  if (emailError) errors.email = emailError;

  const passwordError = validatePassword(input.password);
  if (passwordError) errors.password = passwordError;

  if (!input.confirmPassword) errors.confirmPassword = "Confirm your password.";
  else if (input.password !== input.confirmPassword) {
    errors.confirmPassword = "Passwords do not match.";
  }

  return errors;
}
