// Constants, validation and conversion shared between the registration form
// and the profile page: same field block, same rules as the backend (ProfileSerializer).

import type { ProfileInput } from "../services/Api";
import { calcAge } from "./health";

export const PROFILE_HEIGHT_MIN = 50;
export const PROFILE_HEIGHT_MAX = 260;
export const PROFILE_WEIGHT_MIN = 20;
export const PROFILE_WEIGHT_MAX = 500;

// Minimum age enforced by ProfileSerializer.validate_birth_date on the backend;
// rechecked here to show the error without waiting for the server response.
export const PROFILE_MIN_AGE = 16;

// Error when the birth date gives an age < PROFILE_MIN_AGE, else undefined.
// Empty field or future date: undefined — requiredness and future-date rejection
// remain the backend's job (calcAge returns null).
export function birthDateAgeError(birthDate: string): string | undefined {
    const age = calcAge(birthDate);
    if (age !== null && age < PROFILE_MIN_AGE) {
        return `You must be at least ${PROFILE_MIN_AGE} years old.`;
    }
    return undefined;
}

export interface SportProfileValues {
    birth_date: string; // "" when not filled in
    height_cm: number | "";
    weight_kg: number | "";
    main_sport: string;
}

export const emptySportProfile: SportProfileValues = {
    birth_date: "",
    height_cm: "",
    weight_kg: "",
    main_sport: "running",
};

// Validates the 4 profile fields client-side (same bounds as the backend to avoid server rejections)
export function validateSportProfile(values: SportProfileValues): Record<string, string> {
    const errors: Record<string, string> = {};

    const ageError = birthDateAgeError(values.birth_date);
    if (ageError) {
        errors.birth_date = ageError;
    }

    if (values.height_cm !== "" && (values.height_cm < PROFILE_HEIGHT_MIN || values.height_cm > PROFILE_HEIGHT_MAX)) {
        errors.height_cm = `Height must be between ${PROFILE_HEIGHT_MIN} and ${PROFILE_HEIGHT_MAX} cm.`;
    }

    if (values.weight_kg !== "" && (values.weight_kg < PROFILE_WEIGHT_MIN || values.weight_kg > PROFILE_WEIGHT_MAX)) {
        errors.weight_kg = `Weight must be between ${PROFILE_WEIGHT_MIN} and ${PROFILE_WEIGHT_MAX} kg.`;
    }

    return errors;
}

// Converts form values into a payload for PATCH /api/profile/ or POST /api/register/
export function toProfileInput(values: SportProfileValues): ProfileInput {
    return {
        birth_date: values.birth_date || null,
        height_cm: values.height_cm === "" ? null : Number(values.height_cm),
        weight_kg: values.weight_kg === "" ? null : Number(values.weight_kg),
        main_sport: values.main_sport,
    };
}
