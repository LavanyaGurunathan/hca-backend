const severityService = require("../services/severityService");

const generateAnalysis = async (req, res) => {
    try {
        const {
            name,
            age,
            gender,
            bloodGroup,
            contact,
            address,
            symptoms
        } = req.body;

        // 🔴 Name validation
        if (!name || typeof name !== "string" || name.trim().length < 2) {
            return res.status(400).json({ error: "Valid name is required" });
        }

        // 🔴 Age validation
        if (typeof age !== "number" || age < 1 || age > 120) {
            return res.status(400).json({ error: "Age must be between 1 and 120" });
        }

        // 🔴 Gender validation
        const allowedGenders = ["male", "female", "others"];
        if (!allowedGenders.includes(gender)) {
            return res.status(400).json({ error: "Gender must be male/female/others" });
        }

        // 🔴 Symptoms validation
        if (!Array.isArray(symptoms) || symptoms.length === 0) {
            return res.status(400).json({ error: "Symptoms must be a non-empty array" });
        }

        // 🔥 Step 1: Generate analysis
        const analysis = severityService.getRecommendationWithDoctors({
            symptoms,
            age,
            gender
        });

        // 🔥 Step 2: Store in DB (IMPORTANT FIX → await)
        const save = await severityService.storePatientandAnalysis({
            symptoms,
            age,
            gender,
            bloodGroup,
            contact,
            address,
            name,
            analysis
        });

        // 🔥 Final response
        return res.status(200).json({
            success: true,
            message: "Analysis Generated Successfully",
            data: analysis,
            dataStored: save?.success || false
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Internal server error",
            dataStored: false
        });
    }
};

const getAllAnaysis = async (req, res) => {
    try {
        const allAnalysis = await severityService.getAllAnalysis();

        // 🔥 Final response
        return res.status(200).json(allAnalysis);
    } catch (error) {
        console.error(error)
        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
}

module.exports = { generateAnalysis, getAllAnaysis };