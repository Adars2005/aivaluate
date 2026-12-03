import { describe, expect, it } from "vitest";
import { friendlyAuthError } from "@/lib/auth/errors";
import {
  normalizeEmail,
  validateEmail,
  validatePassword,
  validateSignUp,
} from "@/lib/auth/validation";

describe("auth validation", () => {
  it("normalizes email whitespace and casing", () => {
    expect(normalizeEmail("  Teacher@School.EDU ")).toBe("teacher@school.edu");
  });

  it("rejects malformed emails", () => {
    expect(validateEmail("")).toBeTruthy();
    expect(validateEmail("teacher")).toBeTruthy();
    expect(validateEmail("teacher@school")).toBeTruthy();
    expect(validateEmail("teacher@school.edu")).toBeNull();
  });

  it("requires a strong enough password", () => {
    expect(validatePassword("short1")).toBeTruthy();
    expect(validatePassword("onlyletters")).toBeTruthy();
    expect(validatePassword("12345678")).toBeTruthy();
    expect(validatePassword("teacher123")).toBeNull();
    expect(validatePassword("शिक्षक१२३")).toBeNull();
  });

  it("returns field-level signup errors", () => {
    const errors = validateSignUp({
      displayName: " ",
      email: "bad",
      password: "abc",
      confirmPassword: "abcd",
    });

    expect(errors.displayName).toBeTruthy();
    expect(errors.email).toBeTruthy();
    expect(errors.password).toBeTruthy();
    expect(errors.confirmPassword).toBe("Passwords do not match.");
  });

  it("accepts a valid signup", () => {
    expect(
      validateSignUp({
        displayName: "Asha Rao",
        email: " Asha@School.edu ",
        password: "teacher123",
        confirmPassword: "teacher123",
      }),
    ).toEqual({});
  });
});

describe("auth error messages", () => {
  it("explains bad credentials without leaking whether the account exists", () => {
    expect(friendlyAuthError({ message: "Invalid login credentials" })).toMatch(
      /Incorrect email or password/i,
    );
  });

  it("asks the user to confirm their email", () => {
    expect(friendlyAuthError({ message: "Email not confirmed" })).toMatch(/confirm your email/i);
  });

  it("points existing users to sign in", () => {
    expect(friendlyAuthError({ message: "User already registered" })).toMatch(/already exists/i);
  });

  it("handles network failures and empty errors", () => {
    expect(friendlyAuthError({ message: "Failed to fetch" })).toMatch(/connection/i);
    expect(friendlyAuthError(null)).toMatch(/something went wrong/i);
  });
});
