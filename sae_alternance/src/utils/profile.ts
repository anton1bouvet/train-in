// Constantes, validation et conversion partagées entre le formulaire d'inscription
// et la page profil : même bloc de champs, mêmes règles que le backend (ProfileSerializer).

import type { ProfileInput } from "../services/Api";

export const PROFILE_HEIGHT_MIN = 50;
export const PROFILE_HEIGHT_MAX = 260;
export const PROFILE_WEIGHT_MIN = 20;
export const PROFILE_WEIGHT_MAX = 500;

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

    if (values.height_cm !== "" && (values.height_cm < PROFILE_HEIGHT_MIN || values.height_cm > PROFILE_HEIGHT_MAX)) {
        errors.height_cm = `La taille doit être entre ${PROFILE_HEIGHT_MIN} et ${PROFILE_HEIGHT_MAX} cm.`;
    }

    if (values.weight_kg !== "" && (values.weight_kg < PROFILE_WEIGHT_MIN || values.weight_kg > PROFILE_WEIGHT_MAX)) {
        errors.weight_kg = `Le poids doit être entre ${PROFILE_WEIGHT_MIN} et ${PROFILE_WEIGHT_MAX} kg.`;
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
