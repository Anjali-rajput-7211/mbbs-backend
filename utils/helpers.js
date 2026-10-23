// ==========================================
// HELPER FUNCTIONS (BEGINNER FRIENDLY)
// Simple utility functions used across models & controllers
// ==========================================

// Helper 1: Convert text into a clean URL slug (e.g. "Bachelor of Medicine" -> "bachelor-of-medicine")
function generateSlug(text) {
  if (!text) return "item-" + Date.now();
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "");
}

// Helper 2: Generate a unique slug for any Mongoose Model
async function getUniqueSlug(Model, text, existingId = null) {
  const baseSlug = generateSlug(text);
  let candidate = baseSlug;
  let counter = 1;

  while (true) {
    const query = { slug: candidate };
    if (existingId) {
      query._id = { $ne: existingId };
    }
    const found = await Model.findOne(query);
    if (!found) {
      return candidate;
    }
    candidate = `${baseSlug}-${counter++}`;
  }
}

// Helper 3: Convert duration into a simple object { value, unit }
function parseDuration(val, defaultVal = 5, defaultUnit = "years") {
  if (val && typeof val === "object" && val.value !== undefined) {
    return {
      value: Number(val.value) || defaultVal,
      unit: val.unit || defaultUnit,
    };
  }
  const number = parseFloat(val) || defaultVal;
  return {
    value: number,
    unit: defaultUnit,
  };
}

// Helper 4: Convert degree level to standard lower-case string
function normalizeDegreeLevel(level) {
  if (!level) return "undergraduate";
  const str = String(level).toLowerCase().trim();
  if (str.includes("diploma")) return "diploma";
  if (str.includes("cert")) return "certificate";
  if (str.includes("pg") || str.includes("postgrad") || str.includes("master")) return "postgraduate";
  if (str.includes("doc") || str.includes("phd") || str.includes("ss")) return "doctoral";
  return "undergraduate";
}

module.exports = {
  generateSlug,
  getUniqueSlug,
  parseDuration,
  normalizeDegreeLevel,
};
