import type { ru } from "./ru";

export const en: Record<keyof typeof ru, string> = {
  ERROR_NOT_FOUND: "Not found",
  AUTH_WRONG_CREDENTIALS: "Wrong login or password",
  AUTH_WRONG_CONTACT: "Enter an email address or a phone number",
  AUTH_LOGIN_NOT_FOUND: "Login not found",
  AUTH_WRONG_TOKEN: "The token is not valid, please sign in again",
  AUTH_CODE_SENT: "The code has been sent",
  AUTH_CODE_NOT_SENT: "The code could not be sent, please try again",
  AUTH_CODE_TOO_OFTEN: "A new code can be requested a minute after the previous one",
  AUTH_WRONG_CODE: "The code is wrong or has expired",
  AUTH_POLICY_REQUIRED: "You need to accept the user agreement",
  AUTH_PRIVACY_REQUIRED: "You need to accept the privacy policy",
  AUTH_LOGGED_OUT: "You have signed out",
};
