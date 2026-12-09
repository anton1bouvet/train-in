// Health stats computed from the profile fields (BMI, age, max HR, zones).
// Pure, dependency-free functions: used by the Health stats card of the profile page.

export interface BmiCategory {
    label: string;
    badgeClass: string; // Bootstrap class of the badge
}

// BMI = weight (kg) / height² (m), rounded to 1 decimal; null when data is incomplete
export function calcBmi(weightKg: number, heightCm: number): number | null {
    if (!Number.isFinite(weightKg) || !Number.isFinite(heightCm) || weightKg <= 0 || heightCm <= 0) {
        return null;
    }
    const heightM = heightCm / 100;
    return Math.round((weightKg / (heightM * heightM)) * 10) / 10;
}

// WHO category of the BMI + matching badge. The badge-* classes are the
// post-it tones of the design system (index.css), meant for informational tags:
// sage = OK, sand = caution, blush = alert (same code as the calendar chips).
export function bmiCategory(bmi: number): BmiCategory {
    if (bmi < 18.5) return { label: "Underweight", badgeClass: "badge-sand" };
    if (bmi < 25) return { label: "Normal", badgeClass: "badge-sage" };
    if (bmi < 30) return { label: "Overweight", badgeClass: "badge-sand" };
    return { label: "Obese", badgeClass: "badge-blush" };
}

// Age in whole years, computed from the date field's "YYYY-MM-DD" string.
// Manual parsing to avoid the timezone pitfalls of new Date("YYYY-MM-DD");
// null when the date is missing, invalid, or in the future.
export function calcAge(birthDate: string): number | null {
    const [y, m, d] = birthDate.split("-").map(Number);
    if (!y || !m || !d) return null;

    const today = new Date();
    const beforeBirthday =
        today.getMonth() + 1 < m || (today.getMonth() + 1 === m && today.getDate() < d);
    const age = today.getFullYear() - y - (beforeBirthday ? 1 : 0);
    return age >= 0 && age < 130 ? age : null;
}

// Theoretical max HR (Tanaka formula: 208 - 0.7 x age, more reliable than 220 - age)
export function calcMaxHeartRate(age: number): number {
    return Math.round(208 - 0.7 * age);
}

export interface TrainingZone {
    zone: number;
    label: string;
    minBpm: number;
    maxBpm: number;
}

// The 5 classic training zones, as a percentage of max HR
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

//==============CARDIO STATS (from the heart rates recorded on sessions)==============

// Cardio age: the age implied by the best max HR actually observed
// (inverted Tanaka formula). Only meaningful with at least one session
// close to the max, otherwise the value overestimates the age.
export function cardioAge(bestMaxHr: number): number {
    return Math.max(0, Math.round((208 - bestMaxHr) / 0.7));
}

// Average cardiac load: mean HR of recent sessions, as % of the reference
// max HR (the theoretical one when age is known, else the best observed).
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
    hint: string; // answer to "can I still train?"
    barClass: string; // bar color (green/amber/brick of the design system)
}

// Interpretation of the cardiac load, aligned with the training zones:
// below 80% the load stays reasonable, beyond it easy sessions are needed.
export function loadBand(charge: number): LoadBand {
    if (charge < 70) return { label: "Light", hint: "You can still add intensity.", barClass: "bg-success" };
    if (charge < 80) return { label: "Moderate", hint: "Good aerobic rhythm, keep going.", barClass: "bg-success" };
    if (charge < 90) return { label: "High", hint: "Alternate with easy sessions.", barClass: "bg-warning" };
    return { label: "Very high", hint: "Favor recovery in the coming days.", barClass: "bg-danger" };
}

//==============VO2MAX (VDOT method)==============

// VO2max estimated by the Daniels-Gilbert formulas (VDOT) from a run
// performance: speed + effort duration. Only relevant when the session used
// is a true max effort, otherwise the value is underestimated.
export function estimateVo2maxFromRun(distanceKm: number, durationMinutes: number): number | null {
    if (!Number.isFinite(distanceKm) || !Number.isFinite(durationMinutes) || distanceKm <= 0 || durationMinutes <= 0) {
        return null;
    }
    const speed = (distanceKm * 1000) / durationMinutes; // m/min
    // Energy cost of the speed (mL/kg/min)
    const vo2 = -4.6 + 0.182258 * speed + 0.000104 * speed * speed;
    // Fraction of VO2max sustainable over the effort duration
    const pctMax =
        0.8 +
        0.1894393 * Math.exp(-0.012778 * durationMinutes) +
        0.2989558 * Math.exp(-1.9288469 * durationMinutes);
    return Math.round((vo2 / pctMax) * 10) / 10;
}
