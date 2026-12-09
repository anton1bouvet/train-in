// Constantes, validation et conversion partagées entre le formulaire d'inscription
// et la page profil : même bloc de champs, mêmes règles que le backend (ProfileSerializer).

import type { ProfileInput } from "../services/Api";
import { calcAge } from "./health";

export const PROFILE_HEIGHT_MIN = 50;
export const PROFILE_HEIGHT_MAX = 260;
export const PROFILE_WEIGHT_MIN = 20;
export const PROFILE_WEIGHT_MAX = 500;

// Âge minimum imposé par ProfileSerializer.validate_birth_date côté backend ;
// revérifié ici pour afficher l'erreur sans attendre la réponse du serveur.
export const PROFILE_MIN_AGE = 16;

// Erreur si la date de naissance donne un âge < PROFILE_MIN_AGE, sinon undefined.
// Champ vide ou date dans le futur : undefined — le caractère obligatoire et le
// rejet des dates futures restent du ressort du backend (calcAge renvoie null).
export function birthDateAgeError(birthDate: string): string | undefined {
    const age = calcAge(birthDate);
    if (age !== null && age < PROFILE_MIN_AGE) {
        return `You must be at least ${PROFILE_MIN_AGE} years old.`;
    }
    return undefined;
}

export interface SportProfileValues {
    birth_date: string; // "" si non renseignée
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

// Valide les 4 champs profil côté client (mêmes bornes que le backend pour éviter des rejets serveur)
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

// Convertit les valeurs du formulaire en payload pour PATCH /api/profile/ ou POST /api/register/
export function toProfileInput(values: SportProfileValues): ProfileInput {
    return {
        birth_date: values.birth_date || null,
        height_cm: values.height_cm === "" ? null : Number(values.height_cm),
        weight_kg: values.weight_kg === "" ? null : Number(values.weight_kg),
        main_sport: values.main_sport,
    };
}
