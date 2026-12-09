// Statistiques santé calculées à partir des champs du profil (IMC, âge, FC max, zones).
// Fonctions pures, sans dépendance : utilisées par la carte Health stats de la page profil.

export interface BmiCategory {
    label: string;
    badgeClass: string; // classe Bootstrap du badge
}

// IMC = poids (kg) / taille² (m), arrondi à 1 décimale ; null si données incomplètes
export function calcBmi(weightKg: number, heightCm: number): number | null {
    if (!Number.isFinite(weightKg) || !Number.isFinite(heightCm) || weightKg <= 0 || heightCm <= 0) {
        return null;
    }
    const heightM = heightCm / 100;
    return Math.round((weightKg / (heightM * heightM)) * 10) / 10;
}

// Catégorie OMS de l'IMC + badge associé. Les classes badge-* sont les tons
// post-it de la DA (index.css), prévus pour les tags informationnels :
// sage = OK, sand = vigilance, blush = alerte (même code que les chips du calendrier).
export function bmiCategory(bmi: number): BmiCategory {
    if (bmi < 18.5) return { label: "Underweight", badgeClass: "badge-sand" };
    if (bmi < 25) return { label: "Normal", badgeClass: "badge-sage" };
    if (bmi < 30) return { label: "Overweight", badgeClass: "badge-sand" };
    return { label: "Obese", badgeClass: "badge-blush" };
}

// Âge en années révolues, calculé depuis la chaîne "YYYY-MM-DD" du champ date.
// Découpage manuel pour éviter les pièges de fuseau horaire de new Date("YYYY-MM-DD") ;
// null si la date est absente, invalide ou dans le futur.
export function calcAge(birthDate: string): number | null {
    const [y, m, d] = birthDate.split("-").map(Number);
    if (!y || !m || !d) return null;

    const today = new Date();
    const beforeBirthday =
        today.getMonth() + 1 < m || (today.getMonth() + 1 === m && today.getDate() < d);
    const age = today.getFullYear() - y - (beforeBirthday ? 1 : 0);
    return age >= 0 && age < 130 ? age : null;
}

// FC max théorique (formule de Tanaka : 208 - 0,7 × âge, plus fiable que 220 - âge)
export function calcMaxHeartRate(age: number): number {
    return Math.round(208 - 0.7 * age);
}

export interface TrainingZone {
    zone: number;
    label: string;
    minBpm: number;
    maxBpm: number;
}

// 5 zones d'entraînement classiques, en pourcentage de la FC max
export function trainingZones(maxHeartRate: number): TrainingZone[] {
    const definitions = [
        { zone: 1, label: "Recovery", min: 0.5, max: 0.6 },
        { zone: 2, label: "Endurance", min: 0.6, max: 0.7 },
        { zone: 3, label: "Tempo", min: 0.7, max: 0.8 },
        { zone: 4, label: "Threshold", min: 0.8, max: 0.9 },
        { zone: 5, label: "Maximum", min: 0.9, max: 1.0 },
    ];
    return definitions.map((z) => ({
        zone: z.zone,
        label: z.label,
        minBpm: Math.round(maxHeartRate * z.min),
        maxBpm: Math.round(maxHeartRate * z.max),
    }));
}

//==============STATS CARDIO (issues des FC enregistrées sur les séances)==============

// Âge cardio : âge impliqué par la meilleure FC max réellement observée
// (formule de Tanaka inversée). N'a de sens qu'avec au moins une séance
// proche du max, sinon la valeur surestime l'âge.
export function cardioAge(bestMaxHr: number): number {
    return Math.max(0, Math.round((208 - bestMaxHr) / 0.7));
}

// Charge cardiaque moyenne : FC moyenne des séances récentes, en % de la FC max
// de référence (la théorique si l'âge est connu, sinon la meilleure observée).
export function cardiacLoad(avgHeartRates: number[], referenceMaxHr: number): number | null {
    const rates = avgHeartRates.filter((hr) => Number.isFinite(hr) && hr > 0);
    if (rates.length === 0 || !Number.isFinite(referenceMaxHr) || referenceMaxHr <= 0) {
        return null;
    }
    const mean = rates.reduce((sum, hr) => sum + hr, 0) / rates.length;
    return Math.round((mean / referenceMaxHr) * 100);
}

export interface LoadBand {
    label: string;
    hint: string; // réponse à « puis-je encore m'entraîner ? »
    barClass: string; // couleur de la barre (vert/ambre/brique de la DA)
}

// Interprétation de la charge cardiaque, calée sur les zones d'entraînement :
// en dessous de 80 % la charge reste raisonnable, au-delà il faut ménager du facile.
export function loadBand(charge: number): LoadBand {
    if (charge < 70) return { label: "Light", hint: "You can still add intensity.", barClass: "bg-success" };
    if (charge < 80) return { label: "Moderate", hint: "Good aerobic rhythm, keep going.", barClass: "bg-success" };
    if (charge < 90) return { label: "High", hint: "Alternate with easy sessions.", barClass: "bg-warning" };
    return { label: "Very high", hint: "Favor recovery in the coming days.", barClass: "bg-danger" };
}

//==============VO2MAX (méthode VDOT)==============

// VO2max estimé par les formules Daniels-Gilbert (VDOT) depuis une performance
// de course : vitesse + durée de l'effort. Pertinent uniquement si la séance
// utilisée est un vrai effort max, sinon la valeur est sous-estimée.
export function estimateVo2maxFromRun(distanceKm: number, durationMinutes: number): number | null {
    if (!Number.isFinite(distanceKm) || !Number.isFinite(durationMinutes) || distanceKm <= 0 || durationMinutes <= 0) {
        return null;
    }
    const speed = (distanceKm * 1000) / durationMinutes; // m/min
    // Coût énergétique de la vitesse (mL/kg/min)
    const vo2 = -4.6 + 0.182258 * speed + 0.000104 * speed * speed;
    // Fraction de VO2max soutenable pendant la durée de l'effort
    const pctMax =
        0.8 +
        0.1894393 * Math.exp(-0.012778 * durationMinutes) +
        0.2989558 * Math.exp(-1.9288469 * durationMinutes);
    return Math.round((vo2 / pctMax) * 10) / 10;
}
