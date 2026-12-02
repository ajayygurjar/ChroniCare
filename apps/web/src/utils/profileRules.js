import { toLocalISODate } from "./format";

// Validation for a person's details, shared by sign-up and the profile page.
// The API checks the same things; these rules just answer before a round trip.

export const aboutYouRules = {
  firstName: { required: true, message: "Enter your first name" },
  lastName: { required: true, message: "Enter your last name" },
  gender: { required: true, message: "Select a gender" },
  dateOfBirth: {
    required: true,
    message: "Enter your date of birth",
    custom: (v) => {
      if (v > toLocalISODate()) return "Date of birth cannot be in the future";
      if (Number(v.slice(0, 4)) < new Date().getFullYear() - 120) return "Enter a valid date of birth";
      return "";
    },
  },
  phone: {
    required: true,
    message: "Enter your phone number",
    custom: (v) => (v.trim().length >= 5 ? "" : "Enter a valid phone number"),
  },
};

export const addressAndWorkRules = (role) => ({
  address: { required: true, message: "Enter your address" },
  ...(role === "doctor" && {
    speciality: { required: true, message: "Enter your speciality" },
    experience: {
      required: true,
      message: "Enter your years of experience",
      custom: (v) => (Number.isInteger(Number(v)) && Number(v) >= 0 && Number(v) <= 70 ? "" : "Enter a whole number of years"),
    },
  }),
});
