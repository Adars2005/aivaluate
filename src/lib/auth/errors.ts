type AuthErrorLike = { message?: string } | null | undefined;

/**
 * Turns raw Supabase Auth errors into copy a teacher can act on.
 * Keep the raw message as a fallback so unexpected failures are not hidden.
 */
export function friendlyAuthError(error: AuthErrorLike): string {
  const message = error?.message?.trim() ?? "";
  const lower = message.toLowerCase();

  if (!message) return "Something went wrong. Please try again.";
  if (lower.includes("failed to fetch") || lower.includes("network")) {
    return "Could not reach the server. Check your connection and try again.";
  }
  if (lower.includes("invalid login credentials")) {
    return "Incorrect email or password. If you just signed up, confirm your email first.";
  }
  if (lower.includes("email not confirmed")) {
    return "Please confirm your email address before signing in. Check your inbox for the confirmation link.";
  }
  if (lower.includes("email link is invalid") || lower.includes("otp_expired") || lower.includes("link has expired")) {
    return "That email link has expired or was already used. Request a new confirmation or reset link.";
  }
  if (lower.includes("user already registered") || lower.includes("already been registered")) {
    return "An account with this email already exists. Switch to Sign in instead.";
  }
  if (lower.includes("password should be") || lower.includes("weak password")) {
    return "Use at least 8 characters, including one letter and one number.";
  }
  if (lower.includes("should be different from the old password")) {
    return "Choose a password you have not used before.";
  }
  if (lower.includes("auth session missing") || lower.includes("session not found")) {
    return "Your reset link has expired. Request a new password reset email.";
  }
  if (lower.includes("rate limit") || lower.includes("too many requests")) {
    return "Too many attempts. Wait a minute and try again.";
  }
  if (lower.includes("unable to validate email") || lower.includes("invalid email")) {
    return "Enter a valid email address.";
  }

  return message;
}
