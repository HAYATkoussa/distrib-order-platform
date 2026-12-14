const RAW_GEMINI_KEY = (import.meta.env.VITE_GEMINI_API_KEY || "").trim();
const ENV_MODEL_OVERRIDE = (import.meta.env.VITE_GEMINI_MODEL || "").trim();

const CANDIDATE_MODELS = ENV_MODEL_OVERRIDE
  ? [ENV_MODEL_OVERRIDE, "gemini-4-hydrogen", "gemini-3.8-flash", "gemini-3.5-flash-lite"]
  : ["gemini-4-hydrogen", "gemini-3.8-flash", "gemini-3.5-flash-lite"];

function buildLocalCompatibilityFallback(cartItems = [], catalogProducts = []) {
  const names = cartItems.map((item) => String(item.nom || "").toLowerCase()).join(" ");
  const hasGpu =
    names.includes("rtx") ||
    names.includes("gtx") ||
    names.includes("gpu") ||
    names.includes("graphique") ||
    names.includes("ventus");

  const suggestedFromCatalog = catalogProducts
    .filter((p) => !cartItems.some((c) => c.product_id === p.id))
    .slice(0, 3)
    .map((p) => `${p.nom} (${p.prix} €)`);

  const lines = [
    "Vous devez avoir ces éléments pour en tirer le meilleur parti (du moyen au maximum) :",
    hasGpu
      ? "• Alimentation (PSU) : bloc fiable d'au moins 550W–650W certifié 80+ Bronze/Gold avec le connecteur PCIe adapté."
      : "• Compatibilité de base : vérifiez le socket CPU, le type de RAM (DDR4/DDR5) et l'espace dans votre boîtier.",
    "• Processeur & RAM : un CPU récent équilibré + 16 Go de RAM minimum (32 Go conseillés pour les jeux/tâches lourds en élevé/ultra) + SSD NVMe.",
    "• Affichage & flux d'air : un écran adapté à la définition/fréquence visée et un boîtier bien ventilé.",
  ];

  if (suggestedFromCatalog.length > 0) {
    lines.push(`• À voir aussi dans la boutique : ${suggestedFromCatalog.join(", ")}.`);
  }

  return lines.join("\n");
}

function buildPrompt(selectedProduct, catalogProducts = [], cartItems = []) {
  const catalogSummary = catalogProducts
    .filter((p) => p.id !== selectedProduct.id)
    .slice(0, 15)
    .map((p) => `- ${p.nom} (${p.prix} EUR)${p.description ? `: ${p.description}` : ""}`)
    .join("\n");

  const cartSummary = cartItems.length
    ? cartItems.map((c) => `- ${c.nom || `Produit #${c.product_id}`} x${c.quantity}`).join("\n")
    : "Panier vide";

  return `Tu es un conseiller technique honnête et clair pour une boutique PC/gaming.
Le client a dans son panier :
${cartSummary}

Produit / contexte principal :
- Nom : ${selectedProduct.nom}
- Prix : ${selectedProduct.prix} EUR
- Détails : ${selectedProduct.description || "Aucune description"}

Autres produits disponibles dans la boutique :
${catalogSummary || "Aucun autre produit pour le moment"}

Écris une réponse courte et directe en français (4 à 5 puces maximum) pour aider le client à savoir s'il a déjà ce qu'il faut :
- Commence par une phrase claire du style : "Vous devez avoir ces composants pour en tirer le meilleur parti (du moyen au maximum) :"
- Liste les composants PC indispensables (alimentation/wattage, CPU/RAM, boîtier/affichage selon le cas) pour faire tourner ça correctement en performance moyenne puis élevée/max afin que le client ne se retrouve pas bloqué après achat.
- Mentionne 1 ou 2 articles pertinents déjà présents dans la boutique si utiles.`;
}

async function callSingleGeminiModel(model, prompt) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(RAW_GEMINI_KEY)}`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
      }),
    });

    if (!response.ok) return null;

    const data = await response.json().catch(() => ({}));
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    return text || null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function getPcPartAdvice(selectedProduct, catalogProducts = [], cartItems = []) {
  if (!RAW_GEMINI_KEY) {
    return buildLocalCompatibilityFallback(cartItems, catalogProducts);
  }

  const prompt = buildPrompt(selectedProduct, catalogProducts, cartItems);
  const uniqueModels = [...new Set(CANDIDATE_MODELS.filter(Boolean))];

  for (const model of uniqueModels) {
    const reply = await callSingleGeminiModel(model, prompt);
    if (reply) return reply;
  }

  return buildLocalCompatibilityFallback(cartItems, catalogProducts);
}