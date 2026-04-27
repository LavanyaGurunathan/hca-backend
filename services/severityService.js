const rulesData = require('../data/rules.json');
const { doctors } = require('../data/doctors.json');
const db = require('../config/db');

// age group helper
function getAgeGroup(age) {
    if (age <= 12) return 'child';
    if (age >= 60) return 'elderly';
    return 'adult';
}

// symptom matching
function matchSymptoms(inputSymptoms, ruleSymptoms) {
    let count = 0;

    for (let s of ruleSymptoms) {
        if (inputSymptoms.includes(s)) {
            count++;
        }
    }

    return count;
}

// 🔥 HARD ELIGIBILITY CHECK
function isEligible(meta, age, gender) {

    if (!meta?.eligibility) return true;

    const { minAge, maxAge, allowedGender } = meta.eligibility;

    if (minAge !== undefined && age < minAge) return false;
    if (maxAge !== undefined && age > maxAge) return false;

    if (allowedGender && allowedGender !== "all") {
        if (gender !== allowedGender) return false;
    }

    return true;
}

// 🔥 FALLBACK BUILDER (IMPORTANT)
function buildFallback() {

    const fallbackSpecialist = "General Physician";

    const fallbackDoctors = doctors.filter(
        d => d.specialist === fallbackSpecialist
    );

    return {
        specialists: [
            {
                specialist: fallbackSpecialist,
                severity: "UNKNOWN",
                score: 1.0
            }
        ],
        doctors: fallbackDoctors
    };
}

// 🔥 STEP 1: Get specialist ranking
function getSpecialistScores({ symptoms, age, gender }) {

    const ageGroup = getAgeGroup(age);

    let results = [];

    for (let rule of rulesData.rules) {

        const meta = rule.meta || {};

        // 🚨 eligibility filter
        if (!isEligible(meta, age, gender)) {
            continue;
        }

        const matchCount = matchSymptoms(symptoms, rule.symptoms);

        if (matchCount < 1) continue;

        const severityScore =
            (rule.severity === "HIGH" ? 3 :
                rule.severity === "MEDIUM" ? 2 : 1);

        const riskWeight = meta.riskWeight || 0;

        const ageMultiplier =
            meta.ageSensitivity?.[ageGroup] || 1;

        const genderMultiplier =
            meta.genderSensitivity?.[gender] || 1;

        const criticalBonus = meta.criticalSymptoms ? 0.5 : 0;

        const baseScore =
            (matchCount * 2) +
            severityScore +
            riskWeight +
            criticalBonus;

        const finalScore =
            baseScore * ageMultiplier * genderMultiplier;

        results.push({
            specialist: rule.specialist,
            severity: rule.severity,
            score: finalScore
        });
    }

    return results;
}

// 🔥 STEP 2: Group specialists
function groupSpecialists(results) {

    const grouped = {};

    for (let r of results) {
        if (!grouped[r.specialist]) {
            grouped[r.specialist] = {
                specialist: r.specialist,
                severity: r.severity,
                score: 0
            };
        }

        grouped[r.specialist].score += r.score;
    }

    return Object.values(grouped)
        .sort((a, b) => b.score - a.score)
        .map(item => ({
            specialist: item.specialist,
            severity: item.severity,
            score: Number(item.score.toFixed(2)),
            doctors: getDoctorsBySpecialists(item.specialist)
        }));
}

// 🔥 STEP 3: Filter doctors
function getDoctorsBySpecialists(specialist) {
    return doctors.filter(doc => doc.specialist === specialist);
}

// 🔥 MAIN FUNCTION (WITH FALLBACK)
function getRecommendationWithDoctors({ symptoms, age, gender }) {

    const rawResults = getSpecialistScores({
        symptoms,
        age,
        gender
    });

    // 🚨 FALLBACK CONDITION
    if (!rawResults || rawResults.length === 0) {
        return buildFallback();
    }

    const specialistScores = groupSpecialists(rawResults);

    return {
        specialists: specialistScores
    };
}

function storePatientandAnalysis({
    symptoms,
    age,
    gender,
    bloodGroup,
    contact,
    address,
    name,
    analysis
}) {
    return new Promise((resolve, reject) => {

        const insertPatientQuery = `
            INSERT INTO patient_analysis 
            (name, age, gender, blood_group, contact, address, symptoms, analysis)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `;

        db.query(
            insertPatientQuery,
            [
                name,
                age,
                gender,
                bloodGroup,
                contact,
                address,
                JSON.stringify(symptoms),
                JSON.stringify(analysis)
            ],
            (err, result) => {
                if (err) {
                    return reject({
                        success: false,
                        message: "Failed to store patient and analysis",
                        error: err.message
                    });
                }

                resolve({
                    success: true,
                    patientAnalysisId: result.insertId
                });
            }
        );
    });
}

function getAllAnalysis() {
    return new Promise((resolve, reject) => {

        db.query(
            'SELECT * FROM patient_analysis ORDER BY created_at DESC;',
            (err, result) => {
                if (err) {
                    return reject({
                        success: false,
                        message: "Failed to retrieve analysis list",
                        error: err.message
                    });
                }

                result.forEach((r) => {
                    r.symptoms = JSON.parse(r.symptoms || '[]');
                    r.analysis = JSON.parse(r.analysis || '[]');
                })

                resolve({
                    success: true,
                    data: result
                });
            }
        );
    });
}

module.exports = {
    getRecommendationWithDoctors,
    storePatientandAnalysis,
    getAllAnalysis
};